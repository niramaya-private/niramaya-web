import type { Tokens } from "./types";

/** Every failure arrives as an ApiError carrying the server's stable error code. */
export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number,
              public details?: unknown, public requestId?: string) {
    super(message);
  }
}

const KEY = "niramaya.tokens";
type Stored = { access: string; refresh: string };

export const tokenStore = {
  get(): Stored | null {
    if (typeof window === "undefined") return null;
    try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; }
  },
  set(t: Stored) { localStorage.setItem(KEY, JSON.stringify(t)); },
  clear() { localStorage.removeItem(KEY); },
};

export const authEvents = new EventTarget();

let refreshing: Promise<boolean> | null = null;

/** One refresh at a time: the server rotates refresh tokens, so parallel refreshes would kill the session. */
export function refreshTokens(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const t = tokenStore.get();
    if (!t) return false;
    try {
      const res = await fetch("/api/auth/refresh", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: t.refresh }),
      });
      if (!res.ok) throw new Error("refresh failed");
      const j = await res.json();
      tokenStore.set({ access: j.data.access_token, refresh: j.data.refresh_token });
      return true;
    } catch {
      tokenStore.clear();
      authEvents.dispatchEvent(new Event("logout"));
      return false;
    } finally {
      setTimeout(() => { refreshing = null; }, 0);
    }
  })();
  return refreshing;
}

interface Opts { method?: string; body?: unknown; form?: FormData; auth?: boolean }
export interface Result<T> { data: T; meta: Record<string, unknown> }

export async function api<T>(path: string, opts: Opts = {}, retry = true): Promise<Result<T>> {
  const headers: Record<string, string> = {};
  if (opts.auth !== false) {
    const t = tokenStore.get();
    if (t) headers.Authorization = `Bearer ${t.access}`;
  }
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(opts.body); }

  let res: Response;
  try {
    res = await fetch(path, { method: opts.method ?? (body ? "POST" : "GET"), headers, body });
  } catch {
    throw new ApiError("NETWORK_ERROR", "Cannot reach the server.", 0);
  }
  let json: { data: T; error: { code: string; message: string; details?: unknown } | null; meta: Record<string, unknown> };
  try { json = await res.json(); } catch {
    // A proxy with nothing behind it answers with plain text, not our envelope.
    throw new ApiError(res.status >= 500 ? "SERVER_UNREACHABLE" : "BAD_RESPONSE", "The server sent something unexpected.", res.status);
  }
  if (res.ok && !json.error) return { data: json.data, meta: json.meta };

  const e = json.error ?? { code: "UNKNOWN", message: "Something went wrong." };
  if (res.status === 401 && e.code === "TOKEN_EXPIRED" && retry && opts.auth !== false) {
    if (await refreshTokens()) return api<T>(path, opts, false);
  }
  if (res.status === 401 && opts.auth !== false && ["TOKEN_INVALID", "AUTH_REQUIRED", "TOKEN_EXPIRED"].includes(e.code)) {
    tokenStore.clear();
    authEvents.dispatchEvent(new Event("logout"));
  }
  throw new ApiError(e.code, e.message, res.status, e.details, json.meta?.request_id as string | undefined);
}

export async function login(identifier: string, code: string): Promise<Tokens> {
  const { data } = await api<Tokens>("/api/auth/otp/verify", { body: { identifier, code }, auth: false });
  tokenStore.set({ access: data.access_token, refresh: data.refresh_token });
  return data;
}

export async function logout() {
  const t = tokenStore.get();
  tokenStore.clear();
  if (t) await fetch("/api/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: t.refresh }) }).catch(() => undefined);
}

/** Fetch a file (PDF) with the session token and open it in a new tab. Errors arrive as ApiError like everything else. */
export async function openFile(path: string): Promise<void> {
  const t = tokenStore.get();
  let res: Response;
  try { res = await fetch(path, { headers: t ? { Authorization: `Bearer ${t.access}` } : {} }); }
  catch { throw new ApiError("NETWORK_ERROR", "Cannot reach the server.", 0); }
  if (!res.ok) {
    let e = { code: "UNKNOWN", message: "Something went wrong." };
    try { e = (await res.json()).error ?? e; } catch { if (res.status >= 500) e = { code: "SERVER_UNREACHABLE", message: "The server is not responding." }; }
    throw new ApiError(e.code, e.message, res.status);
  }
  window.open(URL.createObjectURL(await res.blob()), "_blank");
}

/** Fetch a file (PDF) with the session token and hand back the bytes, for an in page preview or a download. */
export async function fetchBlob(path: string, retry = true): Promise<Blob> {
  const t = tokenStore.get();
  let res: Response;
  try { res = await fetch(path, { headers: t ? { Authorization: `Bearer ${t.access}` } : {} }); }
  catch { throw new ApiError("NETWORK_ERROR", "Cannot reach the server.", 0); }
  if (res.status === 401 && retry && (await refreshTokens())) return fetchBlob(path, false);
  if (!res.ok) throw await failure(res);
  return res.blob();
}

/** Turn a failed response into an ApiError carrying the server's stable code. */
async function failure(res: Response): Promise<ApiError> {
  let e = { code: "UNKNOWN", message: "Something went wrong." };
  try { e = (await res.json()).error ?? e; } catch { if (res.status >= 500) e = { code: "SERVER_UNREACHABLE", message: "The server is not responding." }; }
  return new ApiError(e.code, e.message, res.status);
}

/** POST a raw body (an audio recording) with the session token and read the envelope's data. Errors arrive as ApiError like everything else. */
export async function uploadRaw<T = void>(path: string, body: Blob, retry = true): Promise<T> {
  const t = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", body, headers: { "Content-Type": body.type || "application/octet-stream", ...(t ? { Authorization: `Bearer ${t.access}` } : {}) } });
  } catch { throw new ApiError("NETWORK_ERROR", "Cannot reach the server.", 0); }
  if (res.ok) { try { return (await res.json()).data as T; } catch { return undefined as T; } }
  const e = await failure(res);
  if (res.status === 401 && e.code === "TOKEN_EXPIRED" && retry && (await refreshTokens())) return uploadRaw<T>(path, body, false);
  throw e;
}

/** POST JSON and get a file back (the spoken answer). Errors arrive as ApiError. */
export async function postForBlob(path: string, json: unknown, retry = true): Promise<Blob> {
  const t = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", body: JSON.stringify(json), headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t.access}` } : {}) } });
  } catch { throw new ApiError("NETWORK_ERROR", "Cannot reach the server.", 0); }
  if (res.ok) return res.blob();
  const e = await failure(res);
  if (res.status === 401 && e.code === "TOKEN_EXPIRED" && retry && (await refreshTokens())) return postForBlob(path, json, false);
  throw e;
}

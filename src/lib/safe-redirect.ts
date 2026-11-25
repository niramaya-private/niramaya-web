const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Whether the browser may be sent to an address that came out of an API response. Assigning a
 * `javascript:` or `data:` URL to `window.location` would run it on our origin, so every full
 * navigation to such an address checks it first: https anywhere, plain http only to this
 * machine, and (when `allowAppScheme` is set) the app's own `sorted:` scheme.
 */
export function isSafeRedirect(raw: string, { allowAppScheme = false } = {}): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol === "https:") return true;
  if (url.protocol === "http:") return LOOPBACK_HOSTS.has(url.hostname);
  return allowAppScheme && url.protocol === "sorted:";
}

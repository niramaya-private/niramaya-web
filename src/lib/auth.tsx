"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, authEvents, login as apiLogin, logout as apiLogout, tokenStore } from "./api";
import type { User } from "./types";

type Ctx = { user: User | null; ready: boolean; signIn: (identifier: string, code: string) => Promise<User>; signOut: () => Promise<void> };
const Auth = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (tokenStore.get()) {
        try { const { data } = await api<User>("/api/me"); if (alive) setUser(data); } catch { /* signed out below */ }
      }
      if (alive) setReady(true);
    })();
    const onLogout = () => setUser(null);
    authEvents.addEventListener("logout", onLogout);
    return () => { alive = false; authEvents.removeEventListener("logout", onLogout); };
  }, []);

  const signIn = useCallback(async (identifier: string, code: string) => {
    const t = await apiLogin(identifier, code);
    setUser(t.user);
    return t.user;
  }, []);
  const signOut = useCallback(async () => { await apiLogout(); setUser(null); }, []);

  return <Auth.Provider value={{ user, ready, signIn, signOut }}>{children}</Auth.Provider>;
}

export function useAuth() {
  const c = useContext(Auth);
  if (!c) throw new Error("useAuth needs AuthProvider");
  return c;
}

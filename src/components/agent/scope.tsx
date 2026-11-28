"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

/**
 * What the floating agent is asked about. A page that knows more than its URL does (the patient's name, the consult
 * and its patient) publishes it here with `useAgentScope`; the dock reads it. Without one the agent is general.
 */
export interface AgentScope { patient_id?: string; consult_id?: string; label?: string }

const Ctx = createContext<{ scope: AgentScope | null; setScope: (s: AgentScope | null) => void }>({ scope: null, setScope: () => undefined });

export function AgentScopeProvider({ children }: { children: React.ReactNode }) {
  const [scope, setScope] = useState<AgentScope | null>(null);
  const value = useMemo(() => ({ scope, setScope }), [scope]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAgentScopeValue() {
  return useContext(Ctx).scope;
}

/** Publish the scope while the page is mounted. Pass null while the page is still loading. */
export function useAgentScope(scope: AgentScope | null) {
  const { setScope } = useContext(Ctx);
  const key = scope ? `${scope.patient_id ?? ""}|${scope.consult_id ?? ""}|${scope.label ?? ""}` : "";
  useEffect(() => {
    setScope(scope);
    return () => setScope(null);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

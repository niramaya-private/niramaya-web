"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { AuditRow, Device } from "@/lib/types";
import { useT } from "@/i18n";
import { Shell } from "@/components/Shell";
import { Badge, Button, Card, ErrorNote, Field } from "@/components/ui";

function Admin() {
  const { t, err } = useT();
  const [devices, setDevices] = useState<Device[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [name, setName] = useState("");
  const [doctor, setDoctor] = useState("");
  const [secret, setSecret] = useState<{ name: string; secret: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [d, a] = await Promise.all([api<Device[]>("/api/admin/devices"), api<AuditRow[]>("/api/admin/audit?limit=30")]);
      setDevices(d.data); setAudit(a.data);
    } catch (x) { setError(err(x)); }
  }, [err]);
  useEffect(() => { load(); }, [load]);

  async function register(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    try {
      const { data } = await api<Device>("/api/admin/devices", { body: { name, doctor: doctor || null } });
      setSecret({ name: data.name, secret: data.secret ?? "" }); setName(""); setDoctor(""); await load();
    } catch (x) { setError(err(x)); }
  }
  async function act(id: string, what: "revoke" | "rotate-secret") {
    setError(null);
    try {
      const { data } = await api<Device>(`/api/admin/devices/${id}/${what}`, { method: "POST" });
      if (what === "rotate-secret") setSecret({ name: data.name, secret: data.secret ?? "" });
      await load();
    } catch (x) { setError(err(x)); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t("admin.title")}</h1>
      {error && <ErrorNote message={error} />}
      {secret && (
        <div role="status" className="rounded-xl border border-draft bg-draft-bg p-4 text-sm">
          <p className="mb-1 font-medium">{secret.name}: {t("admin.secret_once")}</p>
          <code className="block break-all rounded bg-white p-2" data-testid="device-secret">{secret.secret}</code>
          <button className="mt-2 underline" onClick={() => setSecret(null)}>{t("common.cancel")}</button>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t("admin.register")}>
          <form onSubmit={register} className="space-y-3">
            <Field label={t("admin.device_name")} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
            <Field label={t("admin.doctor")} value={doctor} onChange={(e) => setDoctor(e.target.value)} placeholder="doctor@niramaya.demo" />
            <Button type="submit" disabled={name.trim().length < 2}>{t("admin.register")}</Button>
          </form>
        </Card>
        <Card title={t("admin.devices")}>
          <ul className="divide-y divide-line text-sm">
            {devices.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2 py-2">
                <div><p className="font-medium">{d.name} <Badge tone={d.status === "active" ? "confirmed" : "danger"}>{d.status}</Badge></p>
                  <p className="text-xs text-muted">{d.doctor_name ?? "-"} · {d.last_seen_at ? new Date(d.last_seen_at).toLocaleString() : t("admin.never_seen")}</p></div>
                {d.status === "active" && <div className="space-x-2">
                  <Button variant="ghost" onClick={() => act(d.id, "rotate-secret")}>{t("admin.rotate")}</Button>
                  <Button variant="danger" onClick={() => act(d.id, "revoke")}>{t("admin.revoke")}</Button></div>}
              </li>))}
          </ul>
        </Card>
      </div>
      <Card title={t("admin.audit")}>
        <table className="w-full text-left text-xs">
          <thead className="text-muted"><tr><th className="py-1">Time</th><th>Action</th><th>Outcome</th><th>Role</th></tr></thead>
          <tbody>{audit.map((r) => (
            <tr key={r.id} className="border-t border-line"><td className="py-1">{new Date(r.ts).toLocaleTimeString()}</td><td>{r.action}</td>
              <td><Badge tone={r.outcome === "allow" ? "confirmed" : "danger"}>{r.outcome}</Badge></td><td>{r.actor_role ?? "-"}</td></tr>))}</tbody>
        </table>
      </Card>
    </div>
  );
}

export default function AdminPage() {
  return <Shell roles={["admin"]}><Admin /></Shell>;
}

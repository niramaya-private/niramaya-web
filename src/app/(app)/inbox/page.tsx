"use client";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BADGES_EVENT, type Badges } from "@/lib/care";
import { api } from "@/lib/api";
import { useLiveEvents } from "@/lib/live";
import { useT } from "@/i18n";
import { PageHeader, PageShell, PillTabs, Stack } from "@/components/app/primitives";
import { Appointments } from "./_components/Appointments";
import { Refills } from "./_components/Refills";
import { Results } from "./_components/Results";
import { Tasks } from "./_components/Tasks";
import { Threads } from "./_components/Threads";

const TABS = ["refills", "appointments", "messages", "tasks", "results"] as const;
type Tab = (typeof TABS)[number];

function Inbox() {
  const { t } = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const wanted = sp.get("tab") ?? "";
  const tab: Tab = (TABS as readonly string[]).includes(wanted) ? (wanted as Tab) : "refills";
  const [badges, setBadges] = useState<Badges | null>(null);
  useEffect(() => {
    const load = () => api<Badges>("/api/me/badges").then((r) => setBadges(r.data)).catch(() => setBadges(null));
    load();
    window.addEventListener(BADGES_EVENT, load);
    return () => window.removeEventListener(BADGES_EVENT, load);
  }, []);
  // The rail's socket sends the new counts, so the tabs follow without another request.
  useLiveEvents((e) => { if (e.type === "badge.update") setBadges(e.data as unknown as Badges); });
  const count: Record<Tab, number> = {
    refills: badges?.refills_requested ?? 0, appointments: badges?.appointments_pending ?? 0, messages: badges?.threads_unread ?? 0,
    tasks: badges?.tasks_overdue ?? 0, results: 0,
  };
  const go = (v: Tab) => router.replace(`${path}?tab=${v}`, { scroll: false });
  const body: Record<Tab, React.ReactNode> = { refills: <Refills />, appointments: <Appointments />, messages: <Threads />, tasks: <Tasks />, results: <Results /> };
  return (
    <PageShell>
      <PageHeader title={t("nav.inbox")} tabs={
        <PillTabs label={t("nav.inbox")} value={tab} onChange={go}
          items={TABS.map((x) => ({ value: x, label: t(`care.tab.${x}`), count: count[x], attention: count[x] > 0 }))} />
      } />
      <Stack><div key={tab} role="tabpanel" className="reveal-in min-w-0">{body[tab]}</div></Stack>
    </PageShell>
  );
}

export default function InboxPage() {
  return <Suspense fallback={null}><Inbox /></Suspense>;
}

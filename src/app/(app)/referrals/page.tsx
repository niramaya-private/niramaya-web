"use client";
import Link from "next/link";
import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useT } from "@/i18n";
import { PageHeader, PageShell, PillTabs, Stack } from "@/components/app/primitives";
import { ReferralList } from "./_components/List";

const TABS = ["sent", "inbox"] as const;

function Referrals() {
  const { t } = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const tab = sp.get("tab") === "inbox" ? "inbox" : "sent";
  return (
    <PageShell>
      <PageHeader title={t("nav.referrals")}
        actions={<Link href="/referrals/new" className="inline-flex h-40 items-center justify-center rounded-pill bg-ink px-20 font-sans text-caption font-semibold text-bg no-underline transition-colors duration-hover ease-out hover:bg-pine">{t("care.ref.new")}</Link>}
        tabs={<PillTabs label={t("nav.referrals")} value={tab} onChange={(v) => router.replace(`${path}?tab=${v}`, { scroll: false })} items={TABS.map((x) => ({ value: x, label: t(`care.ref.tab.${x}`) }))} />} />
      <Stack><div key={tab} role="tabpanel" className="reveal-in min-w-0"><ReferralList box={tab} /></div></Stack>
    </PageShell>
  );
}

export default function ReferralsPage() {
  return <Suspense fallback={null}><Referrals /></Suspense>;
}

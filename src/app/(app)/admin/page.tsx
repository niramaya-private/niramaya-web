"use client";
import { useT } from "@/i18n";
import { Card } from "@/components/ui";
import { Helper, PageHeader, PageShell } from "@/components/app/primitives";
import { Button } from "@/components/shadcn/button";

// Admin work needs a second factor, so it lives in its own console (niramaya-admin), not in the doctor dashboard.
const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL ?? "http://localhost:3001";

export default function AdminMoved() {
  const { t } = useT();
  return (
    <PageShell width="reading">
      <PageHeader title={t("nav.admin")} />
      <Card title={t("admin.moved_title")} className="max-w-prose">
        <Helper className="mb-16 max-w-prose">{t("admin.moved_body")}</Helper>
        <div><Button asChild size="sm"><a href={ADMIN_URL}>{t("admin.moved_open")}</a></Button></div>
      </Card>
    </PageShell>
  );
}

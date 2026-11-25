"use client";
import { useT } from "@/i18n";
import { Card, PageHeader } from "@/components/ui";
import { Helper } from "@/components/app/primitives";
import { Button } from "@/components/shadcn/button";

// Admin work needs a second factor, so it lives in its own console (niramaya-admin), not in the doctor dashboard.
const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL ?? "http://localhost:3001";

export default function AdminMoved() {
  const { t } = useT();
  return (
    <div>
      <PageHeader title={t("nav.admin")} />
      <Card title={t("admin.moved_title")} className="max-w-[640px]">
        <Helper className="mb-18 max-w-[52ch]">{t("admin.moved_body")}</Helper>
        <div><Button asChild size="sm"><a href={ADMIN_URL}>{t("admin.moved_open")}</a></Button></div>
      </Card>
    </div>
  );
}

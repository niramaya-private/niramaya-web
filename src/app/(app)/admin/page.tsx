"use client";
import { useT } from "@/i18n";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/ui";

// Admin work needs a second factor, so it lives in its own console (niramaya-admin), not in the doctor dashboard.
const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL ?? "http://localhost:3001";

export default function AdminMoved() {
  const { t } = useT();
  return (
    <Shell roles={["admin"]}>
      <Card title={t("admin.moved_title")}>
        <p className="mb-4 text-sm">{t("admin.moved_body")}</p>
        <a href={ADMIN_URL} className="inline-flex h-10 items-center rounded-lg bg-neem-700 px-4 text-sm font-medium text-white">{t("admin.moved_open")}</a>
      </Card>
    </Shell>
  );
}

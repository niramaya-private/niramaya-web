import type { AppNotification } from "./care";

type T = (key: string, vars?: Record<string, string | number>) => string;

/** The sentence for a system notification, in the person's language. Unknown kinds fall back to a plain generic line. */
export function notificationText(n: AppNotification, t: T, lang: string): string {
  const p = n.params ?? {};
  const when = p.starts_at ? new Date(p.starts_at).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  const key = `notif.kind.${n.kind}`;
  const status = p.status ? t(`care.ref.status.${p.status}`) : "";
  return t(key, { who: p.who ?? "", from: p.from ?? "", title: p.title ?? "", medicine: p.medicine ?? "", when, status,
    vaccine: p.vaccine ?? "", count: p.count ?? "", type: (p.type ?? "").replace(/_/g, " ") });
}

/** Where a notification leads on the doctor's site, from its target and patient. */
export function notificationHref(n: AppNotification): string | null {
  switch (n.target?.screen) {
    case "appointment": return "/inbox?tab=appointments";
    case "refill": return "/inbox?tab=refills";
    case "task": return "/inbox?tab=tasks";
    case "referral": return "/referrals";
    case "patient": return n.patient_id ? `/patients/${n.patient_id}${n.target.tab ? `?tab=${n.target.tab}${n.target.section ? `&section=${n.target.section}` : ""}` : ""}` : null;
    default: return n.patient_id ? `/patients/${n.patient_id}` : null;
  }
}

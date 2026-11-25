"use client";

import Link from "next/link";

import type { Appt } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** The hours the strip always covers, so a one-appointment day still reads as a day. */
const FROM_H = 8;
const TO_H = 20;

const minutes = (iso: string | number) => {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
};
const hhmm = (iso: string | number) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/**
 * The desk's signature: today as a line of dots, one per appointment, placed at its time. A solid ink dot is
 * someone who has checked in, a ring is booked, a dashed ring is a no show, a faint dot is done. A hairline marks
 * now. It is drawn from the real appointments and nothing else.
 */
export function DayStrip({ queue, now }: { queue: Appt[]; now: number }) {
  const { t } = useT();
  const times = queue.map((a) => minutes(a.starts_at));
  const lo = Math.min(FROM_H * 60, ...times);
  const hi = Math.max(TO_H * 60, ...times);
  const at = (m: number) => `${Math.min(100, Math.max(0, ((m - lo) / (hi - lo)) * 100))}%`;
  const ticks: number[] = [];
  for (let h = Math.ceil(lo / 60); h * 60 <= hi; h += 2) ticks.push(h * 60);

  return (
    <div className="min-w-0 rounded-panel border-hair border-rule bg-surface p-22 max-sm:p-18">
      <h2 className="m-0 font-disp text-h4 text-ink">{t("desk.strip.title")}</h2>
      <p className="m-0 mt-2 font-sans text-caption text-dim-2">{queue.length === 0 ? t("desk.queue_empty") : queue.length === 1 ? t("desk.strip.one") : t("desk.strip.sub", { n: queue.length })}</p>

      <div className="relative mt-26 h-[96px]" role="list" aria-label={t("desk.queue")}>
        <span aria-hidden className="absolute inset-x-0 top-[38px] h-[1.5px] bg-rule" />
        {ticks.map((m) => (
          <span key={m} aria-hidden className="absolute top-[54px] -translate-x-1/2 font-num text-micro text-dim" style={{ left: at(m) }}>
            {String(m / 60).padStart(2, "0")}
          </span>
        ))}
        <span aria-hidden className="absolute top-[22px] h-[34px] w-[1.5px] bg-ink" style={{ left: at(minutes(now)) }} />
        {queue.map((a) => {
          const here = a.status === "checked_in";
          return (
            <Link
              key={a.id}
              role="listitem"
              href={`/patients/${a.patient_id}`}
              title={`${hhmm(a.starts_at)} ${a.patient_name ?? "?"}: ${t(`desk.appt.status.${a.status}`)}`}
              aria-label={`${hhmm(a.starts_at)} ${a.patient_name ?? "?"}, ${t(`desk.appt.status.${a.status}`)}`}
              className="tap absolute top-[28px] -translate-x-1/2 no-underline"
              style={{ left: at(minutes(a.starts_at)) }}
            >
              <span
                className={cn(
                  "block h-[22px] w-[22px] rounded-pill transition-transform duration-hover ease-out hover:scale-110",
                  here && "bg-ink",
                  a.status === "booked" && "border-panel border-ink bg-bg",
                  a.status === "no_show" && "border-panel border-dashed border-dim bg-bg",
                  a.status === "done" && "bg-[color-mix(in_srgb,var(--ink)_22%,transparent)]"
                )}
              />
              {here ? <span className="absolute left-1/2 top-[-20px] -translate-x-1/2 whitespace-nowrap font-sans text-caption font-semibold text-ink">{(a.patient_name ?? "?").split(" ")[0]}</span> : null}
            </Link>
          );
        })}
      </div>

      <ul className="m-0 mt-14 flex list-none flex-wrap gap-x-18 gap-y-6 p-0 font-sans text-caption text-dim-2">
        {(["checked_in", "booked", "done", "no_show"] as const).map((k) => (
          <li key={k} className="flex items-center gap-6">
            <span aria-hidden className={cn("block h-[10px] w-[10px] rounded-pill", k === "checked_in" && "bg-ink", k === "booked" && "border-hair border-ink", k === "no_show" && "border-hair border-dashed border-dim", k === "done" && "bg-[color-mix(in_srgb,var(--ink)_22%,transparent)]")} />
            {t(`desk.appt.status.${k}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}

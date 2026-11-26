"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { MonitoringSeries } from "@/lib/types";

/** 14 day series per patient, fetched once and shared by the card sparklines and the peek panel. */
const cache = new Map<string, Promise<MonitoringSeries[]>>();
export function loadSeries(patientId: string): Promise<MonitoringSeries[]> {
  let p = cache.get(patientId);
  if (!p) {
    p = api<MonitoringSeries[] | { series: MonitoringSeries[] }>(`/api/patients/${patientId}/monitoring`).then((r) => (Array.isArray(r.data) ? r.data : r.data.series));
    p.catch(() => cache.delete(patientId));
    cache.set(patientId, p);
  }
  return p;
}

/** Loads the series when the card scrolls into view, so a long roster does not ask for everything at once. */
export function useSeriesWhenVisible(patientId: string, enabled: boolean) {
  const ref = useRef<HTMLElement | null>(null);
  const [series, setSeries] = useState<MonitoringSeries[] | null>(null);
  const [conditions, setConditions] = useState<string[] | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    let live = true;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      loadSeries(patientId).then((s) => { if (live) setSeries(s); }).catch(() => { if (live) setSeries([]); });
      loadConditions(patientId).then((c) => { if (live) setConditions(c); }).catch(() => { if (live) setConditions([]); });
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => { live = false; io.disconnect(); };
  }, [patientId, enabled]);
  return { ref, series, conditions };
}

/** The roster names glucose two ways; the series uses blood_glucose. */
export const seriesFor = (series: MonitoringSeries[] | null, key: string) => series?.find((s) => s.type === key || (key === "glucose" && s.type === "blood_glucose")) ?? null;

/** Active conditions per patient, fetched once. The first one is the line that matters on a card. */
const condCache = new Map<string, Promise<string[]>>();
export function loadConditions(patientId: string): Promise<string[]> {
  let p = condCache.get(patientId);
  if (!p) {
    p = api<{ name: string; status: string }[]>(`/api/patients/${patientId}/conditions`).then((r) => r.data.filter((c) => c.status === "active").map((c) => c.name));
    p.catch(() => condCache.delete(patientId));
    condCache.set(patientId, p);
  }
  return p;
}

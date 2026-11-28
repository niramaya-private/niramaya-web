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

const ALL_TYPES = ["heart_rate", "resting_heart_rate", "blood_pressure", "blood_glucose", "steps", "sleep_hours", "weight", "spo2", "temperature", "respiratory_rate"];
interface VitalRow { type: string; value: number; value2: number | null; unit: string; measured_at: string; source: string; flag: string }

/**
 * The monitoring endpoint is fixed at 14 days, so longer ranges read /vitals per type (the API allows up to 365 days and 1000 rows).
 * Types come from the 14 day series; a patient with nothing recent is asked for every type.
 */
export async function loadSeriesRange(patientId: string, days: number): Promise<MonitoringSeries[]> {
  const recent = await loadSeries(patientId);
  if (days <= 14) return recent;
  const types = recent.length ? recent.map((s) => s.type) : ALL_TYPES;
  const out = await Promise.all(types.map(async (type): Promise<MonitoringSeries | null> => {
    const rows = (await api<VitalRow[]>(`/api/patients/${patientId}/vitals?type=${type}&days=${days}&limit=1000`)).data;
    if (rows.length === 0) return null;
    const asc = [...rows].reverse();
    return { type, unit: asc[asc.length - 1].unit, source: Array.from(new Set(asc.map((r) => r.source))), last_synced_at: asc[asc.length - 1].measured_at,
      points: asc.map((r) => ({ measured_at: r.measured_at, value: r.value, value2: r.value2, flag: r.flag })) };
  }));
  return out.filter((s): s is MonitoringSeries => s !== null);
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

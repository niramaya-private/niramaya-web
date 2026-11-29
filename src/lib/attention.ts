"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { useCoalesced, useLiveEvents } from "./live";
import type { IconName } from "@/components/app/icons";

/** GET /api/doctor/attention: what needs this doctor now. The server decides what counts, filters by consent and audits the read. */
export type TileKey = "appointments" | "refills" | "messages" | "tasks" | "results" | "documents" | "vitals" | "doses" | "checkins" | "vaccinations" | "referrals";

export interface AttentionItem { patient_id: string; name: string | null; label: string | null; at: string | null; href: string; flag?: string; state?: string; access_ended?: boolean }
export interface AttentionTile { key: TileKey; count: number; href: string; items: AttentionItem[] }
export interface Attention { generated_at: string; total: number; tiles: AttentionTile[] }

/** Words and icon for each tile. Order is the order of the list: requests a person is waiting on first, then clinical signals. */
export const TILE_META: Record<TileKey, { icon: IconName; tone: "ask" | "clinical" | "review" }> = {
  appointments: { icon: "clock", tone: "ask" },
  refills: { icon: "card", tone: "ask" },
  messages: { icon: "bell", tone: "ask" },
  referrals: { icon: "arrowUp", tone: "ask" },
  vitals: { icon: "insights", tone: "clinical" },
  doses: { icon: "flag", tone: "clinical" },
  results: { icon: "consult", tone: "review" },
  documents: { icon: "consult", tone: "review" },
  checkins: { icon: "check", tone: "review" },
  vaccinations: { icon: "shield", tone: "review" },
  tasks: { icon: "check", tone: "clinical" },
};
export const TILE_ORDER: TileKey[] = ["appointments", "refills", "messages", "referrals", "vitals", "doses", "results", "documents", "checkins", "vaccinations", "tasks"];

/** Frames that can change the numbers. One refetch after a burst. */
const CHANGES = new Set(["attention.update", "appointment.update", "refill.update", "task.update", "message.new", "message.read", "document.new", "vitals.abnormal", "dose.summary", "checkin.new", "vaccination.new", "referral_update", "resync"]);

export function useAttention() {
  const [data, setData] = useState<Attention | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(() => {
    api<Attention>("/api/doctor/attention").then((r) => { setData(r.data); setError(false); }).catch(() => setError(true));
  }, []);
  useEffect(() => { load(); }, [load]);
  const later = useCoalesced(load, 250);
  useLiveEvents((e) => { if (CHANGES.has(e.type)) later(); });
  const tiles = data ? TILE_ORDER.map((k) => data.tiles.find((t) => t.key === k)).filter((t): t is AttentionTile => !!t && t.count > 0) : null;
  return { data, tiles, error, reload: load };
}

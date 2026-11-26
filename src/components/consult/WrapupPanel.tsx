"use client";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Wrapup } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, Button, ErrorNote } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { Textarea } from "@/components/shadcn/textarea";
import { appendText, WithDictate } from "@/components/app/DictateButton";
import { Icon } from "@/components/app/icons";
import { Helper, Panel, Skeleton } from "@/components/app/primitives";
import { Nirmaya } from "@/components/mascot/Nirmaya";

const POLLS = 8;
const GAP_MS = 2500;

/** After End consult: what the agent did on its own (saved the case, wrote the summary) and a message to the patient for the doctor to edit and send. */
export function WrapupPanel({ consultId, patientId }: { consultId: string; patientId: string }) {
  const { t, err } = useT();
  const { showToast } = useToast();
  const [w, setW] = useState<Wrapup | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "pending" | "missing" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [skipped, setSkipped] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);

  useEffect(() => {
    let dead = false;
    let n = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const { data } = await api<Wrapup>(`/api/consults/${consultId}/wrapup`);
        if (dead) return;
        const done = Boolean(data) && data.status !== "pending" && data.status !== "running";
        if (done) {
          const dm = data.draft_message;
          setW(data);
          if (dm && typeof dm === "object") { setMsg((m) => m || dm.body || ""); setDraftId(dm.status === "draft" ? dm.id : null); if (dm.status !== "draft") setSent(true); }
          else setMsg((m) => m || dm || "");
          setState("ready"); return;
        }
        if (++n < POLLS) { setState("pending"); timer = setTimeout(poll, GAP_MS); } else setState("missing");
      } catch (x) {
        if (dead) return;
        if (x instanceof ApiError && x.status === 404) { if (++n < 3) timer = setTimeout(poll, GAP_MS); else setState("missing"); return; }
        setError(err(x)); setState("error");
      }
    };
    poll();
    return () => { dead = true; clearTimeout(timer); };
  }, [consultId, err]);

  const sm = w && typeof w.summary === "object" && w.summary ? w.summary : null;
  const flat = (v: string | string[] | null | undefined) => (Array.isArray(v) ? v.join("; ") : v ?? "");
  const rows = sm ? ([["wrapup.problem", flat(sm.problem)], ["wrapup.diagnosis", flat(sm.diagnosis)], ["wrapup.medicines", flat(sm.medicines)], ["wrapup.advice", flat(sm.advice)], ["wrapup.follow_up", flat(sm.follow_up)]] as const).filter(([, v]) => v) : [];

  async function send() {
    setBusy(true); setError(null);
    try {
      if (draftId) { // the agent already stored a draft: save the doctor's edit, then send that very message
        await api(`/api/patients/${patientId}/messages/${draftId}`, { method: "PATCH", body: { body: msg.trim() } });
        await api(`/api/patients/${patientId}/messages/${draftId}/send`, { method: "POST" });
      } else {
        await api(`/api/patients/${patientId}/messages`, { body: { title: t("wrapup.msg_title"), body: msg.trim(), kind: "followup" } });
      }
      showToast(t("wrapup.sent"), "success"); setSent(true);
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  return (
    <Panel className="reveal-in" aria-labelledby="wrapup-h">
      <div className="flex items-center gap-14">
        <Nirmaya state={state === "ready" ? "done" : state === "error" ? "error" : "working"} size={72} />
        <div className="min-w-0">
          <h2 id="wrapup-h" className="m-0 font-disp text-h3 leading-[1.1] tracking-disp">{t("wrapup.title")}</h2>
          {state === "ready" && w?.case_memory_saved && <p className="m-0 mt-6"><Badge tone="draft"><Icon name="check" size={11} />{t("wrapup.learned")}</Badge></p>}
        </div>
      </div>
      {(state === "loading" || state === "pending") && <div className="mt-14" role="status"><Skeleton className="h-[64px] w-full" /><Helper className="mt-8">{t("wrapup.working")}</Helper></div>}
      {state === "missing" && <Helper className="mt-14">{t("wrapup.missing")}</Helper>}
      {state === "error" && error && <div className="mt-14"><ErrorNote message={error} /></div>}
      {state === "ready" && w && (
        <div className="mt-14 flex flex-col gap-14">
          {rows.length > 0 && (
            <div>
              <p className="m-0 mb-6 flex items-center gap-8 font-sans text-caption font-semibold text-dim-2">{t("wrapup.summary")} <Badge tone="draft">{t("chart.state.draft")}</Badge></p>
              <dl className="m-0 grid gap-x-18 gap-y-6 font-sans text-body-s sm:grid-cols-[auto_1fr]">
                {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-dim-2">{t(k)}</dt><dd className="m-0 break-words">{v}</dd></div>)}
              </dl>
            </div>)}
          {typeof w.summary === "string" && w.summary && <p className="m-0 whitespace-pre-wrap break-words text-body-s leading-[1.5]">{w.summary}</p>}
          {w.draft_message && !skipped && !sent && (
            <div>
              <label htmlFor="wrapup-msg" className="mb-4 flex items-center gap-8 font-sans text-caption font-semibold text-dim-2">{t("wrapup.message")} <Badge tone="draft">{t("chart.state.draft")}</Badge></label>
              <WithDictate onText={(x) => setMsg(appendText(msg, x))}><Textarea id="wrapup-msg" rows={5} className="pr-[44px]" value={msg} onChange={(e) => setMsg(e.target.value)} /></WithDictate>
              {error && <div className="mt-10"><ErrorNote message={error} /></div>}
              <div className="mt-12 flex flex-wrap gap-10"><Button disabled={busy || !msg.trim()} onClick={send}>{t("update.action")}</Button><Button variant="ghost" onClick={() => setSkipped(true)}>{t("wrapup.skip")}</Button></div>
            </div>)}
          {sent && <p className="m-0 text-body-s font-semibold">{t("wrapup.sent")}</p>}
          {skipped && <Helper>{t("wrapup.skipped")}</Helper>}
          {!w.draft_message && !sent && <Helper>{t("wrapup.after_sign")}</Helper>}
        </div>)}
    </Panel>
  );
}

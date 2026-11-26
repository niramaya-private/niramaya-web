"use client";

import * as React from "react";

import { useT } from "@/i18n";
import "./mocks.css";
import { QrGlyph } from "@/components/art/qr";
import { AlertIcon, CheckIcon, PenIcon } from "@/components/art/icons";

/** State chip. Draft is dashed, Confirmed is solid, Unknown is a dash. Unknown is never green. */
export function StateChip({ kind, label }: { kind: "draft" | "ok" | "plain" | "unknown" | "stop" | "check" | "info"; label: string }) {
  return <span className={`nl-chip nl-chip-${kind}`}>{label}</span>;
}

/** One finding row of the procedure safety check. */
function Finding({ level, text, source }: { level: "stop" | "check" | "info"; text: string; source: string }) {
  const { t } = useT();
  return (
    <li className={`nl-find nl-find-${level}`} data-find>
      <StateChip kind={level} label={t(`site.mock.${level}`)} />
      <div>
        <p>{text}</p>
        <small>{source}</small>
      </div>
    </li>
  );
}

/** The safety check card: a Stop with its source, a Check, an Info, then the line for what was not checked. */
export function SafetyCard({ compact = false }: { compact?: boolean }) {
  const { t } = useT();
  return (
    <div className={`nl-ui nl-safety ${compact ? "is-compact" : ""}`}>
      <div className="nl-ui-title">
        <span>{t("site.mock.proc")}</span>
        <StateChip kind="draft" label={t("site.mock.draft")} />
      </div>
      <ul className="nl-finds">
        <Finding level="stop" text={t("site.mock.f.latex")} source={t("site.mock.f.latex_src")} />
        {!compact && <Finding level="check" text={t("site.mock.f.thinner")} source={t("site.mock.f.thinner_src")} />}
        {!compact && <Finding level="info" text={t("site.mock.f.inr")} source={t("site.mock.f.inr_src")} />}
      </ul>
      {!compact && (
        <>
          <p className="nl-notchecked" data-find>
            <StateChip kind="unknown" label={t("site.mock.notchecked")} />
            <span>{t("site.mock.f.pregnancy")}</span>
          </p>
          <p className="nl-reason" data-find>
            <AlertIcon size={16} /> {t("site.mock.reason")}
          </p>
          <small className="nl-ruleset">{t("site.mock.rules")}</small>
        </>
      )}
    </div>
  );
}

/** Live notes: lines in the patient's language with the translation, and Draft notes built from them. */
export function TranscriptCard({ compact = false }: { compact?: boolean }) {
  const { t } = useT();
  return (
    <div className="nl-ui nl-transcript">
      <div className="nl-ui-title">
        <span>{t("site.mock.t.title")}</span>
        <small>{t("site.mock.t.lang")}</small>
      </div>
      <div className="nl-line" data-find>
        <p lang="hi">{t("site.mock.t.orig1")}</p>
        <small>{t("site.mock.t.tr1")}</small>
      </div>
      {!compact && (
        <div className="nl-line" data-find>
          <p lang="hi">{t("site.mock.t.orig2")}</p>
          <small>{t("site.mock.t.tr2")}</small>
        </div>
      )}
      <div className="nl-notes" data-find>
        <div className="nl-ui-title">
          <span>{t("site.mock.t.notes")}</span>
          <StateChip kind="draft" label={t("site.mock.draft")} />
        </div>
        <p>{t("site.mock.t.note1")}</p>
        {!compact && <p>{t("site.mock.t.note2")}</p>}
        {!compact && (
          <small className="nl-edit">
            <PenIcon size={14} /> {t("site.mock.t.confirm")}
          </small>
        )}
      </div>
    </div>
  );
}

/** The desk side of a QR scan. */
export function QrCard({ compact = false }: { compact?: boolean }) {
  const { t } = useT();
  return (
    <div className="nl-ui nl-qrcard">
      <QrGlyph size={compact ? 52 : 72} className="nl-qrcard-glyph" />
      <div>
        <p className="nl-qrcard-title">
          <CheckIcon size={16} /> {t("site.mock.qr.title")}
        </p>
        <small>{t("site.mock.qr.scope")}</small>
      </div>
    </div>
  );
}

/**
 * The assistant. The final state is the real markup (so reduced motion, search and screen readers get it at once);
 * when motion is allowed the section builds a one-time sequence on top: the question types in, the steps tick, the
 * answer streams in, the sources pop in, then a refusal. A hidden `nl-ghost` copy of every text reserves its final
 * height, so nothing shifts while it plays.
 */
export function ChatMock() {
  const { t } = useT();
  return (
    <div className="nl-ui nl-chat" role="group" aria-label={t("site.mock.c.title")}>
      <div className="nl-ui-title">
        <span>{t("site.mock.c.title")}</span>
        <small>{t("site.mock.example")}</small>
      </div>
      <div className="nl-bubble nl-bubble-me" data-turn="q1">
        <span className="nl-ghost">{t("site.mock.c.q")}</span>
        <span className="nl-typed" aria-hidden />
      </div>
      <ul className="nl-agent-steps" data-turn="steps" aria-label={t("site.mock.c.working")}>
        {(["s1", "s2", "s3"] as const).map((k) => (
          <li key={k} data-step>
            <i aria-hidden>
              <CheckIcon size={12} />
            </i>
            {t(`site.mock.c.${k}`)}
          </li>
        ))}
      </ul>
      <div className="nl-ai-wrap">
        <div className="nl-dots" aria-hidden>
          <i />
          <i />
          <i />
        </div>
        <div className="nl-bubble nl-bubble-ai" data-turn="a">
          <p className="nl-ghost">{t("site.mock.c.a")}</p>
          <p className="nl-typed" aria-hidden />
          <div className="nl-cites">
            <span data-cite>
              <b>1</b> {t("site.mock.c.src1")}
            </span>
            <span data-cite>
              <b>2</b> {t("site.mock.c.src2")}
            </span>
          </div>
        </div>
      </div>
      <div className="nl-bubble nl-bubble-me" data-turn="q2">
        {t("site.mock.c.q2")}
      </div>
      <div className="nl-bubble nl-bubble-refuse" data-turn="r">
        <p>
          <AlertIcon size={16} /> {t("site.mock.c.refuse")}
        </p>
      </div>
    </div>
  );
}

/** Hold to sign: the bar fills while the button is held. Here it is driven by the page, not by the visitor. */
export function HoldCard() {
  const { t } = useT();
  return (
    <div className="nl-ui nl-hold">
      <div className="nl-ui-title">
        <span>{t("site.mock.hold.title")}</span>
        <span className="nl-hold-state">
          <span className="nl-hold-draft">
            <StateChip kind="draft" label={t("site.mock.draft")} />
          </span>
          <span className="nl-hold-signed">
            <StateChip kind="ok" label={t("site.mock.confirmed")} />
          </span>
        </span>
      </div>
      <ul>
        <li>{t("site.mock.hold.l1")}</li>
        <li>{t("site.mock.hold.l2")}</li>
      </ul>
      <div className="nl-hold-btn" aria-hidden>
        <span className="nl-hold-fill" data-hold />
        <b>{t("site.mock.hold.label")}</b>
      </div>
      <small>{t("site.mock.hold.after")}</small>
    </div>
  );
}

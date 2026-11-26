"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { Ecg } from "@/components/art/ecg";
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

/** What the phone shows: heart rate with a live trace, steps and sleep, marked as sample data. */
export function PhoneScreen() {
  const { t } = useT();
  return (
    <div className="nl-phone">
      <div className="nl-phone-notch" aria-hidden />
      <div className="nl-phone-body">
        <div className="nl-ui-title">
          <span>{t("site.mock.v.title")}</span>
          <small>{t("site.mock.v.sample")}</small>
        </div>
        <div className="nl-vital nl-vital-hr">
          <div>
            <small>{t("site.mock.v.hr")}</small>
            <p>
              <b data-count="72">72</b> <span>{t("site.mock.v.bpm")}</span>
            </p>
          </div>
          <Ecg className="nl-vital-ecg" stroke="#1e9c84" />
        </div>
        <div className="nl-vital-row">
          <div className="nl-vital">
            <small>{t("site.mock.v.steps")}</small>
            <p>
              <b>6,420</b>
            </p>
          </div>
          <div className="nl-vital">
            <small>{t("site.mock.v.sleep")}</small>
            <p>
              <b>7.2</b> <span>{t("site.mock.v.h")}</span>
            </p>
          </div>
        </div>
        <p className="nl-phone-synced">{t("site.mock.v.synced")}</p>
        <div className="nl-doses">
          <div className="nl-ui-title">
            <span>{t("site.mock.d.title")}</span>
          </div>
          <p>
            <span>{t("site.mock.d.m1")}</span>
            <StateChip kind="ok" label={t("site.mock.d.taken")} />
          </p>
          <p>
            <span>{t("site.mock.d.m2")}</span>
            <StateChip kind="plain" label={t("site.mock.d.due")} />
          </p>
        </div>
      </div>
    </div>
  );
}

/** The assistant: a question, visible tool steps, a cited answer, and a refusal when there is no source. */
export function ChatMock() {
  const { t } = useT();
  return (
    <div className="nl-ui nl-chat">
      <div className="nl-ui-title">
        <span>{t("site.mock.c.title")}</span>
        <small>{t("site.mock.example")}</small>
      </div>
      <div className="nl-bubble nl-bubble-me" data-turn>{t("site.mock.c.q")}</div>
      <div className="nl-steps" data-turn>
        <span>{t("site.mock.c.s1")}</span>
        <span>{t("site.mock.c.s2")}</span>
      </div>
      <div className="nl-bubble nl-bubble-ai" data-turn>
        <p>{t("site.mock.c.a")}</p>
        <div className="nl-cites">
          <span>
            <b>1</b> {t("site.mock.c.src1")}
          </span>
          <span>
            <b>2</b> {t("site.mock.c.src2")}
          </span>
        </div>
      </div>
      <div className="nl-bubble nl-bubble-me" data-turn>{t("site.mock.c.q2")}</div>
      <div className="nl-bubble nl-bubble-refuse" data-turn>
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

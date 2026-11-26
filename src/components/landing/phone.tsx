"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { QrGlyph } from "@/components/art/qr";
import { CheckIcon } from "@/components/art/icons";

/** Small filled and line glyphs for the status bar and the tab bar, drawn at 24 units. */
const Svg = ({ children, size = "1.9em" }: { children: React.ReactNode; size?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);
const TabSun = () => <Svg><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></Svg>;
const TabPill = () => <Svg><rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-35 12 12)" /><path d="M9.5 8.8l5 6.4" /></Svg>;
const TabSpark = () => <Svg><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" /></Svg>;
const TabFolder = () => <Svg><path d="M3 7a2 2 0 012-2h4l2 2.5h8a2 2 0 012 2V18a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></Svg>;
const TabMore = () => <Svg><path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" /></Svg>;
const RowCal = () => <Svg size="1.6em"><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" /></Svg>;
const RowTest = () => <Svg size="1.6em"><path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3" /></Svg>;
const Chev = () => <Svg size="1.3em"><path d="M9 6l6 6-6 6" /></Svg>;

function StatusBar() {
  return (
    <div className="nl-ip-status" aria-hidden>
      <span className="nl-ip-time">9:41</span>
      <span className="nl-ip-sys">
        <svg width="1.7em" height="1.05em" viewBox="0 0 18 11" fill="currentColor">
          <rect x="0" y="7" width="3" height="4" rx="0.8" />
          <rect x="5" y="4.5" width="3" height="6.5" rx="0.8" />
          <rect x="10" y="2" width="3" height="9" rx="0.8" />
          <rect x="15" y="0" width="3" height="11" rx="0.8" />
        </svg>
        <svg width="1.6em" height="1.1em" viewBox="0 0 16 11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M1 4a10 10 0 0114 0M3.4 6.6a6.4 6.4 0 019.2 0M5.9 9.1a3 3 0 014.2 0" />
        </svg>
        <svg width="2.4em" height="1.1em" viewBox="0 0 25 12" fill="none">
          <rect x="0.5" y="0.5" width="21" height="11" rx="3.4" stroke="currentColor" opacity=".45" />
          <rect x="2" y="2" width="16" height="8" rx="2.2" fill="currentColor" />
          <path d="M23 4v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".5" />
        </svg>
      </span>
    </div>
  );
}

function TabBar({ active }: { active: "today" | "records" }) {
  const { t } = useT();
  const tabs = [
    ["today", TabSun],
    ["medicines", TabPill],
    ["ask", TabSpark],
    ["records", TabFolder],
    ["more", TabMore],
  ] as const;
  return (
    <div className="nl-ip-tabs" aria-hidden>
      {tabs.map(([id, Icon]) => (
        <span key={id} className={id === active ? "is-on" : ""}>
          <Icon />
          <small>{t(`site.app.tab.${id}`)}</small>
        </span>
      ))}
    </div>
  );
}

/** The Today screen, as the patient app draws it: greeting, a pink next-dose card, upcoming, and health tiles. */
function Today() {
  const { t } = useT();
  return (
    <>
      <div className="nl-ip-title">
        <h4>{t("site.app.greeting")}</h4>
        <p>{t("site.app.date")}</p>
      </div>
      <div className="nl-ip-hero">
        <div className="nl-ip-hero-row">
          <span>{t("site.app.next")}</span>
          <span className="nl-ip-fig-sm">{t("site.app.time")}</span>
        </div>
        <p className="nl-ip-big">
          <b>0:45</b> <small>{t("site.app.unit_h")}</small>
        </p>
        <p className="nl-ip-med">{t("site.app.med")}</p>
        <div className="nl-ip-btns">
          <span className="nl-ip-btn nl-ip-btn-fill">
            <CheckIcon size={14} /> {t("site.app.taken")}
          </span>
          <span className="nl-ip-btn">{t("site.app.snooze")}</span>
        </div>
      </div>
      <p className="nl-ip-head">{t("site.app.upcoming")}</p>
      <div className="nl-ip-rows">
        <div>
          <RowCal />
          <span>
            <b>{t("site.app.appt")}</b>
            <small>{t("site.app.appt_sub")}</small>
          </span>
          <Chev />
        </div>
        <div>
          <RowTest />
          <span>
            <b>{t("site.app.test")}</b>
            <small>{t("site.app.test_sub")}</small>
          </span>
          <Chev />
        </div>
      </div>
      <p className="nl-ip-head">
        {t("site.app.health")} <small>{t("site.app.sample")}</small>
      </p>
      <div className="nl-ip-tiles">
        <div className="is-blue">
          <small>{t("site.app.steps")}</small>
          <b>6,420</b>
          <i style={{ width: "100%" }}>
            <u style={{ width: "74%" }} />
          </i>
        </div>
        <div className="is-pink">
          <small>{t("site.app.hr")}</small>
          <b>72</b>
          <i />
        </div>
        <div className="is-blue">
          <small>{t("site.app.sleep")}</small>
          <b>
            7.2<span>{t("site.app.unit_h")}</span>
          </b>
          <i style={{ width: "100%" }}>
            <u style={{ width: "90%" }} />
          </i>
        </div>
      </div>
    </>
  );
}

/** Sharing a record with a clinic: the patient picks what and for how long, then shows the code. */
function Share() {
  const { t } = useT();
  return (
    <>
      <div className="nl-ip-title">
        <h4>{t("site.app.qr.title")}</h4>
        <p>{t("site.app.qr.sub")}</p>
      </div>
      <div className="nl-ip-qr">
        <QrGlyph size={150} className="nl-ip-qr-glyph" />
      </div>
      <p className="nl-ip-head">{t("site.app.qr.scope")}</p>
      <div className="nl-ip-chips">
        <span className="is-on">
          <CheckIcon size={13} /> {t("site.app.qr.allergies")}
        </span>
        <span className="is-on">
          <CheckIcon size={13} /> {t("site.app.qr.meds")}
        </span>
        <span>{t("site.app.qr.results")}</span>
      </div>
      <p className="nl-ip-head">{t("site.app.qr.for")}</p>
      <div className="nl-ip-btns">
        <span className="nl-ip-btn nl-ip-btn-fill">{t("site.app.qr.show")}</span>
      </div>
    </>
  );
}

/**
 * An iPhone drawn in CSS: titanium frame with side buttons, black bezel, Dynamic Island, status bar, the screen, a
 * floating tab bar and the home indicator. Everything is sized in em (1em = 1/25 of the phone width) so the whole
 * device scales by changing one font-size. Proportions are 9 : 19.5.
 */
export function IPhone({ screen, className }: { screen: "today" | "share"; className?: string }) {
  const { t } = useT();
  return (
    <div className={`nl-iphone ${className ?? ""}`} role="img" aria-label={t(screen === "today" ? "site.app.label.today" : "site.app.label.share")}>
      <i className="nl-ip-btn-l1" />
      <i className="nl-ip-btn-l2" />
      <i className="nl-ip-btn-r" />
      <div className="nl-ip-screen">
        <div className="nl-ip-island" />
        <StatusBar />
        <div className="nl-ip-body">{screen === "today" ? <Today /> : <Share />}</div>
        <TabBar active={screen === "today" ? "today" : "records"} />
        <div className="nl-ip-home" />
      </div>
    </div>
  );
}

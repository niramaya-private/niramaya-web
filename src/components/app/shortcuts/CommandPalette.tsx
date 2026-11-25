"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { DoctorPatient, Role } from "@/lib/types";
import { useT } from "@/i18n";
import { rankByQuery, type Platform } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/app/icons";
import { dialogProps, OVERLAY_Z, OverlayPortal, useOverlay } from "@/components/app/overlay";
import { KBD_CLASS, Keycaps } from "./Keycaps";
import { firstField, goAndReveal, revealElement } from "./dom-actions";
import { useAppNavigate } from "@/components/app/motion";
import { readRecentPages, recentPage, routesFor } from "./nav";
import { LinkButton } from "@/components/app/link-button";

/**
 * The command palette (Cmd/Ctrl+K)
 *
 * One box for "take me there" and "do that": every screen, the handful of actions a doctor reaches for across
 * screens (scan a QR code, ask the assistant, consults in progress), recent pages, and the patients who have
 * given access right now.
 *
 * THE COMBOBOX PATTERN. Focus never leaves the text field: the highlighted result is announced through
 * `aria-activedescendant`, arrows move it, Enter runs it, Escape closes and focus goes back to wherever it was
 * before the palette opened.
 */

type Group = "recent" | "actions" | "goto" | "patients";

interface PaletteItem {
  id: string;
  group: Group;
  label: string;
  icon: IconName;
  keywords?: string[];
  shortcut?: string;
  /** Only shown once a query is typed. */
  searchOnly?: boolean;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onOpenHelp,
  platform,
}: {
  open: boolean;
  onClose: () => void;
  onOpenHelp: () => void;
  platform: Platform;
}) {
  if (!open) return null;
  return (
    <OverlayPortal>
      <PaletteDialog onClose={onClose} onOpenHelp={onOpenHelp} platform={platform} />
    </OverlayPortal>
  );
}

function buildItems({
  pathname,
  navigate,
  onOpenHelp,
  role,
  patients,
  t,
}: {
  pathname: string;
  navigate: (href: string) => void;
  onOpenHelp: () => void;
  role: Role;
  patients: DoctorPatient[];
  t: (key: string) => string;
}): PaletteItem[] {
  const items: PaletteItem[] = [];
  const words = (key: string) => t(key).split(",").map((w) => w.trim());

  // Several chart or consult pages would all read the same, so only the newest of each kind is listed.
  const named = new Set<string>();
  for (const path of readRecentPages().filter((p) => p !== pathname).slice(0, 6)) {
    const page = recentPage(path);
    if (!page || named.has(page.labelKey)) continue;
    named.add(page.labelKey);
    items.push({ id: `recent:${path}`, group: "recent", label: t(page.labelKey), icon: page.icon, run: () => navigate(path) });
  }

  if (role === "doctor") {
    items.push(
      {
        id: "scan-qr",
        group: "actions",
        label: t("palette.scan"),
        icon: "qr",
        keywords: words("palette.kw.scan"),
        run: () =>
          goAndReveal({
            navigate,
            currentPath: pathname,
            path: "/desk",
            find: () => document.getElementById("scan"),
            reveal: (el) => {
              if (el instanceof HTMLDetailsElement) el.open = true;
              revealElement(el, firstField(el));
            },
          }),
      },
      {
        id: "ask-assistant",
        group: "actions",
        label: t("palette.ask"),
        icon: "insights",
        keywords: words("palette.kw.ask"),
        run: () =>
          goAndReveal({
            navigate,
            currentPath: pathname,
            path: "/assistant",
            find: () => document.getElementById("assistant-input"),
            reveal: (el) => revealElement(el, el, "center"),
          }),
      },
      {
        id: "active-consults",
        group: "actions",
        label: t("palette.active_consults"),
        icon: "mic",
        keywords: words("palette.kw.consults"),
        run: () => navigate("/consults?status=active"),
      }
    );
  }

  items.push({
    id: "shortcuts",
    group: "actions",
    label: t("shortcuts.show"),
    icon: "menu",
    shortcut: "?",
    keywords: words("palette.kw.help"),
    run: onOpenHelp,
  });

  for (const route of routesFor(role)) {
    items.push({
      id: `go:${route.href}`,
      group: "goto",
      label: t(route.labelKey),
      icon: route.icon,
      shortcut: `g ${route.key}`,
      keywords: words(route.keywordsKey),
      run: () => navigate(route.href),
    });
  }

  for (const p of patients) {
    items.push({
      id: `patient:${p.id}`,
      group: "patients",
      label: p.name ?? p.id.slice(0, 8),
      icon: "people",
      searchOnly: true,
      run: () => navigate(`/patients/${p.id}`),
    });
  }

  return items;
}

function PaletteDialog({
  onClose,
  onOpenHelp,
  platform,
}: {
  onClose: () => void;
  onOpenHelp: () => void;
  platform: Platform;
}) {
  const appNavigate = useAppNavigate();
  const pathname = usePathname() ?? "";
  const { t } = useT();
  const { user } = useAuth();
  const [patients, setPatients] = React.useState<DoctorPatient[]>([]);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const baseId = React.useId().replace(/:/g, "");
  const listId = `${baseId}-results`;

  // Focus into the field on open, and back on close to whatever had it (the
  // row a person was on, the search box they were in). Mounted only while
  // open, so it is always open here.
  const panelRef = React.useRef<HTMLDivElement>(null);
  useOverlay({ open: true, onClose, panelRef, initialFocus: () => inputRef.current });

  // Built once per opening: recent pages, the table density and the month on
  // screen are read as they are at that moment.
  // Patients are the ones who have given access right now: the same list the desk shows.
  React.useEffect(() => {
    api<DoctorPatient[]>("/api/doctor/patients").then((r) => setPatients(r.data)).catch(() => setPatients([]));
  }, []);

  const items = React.useMemo(
    () => buildItems({ pathname, navigate: (href) => appNavigate(href), onOpenHelp, role: user?.role ?? "doctor", patients, t }),
    [pathname, appNavigate, onOpenHelp, user?.role, patients, t]
  );

  const trimmed = query.trim();
  const { groups, flat } = React.useMemo(() => {
    const pool = trimmed
      ? items.filter((i) => i.group !== "recent")
      : items.filter((i) => !i.searchOnly);
    const ranked = trimmed
      ? rankByQuery(pool, trimmed, (i) => [i.label, ...(i.keywords ?? [])])
      : pool;
    // Groups appear in the order of their best result, so the top match is
    // always the first option (and what Enter runs), whichever group it is in.
    const order: Group[] = [];
    const byGroup = new Map<Group, PaletteItem[]>();
    for (const item of ranked) {
      if (!byGroup.has(item.group)) {
        byGroup.set(item.group, []);
        order.push(item.group);
      }
      byGroup.get(item.group)!.push(item);
    }
    const grouped = order.map((name) => ({ name, items: byGroup.get(name)! }));
    return { groups: grouped, flat: grouped.flatMap((g) => g.items) };
  }, [items, trimmed]);

  const activeIndex = flat.length === 0 ? -1 : Math.min(active, flat.length - 1);
  const optionId = React.useCallback((index: number) => `${baseId}-option-${index}`, [baseId]);

  React.useEffect(() => {
    if (activeIndex >= 0)
      document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, optionId]);

  // Closing first puts focus back where it was; the action then runs a frame
  // later, so one that moves focus itself (into the add form) has the last word.
  const choose = (item: PaletteItem) => {
    onClose();
    requestAnimationFrame(() => item.run());
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (flat.length) setActive((activeIndex + 1) % flat.length);
        break;
      case "ArrowUp":
        e.preventDefault();
        if (flat.length) setActive((activeIndex - 1 + flat.length) % flat.length);
        break;
      case "Enter":
        e.preventDefault();
        if (activeIndex >= 0) choose(flat[activeIndex]);
        break;
    }
  };

  return (
    <>
      <div
        aria-hidden
        className={cn(
          "scrim-in fixed inset-0",
          OVERLAY_Z.paletteScrim,
          "bg-[color-mix(in_srgb,var(--scrim)_calc(var(--scrim-modal)*100%),transparent)]"
        )}
        onMouseDown={onClose}
      />
      <div
        ref={panelRef}
        {...dialogProps({ label: t("palette.title") })}
        data-shortcuts-surface="palette"
        className={cn(
          "reveal-in fixed inset-0 flex flex-col bg-surface",
          OVERLAY_Z.palettePanel,
          "sm:inset-x-18 sm:bottom-auto sm:top-[12vh] sm:mx-auto sm:max-h-[76vh] sm:max-w-[600px]",
          "sm:rounded-panel sm:border-hair sm:border-rule sm:shadow-[0_24px_60px_-28px_rgb(26_26_26/0.45)]"
        )}
      >
        <div className="flex flex-none items-center gap-12 border-b border-rule px-18 py-14">
          <Icon name="search" size={17} className="flex-none text-dim-2" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label={t("palette.input")}
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={t("palette.placeholder")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKeyDown}
            className="min-w-0 flex-1 bg-transparent font-sans text-input text-ink placeholder:text-dim-2 focus-visible:outline-none max-sm:-my-[11px] max-sm:min-h-44"
          />
          <LinkButton onClick={onClose} className="flex-none sm:hidden">
            {t("common.close")}
          </LinkButton>
        </div>

        <div
          id={listId}
          role="listbox"
          aria-label={t("palette.results")}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 pb-8 sm:max-h-[min(440px,60vh)]"
        >
          {groups.map((group) => {
            const headingId = `${baseId}-group-${group.name}`;
            return (
              <div key={group.name} role="group" aria-labelledby={headingId} className="pt-10">
                <div
                  id={headingId}
                  className="px-10 pb-4 font-sans text-caption font-semibold text-dim-2"
                >
                  {t(`palette.group.${group.name}`)}
                </div>
                {group.items.map((item) => {
                  const index = flat.indexOf(item);
                  const selected = index === activeIndex;
                  return (
                    <div
                      key={item.id}
                      id={optionId(index)}
                      role="option"
                      aria-selected={selected}
                      // Keeps focus in the field: a click must not blur it first.
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseMove={() => {
                        if (!selected) setActive(index);
                      }}
                      onClick={() => choose(item)}
                      className={cn(
                        "flex cursor-pointer items-center gap-12 rounded-sm px-10 py-6 text-body-s text-ink max-sm:min-h-44",
                        selected && "bg-ink-wash"
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "grid h-chip w-chip flex-none place-items-center rounded-pill border-panel",
                          selected ? "border-ink" : "border-transparent"
                        )}
                      >
                        <Icon name={item.icon} size={15} />
                      </span>
                      <span className={cn("min-w-0 flex-1 truncate", selected && "font-semibold")}>
                        {item.label}
                      </span>
                      {item.shortcut ? (
                        <span aria-hidden className="hidden flex-none sm:inline-flex">
                          <Keycaps keys={item.shortcut} platform={platform} decorative />
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div
          aria-hidden
          className={cn(
            "hidden flex-none flex-wrap items-center gap-x-14 gap-y-4 border-t border-rule px-18 py-10",
            "font-sans text-caption text-dim-2 [@media(hover:hover)_and_(pointer:fine)]:flex"
          )}
        >
          <span className="inline-flex items-center gap-4">
            <kbd className={KBD_CLASS}>↑</kbd>
            <kbd className={KBD_CLASS}>↓</kbd> {t("palette.hint_move")}
          </span>
          <span className="inline-flex items-center gap-4">
            <kbd className={KBD_CLASS}>Enter</kbd> {t("palette.hint_open")}
          </span>
          <span className="inline-flex items-center gap-4">
            <kbd className={KBD_CLASS}>Esc</kbd> {t("palette.hint_close")}
          </span>
        </div>

        <p className="sr-only" aria-live="polite">
          {t("palette.count", { n: flat.length })}
        </p>
      </div>
    </>
  );
}

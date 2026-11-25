"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import {
  canonicalSequence,
  detectPlatform,
  isEditableElement,
  resolveKeyPress,
  tokenFromEvent,
  type Platform,
} from "@/lib/shortcuts";
import { CommandPalette } from "./CommandPalette";
import { Keycaps } from "./Keycaps";
import { ShortcutHelp } from "./ShortcutHelp";
import { flushPendingReveal, focusPageSearch, pressLatestUndo } from "./dom-actions";
import { useAppNavigate } from "@/components/app/motion";
import { useT } from "@/i18n";
import { useAuth } from "@/lib/auth";
import { recordRecentPage, routesFor } from "./nav";

/**
 * Sorted · keyboard shortcuts
 *
 * ONE LISTENER, A REGISTRY. The shell (`ProtectedLayout`) mounts this provider
 * once, and it listens for keydown on `window`. Anything below it registers
 * what it answers to with `useShortcut`: the shell its global keys (the
 * palette, help, `g` navigation), a list its row keys, a page its own. The
 * listener is on `window`, after `document`, on purpose: `Modal` handles
 * Escape on `document` and stops it there, so a dialog closing never also
 * clears a selection behind it.
 *
 * WHEN A KEY IS NOT A SHORTCUT:
 * - Focus is in something a person types into (a text field, a select,
 *   contenteditable). Only bindings that opt in (`allowInInputs`, the palette's
 *   Cmd/Ctrl+K) still run there.
 * - A modal dialog is open (`aria-modal`), other than the palette itself: the
 *   page behind it is inert, and its keys should be too.
 * - Something already handled it (`defaultPrevented`), or an IME is composing.
 *
 * WHO WINS A KEY. Several bindings can share one (both lists on Transactions
 * answer `j`). Each has a `when` and the ones whose `when` holds are tried
 * highest `priority` first, newest first within a priority. A handler returns
 * `false` to decline ("no toast to undo"), and the next one is tried. The
 * shell's own keys are priority -1, so a page's `/` beats the generic one.
 *
 * NOTHING HERE RE-RENDERS THE PAGE. Registrations live in a ref and handlers
 * are read at press time, so a list re-rendering on every keystroke of a
 * search does not re-register anything.
 */

export interface ShortcutOptions {
  /** Shown in the help overlay. Leave it out to keep a binding off the list. */
  description?: string;
  /** The heading it is listed under in the help overlay. */
  group?: string;
  /** Checked at press time; the key is left alone when it returns false. */
  when?: () => boolean;
  allowInInputs?: boolean;
  allowInDialogs?: boolean;
  /** Keep firing while the key is held (moving down a list). */
  allowRepeat?: boolean;
  priority?: number;
  /** Registered only while true. */
  enabled?: boolean;
}

/** Return `false` to decline, letting the next binding for the key try. */
export type ShortcutHandler = (event: KeyboardEvent) => void | boolean;

export interface ShortcutBinding extends ShortcutOptions {
  /** One binding, or alternatives that all do the same thing. */
  keys: string | string[];
  handler: ShortcutHandler;
}

export interface ListedShortcut {
  keys: string[];
  description: string;
  group: string;
}

interface RegistryEntry {
  id: number;
  sequences: string[];
  get: () => ShortcutBinding | undefined;
}

interface ShortcutContextValue {
  platform: Platform;
  register: (sequences: string[], get: () => ShortcutBinding | undefined) => () => void;
  list: () => ListedShortcut[];
  openPalette: () => void;
  openHelp: () => void;
}

const ShortcutContext = React.createContext<ShortcutContextValue | null>(null);

/** How long a started sequence (`g`, then…) waits for its next key. */
const SEQUENCE_TIMEOUT_MS = 1200;

const toArray = (keys: string | string[]) => (Array.isArray(keys) ? keys : [keys]);

function modalOtherThanPaletteOpen(): boolean {
  return Array.from(document.querySelectorAll('[aria-modal="true"]')).some(
    (el) => !el.closest("[data-shortcuts-surface]")
  );
}

export function useShortcutContext(): ShortcutContextValue | null {
  return React.useContext(ShortcutContext);
}

/**
 * Registers several bindings at once. For a component whose set of keys
 * varies (a list with page-supplied row actions), where calling `useShortcut`
 * a varying number of times would break the rules of hooks. Outside a
 * provider it does nothing, so a component using it still renders anywhere.
 */
export function useShortcuts(bindings: ShortcutBinding[]): void {
  const ctx = React.useContext(ShortcutContext);
  const latest = React.useRef(bindings);
  latest.current = bindings;
  // Re-registers only when WHICH keys are bound changes. Handlers and `when`
  // are read from `latest` at press time, so new closures every render cost
  // nothing.
  const signature = bindings
    .map((b) => `${toArray(b.keys).join("|")}:${b.enabled === false ? 0 : 1}`)
    .join(",");

  React.useEffect(() => {
    if (!ctx) return;
    const offs = latest.current.map((binding, index) =>
      binding.enabled === false
        ? null
        : ctx.register(toArray(binding.keys).map(canonicalSequence), () => latest.current[index])
    );
    return () => offs.forEach((off) => off?.());
    // `signature` stands for the bindings' keys; see above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, signature]);
}

export function useShortcut(
  keys: string | string[],
  handler: ShortcutHandler,
  options: ShortcutOptions = {}
): void {
  useShortcuts([{ ...options, keys, handler }]);
}

export function ShortcutProvider({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  const pathname = usePathname() ?? "";
  // Starts as "other" so the server render and first paint agree; nothing
  // that shows a keycap renders before the session check anyway.
  const [platform, setPlatform] = React.useState<Platform>("other");
  React.useEffect(() => setPlatform(detectPlatform()), []);

  const entries = React.useRef(new Map<number, RegistryEntry>());
  const nextId = React.useRef(0);
  const register = React.useCallback(
    (sequences: string[], get: () => ShortcutBinding | undefined) => {
      const id = ++nextId.current;
      entries.current.set(id, { id, sequences, get });
      return () => {
        entries.current.delete(id);
      };
    },
    []
  );

  const list = React.useCallback((): ListedShortcut[] => {
    const seen = new Set<string>();
    const out: ListedShortcut[] = [];
    for (const entry of Array.from(entries.current.values()).sort((a, b) => a.id - b.id)) {
      const binding = entry.get();
      if (!binding?.description || binding.enabled === false) continue;
      const group = binding.group ?? "General";
      const key = `${group}|${entry.sequences.join(",")}|${binding.description}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ keys: toArray(binding.keys), description: binding.description, group });
    }
    return out;
  }, []);

  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);
  const openPalette = React.useCallback(() => {
    setHelpOpen(false);
    setPaletteOpen(true);
  }, []);
  const openHelp = React.useCallback(() => {
    setPaletteOpen(false);
    setHelpOpen(true);
  }, []);
  const togglePalette = React.useCallback(() => setPaletteOpen((open) => !open), []);

  // ── the listener ─────────────────────────────────────────────────────────
  const buffer = React.useRef<string[]>([]);
  const bufferTimer = React.useRef<ReturnType<typeof setTimeout>>();
  const [waitingOn, setWaitingOn] = React.useState<string[]>([]);

  React.useEffect(() => {
    const setBuffer = (next: string[]) => {
      clearTimeout(bufferTimer.current);
      if (next.join(" ") !== buffer.current.join(" ")) setWaitingOn(next);
      buffer.current = next;
      if (next.length > 0) {
        bufferTimer.current = setTimeout(() => {
          buffer.current = [];
          setWaitingOn([]);
        }, SEQUENCE_TIMEOUT_MS);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
      const token = tokenFromEvent(e, detectPlatform());
      if (!token) return;
      const typing = isEditableElement(e.target instanceof Element ? e.target : null);
      const dialog = modalOtherThanPaletteOpen();

      const live: { entry: RegistryEntry; binding: ShortcutBinding }[] = [];
      for (const entry of entries.current.values()) {
        const binding = entry.get();
        if (!binding || binding.enabled === false) continue;
        if (typing && !binding.allowInInputs) continue;
        if (dialog && !binding.allowInDialogs) continue;
        if (e.repeat && !binding.allowRepeat) continue;
        if (binding.when && !binding.when()) continue;
        live.push({ entry, binding });
      }

      const sequences = Array.from(new Set(live.flatMap((l) => l.entry.sequences)));
      const { run, buffer: next } = resolveKeyPress(sequences, buffer.current, token);
      setBuffer(next);
      if (!run) return;

      const candidates = live
        .filter((l) => l.entry.sequences.includes(run))
        .sort(
          (a, b) => (b.binding.priority ?? 0) - (a.binding.priority ?? 0) || b.entry.id - a.entry.id
        );
      for (const { binding } of candidates) {
        if (binding.handler(e) !== false) {
          e.preventDefault();
          return;
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearTimeout(bufferTimer.current);
    };
  }, []);

  // ── per route ────────────────────────────────────────────────────────────
  React.useEffect(() => {
    recordRecentPage(pathname);
    return flushPendingReveal(pathname);
  }, [pathname]);

  const value = React.useMemo<ShortcutContextValue>(
    () => ({ platform, register, list, openPalette, openHelp }),
    [platform, register, list, openPalette, openHelp]
  );

  return (
    <ShortcutContext.Provider value={value}>
      {children}
      <GlobalShortcuts onTogglePalette={togglePalette} onOpenHelp={openHelp} />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenHelp={openHelp}
        platform={platform}
      />
      <ShortcutHelp
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        list={list}
        platform={platform}
      />
      {waitingOn.length > 0 ? (
        // Feedback that the first key of a sequence landed, so "g" followed by
        // a pause does not feel like nothing happened. Decorative: the
        // navigation it leads to is announced by the new page.
        <div
          aria-hidden
          className="pointer-events-none fixed bottom-18 left-18 z-[60] flex items-center gap-8 rounded-pill border-panel border-ink bg-bg px-14 py-6 font-sans text-caption text-dim-2"
        >
          <Keycaps keys={waitingOn.join(" ")} platform={platform} decorative />
          {t("shortcuts.then_dots")}
        </div>
      ) : null}
    </ShortcutContext.Provider>
  );
}

/** The shell's own keys. Priority -1: anything a page registers for the same key wins. */
function GlobalShortcuts({
  onTogglePalette,
  onOpenHelp,
}: {
  onTogglePalette: () => void;
  onOpenHelp: () => void;
}) {
  const appNavigate = useAppNavigate();
  const { t } = useT();
  const { user } = useAuth();
  const general = t("shortcuts.group.general");
  useShortcuts([
    {
      keys: "mod+k",
      handler: onTogglePalette,
      description: t("shortcuts.open_palette"),
      group: general,
      allowInInputs: true,
      priority: -1,
    },
    { keys: "?", handler: onOpenHelp, description: t("shortcuts.show"), group: general, priority: -1 },
    { keys: "u", handler: () => pressLatestUndo() || false, description: t("shortcuts.undo"), group: general, priority: -1 },
    { keys: "/", handler: focusPageSearch, description: t("shortcuts.search_page"), group: general, priority: -1 },
    ...routesFor(user?.role ?? "doctor").map<ShortcutBinding>((route) => ({
      keys: `g ${route.key}`,
      handler: () => appNavigate(route.href),
      description: t(route.labelKey),
      group: t("shortcuts.group.goto"),
      priority: -1,
    })),
  ]);
  return null;
}

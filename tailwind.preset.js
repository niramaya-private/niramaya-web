/* Tailwind preset for the Niramaya app: wires the tokens in src/app/tokens.css into theme.extend. No hex here. */

/**
 * Tailwind preset
 *
 * Usage in tailwind.config.ts:
 *
 *   import type { Config } from 'tailwindcss';
 *   import sorted from './design/brand-kit/tailwind.preset.js';
 *
 *   export default {
 *     presets: [sorted],
 *     content: ['./app/**\/*.{ts,tsx}', './components/**\/*.{ts,tsx}'],
 *   } satisfies Config;
 *
 * Then import tokens.css once in app/layout.tsx (before globals.css) so the
 * custom properties exist. The preset references those properties rather
 * than inlining hex, which means a token change propagates without a build.
 */

const plugin = require("tailwindcss/plugin");

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"], // Niramaya is light-first. No dark theme is defined in v1.
  theme: {
    /* SPACING · one 4px scale. The class number IS the pixel value: p-16 is 16px, gap-24 is 24px. Nothing else
       exists, so p-18, gap-10 or pr-30 produce no CSS at all (no silent 112px surprise from the stock scale).
       Hairline nudges: px (1) and 2. Named steps are for layout, never for fine tuning:
         gutter  page side padding            panel  panel inner padding
         dock    right-hand lane (72px) kept clear for the floating agent button, so it never sits over content
         chip / track / rail  fixed component sizes */
    spacing: {
      0: "0px", px: "1px", 2: "2px", 4: "4px", 8: "8px", 12: "12px", 16: "16px", 20: "20px", 24: "24px", 28: "28px",
      32: "32px", 36: "36px", 40: "40px", 44: "44px", 48: "48px", 56: "56px", 64: "64px", 72: "72px", 80: "80px",
      96: "96px", 128: "128px",
      gutter: "40px",
      panel: "24px",
      dock: "72px",
      chip: "32px", // the avatar and icon button diameter
      track: "16px", // a bar track
      rail: "232px", // the sidebar
      agent: "420px", // the floating agent panel
      card: "288px", // a roster card
    },
    /* RADIUS · xs 4 chips inside text, sm 8 small blocks, md 12 inputs inside panels, lg 16 inner cards and bubbles,
       panel 24 every container, pill for everything you press. */
    borderRadius: {
      none: "0px", xs: "4px", sm: "8px", md: "12px", lg: "16px", panel: "24px", pill: "999px", full: "9999px",
    },
    /* ELEVATION · panels have none, depth is surface plus a hairline. Only layers that float over the page (menus,
       the palette, dialogs, the agent panel, toasts) get the one overlay shadow. */
    boxShadow: { none: "none", overlay: "var(--shadow-overlay)" },
    /* WIDTHS · page-reading 1280 and page-dash 1520 are the PageShell widths including its 40px gutters, so the content is
       1200 for list and form pages and 1440 for dashboards; the -dock variants add the 72px agent lane on the right. prose is a paragraph, form a form column, narrow a dialog body. */
    maxWidth: {
      none: "none", full: "100%", min: "min-content", max: "max-content", fit: "fit-content", screen: "100vw",
      prose: "64ch", narrow: "420px", form: "560px", "page-reading": "1280px", "page-dash": "1520px", "page-reading-dock": "1352px", "page-dash-dock": "1592px",
    },
    extend: {
      colors: {
        bg: "var(--bg)",
        ink: "var(--ink)",
        rule: "var(--rule)",
        "ink-wash": "var(--ink-wash)",
        "hero-field": "var(--hero-field)",
        pine: { DEFAULT: "var(--pine)", 2: "var(--pine-2)" },
        mint: { DEFAULT: "var(--mint)", soft: "var(--mint-soft)" },
        surface: "var(--surface)",
        line: "var(--line)",
        rail: "var(--rail)",
        "rail-ink": "var(--rail-ink)",
        "rail-dim": "var(--rail-dim)",
        "rail-wash": "var(--rail-wash)",
        "rail-pill": "var(--rail-pill)",
        "rail-pill-ink": "var(--rail-pill-ink)",
        /** 4.37:1, mono micro-labels ONLY. text-dim on a sentence is a bug. */
        dim: "var(--dim)",
        /** 5.71:1, required for readable secondary prose. */
        "dim-2": "var(--dim-2)",
        focus: "var(--focus)",
        alert: "var(--alert)",
        /** Card utilisation at 50 percent and over; text-safe, but prose stays in ink. */
        caution: "var(--caution)",
        /** A card in credit. */
        credit: "var(--credit)",
        /** Text on a bucket fill: near-black in both themes. */
        "on-bucket": "var(--on-bucket)",
        bucket: {
          fixed: "var(--bucket-fixed)",
          invest: "var(--bucket-invest)",
          savings: "var(--bucket-savings)",
          guiltfree: "var(--bucket-guiltfree)",
        },

        // ── shadcn/ui bridge ────────────────────────────────────────────
        // shadcn components read these names. Mapping them to Niramaya tokens
        // is what stops `npx shadcn add button` from looking like default
        // shadcn. Pair with the CSS variable block in README.md.
        background: "var(--bg)",
        foreground: "var(--ink)",
        border: "var(--ink)",
        input: "var(--ink)",
        ring: "var(--focus)",
        primary: { DEFAULT: "var(--ink)", foreground: "var(--bg)" },
        secondary: { DEFAULT: "transparent", foreground: "var(--ink)" },
        muted: { DEFAULT: "var(--ink-wash)", foreground: "var(--dim-2)" },
        accent: { DEFAULT: "var(--ink-wash)", foreground: "var(--ink)" },
        destructive: { DEFAULT: "var(--alert)", foreground: "var(--bg)" },
        card: { DEFAULT: "var(--surface)", foreground: "var(--ink)" },
        popover: { DEFAULT: "var(--bg)", foreground: "var(--ink)" },
      },

      fontFamily: {
        disp: ["var(--disp)"],
        serif: ["var(--serif)"],
        sans: ["var(--ui)"],
        num: ["var(--num)"],
      },

      /* TYPE SCALE · thirteen steps, nothing under 12px. Name -> size:
         xs 12 plain · micro 12 caps · label 12 caps · caption 13 · body-s 14 · body 15 · input 16 · h4 20 · h3 24 ·
         h2 28 · h1 40 · figure-2 52 · figure-1 108 · wordmark 180. */
      fontSize: {
        xs: ["var(--type-xs)", { lineHeight: "1.35" }],
        micro: ["var(--type-micro)", { lineHeight: "1.25", letterSpacing: "0.08em" }],
        label: ["var(--type-label)", { lineHeight: "1.25", letterSpacing: "0.1em" }],
        meta: ["var(--type-meta)", { lineHeight: "1.25", letterSpacing: "0.1em" }],
        caption: ["var(--type-caption)", { lineHeight: "1.45" }],
        "body-s": ["var(--type-body-s)", { lineHeight: "1.4" }],
        body: ["var(--type-body)", { lineHeight: "1.55" }],
        input: ["var(--type-input)", { lineHeight: "1.4" }],
        h4: ["var(--type-h4)", { lineHeight: "1.2", letterSpacing: "-0.015em", fontWeight: "600" }],
        h3: ["var(--type-h3)", { lineHeight: "1.15", letterSpacing: "-0.02em", fontWeight: "600" }],
        h2: ["var(--type-h2)", { lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: "500" }],
        h1: ["var(--type-h1)", { lineHeight: "1.05", letterSpacing: "-0.025em", fontWeight: "500" }],
        "figure-2": ["var(--type-figure-2)", { lineHeight: "1", letterSpacing: "-0.02em", fontWeight: "500" }],
        "figure-1": ["var(--type-figure-1)", { lineHeight: "0.95", letterSpacing: "-0.02em", fontWeight: "500" }],
        wordmark: ["var(--type-wordmark)", { lineHeight: "0.9", letterSpacing: "-0.03em", fontWeight: "500" }],
      },

      letterSpacing: {
        disp: "-0.02em",
        num: "-0.02em",
        label: "0.1em",
        micro: "0.08em",
      },

      borderWidth: {
        hair: "1px",
        panel: "1px", // was 1.5px ink; containers are hairlines now (see .border-panel.border-ink in globals.css)
        tether: "1.6px",
        icon: "2px",
        focus: "2.5px",
        display: "4px",
        core: "4.5px",
      },

      transitionTimingFunction: {
        out: "cubic-bezier(.23, 1, .32, 1)",
        "in-out": "cubic-bezier(.77, 0, .175, 1)",
        drawer: "cubic-bezier(.32, .72, 0, 1)",
      },

      transitionDuration: {
        press: "110ms",
        hover: "150ms",
        tooltip: "160ms",
        dropdown: "200ms",
        drawer: "320ms",
        modal: "400ms",
      },

      gridTemplateColumns: {
        // The row: chip · content · amount. The single most repeated
        // layout in the product.
        row: "32px 1fr auto",
        // The tether gutter variant: an empty 22px column on manual rows.
        //
        // The chip track is 44px, not 30px: the 30px chip PLUS its 14px
        // gutter. It has to be baked into the track because this row runs at
        // column-gap 0, the tether must sit tight against the chip it leads
        // into, so the row cannot simply use gap-x-14 like the plain row does.
        //
        // And a margin on the chip does NOT work: margin on a grid item shifts
        // that item inside its own track and never pushes the next one, so
        // `mr-14` on a 30px chip in a 30px track moved nothing and every name
        // in the ledger sat flush against its chip. Shipped and only caught by
        // looking at it.
        "row-tether": "24px 48px 1fr auto",
      },

      keyframes: {
        "chip-pulse": { "0%,100%": { opacity: ".34" }, "50%": { opacity: ".72" } },
      },
      animation: {
        // The chip-rhythm skeleton: the loading state has the same silhouette
        // as the loaded state, so nothing reflows when data lands.
        "chip-pulse": "chip-pulse 1150ms cubic-bezier(.77,0,.175,1) infinite",
      },
    },
  },

  plugins: [
    plugin(function ({ addUtilities, addComponents, addBase }) {
      addBase({
        // Focus is visible on everything, always, and offset outward so it
        // lands on cream. --focus on --ink measures 1.37:1: an inset ring on
        // the primary CTA would be invisible.
        "*:focus-visible": {
          outline: "2.5px solid var(--focus)",
          outlineOffset: "3px",
        },
        "::selection": { background: "var(--mint-soft)", color: "var(--ink)" },
      });

      addComponents({
        /**
         * .stamp: the one permitted shadow in the system.
         * LOCKED press rule: translateY exactly the shadow offset, shadow
         * collapsed to zero, BOTH transitioned over one duration and one
         * curve. Never scale(): the shadow repaint and a composited scale
         * run on different pipelines and a 1.5px hard border glitches.
         */
        ".stamp": {
          boxShadow: "none",
          transition: "transform 110ms cubic-bezier(.23,1,.32,1), background-color 150ms",
        },
        ".stamp:active:not([disabled]):not([data-disabled])": {
          transform: "translateY(1px)",
        },
        "@media (prefers-reduced-motion: reduce)": {
          ".stamp": { transitionDuration: "1ms" },
          ".stamp:active:not([disabled])": { transform: "none" },
        },
      });

      addUtilities({
        // Every figure. Without tabular-nums an amount column jitters
        // as digits change and the ledger stops being scannable.
        ".money": {
          fontFamily: "var(--num)",
          fontWeight: "500",
          fontVariantNumeric: "tabular-nums",
          letterSpacing: "-0.02em",
        },
      });
    }),
  ],
};

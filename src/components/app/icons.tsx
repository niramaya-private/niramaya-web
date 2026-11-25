import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Icons
 *
 * Every glyph is authored on a 24x24 grid at a 2px stroke, which lands at ~1.42px once drawn at 17px: the weight
 * the system is tuned to. They are inline paths rather than a `<use href>` sprite so the viewBox is baked in and
 * no call site can forget it (a sprite symbol without a viewBox draws at native size and clips to the corner).
 */

const PATHS = {
  // ── navigation ───────────────────────────────────────────────────────────
  desk: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </>
  ),
  patients: (
    <>
      <circle cx="9" cy="8" r="3.4" />
      <path d="M2.8 19.6c.4-3.4 3-5.4 6.2-5.4s5.8 2 6.2 5.4" />
      <path d="M15.6 4.8a3.2 3.2 0 0 1 0 6.4" />
      <path d="M17.4 14.6c2.2.6 3.5 2.3 3.8 5" />
    </>
  ),
  consults: (
    <>
      <path d="M6.4 3.8h8l3.6 3.6v12.8H6.4z" />
      <path d="M14.2 3.8v3.8H18" />
      <path d="M9.2 12h5.6M9.2 15.4h5.6" />
    </>
  ),
  assistant: (
    <>
      <path d="M5.6 4.4h12.8v11.2H11l-4.2 4v-4H5.6z" />
      <path d="M9 8.6h6M9 11.8h4" />
    </>
  ),
  admin: (
    <>
      <path d="M12 3.6 19.6 6.4v5.6c0 4.4-3 7.2-7.6 8.4-4.6-1.2-7.6-4-7.6-8.4V6.4z" />
      <path d="M9 12l2.2 2.2L15.4 10" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17 7h3" />
      <circle cx="15" cy="7" r="2" />
      <path d="M4 17h3M11 17h9" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  bell: (
    <>
      <path d="M6.2 16.6V11a5.8 5.8 0 0 1 11.6 0v5.6l1.6 1.6H4.6z" />
      <path d="M10 20.6a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  // ── clinical ─────────────────────────────────────────────────────────────
  qr: (
    <>
      <path d="M4 8.2V5.6A1.6 1.6 0 0 1 5.6 4h2.6M15.8 4h2.6A1.6 1.6 0 0 1 20 5.6v2.6M20 15.8v2.6a1.6 1.6 0 0 1-1.6 1.6h-2.6M8.2 20H5.6A1.6 1.6 0 0 1 4 18.4v-2.6" />
      <path d="M8.4 8.4h2.4v2.4H8.4zM13.2 8.4h2.4v2.4h-2.4zM8.4 13.2h2.4v2.4H8.4zM13.2 13.2h2.4v2.4h-2.4z" />
    </>
  ),
  pill: (
    <>
      <path d="M8.2 15.8 15.8 8.2a3.2 3.2 0 0 0-4.5-4.5L3.7 11.3a3.2 3.2 0 0 0 4.5 4.5z" transform="translate(4.2 4.2)" />
      <path d="m10.4 10.4 3.2 3.2" />
    </>
  ),
  flask: (
    <>
      <path d="M9.4 4h5.2M10.4 4v5.6L5.2 18.2a1.6 1.6 0 0 0 1.4 2.4h10.8a1.6 1.6 0 0 0 1.4-2.4l-5.2-8.6V4" />
      <path d="M8.2 14.6h7.6" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.6" width="16" height="14.4" rx="2.4" />
      <path d="M4 10.2h16M8.4 3.6v3.6M15.6 3.6v3.6" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3.6" width="6" height="11" rx="3" />
      <path d="M5.8 11.4a6.2 6.2 0 0 0 12.4 0M12 17.6v2.8" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.4V12l3 2" />
    </>
  ),
  // The three states a machine-made value can be in. Unknown is a dash, never a tick.
  unknown: <path d="M6.4 12h11.2" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 11v5M12 7.8v.4" />
    </>
  ),
  alert: (
    <>
      <path d="M12 7.2v6" />
      <path d="M12 16.6v.2" />
      <path d="M10.4 4.6 3.6 17a1.6 1.6 0 0 0 1.4 2.4h14a1.6 1.6 0 0 0 1.4-2.4L13.6 4.6a1.8 1.8 0 0 0-3.2 0z" />
    </>
  ),
  // ── generic ──────────────────────────────────────────────────────────────
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />,
  plus: <path d="M12 5.2v13.6M5.2 12h13.6" />,
  check: <path d="M4.8 12.6 9.6 17.4 19.2 6.8" />,
  chevronDown: <path d="M6 9.5 12 15.5 18 9.5" />,
  chevronLeft: <path d="M14.5 6 8.5 12l6 6" />,
  chevronRight: <path d="M9.5 6 15.5 12 9.5 18" />,
  arrowRight: <path d="M5 12h14M13.4 6.4 19 12l-5.6 5.6" />,
  search: (
    <>
      <circle cx="10.6" cy="10.6" r="5.8" />
      <path d="m15 15 4.8 4.8" />
    </>
  ),
  trash: (
    <>
      <path d="M4.6 7h14.8" />
      <path d="M9.4 7V4.8h5.2V7" />
      <path d="M6.6 7l.8 12.2h9.2L17.4 7" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V5" />
      <path d="M7.6 9.2 12 4.8l4.4 4.4" />
      <path d="M4.8 15.6v3.2h14.4v-3.2" />
    </>
  ),
  download: (
    <>
      <path d="M12 4.8V16" />
      <path d="M7.6 11.8 12 16.2l4.4-4.4" />
      <path d="M4.8 15.6v3.2h14.4v-3.2" />
    </>
  ),
  logout: (
    <>
      <path d="M15.4 7.6V5.4a1 1 0 0 0-1-1H5.6a1 1 0 0 0-1 1v13.2a1 1 0 0 0 1 1h8.8a1 1 0 0 0 1-1v-2.2" />
      <path d="M9.8 12h9.6" />
      <path d="M16.4 9 19.4 12l-3 3" />
    </>
  ),
} as const;

export type IconName = keyof typeof PATHS;

export interface IconProps extends Omit<React.SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  /** Pixel size. Defaults to the chip's 17px. */
  size?: number;
  /** Give it a label only when the icon is the sole carrier of meaning. */
  title?: string;
}

export function Icon({ name, size = 17, title, className, ...props }: IconProps) {
  return (
    <svg
      // viewBox is not optional and cannot be overridden from a call site.
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={cn("block flex-none", className)}
      {...props}
    >
      {title ? <title>{title}</title> : null}
      {PATHS[name]}
    </svg>
  );
}

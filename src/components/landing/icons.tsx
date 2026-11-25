import type { LaneId } from "./data";
import { laneVar } from "./data";

export const LANE_GLYPHS: Record<LaneId, JSX.Element> = {
  // A speech bubble: what the patient says.
  complaint: (
    <>
      <path d="M5 5.4h14a1.4 1.4 0 0 1 1.4 1.4v8.4a1.4 1.4 0 0 1-1.4 1.4h-7.2L7.6 20v-3.4H5a1.4 1.4 0 0 1-1.4-1.4V6.8A1.4 1.4 0 0 1 5 5.4z" />
      <path d="M8.2 9.8h7.6M8.2 12.6h4.6" />
    </>
  ),
  // A shield: allergies and risks.
  risks: (
    <>
      <path d="M12 3.4 19.4 6.2v5.4c0 4.4-3 7.1-7.4 8.4-4.4-1.3-7.4-4-7.4-8.4V6.2z" />
      <path d="M12 8.4v4.4M12 15.6v.2" />
    </>
  ),
  // A capsule: medicines.
  medicines: (
    <>
      <rect x="3.4" y="8.2" width="17.2" height="7.6" rx="3.8" transform="rotate(-35 12 12)" />
      <path d="m9.4 14.6 5.2-5.2" />
    </>
  ),
  // A calendar: follow up.
  followup: (
    <>
      <rect x="4" y="5.6" width="16" height="14.4" rx="2.4" />
      <path d="M4 10.2h16M8.4 3.6v3.6M15.6 3.6v3.6" />
      <path d="m9.2 14.6 2 2 3.8-3.8" />
    </>
  ),
};

export function LaneGlyph({
  id,
  className,
  style,
  stroke = "var(--ink)",
  strokeWidth = 2,
}: {
  id: LaneId;
  className?: string;
  style?: React.CSSProperties;
  stroke?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={style}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {LANE_GLYPHS[id]}
    </svg>
  );
}

/** A filled circle in the lane's colour with its glyph inside: the 30px chip. */
export function LaneChip({ id, size = 30 }: { id: LaneId; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-pill border-panel border-ink"
      style={{ width: size, height: size, background: laneVar(id) }}
    >
      <LaneGlyph id={id} strokeWidth={2} style={{ width: size * 0.56, height: size * 0.56 }} />
    </span>
  );
}

/** The big hero chip: a disc with a 4px ring. The closing section's four discs converge on the wordmark. */
export function LaneDisc({ id, size, className, style }: { id: LaneId; size: string; className?: string; style?: React.CSSProperties }) {
  return (
    <div
      aria-hidden="true"
      className={`grid place-items-center rounded-pill border-core border-ink ${className ?? ""}`}
      style={{ width: size, height: size, background: laneVar(id), ...style }}
    >
      <LaneGlyph id={id} strokeWidth={1.4} style={{ width: "44%", height: "44%" }} />
    </div>
  );
}

/** The dotted connector: 1.6px, dash 4 6, round caps. A mark for "a rule found this, nobody guessed". */
export function Tether({ className, stroke = "var(--ink)", style }: { className?: string; stroke?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 1000 24" preserveAspectRatio="none" aria-hidden="true" focusable="false" className={className} style={style} fill="none">
      <path d="M0 12 H1000" stroke={stroke} strokeWidth="1.6" strokeDasharray="4 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

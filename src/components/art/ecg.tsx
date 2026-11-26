/** A heartbeat trace. `animate` draws it with the nl-ecg keyframes (stills under reduced motion). */
export function Ecg({ className, animate = true, stroke = "currentColor" }: { className?: string; animate?: boolean; stroke?: string }) {
  return (
    <svg className={`${animate ? "nl-ecg " : ""}${className ?? ""}`} viewBox="0 0 260 60" fill="none" aria-hidden preserveAspectRatio="none">
      <path d="M0 32h54l8-8 8 8h14l7 22 10-48 9 36 6-10h22l6-8 6 8h110" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

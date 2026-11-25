import { cn } from "@/lib/utils";

/** The four palette dots set as a cross: the mark. Drawn, never an image, so it follows the ground it sits on. */
export function Mark({ size = 16, className }: { size?: number; className?: string }) {
  const dot = size * 0.4;
  const pos = (x: number, y: number, fill: string) => (
    <span
      aria-hidden
      className="absolute block rounded-pill"
      style={{ width: dot, height: dot, left: x * (size - dot), top: y * (size - dot), background: fill }}
    />
  );
  return (
    <span aria-hidden className={cn("relative inline-block flex-none", className)} style={{ width: size, height: size }}>
      {pos(0.5, 0, "var(--bucket-guiltfree)")}
      {pos(1, 0.5, "var(--bucket-savings)")}
      {pos(0.5, 1, "var(--bucket-invest)")}
      {pos(0, 0.5, "var(--bucket-fixed)")}
    </span>
  );
}

/** The mark and the name, in the display face. */
export function Wordmark({ className, markSize = 18 }: { className?: string; markSize?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-8 font-disp text-h3 leading-none tracking-disp", className)}>
      <Mark size={markSize} />
      Niramaya
    </span>
  );
}

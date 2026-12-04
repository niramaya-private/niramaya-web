/** A tiny flat 14 day line. Out-of-range readings are not coloured here: the tile says High or Low in words. */
export function Spark({ values, width = 64, height = 22, className }: { values: number[]; width?: number; height?: number; className?: string }) {
  if (values.length < 2) return <span aria-hidden style={{ width, height }} className={className} />;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1, pad = 2;
  const pts = values.map((v, i) => [pad + (i / (values.length - 1)) * (width - 2 * pad), height - pad - ((v - min) / span) * (height - 2 * pad)] as const);
  const last = pts[pts.length - 1];
  return (
    <svg aria-hidden width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className}>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--pine-2)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="2.4" fill="var(--pine-2)" />
    </svg>
  );
}

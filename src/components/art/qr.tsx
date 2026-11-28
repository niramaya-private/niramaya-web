/** A decorative QR glyph (not a real code). The grid is fixed so server and client render the same markup. */
const CELLS = "1110111001011101110100101010010111011101101110010101110011001010111010110101110010101011101001011101";
export function QrGlyph({ size = 96, className }: { size?: number; className?: string }) {
  const n = 10;
  const cell = size / (n + 2);
  const rects: React.ReactNode[] = [];
  for (let i = 0; i < n * n; i++) {
    if (CELLS[i] === "1") rects.push(<rect key={i} x={(1 + (i % n)) * cell} y={(1 + Math.floor(i / n)) * cell} width={cell} height={cell} rx={cell * 0.18} />);
  }
  const eye = (x: number, y: number) => (
    <g key={`${x}${y}`}>
      <rect x={x} y={y} width={cell * 3.2} height={cell * 3.2} rx={cell * 0.6} fill="none" stroke="currentColor" strokeWidth={cell * 0.55} />
      <rect x={x + cell * 0.95} y={y + cell * 0.95} width={cell * 1.3} height={cell * 1.3} rx={cell * 0.3} />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="currentColor" className={className} aria-hidden>
      {rects}
      {eye(0, 0)}
      {eye(size - cell * 3.2, 0)}
      {eye(0, size - cell * 3.2)}
    </svg>
  );
}

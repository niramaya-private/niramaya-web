/** The Niramaya mark: a rounded shield with a cross, used in the nav, footer and login. */
export function Mark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="nl-mark-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#62ebb3" />
          <stop offset="1" stopColor="#1e9c84" />
        </linearGradient>
      </defs>
      <path d="M20 2.5l15 5.5v11c0 8.3-5.9 15.1-15 18.5C10.9 34.1 5 27.3 5 19V8z" fill="url(#nl-mark-g)" />
      <path d="M17 11h6v6h6v6h-6v6h-6v-6h-6v-6h6z" fill="#04211d" />
    </svg>
  );
}

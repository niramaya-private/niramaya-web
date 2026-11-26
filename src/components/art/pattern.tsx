/** Soft decorative background: crosses and pills on a loose grid, plus a grain-free mesh glow. Purely decorative. */
export function PillPattern({ className }: { className?: string }) {
  return (
    <svg className={className} width="100%" height="100%" aria-hidden>
      <defs>
        <pattern id="nl-pills" width="120" height="120" patternUnits="userSpaceOnUse">
          <path d="M16 8h6v8h8v6h-8v8h-6v-8H8v-6h8z" fill="currentColor" opacity=".55" />
          <rect x="66" y="62" width="30" height="12" rx="6" transform="rotate(-35 81 68)" fill="none" stroke="currentColor" strokeWidth="2" opacity=".55" />
          <circle cx="94" cy="20" r="3" fill="currentColor" opacity=".45" />
          <circle cx="30" cy="92" r="3" fill="currentColor" opacity=".45" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#nl-pills)" />
    </svg>
  );
}

export function Mesh({ className }: { className?: string }) {
  return <div className={className} aria-hidden />;
}

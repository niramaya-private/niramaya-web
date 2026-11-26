"use client";

import * as React from "react";

/** Names of the real images that exist in /public/art, read once from /art/manifest.json (no 404 for the ones that do not). */
let manifest: Promise<Set<string>> | undefined;
function available(): Promise<Set<string>> {
  manifest ??= fetch("/art/manifest.json")
    .then((r) => (r.ok ? (r.json() as Promise<string[]>) : []))
    .catch(() => [])
    .then((names) => new Set(names));
  return manifest;
}

/**
 * An image slot. Shows the drawn vector placeholder from /art/placeholders/<name>.svg, and swaps to /art/<name>.webp
 * once the name is listed in /art/manifest.json. The aspect ratio is fixed by the caller so nothing shifts on the swap.
 */
export function Art({ name, alt = "", width, height, className, eager }: { name: string; alt?: string; width: number; height: number; className?: string; eager?: boolean }) {
  const placeholder = `/art/placeholders/${name}.svg`;
  const [src, setSrc] = React.useState(placeholder);
  React.useEffect(() => {
    let live = true;
    available().then((s) => live && s.has(name) && setSrc(`/art/${name}.webp`));
    return () => {
      live = false;
    };
  }, [name]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      onError={() => setSrc(placeholder)}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={width}
      height={height}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={className}
      style={{ aspectRatio: `${width} / ${height}`, objectFit: "cover", display: "block", width: "100%", height: "auto" }}
    />
  );
}

"use client";

import * as React from "react";

/**
 * An image slot. Renders /art/<name>.webp when the file exists, and a drawn vector placeholder from
 * /art/placeholders/<name>.svg when it does not, so the page looks finished before any image is generated.
 * The aspect ratio is fixed by the caller so nothing shifts when the real image replaces the placeholder.
 */
export function Art({ name, alt = "", width, height, className, eager }: { name: string; alt?: string; width: number; height: number; className?: string; eager?: boolean }) {
  const [fallback, setFallback] = React.useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={fallback ? `/art/placeholders/${name}.svg` : `/art/${name}.webp`}
      onError={() => setFallback(true)}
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

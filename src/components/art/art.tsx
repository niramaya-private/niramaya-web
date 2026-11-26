"use client";

import * as React from "react";

import manifest from "../../../public/art/manifest.json";

/**
 * An image slot. Uses /art/<name>.webp when the name is listed in public/art/manifest.json (read at build time, so the
 * server renders the right file with no flash and no failed request), and the drawn placeholder in
 * /art/placeholders/<name>.svg otherwise. The caller fixes width and height so the slot keeps its aspect ratio and
 * nothing shifts while the image loads. Everything below the first screen is lazy; `eager` is for the hero picture,
 * which also asks for high fetch priority. Where to crop is `position` (CSS object-position), tuned per slot so faces
 * and the key object stay in frame.
 */
export function Art({ name, alt = "", width, height, className, eager, position = "50% 50%" }: { name: string; alt?: string; width: number; height: number; className?: string; eager?: boolean; position?: string }) {
  const placeholder = `/art/placeholders/${name}.svg`;
  const [broken, setBroken] = React.useState(false);
  const real = !broken && (manifest as string[]).includes(name);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={real ? `/art/${name}.webp` : placeholder}
      onError={() => setBroken(true)}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={width}
      height={height}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={eager ? "high" : undefined}
      className={className}
      style={{ aspectRatio: `${width} / ${height}`, objectFit: "cover", objectPosition: position, display: "block", width: "100%", height: "auto" }}
    />
  );
}

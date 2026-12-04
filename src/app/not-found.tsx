import type { Metadata } from "next";

import { NotFoundBody } from "@/components/NotFoundBody";

export const metadata: Metadata = { title: "Page not found" };

/** An address that does not exist: a heading, one sentence and a way forward, never a shrug. */
export default function NotFound() {
  return <NotFoundBody />;
}

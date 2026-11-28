import type { Metadata } from "next";

// Exists only to name the tab: the page is a client component and cannot export metadata itself.
export const metadata: Metadata = { title: "Sign in" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

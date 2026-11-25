import type { Metadata } from "next";
import { Bricolage_Grotesque, Noto_Sans_Devanagari, Noto_Sans_Malayalam, Noto_Sans_Tamil } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

import "./globals.css";
import { Providers } from "./providers";

/**
 * The typefaces, self-hosted at build time: no runtime request, no layout shift, display swap.
 * Geist comes from Vercel's own `geist` package. The Noto families carry the Indic scripts Geist does not have.
 */
const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "800"], variable: "--font-display", display: "swap" });
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari", display: "swap" });
const malayalam = Noto_Sans_Malayalam({ subsets: ["malayalam"], variable: "--font-malayalam", display: "swap" });
const tamil = Noto_Sans_Tamil({ subsets: ["tamil"], variable: "--font-tamil", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Niramaya: the clinic desk that keeps you in charge", template: "%s · Niramaya" },
  description: "Doctor dashboard for the clinic. Decision support only. Synthetic data only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${GeistSans.variable} ${GeistMono.variable} ${devanagari.variable} ${malayalam.variable} ${tamil.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

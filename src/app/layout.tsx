import type { Metadata } from "next";
import { Bricolage_Grotesque, Noto_Sans_Devanagari, Noto_Sans_Malayalam, Noto_Sans_Tamil } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

import "./globals.css";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import { serif } from "@/components/landing/fonts";
import { Providers } from "./providers";

/**
 * The typefaces, self-hosted at build time: no runtime request, no layout shift, display swap.
 * Geist comes from Vercel's own `geist` package, the serif (Fraunces) is shared with the landing page. The Noto families carry the Indic scripts Geist does not have.
 */
/** Bricolage is only the landing page's phone mock, which imitates the patient app. */
const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "800"], variable: "--font-display", display: "swap" });
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari", display: "swap" });
const malayalam = Noto_Sans_Malayalam({ subsets: ["malayalam"], variable: "--font-malayalam", display: "swap" });
const tamil = Noto_Sans_Tamil({ subsets: ["tamil"], variable: "--font-tamil", display: "swap" });

const SITE_TITLE = "Niramaya: the clinic desk that keeps you in charge";
const SITE_DESCRIPTION = "Consent-aware records, medication safety and live consults for the clinic.";

export const metadata: Metadata = {
  metadataBase: new URL("https://nirmaya.omrajpal.in"),
  title: { default: SITE_TITLE, template: "%s · Niramaya" },
  description: SITE_DESCRIPTION,
  openGraph: { title: SITE_TITLE, description: SITE_DESCRIPTION, siteName: "Niramaya", type: "website", url: "/" },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // `data-theme` is set on <html> by the boot script before React runs, so the server markup and the client differ
    // on purpose: suppress that one warning.
    <html
      lang="en"
      className={`${display.variable} ${serif.variable} ${GeistSans.variable} ${GeistMono.variable} ${devanagari.variable} ${malayalam.variable} ${tamil.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

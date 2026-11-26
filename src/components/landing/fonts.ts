import { Fraunces } from "next/font/google";

/** The display serif for the landing and login only. The authenticated app keeps its own faces. */
export const serif = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-fraunces", display: "swap" });

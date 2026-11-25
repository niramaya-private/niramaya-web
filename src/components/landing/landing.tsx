/**
 * The public landing page
 *
 * THIS PAGE BREAKS THE PRODUCT'S OWN VISUAL SYSTEM ON PURPOSE. The app is opened every single morning; this page is
 * seen once. Those are different jobs, and they justify different visual languages: full-bleed ink and colour
 * instead of the cream ground, viewport-scale display type, pinned scrubs, a flickering board, a custom cursor.
 *
 * NOT BROKEN, ANYWHERE: the palette (ink, cream and the four token hues, from tokens.css), Bricolage Grotesque
 * 800 for display, Geist for text, Geist Mono for every figure, the dotted tether at 1.6px, the stamp press
 * (translateY exactly the shadow offset, never a scale()), no bounce or elastic easing, no shadow but the stamp.
 *
 * THE THREE GUARANTEES
 *   1. With JavaScript disabled the page is complete and readable. GSAP only ever sets a pre-animation state from
 *      inside an effect; nothing is hidden by CSS waiting to be revealed.
 *   2. Under prefers-reduced-motion everything sits at its final frame: no pins, no flicker, no cursor.
 *   3. Both calls to action reach /login.
 *
 * SECTION SPINE
 *   00 hero        full-bleed ink, a flickering board of real consult lines, the word Draft
 *   01 the sort    pinned scrub: twelve spoken lines flung into four lanes
 *   02 the visit   one bar of speech split into four sections, drawn to scale
 *   03 the payoff  full-bleed pink, the count of lines that stay Draft
 *   04 the rules   ink, entered through a diagonal: findings with sources, and Not checked
 *   05 what it does big-list hover, six rows
 *   06 the door    ink, discs converge on the wordmark, magnetic call to action
 *
 * Composition only lives in this file. Every section is its own client component so that this one stays a server
 * component and the markup ships in the HTML.
 */

import { Cursor } from "./cursor";
import { Hero } from "./hero";
import { SortStage } from "./sort-stage";
import { LaneRail } from "./lane-rail";
import { DraftPayoff } from "./draft-payoff";
import { Rules } from "./rules";
import { Capabilities } from "./capabilities";
import { Close } from "./close";
import { RefreshOnFonts } from "./refresh";

export function Landing() {
  return (
    // No overflow container here on purpose: every section clips its own
    // bleed, and an overflow ancestor above a ScrollTrigger pin is a classic
    // way to break pinning.
    <main className="w-full bg-bg">
      <Cursor />
      <RefreshOnFonts />
      <Hero />
      <SortStage />
      <LaneRail />
      <DraftPayoff />
      <Rules />
      <Capabilities />
      <Close />
    </main>
  );
}

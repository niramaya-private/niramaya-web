/**
 * The public landing page. A server component: the markup ships in the HTML, GSAP layers motion on top once the
 * client sections hydrate. Look and tokens are scoped to `.nl` (site.css, landing.css), the app is untouched.
 *
 * Rhythm, after the AirOps study: floating pill nav, one big dark rounded hero with the product picture, a calm
 * paper section that proves things, then alternating copy and product mock-ups, a dark band for the safety check,
 * and a dark closing block with a giant wordmark. Pins run only on wide screens and never under reduced motion.
 */
import "./site.css";
import "./landing.css";
import { serif } from "./fonts";
import { Nav } from "./nav";
import { Hero } from "./hero";
import { Trust } from "./trust";
import { Flow } from "./flow";
import { Safety } from "./safety";
import { Assistant } from "./assistant";
import { Patients } from "./patients";
import { Privacy } from "./privacy";
import { Closing } from "./closing";
import { Refresh } from "./refresh";

export function Landing() {
  return (
    <div className={`nl ${serif.variable}`}>
      <Refresh />
      <Nav />
      <main>
        <Hero />
        <Trust />
        <Flow />
        <Safety />
        <Assistant />
        <Patients />
        <Privacy />
      </main>
      <Closing />
    </div>
  );
}

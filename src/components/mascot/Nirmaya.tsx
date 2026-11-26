"use client";

import { useEffect, useRef } from "react";

/**
 * Nirmaya, the assistant's mascot, drawn on a canvas.
 *
 * A line for line port of the iOS mascot (NirmayaMascotEngine.swift and NirmayaMascotView.swift): same body,
 * ring, eyes, expressions, springs, blinks, quirks, gaze and easing, so a state looks and moves the same on the
 * web and on the phone. Only two things differ on purpose: the web is flat 2D (a solid body colour instead of the
 * gradient, no soft puffs, no glow) and there is no blush or mic badge.
 *
 * States: idle, listening, thinking (working is the same), speaking, concerned (iOS "needs you": bubble and ping),
 * error, done (iOS "sent": happy hop, ring flip and sparkles once) and sleeping (iOS idle after 14 s, forced).
 * Decorative: the surrounding text carries the meaning. Under reduced motion it draws a still pose four times a second.
 *
 * Layout: the component is a `size` square, the body sits in its centre and the canvas is twice as large and
 * overflows the square on every side, so the ring (which swells to 1.8 body radii, and 2.6 while it pings) is
 * never cut off. Parents must not clip it with overflow hidden.
 */
export type NirmayaState =
  | "idle" | "listening" | "thinking" | "working" | "speaking"
  | "concerned" | "done" | "sleeping" | "error";

type Mascot = "idle" | "listening" | "thinking" | "speaking" | "needsYou" | "error";
type Expr = "neutral" | "attentive" | "happy" | "excited" | "surprised" | "curious" | "confused" | "sad" | "wink" | "sleepy";
type Quirk = "glance" | "curious" | "happy" | "hop" | "spin" | "stretch" | "wink" | "gaze";

// ---------------------------------------------------------------- helpers

const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const chance = (p: number) => Math.random() < p;
const smoothstep = (x: number) => { const c = clamp(x, 0, 1); return c * c * (3 - 2 * c); };
const easeTo = (v: number, to: number, tau: number, dt: number) => v + (to - v) * (1 - Math.exp(-dt / tau));
const rad = (deg: number) => (deg * Math.PI) / 180;

class Spring {
  value: number; target: number; velocity = 0;
  constructor(value = 0, public stiffness = 140, public damping = 15) { this.value = value; this.target = value; }
  step(dt: number) { this.velocity += (this.stiffness * (this.target - this.value) - this.damping * this.velocity) * dt; this.value += this.velocity * dt; return this.value; }
  kick(a: number) { this.velocity += a; }
  settle() { this.value = this.target; this.velocity = 0; }
}

// ---------------------------------------------------------------- quirks

const QUIRK_LENGTH: Record<Quirk, number> = { glance: 1.2, curious: 1.9, happy: 1.4, hop: 0.7, spin: 1.5, stretch: 1.7, wink: 0.8, gaze: 1.8 };
const QUIRK_FACE: Partial<Record<Quirk, Expr>> = { curious: "curious", happy: "happy", spin: "excited", stretch: "sleepy", wink: "wink", gaze: "attentive" };
const QUIRK_WEIGHT: Record<Quirk, number> = { glance: 3, curious: 2, gaze: 2, happy: 1.5, hop: 1.5, spin: 1, stretch: 0.8, wink: 0.7 };
const QUIRK_SUBTLE = new Set<Quirk>(["glance", "curious", "gaze"]);

function pickQuirk(subtleOnly: boolean): Quirk {
  const pool = (Object.keys(QUIRK_LENGTH) as Quirk[]).filter((q) => !subtleOnly || QUIRK_SUBTLE.has(q));
  let r = rnd(0, pool.reduce((s, q) => s + QUIRK_WEIGHT[q], 0));
  for (const q of pool) { r -= QUIRK_WEIGHT[q]; if (r < 0) return q; }
  return pool[pool.length - 1];
}

function quirkGaze(q: Quirk, p: number, side: number): [number, number] | null {
  switch (q) {
    case "glance": return p < 0.55 ? [0.9 * side, -0.15] : [0, 0];
    case "curious": return [0.55 * side, -0.6];
    case "gaze": case "wink": case "happy": return [0, 0];
    case "stretch": return [0, -0.3];
    default: return null;
  }
}

function quirkBody(q: Quirk, p: number, side: number) {
  const swell = Math.sin(clamp(p, 0, 1) * Math.PI);
  switch (q) {
    case "curious": return { tilt: 10 * side * swell, squash: 0, lift: 0, spin: 0 };
    case "stretch": return { tilt: 0, squash: -0.08 * swell, lift: -8 * swell, spin: 0 };
    case "spin": return { tilt: 0, squash: 0, lift: -4 * swell, spin: 1.4 * swell };
    case "wink": return { tilt: -5 * side * swell, squash: 0, lift: 0, spin: 0 };
    case "happy": return { tilt: 0, squash: 0.03 * swell, lift: 0, spin: 0.2 * swell };
    case "glance": return { tilt: 4 * side * swell, squash: 0, lift: 0, spin: 0 };
    default: return { tilt: 0, squash: 0, lift: 0, spin: 0 };
  }
}

// ---------------------------------------------------------------- engine

const SLEEP_AFTER = 14;
const PING_EVERY = 3.4;

interface Input { state: Mascot; level: number; sleep: boolean }
interface Frame {
  t: number; expression: Expr; previousExpression: Expr; expressionMix: number;
  gazeX: number; gazeY: number; squash: number; lift: number; float: number; tilt: number; blink: number; eyeBob: number; listen: number;
  eyeOpacity: number; sparks: { angle: number; distance: number; life: number }[]; flip: number;
  ringRx: number; ringRy: number; ringOy: number; ringAngle: number; ringSway: number; ringGap: number; ringPhase: number;
  sleepZs: number; question: number; focus: number; ears: number; earAngleLeft: number; earAngleRight: number;
  needA: number; needGlance: number; ping: number; yawn: number; puffs: { age: number; x: number; s: number }[];
}

class Engine {
  private origin: number | null = null; private lastNow: number | null = null; t = 0;
  private gx = new Spring(0, 170, 17); private gy = new Spring(0, 170, 17);
  private sq = new Spring(0, 300, 12); private y = new Spring(0, 90, 12); private rot = new Spring(0, 60, 10);
  private earPop = new Spring(0, 140, 11);
  // blink scheduler
  private blinkValue = 0; private blinkStart = -1; private nextBlink = 2; private blinkDouble = false;
  // syllables
  private sylValue = 0; private sylArmed = true; private sylLastHop = -10;
  private eyeBob = 0; private mic = 0; private eyeOpacity = 0; private nextGaze = 0; private lastSeen = 0;
  private flipT: number | null = null;
  private sparks: { angle: number; distance: number; life: number }[] = [];
  private state: Mascot | null = null;
  private expression: Expr | null = null; private previousExpression: Expr = "neutral"; private expressionStart = -9;
  private ringRx = new Spring(1.55, 45, 13.4); private ringRy = new Spring(0.32, 45, 13.4);
  private ringOy = new Spring(0.34, 45, 13.4); private ringAngle = new Spring(-14, 45, 13.4);
  private ringSway = 1; private ringGap = 0; private spinSpeed = 0.12; private ringPhase = 0;
  private sleepZs = 0; private question = 0;
  private floatAmp = 6; private floatPeriod = 2.8; private floatPhase = 0;
  private quirk: { kind: Quirk; start: number; side: number; forced: boolean } | null = null; private nextQuirk = 3;
  private focus = 0; private leanSide = 1; private loudT: number | null = null; private pauseNodded = true; private nodT = -9;
  private earTwitch = { side: 1, t: -9 };
  private needA = 0; private nextPing: number | null = null; private pingT: number | null = null;
  private needJitter = 0; private nextNeedJitter = 0;
  private yawn = 0; private asleep = false; private puffs: { age: number; x: number; s: number }[] = []; private puffArmed = false;

  /** A message sent, "got it!": a happy squint and hop, the ring flips and a burst of sparkles. */
  sent() {
    this.lastSeen = this.t; this.quirk = null; this.startQuirk("happy", true);
    this.y.kick(-90); this.sq.kick(-1.2); this.flipT = this.t;
    for (let i = 0; i < 8; i++) this.sparks.push({ angle: rnd(0, Math.PI * 2), distance: 0, life: 1 });
  }

  private startQuirk(kind: Quirk, forced: boolean) {
    this.quirk = { kind, start: this.t, side: chance(0.5) ? 1 : -1, forced };
    if (kind === "hop") { this.y.kick(-70); this.sq.kick(-1); }
    else if (kind === "happy") this.y.kick(-40);
    else if (kind === "gaze") this.blinkTrigger(this.t + 0.5);
  }

  private blinkTrigger(at: number, dbl = false) {
    if (this.blinkStart >= 0) return;
    this.blinkStart = at; this.blinkDouble = dbl;
  }

  private blinkStep(t: number) {
    if (this.blinkStart < 0 && t > this.nextBlink) { this.blinkStart = t; this.blinkDouble = chance(0.22); }
    if (this.blinkStart >= 0) {
      const p = (t - this.blinkStart) / 0.15;
      this.blinkValue = p < 1 ? Math.max(0, Math.sin(p * Math.PI)) : 0;
      if (p >= 1) {
        if (this.blinkDouble) { this.blinkDouble = false; this.blinkStart = t + 0.06; }
        else { this.blinkStart = -1; this.nextBlink = t + rnd(2, 5.5); }
      }
    }
  }

  private static expressionFor(state: Mascot, t: number, lastSeen: number): Expr {
    if (state === "idle" && t - lastSeen > SLEEP_AFTER) return "sleepy";
    switch (state) {
      case "idle": return "neutral";
      case "listening": return "surprised";
      case "thinking": return "curious";
      case "speaking": return Math.floor(t / 2.2) % 3 === 2 ? "happy" : "neutral";
      case "needsYou": return "excited";
      case "error": return "confused";
    }
  }

  private static nextGazeFor(state: Mascot, expr: Expr, t: number): [number, number, number] {
    switch (state) {
      case "thinking": {
        const x = rnd(0.5, 0.8), sign = chance(0.7) ? 1 : -1;
        return [x * sign, rnd(-0.8, -0.55), t + rnd(0.9, 1.8)];
      }
      case "listening": case "speaking": case "needsYou":
        return [rnd(-0.12, 0.12), rnd(-0.08, 0.1), t + rnd(1.2, 2.4)];
      default: {
        if (expr === "sleepy") return [0, 0.25, t + 3];
        const far = chance(0.6);
        const x = far ? rnd(-0.9, 0.9) : rnd(-0.3, 0.3), y = rnd(-0.7, 0.5);
        const hold = chance(0.2) ? rnd(0.15, 0.3) : rnd(0.6, 2.2);
        return [x, y, t + hold];
      }
    }
  }

  private static tiltFor(state: Mascot, expr: Expr, leanSide: number, needGlance: number) {
    if (state === "needsYou") return 3 + 9 * needGlance;
    if (state === "error") return -12;
    if (state === "listening") return 7 * leanSide;
    if (expr === "curious") return 8;
    return 0;
  }

  private static ringTargets(state: Mascot, sleepy: boolean) {
    if (sleepy) return { rx: 1.15, ry: 0.2, oy: 0.78, angle: -4, sway: 0, gap: 0, spin: 0.04 };
    const spin = state === "thinking" ? 1.6 : state === "speaking" ? 0.35 : 0.12;
    return { rx: 1.55, ry: 0.32, oy: 0.34, angle: -14, sway: 1, gap: state === "thinking" ? 0.16 : 0, spin };
  }

  step(nowMs: number, input: Input, reduceMotion: boolean): Frame {
    const now = nowMs / 1000;
    if (this.origin === null) this.origin = now;
    const dt = this.lastNow === null ? 0 : Math.min(0.05, Math.max(0, now - this.lastNow));
    this.lastNow = now;
    const t = this.t = now - this.origin;
    const st = input.state;

    if (this.state !== st) {
      const first = this.state === null;
      this.state = st; this.lastSeen = t;
      if (!first && !reduceMotion) { this.y.kick(-50); this.sq.kick(-0.8); }
      if (st !== "speaking") { this.sylValue = 0; this.sylArmed = true; }
    }
    if (input.sleep && st === "idle") this.lastSeen = t - SLEEP_AFTER - 0.01;

    const exprT = reduceMotion && st === "speaking" ? 0 : t;
    const auto = Engine.expressionFor(st, exprT, this.lastSeen);

    const awake = !(st === "idle" && t - this.lastSeen > SLEEP_AFTER);
    if (!awake && !this.asleep) { this.asleep = true; if (!reduceMotion) this.startQuirk("stretch", true); }
    if (awake) this.asleep = false;

    const quietListening = st === "listening" && input.level < 0.08;
    const canQuirk = !reduceMotion && (st === "idle" || quietListening) && auto !== "sleepy";
    if (this.quirk) {
      const q = this.quirk;
      const over = t - q.start > QUIRK_LENGTH[q.kind];
      if (over || (!q.forced && (!canQuirk || (quietListening && !QUIRK_SUBTLE.has(q.kind))))) { this.quirk = null; this.nextGaze = t; }
    }
    if (canQuirk && !this.quirk && t > this.nextQuirk) {
      const kind = pickQuirk(st === "listening");
      this.startQuirk(kind, false);
      this.nextQuirk = t + QUIRK_LENGTH[kind] + (st === "listening" ? rnd(5, 9) : rnd(3.5, 7));
    }
    if (!canQuirk && !this.quirk) this.nextQuirk = Math.max(this.nextQuirk, t + 2);
    let expr = auto;
    const face = this.quirk ? QUIRK_FACE[this.quirk.kind] : undefined;
    if (face) expr = face;

    if (this.expression !== expr) {
      if (this.expression !== null && !reduceMotion) { this.previousExpression = this.expression; this.expressionStart = t; this.blinkTrigger(t); }
      this.expression = expr;
    }

    this.eyeOpacity = reduceMotion ? 1 : this.eyeOpacity + (1 - this.eyeOpacity) * (1 - Math.exp(-dt / 0.5));
    if (reduceMotion) return this.stillFrame(st, expr);

    // needs you: a 3.4 s rhythm of ping (hop, ring flash and ripple), look at you, glance up at the bubble
    this.needA = easeTo(this.needA, st === "needsYou" ? 1 : 0, 0.3, dt);
    let needGlance = 0;
    if (st === "needsYou") {
      if (this.nextPing === null) this.nextPing = t + 0.5;
      if (t >= this.nextPing) {
        this.pingT = t; this.nextPing += PING_EVERY;
        this.y.kick(-55); this.sq.kick(-0.8); this.blinkTrigger(t + 0.1, true);
      }
      if (this.pingT !== null) { const ph = t - this.pingT; needGlance = ph > 1.25 && ph < 2.05 ? Math.sin(((ph - 1.25) / 0.8) * Math.PI) : 0; }
      if (t > this.nextNeedJitter) { this.needJitter = rnd(-0.05, 0.05); this.nextNeedJitter = t + rnd(1.2, 2.4); }
    } else this.nextPing = null;

    // gaze: needs you > quirk > state > wandering
    const qg = this.quirk ? quirkGaze(this.quirk.kind, (t - this.quirk.start) / QUIRK_LENGTH[this.quirk.kind], this.quirk.side) : null;
    if (st === "needsYou") {
      this.gx.target = this.needJitter + (0.78 - this.needJitter) * needGlance;
      this.gy.target = -0.62 * needGlance;
    } else if (this.quirk && qg) {
      this.gx.target = qg[0]; this.gy.target = qg[1];
      const len = QUIRK_LENGTH[this.quirk.kind];
      if (this.quirk.kind === "glance" && t - this.quirk.start > len * 0.55 && t - this.quirk.start - dt <= len * 0.55) this.blinkTrigger(t);
    } else if (t > this.nextGaze) {
      const g = Engine.nextGazeFor(st, expr, t);
      this.gx.target = g[0]; this.gy.target = g[1]; this.nextGaze = g[2];
    }
    this.gx.step(dt); this.gy.step(dt);

    this.blinkStep(t);

    // speaking: the voice level drives a syllable envelope, with small hops on stressed syllables
    let bobTarget = 0;
    if (st === "speaking") {
      const target = clamp((input.level - 0.05) / 0.8, 0, 1);
      this.sylValue += (target - this.sylValue) * (1 - Math.exp(-dt / (target > this.sylValue ? 0.03 : 0.11)));
      if (this.sylValue < 0.55) this.sylArmed = true;
      if (this.sylArmed && this.sylValue > 0.82 && t - this.sylLastHop > 0.2) { this.sylArmed = false; this.sylLastHop = t; this.y.kick(-35); this.sq.kick(-0.6); }
      bobTarget = this.sylValue;
    }
    this.eyeBob += (bobTarget - this.eyeBob) * (1 - Math.exp(-dt * 22));

    // listening: follows loudness, nods when you pause, switches the side it leans to
    const micTarget = st === "listening" ? clamp(input.level, 0, 1) : 0;
    this.mic += (micTarget - this.mic) * (1 - Math.exp(-dt / 0.06));
    const lis = this.mic;
    if (st === "listening") {
      if (input.level > 0.25) { if (this.pauseNodded && chance(0.35)) this.leanSide = -this.leanSide; this.loudT = t; this.pauseNodded = false; }
      if (this.loudT !== null && t - this.loudT > 0.45 && !this.pauseNodded) { this.pauseNodded = true; this.nodT = t; this.blinkTrigger(t + 0.08); }
      if (chance(dt * 0.35)) this.earTwitch = { side: chance(0.5) ? -1 : 1, t };
    } else { this.loudT = null; this.pauseNodded = true; }
    this.focus = easeTo(this.focus, st === "listening" ? 1 : 0, 0.4, dt);
    const nodding = t - this.nodT < 0.55 ? Math.sin(((t - this.nodT) / 0.55) * Math.PI) : 0;

    this.earPop.target = st === "listening" ? 1 : 0; this.earPop.step(dt);

    const qb = this.quirk ? quirkBody(this.quirk.kind, (t - this.quirk.start) / QUIRK_LENGTH[this.quirk.kind], this.quirk.side) : { tilt: 0, squash: 0, lift: 0, spin: 0 };
    const napping = expr === "sleepy" && this.quirk?.kind !== "stretch";
    this.sq.target = (st === "listening" ? lis * 0.09 : 0) + qb.squash; this.sq.step(dt);
    this.y.target = (st === "listening" ? -10 + nodding * 16 : napping ? 12 : 0) + qb.lift; this.y.step(dt);
    this.rot.target = Engine.tiltFor(st, expr, this.leanSide, needGlance) + qb.tilt; this.rot.step(dt);

    const sleepy = napping;
    this.floatAmp = easeTo(this.floatAmp, sleepy ? 3 : 6, 0.8, dt);
    this.floatPeriod = easeTo(this.floatPeriod, sleepy ? 4.4 : 2.8, 1.0, dt);
    this.floatPhase += (dt * 2 * Math.PI) / this.floatPeriod;
    const float = Math.sin(this.floatPhase) * this.floatAmp;

    const r = Engine.ringTargets(st, sleepy);
    this.ringRx.target = r.rx; this.ringRx.step(dt);
    this.ringRy.target = r.ry; this.ringRy.step(dt);
    this.ringOy.target = r.oy; this.ringOy.step(dt);
    this.ringAngle.target = r.angle; this.ringAngle.step(dt);
    this.ringSway = easeTo(this.ringSway, r.sway, 0.6, dt);
    this.ringGap = easeTo(this.ringGap, r.gap, 0.3, dt);
    this.spinSpeed = easeTo(this.spinSpeed, r.spin + qb.spin, 0.5, dt);
    this.ringPhase = (this.ringPhase + this.spinSpeed * dt) % 1;
    this.sleepZs = easeTo(this.sleepZs, sleepy ? 1 : 0, 0.6, dt);
    this.question = easeTo(this.question, st === "error" ? 1 : 0, 0.3, dt);
    const yawnTarget = this.quirk?.kind === "stretch" ? Math.sin(clamp(((t - this.quirk.start) / QUIRK_LENGTH.stretch) * 1.1, 0, 1) * Math.PI) : 0;
    this.yawn = easeTo(this.yawn, yawnTarget, 0.12, dt);
    const breathe = Math.sin((t * 2 * Math.PI) / 3.3) * 0.018;

    const breath = Math.sin(this.floatPhase);
    if (sleepy && this.sleepZs > 0.6 && breath > 0.95 && !this.puffArmed) { this.puffArmed = true; this.puffs.push({ age: 0, x: rnd(-0.15, 0.15), s: rnd(0.85, 1.15) }); }
    if (breath < 0) this.puffArmed = false;
    for (const p of this.puffs) p.age += dt;
    this.puffs = this.puffs.filter((p) => p.age < 3.6);
    for (const s of this.sparks) { s.distance += dt * 140; s.life -= dt * 1.5; }
    this.sparks = this.sparks.filter((s) => s.life > 0);

    const twitch = (side: number) => (this.earTwitch.side === side && t - this.earTwitch.t < 0.35 ? Math.sin(((t - this.earTwitch.t) / 0.35) * Math.PI) * 12 : 0);
    const earAngle = (side: number) => side * (24 - lis * 10) + twitch(side) * side;
    return {
      t, expression: expr, ...this.pose(t),
      gazeX: this.gx.value, gazeY: this.gy.value, squash: this.sq.value + breathe, lift: this.y.value, float, tilt: this.rot.value,
      blink: this.blinkValue, eyeBob: this.eyeBob, listen: lis, eyeOpacity: this.eyeOpacity, sparks: this.sparks,
      flip: this.flipT === null ? 1 : clamp((t - this.flipT) / 0.7, 0, 1),
      focus: this.focus, ears: this.earPop.value, earAngleLeft: earAngle(-1), earAngleRight: earAngle(1),
      needA: this.needA, needGlance, ping: this.pingT === null ? 1 : clamp((t - this.pingT) / 0.9, 0, 1),
      yawn: this.yawn, puffs: this.puffs,
    };
  }

  private pose(t: number) {
    return {
      previousExpression: this.previousExpression, expressionMix: smoothstep((t - this.expressionStart) / 0.28),
      ringRx: this.ringRx.value, ringRy: this.ringRy.value, ringOy: this.ringOy.value, ringAngle: this.ringAngle.value,
      ringSway: this.ringSway, ringGap: this.ringGap, ringPhase: this.ringPhase, sleepZs: this.sleepZs, question: this.question,
    };
  }

  /** Reduce motion: no float, breathing, spin, hops, blinks or particles; the pose follows the state. */
  private stillFrame(st: Mascot, expr: Expr): Frame {
    this.gx.velocity = 0; this.gy.velocity = 0;
    if (st === "thinking") { this.gx.value = 0.6; this.gy.value = -0.65; } else { this.gx.value = 0; this.gy.value = expr === "sleepy" ? 0.25 : 0; }
    this.sq.target = 0; this.sq.settle();
    this.y.target = st === "listening" ? -10 : expr === "sleepy" ? 12 : 0; this.y.settle();
    this.rot.target = Engine.tiltFor(st, expr, this.leanSide, 0); this.rot.settle();
    this.sparks = []; this.puffs = []; this.quirk = null; this.flipT = null; this.eyeBob = 0;
    const r = Engine.ringTargets(st, expr === "sleepy");
    this.ringRx.target = r.rx; this.ringRx.settle(); this.ringRy.target = r.ry; this.ringRy.settle();
    this.ringOy.target = r.oy; this.ringOy.settle(); this.ringAngle.target = r.angle; this.ringAngle.settle();
    this.ringSway = 0; this.ringGap = r.gap;
    this.sleepZs = expr === "sleepy" ? 1 : 0; this.question = st === "error" ? 1 : 0;
    this.focus = st === "listening" ? 1 : 0; this.needA = st === "needsYou" ? 1 : 0; this.yawn = 0;
    this.earPop.target = st === "listening" ? 1 : 0; this.earPop.settle();
    this.expressionStart = -9;
    return {
      t: 0, expression: expr, ...this.pose(0),
      gazeX: this.gx.value, gazeY: this.gy.value, squash: 0, lift: this.y.value, float: 0, tilt: this.rot.value, blink: 0, eyeBob: 0, listen: 0,
      eyeOpacity: 1, sparks: [], flip: 1, focus: this.focus, ears: this.earPop.value, earAngleLeft: -24, earAngleRight: 24,
      needA: this.needA, needGlance: 0, ping: 1, yawn: 0, puffs: [],
    };
  }
}

// ---------------------------------------------------------------- drawing

/** The one look. Flat: the iOS body gradient (D9708F, F0A3A8, FCE4CA) is drawn as its middle stop. */
const BODY = "#F0A3A8";
const EYES = "#1A1A1A";
const RING_DARK_STAGE = "#E6E0D1";
const RING_LIGHT_STAGE = "#2F4B63";
const PING_BLUE = "#4D8DFF";
const BUBBLE_BLUE = "#3D7FF0";
const MOUTH = "#0D1620";

/** Body radius as a share of the layout square: the body, ring and bubble stay well inside the canvas. */
const R_SHARE = 0.29;
/** The canvas is this many layout squares wide and overflows the square equally on all sides. */
export const CANVAS_SCALE = 2;

function bodyPoints(cx: number, cy: number, R: number, sq: number, t: number) {
  const out: [number, number][] = [];
  const n = 72;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, co = Math.cos(a), si = Math.sin(a);
    let r = (1 / Math.pow(Math.pow(Math.abs(co), 2.8) + Math.pow(Math.abs(si), 2.8), 1 / 2.8)) * 0.93;
    r *= 1 + 0.006 * Math.sin(a * 3 + t * 2);
    out.push([cx + co * r * R * (1 + sq), cy + si * r * R * (1 - sq)]);
  }
  return out;
}

/** Closed Catmull-Rom spline through the points, as cubic Beziers. */
function smooth(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  const n = pts.length;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  ctx.closePath();
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rx = Math.min(r, w / 2), ry = Math.min(r, h / 2);
  ctx.moveTo(x + rx, y);
  ctx.lineTo(x + w - rx, y); ctx.ellipse(x + w - rx, y + ry, rx, ry, 0, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - ry); ctx.ellipse(x + w - rx, y + h - ry, rx, ry, 0, 0, Math.PI / 2);
  ctx.lineTo(x + rx, y + h); ctx.ellipse(x + rx, y + h - ry, rx, ry, 0, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + ry); ctx.ellipse(x + rx, y + ry, rx, ry, 0, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

function drawEye(ctx: CanvasRenderingContext2D, expr: Expr, sx: number, x: number, y: number, w: number, h: number, fore: number, blink: number, lean: number) {
  const W = w * fore;
  const cap = (hh: number, rot = 0, dy = 0) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rad(rot + lean * 0.4)); ctx.translate(-x, -y);
    ctx.beginPath(); rrect(ctx, x - W * 0.68, y - hh * 0.42 + dy, W * 1.36, Math.max(hh * 0.84, W * 0.9), W * 0.52); ctx.fill(); ctx.restore();
  };
  const arc = (up: boolean, k = 1) => {
    const endY = y + (up ? h * 0.15 : -h * 0.15);
    ctx.lineWidth = W * 0.85; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x - W * 1.1, endY);
    ctx.quadraticCurveTo(x, y + (up ? -h * 0.55 : h * 0.55) * k, x + W * 1.1, endY); ctx.stroke();
  };
  const line = () => { ctx.beginPath(); rrect(ctx, x - W * 1.05, y - W * 0.38, W * 2.1, W * 0.76, W * 0.38); ctx.fill(); };
  const ellipse = (rx: number, ry: number) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
  const shut = blink > 0.55;
  switch (expr) {
    case "happy": arc(true); break;
    case "sleepy": arc(false, 0.55); break;
    case "sad": if (shut) line(); else cap(h * 0.78, -18 * sx, h * 0.08); break;
    case "wink": if (sx > 0) arc(true); else if (shut) line(); else cap(h); break;
    case "surprised": if (shut) line(); else ellipse(W * 0.95, W * 1.05); break;
    case "confused": if (shut) line(); else if (sx < 0) cap(h * 1.05); else cap(h * 0.6, 0, h * 0.05); break;
    case "excited": if (shut) line(); else cap(h * 1.18); break;
    case "attentive": if (shut) line(); else cap(h * 1.12); break;
    case "curious": if (shut) line(); else if (sx > 0) cap(h * 1.1); else cap(h * 0.9); break;
    default: if (shut) line(); else cap(h * (1 - blink * 0.8));
  }
}

/** Points along the ring ellipse, clockwise from angle 0, with the running length, so a dash trims by arc length like SwiftUI. */
function ringSamples(rx: number, ry: number) {
  const n = 160, pts: [number, number][] = [], len: number[] = [0];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * rx, Math.sin(a) * ry]);
    if (i > 0) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { pts, len };
}
function tracePart(ctx: CanvasRenderingContext2D, s: { pts: [number, number][]; len: number[] }, from: number, to: number) {
  const total = s.len[s.len.length - 1], a = from * total, b = to * total;
  const at = (d: number): [number, number, number] => {
    let i = 1; while (i < s.len.length - 1 && s.len[i] < d) i++;
    const k = (d - s.len[i - 1]) / Math.max(1e-9, s.len[i] - s.len[i - 1]);
    return [s.pts[i - 1][0] + (s.pts[i][0] - s.pts[i - 1][0]) * k, s.pts[i - 1][1] + (s.pts[i][1] - s.pts[i - 1][1]) * k, i];
  };
  const [x0, y0, i0] = at(a);
  ctx.moveTo(x0, y0);
  for (let i = i0; i < s.len.length && s.len[i] < b; i++) ctx.lineTo(s.pts[i][0], s.pts[i][1]);
  const [x1, y1] = at(b);
  ctx.lineTo(x1, y1);
}

function mix(a: string, b: string, k: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(",")})`;
}

function draw(ctx: CanvasRenderingContext2D, f: Frame, side: number, light: boolean) {
  const S = side;
  ctx.clearRect(0, 0, S, S);
  const R = (S / CANVAS_SCALE) * R_SHARE, u = R / 46.3;
  const markColor = light ? "#2F4B63" : "#E9EBEF";
  const smokeColor = light ? "#7D8FA0" : "#C9D3DD";
  const ringBase = light ? RING_LIGHT_STAGE : RING_DARK_STAGE;
  const cx = S / 2, cy = S / 2 + (f.float + f.lift * 0.9) * u;
  const t = f.t;
  const pivotY = cy + R;
  const tilt = () => { ctx.translate(cx, pivotY); ctx.rotate(rad(f.tilt)); ctx.translate(-cx, -pivotY); };
  const bodyPath = (r: number) => { ctx.beginPath(); smooth(ctx, bodyPoints(cx, cy, r, f.squash, t)); };

  // eyes geometry
  const gx = clamp(f.gazeX, -1, 1), gy = clamp(f.gazeY, -1, 1);
  const ex = gx * R * 0.48, ey = gy * R * 0.42 - R * 0.08;
  const spacing = R * 0.34 * (1 - Math.abs(gx) * 0.18) * (1 - 0.06 * f.focus);
  const ew = R * 0.16, eh = R * 0.36 * (1 + f.eyeBob * 0.18) * (1 + 0.1 * f.focus);
  const eyeY = cy + ey - f.eyeBob * R * 0.06;
  const fore = (s: number) => clamp(1 - Math.pow(Math.abs((ex + s * spacing) / R), 2.2) * 0.55, 0.35, 1);

  // ears, behind the body
  if (f.ears > 0.01) {
    const top = cy - R * 0.9 * (1 - f.squash), len = R * 0.48 * Math.max(0, f.ears), wid = R * 0.22;
    for (const sd of [-1, 1]) {
      ctx.save(); tilt();
      ctx.translate(cx + sd * R * 0.5, top + R * 0.2);
      ctx.rotate(rad(sd < 0 ? f.earAngleLeft : f.earAngleRight));
      ctx.beginPath(); ctx.moveTo(-wid, 0);
      ctx.bezierCurveTo(-wid, -len * 0.7, -wid * 0.4, -len, 0, -len);
      ctx.bezierCurveTo(wid * 0.4, -len, wid, -len * 0.7, wid, 0); ctx.closePath();
      ctx.fillStyle = BODY; ctx.fill();
      ctx.globalAlpha = 0.35; ctx.fillStyle = EYES;
      ctx.beginPath(); ctx.moveTo(-wid * 0.5, -len * 0.1);
      ctx.bezierCurveTo(-wid * 0.5, -len * 0.6, -wid * 0.2, -len * 0.8, 0, -len * 0.8);
      ctx.bezierCurveTo(wid * 0.2, -len * 0.8, wid * 0.5, -len * 0.6, wid * 0.5, -len * 0.1); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // body, tilted about the bottom of the body
  ctx.save(); tilt(); bodyPath(R); ctx.fillStyle = BODY; ctx.fill(); ctx.restore();

  // face, clipped to the body
  ctx.save(); tilt(); bodyPath(R * 0.97); ctx.clip();
  const fading = f.expressionMix < 1 && f.previousExpression !== f.expression;
  const pairs: [Expr, number][] = fading ? [[f.previousExpression, 1 - f.expressionMix], [f.expression, f.expressionMix]] : [[f.expression, 1]];
  ctx.fillStyle = EYES; ctx.strokeStyle = EYES;
  for (const [expr, wgt] of pairs) {
    ctx.globalAlpha = f.eyeOpacity * wgt;
    for (const s of [-1, 1]) drawEye(ctx, expr, s, cx + ex + s * spacing, eyeY, ew, eh, fore(s), f.blink, gx * 10);
  }
  // raised soft brows: listening carefully, or wanting your attention
  const browA = Math.max(f.focus, f.needA);
  if (browA > 0.02 && !["happy", "sleepy", "wink"].includes(f.expression)) {
    const lift = R * (0.05 + 0.06 * f.listen + 0.04 * f.needA * (1 + f.needGlance)), bw = ew * 1.25;
    ctx.globalAlpha = 0.9 * browA; ctx.lineWidth = R * 0.045; ctx.lineCap = "round"; ctx.strokeStyle = EYES;
    for (const s of [-1, 1]) {
      const px = cx + ex + s * spacing, by = eyeY - eh * 0.62 - lift, inner = -s;
      ctx.beginPath(); ctx.moveTo(px - bw, by + (inner < 0 ? -R * 0.025 : R * 0.02));
      ctx.quadraticCurveTo(px, by - R * 0.035, px + bw, by + (inner > 0 ? -R * 0.025 : R * 0.02)); ctx.stroke();
    }
  }
  // the yawn
  if (f.yawn > 0.02) {
    const rx = R * 0.1 * (0.6 + 0.4 * f.yawn), ry = R * 0.15 * f.yawn, py = eyeY + R * 0.44;
    ctx.globalAlpha = 0.85 * Math.min(1, f.yawn * 2); ctx.fillStyle = MOUTH;
    ctx.beginPath(); ctx.ellipse(cx + ex * 0.6, py, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // the ring, in front of the body; the half behind the body is hidden where the body covers it
  const needMix = clamp(f.needA * 0.55 + f.needA * (1 - f.ping) * 0.45, 0, 1);
  const ringColor = needMix > 0.001 ? mix(ringBase, PING_BLUE, needMix) : ringBase;
  const rx = R * f.ringRx * (1 + f.listen * 0.14);
  const ryRaw = R * f.ringRy * (1 + f.listen * 0.5) * (1 + f.eyeBob * 0.35) * Math.cos(f.flip * 2 * Math.PI);
  const ry = Math.max(Math.abs(ryRaw), 0.5);
  const rcy = cy + R * f.ringOy;
  const ringAng = rad(f.ringAngle + f.tilt * 0.8 + Math.sin(t * 0.4) * 4 * f.ringSway);
  const lineWidth = R * 0.075;
  const strokeRing = (rxx: number, ryy: number) => {
    if (f.ringGap > 0.002) {
      let start = f.ringPhase; if (start < 0) start += 1;
      const end = start + 1 - f.ringGap, s = ringSamples(rxx, ryy);
      ctx.beginPath(); tracePart(ctx, s, start, Math.min(end, 1));
      if (end > 1) tracePart(ctx, s, 0, end - 1);
      ctx.stroke();
    } else { ctx.beginPath(); ctx.ellipse(0, 0, rxx, ryy, 0, 0, Math.PI * 2); ctx.stroke(); }
  };
  ctx.lineWidth = lineWidth; ctx.lineCap = "round"; ctx.lineJoin = "round";
  drawRingPasses(ctx, { S, cx, cy, R, rcy, ringAng, ringColor, f, t, strokeRing, rx, ry, tiltDeg: f.tilt, pivotY });

  // error: a little question mark
  if (f.question > 0.01) {
    const fs = R * 0.45;
    ctx.save(); ctx.globalAlpha = (0.6 + 0.4 * Math.sin(t * 3)) * f.question; ctx.fillStyle = markColor;
    ctx.font = `800 ${fs}px system-ui, sans-serif`; ctx.textBaseline = "alphabetic";
    ctx.fillText("?", cx + R * 0.95, cy - R * 0.8); ctx.restore();
  }
  // asleep: soft puffs of breath (flat discs) and z's
  for (const pf of f.puffs) {
    const p = pf.age / 3.6, x = cx + R * (0.55 + pf.x) + p * R * 0.5, y = cy - R * 0.55 - p * R * 1.3;
    const r = R * (0.07 + p * 0.22) * pf.s, op = Math.sin(Math.min(1, p * 1.4) * Math.PI) * 0.28 * f.sleepZs;
    ctx.save(); ctx.globalAlpha = op; ctx.fillStyle = smokeColor;
    for (const [dx, dy, k] of [[0, 0, 1], [-0.55, 0.25, 0.7], [0.5, 0.3, 0.6]]) { ctx.beginPath(); ctx.arc(x + r * dx, y + r * dy, r * k, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  if (f.sleepZs > 0.01) {
    ctx.fillStyle = markColor; ctx.textBaseline = "alphabetic";
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.33 + i / 3) % 1, fs = R * 0.18 * (1 + p);
      ctx.save(); ctx.globalAlpha = (1 - p) * f.sleepZs; ctx.font = `800 ${fs}px system-ui, sans-serif`;
      ctx.fillText("z", cx + R * 0.8 + p * R * 0.5, cy - R * 0.7 - p * R * 0.9); ctx.restore();
    }
  }
  // sparkles after done
  for (const s of f.sparks) {
    const d = R * 1.1 + s.distance * 0.9 * u;
    ctx.globalAlpha = s.life; ctx.fillStyle = markColor;
    ctx.beginPath(); ctx.arc(cx + Math.cos(s.angle) * d, cy + Math.sin(s.angle) * d, R * 0.05 * s.life, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (f.needA > 0.02) drawBubble(ctx, f, cx, cy, R);
}

/** Ring passes: the front half over the body and everything outside the body, plus the ping ripple. */
function drawRingPasses(ctx: CanvasRenderingContext2D, o: {
  S: number; cx: number; cy: number; R: number; rcy: number; ringAng: number; ringColor: string; f: Frame; t: number;
  strokeRing: (rx: number, ry: number) => void; rx: number; ry: number; tiltDeg: number; pivotY: number;
}) {
  const { S, cx, cy, R, rcy, ringAng, ringColor, f, t, strokeRing, rx, ry, tiltDeg, pivotY } = o;
  ctx.strokeStyle = ringColor;
  // outside the body: clip = canvas minus the tilted body (even-odd)
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, S, S);
  ctx.save(); ctx.translate(cx, pivotY); ctx.rotate(rad(tiltDeg)); ctx.translate(-cx, -pivotY);
  const pts = bodyPoints(cx, cy, R * 1.02, f.squash, t);
  const n = pts.length;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  ctx.closePath();
  ctx.restore();
  ctx.clip("evenodd");
  ctx.translate(cx, rcy); ctx.rotate(ringAng);
  strokeRing(rx, ry);
  ctx.restore();
  // front half, over the body
  ctx.save();
  ctx.translate(cx, rcy); ctx.rotate(ringAng);
  ctx.beginPath(); ctx.rect(-R * 4, 0, R * 8, R * 4); ctx.clip();
  strokeRing(rx, ry);
  ctx.restore();
  // ripple
  if (f.needA > 0.05 && f.ping < 1) {
    ctx.save(); ctx.translate(cx, rcy); ctx.rotate(ringAng);
    ctx.globalAlpha = (1 - f.ping) * 0.7 * f.needA; ctx.strokeStyle = PING_BLUE; ctx.lineWidth = Math.max(R * 0.05 * (1 - f.ping), 0.1);
    ctx.beginPath(); ctx.ellipse(0, 0, rx * (1 + f.ping * 0.45), Math.max(ry, 0.5) * (1 + f.ping * 0.45), 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

/** A blue bubble with a bell above the right shoulder, joined by two dots. */
function drawBubble(ctx: CanvasRenderingContext2D, f: Frame, cx: number, cy: number, R: number) {
  const k = f.needA, t = f.t;
  const pop = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 7) : 1;
  const bob = Math.sin(t * 2.2) * R * 0.04, w = R * 0.78, h = R * 0.42;
  const wig = f.ping < 1 ? Math.sin(f.ping * Math.PI * 6) * 14 * (1 - f.ping) : 0;
  ctx.save();
  ctx.translate(cx + R * 1.12, cy - R * 1.12 + bob);
  const sc = Math.max(pop, 0.001); ctx.scale(sc, sc);
  ctx.globalAlpha = Math.min(1, k * 1.5);
  ctx.fillStyle = PING_BLUE;
  ctx.globalAlpha *= 0.8; ctx.beginPath(); ctx.arc(-w * 0.62, h * 0.78, R * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = Math.min(1, k * 1.5) * 0.6; ctx.beginPath(); ctx.arc(-w * 0.82, h * 1.08, R * 0.03, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = Math.min(1, k * 1.5);
  ctx.fillStyle = BUBBLE_BLUE; ctx.beginPath(); rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.translate(0, -h * 0.28); ctx.rotate(rad(wig)); ctx.translate(0, h * 0.28);
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath(); ctx.moveTo(-R * 0.085, R * 0.05);
  ctx.bezierCurveTo(-R * 0.085, -R * 0.02, -R * 0.07, -R * 0.1, 0, -R * 0.1);
  ctx.bezierCurveTo(R * 0.07, -R * 0.1, R * 0.085, -R * 0.02, R * 0.085, R * 0.05);
  ctx.lineTo(R * 0.105, R * 0.075); ctx.lineTo(-R * 0.105, R * 0.075); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, R * 0.1, R * 0.025, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- component

const MAP: Record<NirmayaState, Mascot> = {
  idle: "idle", sleeping: "idle", done: "idle", listening: "listening", thinking: "thinking", working: "thinking",
  speaking: "speaking", concerned: "needsYou", error: "error",
};

/** With no real voice level, stand in for the syllable envelope the phone gets from the audio player. */
function fakeLevel(state: NirmayaState, nowMs: number, level?: number) {
  if (level !== undefined) return level;
  if (state !== "speaking") return 0;
  const t = nowMs / 1000;
  return clamp(0.5 + 0.4 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1) + 0.2 * Math.sin(t * 3.1), 0, 1);
}

/**
 * `size` is the layout square. The canvas inside it is `CANVAS_SCALE` times larger and overflows on all sides
 * (pointer events off), so no ring state is ever cut off by the canvas. `level` (0 to 1) is the mic level while
 * listening or the voice level while speaking, when the caller has one.
 */
export function Nirmaya({ state = "idle", size = 96, level, className }: { state?: NirmayaState; size?: number; level?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<NirmayaState>(state);
  const levelRef = useRef<number | undefined>(level);
  stateRef.current = state; levelRef.current = level;
  const side = size * CANVAS_SCALE;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(side * dpr); canvas.height = Math.round(side * dpr);
    const e = new Engine();
    const m = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const stage = (() => {
      let el: HTMLElement | null = canvas.parentElement;
      while (el) {
        const c = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.map(Number);
        if (c && c.length >= 3 && (c.length < 4 || c[3] > 0.5)) return c;
        el = el.parentElement;
      }
      return [255, 255, 255];
    })();
    const light = 0.299 * stage[0] + 0.587 * stage[1] + 0.114 * stage[2] > 140;
    let raf = 0, lastState = stateRef.current, started = false;

    const render = (now: number, reduce: boolean) => {
      const st = stateRef.current;
      if (st !== lastState || !started) {
        if (st === "done" && started) e.sent();
        lastState = st;
      }
      const f = e.step(now, { state: MAP[st], level: fakeLevel(st, now, levelRef.current), sleep: st === "sleeping" }, reduce);
      started = true;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(ctx, f, side, light);
    };

    if (m?.matches) {
      const id = window.setInterval(() => render(performance.now(), true), 250);
      render(performance.now(), true);
      return () => window.clearInterval(id);
    }
    const frame = (now: number) => { render(now, false); raf = requestAnimationFrame(frame); };
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(frame); };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onVis); };
  }, [side]);

  return (
    <span aria-hidden className={`pointer-events-none relative inline-block flex-none ${className ?? ""}`} style={{ width: size, height: size }}>
      <canvas ref={ref} style={{ position: "absolute", left: -size / 2, top: -size / 2, width: side, height: side, maxWidth: "none" }} />
    </span>
  );
}

"use client";

import { useEffect, useRef } from "react";

/**
 * Nirmaya, the assistant's mascot, drawn on a canvas.
 *
 * A web port of the iOS mascot engine (itself from Opni): a superellipse body with a ring at its waist,
 * damped springs for float, lift, squash, tilt and gaze, a blink scheduler, eyes that follow a drifting
 * gaze and a state machine that eases every pose parameter so a state change glides instead of jumping.
 * Decorative: the surrounding text carries the meaning. Under reduced motion it draws one still pose.
 */
export type NirmayaState =
  | "idle" | "listening" | "thinking" | "working" | "speaking"
  | "concerned" | "done" | "sleeping" | "error";

type Expr = "neutral" | "attentive" | "happy" | "surprised" | "curious" | "confused" | "sad" | "sleepy";

class Spring {
  v: number; target: number; vel = 0;
  constructor(v = 0, public k = 140, public d = 15) { this.v = v; this.target = v; }
  step(dt: number) { this.vel += (this.k * (this.target - this.v) - this.d * this.vel) * dt; this.v += this.vel * dt; return this.v; }
  kick(a: number) { this.vel += a; }
  settle() { this.v = this.target; this.vel = 0; }
}

/** Per state targets. Ring numbers are in body radii. */
interface Pose {
  expr: Expr; ears: number; focus: number; lean: number;
  ringRx: number; ringRy: number; ringOy: number; ringAngle: number; ringGap: number; ringSpin: number;
  gaze: "wander" | "up" | "down" | "front"; question: number; zs: number; sad: number; bob: number;
}
const BASE = { ringRx: 1.55, ringRy: 0.32, ringOy: 0.34, ringAngle: -14 };
const POSES: Record<NirmayaState, Pose> = {
  idle: { expr: "neutral", ears: 0, focus: 0, lean: 0, ...BASE, ringGap: 0, ringSpin: 0.12, gaze: "wander", question: 0, zs: 0, sad: 0, bob: 0 },
  listening: { expr: "surprised", ears: 1, focus: 1, lean: 4, ...BASE, ringGap: 0, ringSpin: 0.12, gaze: "front", question: 0, zs: 0, sad: 0, bob: 0.4 },
  thinking: { expr: "curious", ears: 0, focus: 0.3, lean: 6, ...BASE, ringGap: 0.16, ringSpin: 1.6, gaze: "up", question: 0, zs: 0, sad: 0, bob: 0 },
  working: { expr: "attentive", ears: 0, focus: 0.6, lean: 0, ...BASE, ringGap: 0.3, ringSpin: 2.4, gaze: "down", question: 0, zs: 0, sad: 0, bob: 0 },
  speaking: { expr: "neutral", ears: 0, focus: 0.2, lean: 0, ...BASE, ringGap: 0, ringSpin: 0.35, gaze: "front", question: 0, zs: 0, sad: 0, bob: 1 },
  concerned: { expr: "sad", ears: 0, focus: 0.4, lean: -6, ...BASE, ringRx: 1.4, ringGap: 0, ringSpin: 0.05, gaze: "front", question: 0, zs: 0, sad: 1, bob: 0 },
  done: { expr: "happy", ears: 0, focus: 0, lean: 0, ...BASE, ringGap: 0, ringSpin: 0.2, gaze: "front", question: 0, zs: 0, sad: 0, bob: 0 },
  sleeping: { expr: "sleepy", ears: 0, focus: 0, lean: 0, ringRx: 1.15, ringRy: 0.2, ringOy: 0.78, ringAngle: -4, ringGap: 0, ringSpin: 0.04, gaze: "front", question: 0, zs: 1, sad: 0, bob: 0 },
  error: { expr: "confused", ears: 0, focus: 0, lean: 8, ...BASE, ringGap: 0, ringSpin: 0.05, gaze: "wander", question: 1, zs: 0, sad: 0, bob: 0 },
};

const ease = (cur: number, to: number, tau: number, dt: number) => cur + (to - cur) * (1 - Math.exp(-dt / tau));

interface Engine {
  t: number; last: number; state: NirmayaState; prevState: NirmayaState | null;
  float: number; lift: Spring; squash: Spring; tilt: Spring; gx: Spring; gy: Spring; eyeBob: Spring; flip: number;
  p: { ears: number; focus: number; lean: number; ringRx: number; ringRy: number; ringOy: number; ringAngle: number; ringGap: number; question: number; zs: number; sad: number };
  ringPhase: number; spin: number; blinkAt: number; blinkStart: number; blink: number;
  gazeAt: number; wx: number; wy: number; quirkAt: number; quirkUntil: number; quirk: "" | "glance" | "wink" | "hop";
  expr: Expr; prevExpr: Expr; exprMix: number; sparks: { a: number; life: number; d: number }[];
}

function newEngine(state: NirmayaState): Engine {
  return {
    t: 0, last: 0, state, prevState: null, float: 0,
    lift: new Spring(0, 160, 12), squash: new Spring(0, 220, 9), tilt: new Spring(0, 110, 12),
    gx: new Spring(0, 90, 14), gy: new Spring(0, 90, 14), eyeBob: new Spring(0, 260, 14), flip: 0,
    p: { ears: 0, focus: 0, lean: 0, ringRx: 1.55, ringRy: 0.32, ringOy: 0.34, ringAngle: -14, ringGap: 0, question: 0, zs: 0, sad: 0 },
    ringPhase: 0, spin: 0.12, blinkAt: 1.5, blinkStart: -9, blink: 0,
    gazeAt: 0, wx: 0, wy: 0, quirkAt: 4, quirkUntil: 0, quirk: "",
    expr: POSES[state].expr, prevExpr: POSES[state].expr, exprMix: 1, sparks: [],
  };
}

function setState(e: Engine, s: NirmayaState) {
  if (e.state === s) return;
  e.prevState = e.state; e.state = s;
  const ex = POSES[s].expr;
  if (ex !== e.expr) { e.prevExpr = e.expr; e.expr = ex; e.exprMix = 0; }
  if (s === "done") { e.lift.kick(-90); e.squash.kick(-1); for (let i = 0; i < 8; i++) e.sparks.push({ a: (i / 8) * Math.PI * 2, life: 1, d: 0 }); }
  if (s === "error") e.tilt.kick(40);
  if (s === "listening") e.lift.kick(-30);
}

function step(e: Engine, now: number, still: boolean) {
  let dt = e.last ? Math.min(0.05, (now - e.last) / 1000) : 0.016;
  e.last = now;
  if (still) dt = 0;
  e.t += dt;
  const t = e.t;
  const pose = POSES[e.state];
  const sleepy = e.state === "sleeping";

  // eased pose
  const P = e.p, tau = 0.22;
  P.ears = ease(P.ears, pose.ears, tau, dt); P.focus = ease(P.focus, pose.focus, tau, dt);
  P.lean = ease(P.lean, pose.lean, tau, dt);
  P.ringRx = ease(P.ringRx, pose.ringRx, tau, dt); P.ringRy = ease(P.ringRy, pose.ringRy, tau, dt);
  P.ringOy = ease(P.ringOy, pose.ringOy, tau, dt); P.ringAngle = ease(P.ringAngle, pose.ringAngle, tau, dt);
  P.ringGap = ease(P.ringGap, pose.ringGap, tau, dt); P.question = ease(P.question, pose.question, tau, dt);
  P.zs = ease(P.zs, pose.zs, 0.4, dt); P.sad = ease(P.sad, pose.sad, tau, dt);
  e.spin = ease(e.spin, pose.ringSpin, 0.3, dt);
  e.ringPhase = (e.ringPhase + e.spin * dt) % 1;
  e.exprMix = Math.min(1, e.exprMix + dt / 0.28);

  // float and syllable-like bob
  e.float = Math.sin(t * (sleepy ? 0.9 : 1.6)) * (sleepy ? 1.2 : 2.6);
  let bob = 0;
  if (pose.bob > 0) {
    const env = e.state === "speaking"
      ? Math.max(0, Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1) * 0.5 + 0.5 * Math.sin(t * 3.1))
      : 0.4 + 0.3 * Math.sin(t * 3.5);
    bob = env * pose.bob;
  }
  e.eyeBob.target = bob * 0.8; e.eyeBob.step(dt);

  // gaze
  if (t > e.gazeAt) {
    e.gazeAt = t + 1.2 + Math.random() * 2.2;
    e.wx = (Math.random() - 0.5) * 1.4; e.wy = (Math.random() - 0.5) * 0.7;
  }
  let tx = 0, ty = 0;
  if (pose.gaze === "wander") { tx = e.wx; ty = e.wy; }
  else if (pose.gaze === "up") { tx = 0.55 + Math.sin(t * 0.8) * 0.15; ty = -0.65; }
  else if (pose.gaze === "down") { tx = Math.sin(t * 1.3) * 0.35; ty = 0.45; }
  else { tx = Math.sin(t * 0.6) * 0.06; ty = 0; }
  if (sleepy) { tx = 0; ty = 0.1; }

  // quirks while idle
  if (e.state === "idle" && t > e.quirkAt && !e.quirk) {
    const r = Math.random();
    e.quirk = r < 0.45 ? "glance" : r < 0.75 ? "wink" : "hop";
    e.quirkUntil = t + (e.quirk === "hop" ? 0.7 : 1.2);
    if (e.quirk === "hop") { e.lift.kick(-70); e.squash.kick(-1); }
    if (e.quirk === "wink") { e.prevExpr = e.expr; e.expr = "attentive"; e.exprMix = 1; }
  }
  if (e.quirk && t > e.quirkUntil) { e.quirk = ""; e.quirkAt = t + 4 + Math.random() * 5; }
  if (e.quirk === "glance") { tx = 0.9; ty = -0.15; }
  e.gx.target = tx; e.gy.target = ty; e.gx.step(dt); e.gy.step(dt);

  // springs
  e.lift.target = 0; e.lift.step(dt);
  e.squash.target = 0; e.squash.step(dt);
  e.tilt.target = P.lean + (e.quirk === "glance" ? 4 : 0); e.tilt.step(dt);

  // blink
  if (t > e.blinkAt && !sleepy) { e.blinkStart = t; e.blinkAt = t + 2 + Math.random() * 3.5; }
  const bp = (t - e.blinkStart) / 0.15;
  e.blink = bp >= 0 && bp <= 1 ? Math.sin(bp * Math.PI) : 0;

  for (const s of e.sparks) { s.life -= dt * 0.9; s.d += dt * 60; }
  e.sparks = e.sparks.filter((s) => s.life > 0);
}

// colours
// The mascot is drawn on a canvas, so its palette is named here: the landing page greens, mint, paper and saffron.
interface Look { body: [string, string, string]; rim: string; eye: string; glow: string; ring: string; ringGlow: string; accent: string; blush: string; gloss: number }
/** Deep pine body with a mint rim light and a glossy highlight, warm paper eyes that glow, a mint orbit, a saffron cross. */
const LOOK: Look = { body: ["#0F5A4E", "#09403A", "#052420"], rim: "#62EBB3", eye: "#F6F5EF", glow: "#F6F5EF", ring: "#B9F5DB", ringGlow: "#62EBB3", accent: "#F2B84B", blush: "rgba(255,138,101,0.55)", gloss: 0.28 };

function bodyPts(cx: number, cy: number, R: number, sq: number, t: number) {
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
function smooth(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  ctx.closePath();
}
function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr); ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr); ctx.arcTo(x, y, x + w, y, rr); ctx.closePath();
}

function drawEye(ctx: CanvasRenderingContext2D, expr: Expr, side: number, x: number, y: number, w: number, h: number, fore: number, blink: number, lean: number) {
  const W = w * fore;
  ctx.fillStyle = LOOK.eye; ctx.strokeStyle = LOOK.eye;
  const rot = (deg: number, draw: () => void) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate((deg * Math.PI) / 180); ctx.translate(-x, -y); draw(); ctx.restore();
  };
  const cap = (hh: number, r = 0, dy = 0) => rot(r + lean * 0.4, () => { rrect(ctx, x - W * 0.68, y - hh * 0.42 + dy, W * 1.36, Math.max(hh * 0.84, W * 0.9), W * 0.52); ctx.fill(); });
  const arc = (up: boolean, k = 1) => {
    const endY = y + (up ? h * 0.15 : -h * 0.15);
    ctx.lineWidth = W * 0.85; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x - W * 1.1, endY);
    ctx.quadraticCurveTo(x, y + (up ? -h * 0.55 : h * 0.55) * k, x + W * 1.1, endY); ctx.stroke();
  };
  const line = () => { rrect(ctx, x - W * 1.05, y - W * 0.38, W * 2.1, W * 0.76, W * 0.38); ctx.fill(); };
  const shut = blink > 0.55;
  switch (expr) {
    case "happy": arc(true); break;
    case "sleepy": arc(false, 0.55); break;
    case "sad": if (shut) line(); else cap(h * 0.78, -18 * side, h * 0.08); break;
    case "surprised": if (shut) line(); else { ctx.beginPath(); ctx.ellipse(x, y, W * 0.95, W * 1.05, 0, 0, Math.PI * 2); ctx.fill(); } break;
    case "confused": if (shut) line(); else if (side < 0) cap(h * 1.05); else cap(h * 0.6, 0, h * 0.05); break;
    case "attentive": if (shut) line(); else cap(h * 1.12); break;
    case "curious": if (shut) line(); else if (side > 0) cap(h * 1.1); else cap(h * 0.9); break;
    default: if (shut) line(); else cap(h * (1 - blink * 0.8));
  }
}

function draw(ctx: CanvasRenderingContext2D, e: Engine, side: number, light: boolean) {
  const S = side;
  ctx.clearRect(0, 0, S, S);
  const R = S * 0.29, u = R / 46.3;
  const P = e.p;
  const cx = S / 2, cy = S / 2 + (e.float + e.lift.v * 0.9) * u - R * 0.05;
  const sq = e.squash.v * 0.06;
  const tiltDeg = e.tilt.v;
  const mark = light ? "#0C4A41" : "#E9F6F0";

  const pts = bodyPts(cx, cy, R, sq, e.t);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
  const ang = ((135 + Math.sin(e.t * 0.35) * 12 + e.gx.v * 10) * Math.PI) / 180;
  const dx = Math.cos(ang) * 0.5, dy = Math.sin(ang) * 0.5;
  const grad = (ox: number, oy: number, w: number, h: number) => {
    const g = ctx.createLinearGradient(ox + (0.5 - dx) * w, oy + (0.5 - dy) * h, ox + (0.5 + dx) * w, oy + (0.5 + dy) * h);
    g.addColorStop(0, LOOK.body[0]); g.addColorStop(0.5, LOOK.body[1]); g.addColorStop(1, LOOK.body[2]);
    return g;
  };
  const tiltAbout = () => { ctx.translate(cx, cy + R); ctx.rotate((tiltDeg * Math.PI) / 180); ctx.translate(-cx, -(cy + R)); };

  // ears, behind the body
  if (P.ears > 0.01) {
    const top = cy - R * 0.9 * (1 - sq), len = R * 0.48 * P.ears, wid = R * 0.22;
    for (const sd of [-1, 1]) {
      ctx.save(); tiltAbout();
      ctx.translate(cx + sd * R * 0.5, top + R * 0.2);
      ctx.rotate(((sd * (10 + Math.sin(e.t * 3) * 3)) * Math.PI) / 180);
      ctx.beginPath(); ctx.moveTo(-wid, 0);
      ctx.bezierCurveTo(-wid, -len * 0.7, -wid * 0.4, -len, 0, -len);
      ctx.bezierCurveTo(wid * 0.4, -len, wid, -len * 0.7, wid, 0); ctx.closePath();
      ctx.fillStyle = grad(-wid, -len, wid * 2, Math.max(len, 0.01)); ctx.fill();
      ctx.globalAlpha = 0.35; ctx.fillStyle = LOOK.body[2];
      ctx.beginPath(); ctx.moveTo(-wid * 0.5, -len * 0.1);
      ctx.bezierCurveTo(-wid * 0.5, -len * 0.6, -wid * 0.2, -len * 0.8, 0, -len * 0.8);
      ctx.bezierCurveTo(wid * 0.2, -len * 0.8, wid * 0.5, -len * 0.6, wid * 0.5, -len * 0.1); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // ring geometry
  const rx = R * P.ringRx * (1 + P.ears * 0.14), ry = Math.max(0.5, R * P.ringRy * (1 + P.ears * 0.5) * (1 + e.eyeBob.v * 0.35));
  const rcy = cy + R * P.ringOy;
  const rAng = ((P.ringAngle + tiltDeg * 0.8 + Math.sin(e.t * 0.4) * 4) * Math.PI) / 180;
  const ringPath = (clipFront: boolean) => {
    ctx.save();
    ctx.translate(cx, rcy); ctx.rotate(rAng);
    if (clipFront) { ctx.beginPath(); ctx.rect(-R * 4, 0, R * 8, R * 4); ctx.clip(); }
    ctx.strokeStyle = LOOK.ring; ctx.lineWidth = R * 0.075; ctx.lineCap = "round";
    ctx.shadowColor = LOOK.ringGlow; ctx.shadowBlur = R * (clipFront ? 0.3 : 0.16);
    ctx.globalAlpha = clipFront ? 1 : 0.55;
    const a0 = e.ringPhase * Math.PI * 2;
    const span = (1 - P.ringGap) * Math.PI * 2;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, a0, a0 + span); ctx.stroke();
    ctx.restore();
  };
  // contact shadow on paper, a mint glow on pine: it shrinks as the body floats up
  {
    const lift = Math.max(0, -(e.float + e.lift.v * 0.9)) / 40;
    const gy2 = cy + R * 1.2 * (1 - sq), gr = R * (1.05 - lift * 0.35);
    const g = ctx.createRadialGradient(cx, gy2, 0, cx, gy2, gr);
    g.addColorStop(0, light ? "rgba(4,33,29,0.28)" : "rgba(98,235,179,0.4)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save(); ctx.translate(cx, gy2); ctx.scale(1, 0.22); ctx.translate(-cx, -gy2); ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, gy2, gr, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  ringPath(false);

  // body
  ctx.save(); tiltAbout();
  smooth(ctx, pts); ctx.fillStyle = grad(bx, by, bw, bh); ctx.fill();
  // a soft rim light on the upper left, a faint bounce on the lower right, and a glossy highlight
  ctx.save(); smooth(ctx, pts); ctx.clip();
  const rim = ctx.createLinearGradient(bx, by, bx + bw * 0.75, by + bh * 0.75);
  rim.addColorStop(0, LOOK.rim); rim.addColorStop(0.5, "rgba(0,0,0,0)");
  ctx.strokeStyle = rim; ctx.lineWidth = R * 0.16; ctx.globalAlpha = 0.85; smooth(ctx, pts); ctx.stroke();
  const bounce = ctx.createLinearGradient(bx + bw, by + bh, bx + bw * 0.3, by + bh * 0.3);
  bounce.addColorStop(0, LOOK.rim); bounce.addColorStop(0.35, "rgba(0,0,0,0)");
  ctx.strokeStyle = bounce; ctx.lineWidth = R * 0.1; ctx.globalAlpha = 0.28; smooth(ctx, pts); ctx.stroke();
  ctx.globalAlpha = 1;
  const gl = ctx.createRadialGradient(cx - R * 0.42, cy - R * 0.55, 0, cx - R * 0.42, cy - R * 0.55, R * 0.62);
  gl.addColorStop(0, `rgba(255,255,255,${LOOK.gloss})`); gl.addColorStop(1, "rgba(255,255,255,0)");
  ctx.save(); ctx.translate(cx - R * 0.42, cy - R * 0.55); ctx.scale(1.25, 0.8); ctx.translate(-(cx - R * 0.42), -(cy - R * 0.55));
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(cx - R * 0.42, cy - R * 0.55, R * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.restore();
  // a tiny cross, the clinic's mark, on the forehead
  ctx.fillStyle = LOOK.accent; ctx.globalAlpha = 0.95;
  { const ax = cx + R * 0.5, ay = cy - R * 0.62, a = R * 0.07, b = R * 0.022;
    rrect(ctx, ax - a, ay - b, a * 2, b * 2, b); ctx.fill(); rrect(ctx, ax - b, ay - a, b * 2, a * 2, b); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.restore();

  // face, clipped to the body
  ctx.save(); tiltAbout();
  smooth(ctx, bodyPts(cx, cy, R * 0.97, sq, e.t)); ctx.clip();
  const gx = Math.max(-1, Math.min(1, e.gx.v)), gy = Math.max(-1, Math.min(1, e.gy.v));
  const ex = gx * R * 0.48, ey = gy * R * 0.42 - R * 0.08;
  const spacing = R * 0.34 * (1 - Math.abs(gx) * 0.18) * (1 - 0.06 * P.focus);
  const ew = R * 0.185, eh = R * 0.4 * (1 + e.eyeBob.v * 0.18) * (1 + 0.1 * P.focus);
  const eyeY = cy + ey - e.eyeBob.v * R * 0.06;
  const fore = (s: number) => Math.min(1, Math.max(0.35, 1 - Math.pow(Math.abs((ex + s * spacing) / R), 2.2) * 0.55));
  const pairs: [Expr, number][] = e.exprMix < 1 && e.prevExpr !== e.expr ? [[e.prevExpr, 1 - e.exprMix], [e.expr, e.exprMix]] : [[e.expr, 1]];
  const winking = e.quirk === "wink";
  ctx.shadowColor = LOOK.glow; ctx.shadowBlur = R * 0.22;
  for (const [ex2, wgt] of pairs) {
    ctx.globalAlpha = wgt;
    for (const s of [-1, 1]) {
      const kind: Expr = winking && s > 0 ? "happy" : ex2;
      drawEye(ctx, kind, s, cx + ex + s * spacing, eyeY, ew, eh, fore(s), e.blink, gx * 10);
    }
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
  // blush when happy, soft brows when focused
  if (e.expr === "happy") {
    ctx.fillStyle = LOOK.blush;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + ex + s * spacing * 1.25, eyeY + eh * 0.75, ew * 0.9, ew * 0.4, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  if (P.focus > 0.05 && !["happy", "sleepy"].includes(e.expr)) {
    ctx.strokeStyle = LOOK.eye; ctx.globalAlpha = 0.9 * Math.min(1, P.focus); ctx.lineWidth = R * 0.045; ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      const px = cx + ex + s * spacing, by2 = eyeY - eh * 0.62 - R * (0.05 + 0.05 * P.focus), bw2 = ew * 1.25;
      ctx.beginPath(); ctx.moveTo(px - bw2, by2 + (s > 0 ? -R * 0.025 : R * 0.02));
      ctx.quadraticCurveTo(px, by2 - R * 0.035, px + bw2, by2 + (s < 0 ? -R * 0.025 : R * 0.02)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // front half of the ring passes over the body
  ringPath(true);

  // error question mark
  if (P.question > 0.01) {
    ctx.save(); ctx.globalAlpha = (0.6 + 0.4 * Math.sin(e.t * 3)) * P.question;
    ctx.fillStyle = mark; ctx.font = `800 ${R * 0.55}px system-ui, sans-serif`;
    ctx.fillText("?", cx + R * 0.95, cy - R * 0.7); ctx.restore();
  }
  // sleeping z
  if (P.zs > 0.01) {
    ctx.fillStyle = mark; ctx.textBaseline = "alphabetic";
    for (let i = 0; i < 3; i++) {
      const p = (e.t * 0.33 + i / 3) % 1, fs = R * 0.18 * (1 + p);
      ctx.save(); ctx.globalAlpha = (1 - p) * P.zs * 0.9; ctx.font = `800 ${fs}px system-ui, sans-serif`;
      ctx.fillText("z", cx + R * 0.8 + p * R * 0.5, cy - R * 0.7 - p * R * 0.9); ctx.restore();
    }
  }
  // sparkles after done
  for (const s of e.sparks) {
    const d = R * 1.1 + s.d * u;
    ctx.fillStyle = light ? `rgba(30,156,132,${s.life})` : `rgba(255,255,255,${s.life})`;
    ctx.beginPath(); ctx.arc(cx + Math.cos(s.a) * d, cy + Math.sin(s.a) * d, R * 0.05 * s.life + 0.4, 0, Math.PI * 2); ctx.fill();
  }
}

export function Nirmaya({ state = "idle", size = 96, className }: { state?: NirmayaState; size?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<NirmayaState>(state);
  const engineRef = useRef<Engine | null>(null);
  stateRef.current = state;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr); canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const e = newEngine(stateRef.current);
    engineRef.current = e;
    const m = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const bg = getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g)?.map(Number) ?? [255, 255, 255];
    const light = (0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2]) > 140;
    let raf = 0;
    let lastState = stateRef.current;
    const frame = (now: number) => {
      if (stateRef.current !== lastState) { setState(e, stateRef.current); lastState = stateRef.current; }
      step(e, now, false);
      draw(ctx, e, size, light);
      raf = requestAnimationFrame(frame);
    };
    if (m?.matches) {
      // a still pose: settle every ease, draw once and again only when the state changes
      const paint = () => {
        setState(e, stateRef.current);
        for (let i = 0; i < 60; i++) step(e, i * 16, false);
        e.blink = 0; e.float = 0; e.lift.v = 0; e.squash.v = 0; e.sparks = []; e.quirk = "";
        draw(ctx, e, size, light);
      };
      paint();
      const id = window.setInterval(() => { if (stateRef.current !== lastState) { lastState = stateRef.current; paint(); } }, 250);
      return () => window.clearInterval(id);
    }
    // one rAF loop, paused while the tab is hidden
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) { e.last = 0; raf = requestAnimationFrame(frame); }
    };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onVis); };
  }, [size]);

  return <canvas ref={ref} aria-hidden style={{ width: size, height: size }} className={className} />;
}

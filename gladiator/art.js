// Colosseum Clash: everything you see on the sand. Fighters are drawn from bones,
// so every move, helmet and weapon is live drawing, not pictures.
"use strict";

const TEAMS = [
  { name: "Red", c: "#e8503a", d: "#a82f24", l: "#ff9c84" },
  { name: "Blue", c: "#2f86d6", d: "#1d5590", l: "#92c8f7" },
  { name: "Green", c: "#55a63f", d: "#2f6b26", l: "#a8e08c" },
  { name: "Purple", c: "#a05bc8", d: "#643084", l: "#d7aaf0" }
];
const INK = "#33222b";
const SKINS = ["#f0c39a", "#dda577", "#c4875a", "#9a6240", "#6f432b"];
const HAIR = ["#2b1a12", "#4d2c17", "#7d4a22", "#b98a45", "#1a1413"];
const METALS = [ // gets shinier with armor upgrades
  { c: "#b98242", d: "#7c5226", l: "#e6bb78" },
  { c: "#a9aeb4", d: "#6b7178", l: "#e2e6ea" },
  { c: "#d3dae2", d: "#838d9a", l: "#ffffff" },
  { c: "#f0c040", d: "#a9781c", l: "#fff0a8" }
];
const BLADES = ["#c3c8cc", "#dfe5ea", "#bfe3ff", "#ffe08a"];
const VW = 1280, VH = 720, BGX = -260, BGY = -200, BGW = 1800, BGH = 1120;

const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const depth = y => .78 + (y - 340) / 330 * .34;

// ---------- small drawing helpers ----------
function limb(c, pts, w, col, ol = 4) {
  c.lineCap = c.lineJoin = "round";
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  if (ol) { c.strokeStyle = INK; c.lineWidth = w + ol; c.stroke(); }
  c.strokeStyle = col; c.lineWidth = w; c.stroke();
}
function shape(c, path, fill, lw = 2.2) { c.beginPath(); path(c); c.fillStyle = fill; c.fill(); if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = "round"; c.stroke(); } }
function joint(a, b, l1, l2, bend) { // elbow or knee position
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(l1 + l2 - .1, Math.hypot(dx, dy)) || 1;
  const q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)) * bend, k = Math.hypot(dx, dy) || 1;
  return [a[0] + dx / k * q - dy / k * h, a[1] + dy / k * q + dx / k * h];
}

// ---------- weapons and shields (drawn at the hand, pointing along +x) ----------
function blade(c, type, col) {
  const M = "#7a4a22";
  if (type === "gladius" || type === "sword") {
    const L = type === "sword" ? 33 : 37;
    shape(c, p => { p.moveTo(4, -3.6); p.lineTo(L - 8, -3.6); p.lineTo(L, 0); p.lineTo(L - 8, 3.6); p.lineTo(4, 3.6); p.closePath(); }, col);
    c.strokeStyle = "rgba(40,30,40,.35)"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(6, 0); c.lineTo(L - 8, 0); c.stroke();
    limb(c, [[3, -6], [3, 6]], 3, "#d9a441", 3); limb(c, [[-6, 0], [0, 0]], 3.5, M, 3);
  } else if (type === "sica") {
    shape(c, p => { p.moveTo(4, 3); p.quadraticCurveTo(22, 6, 37, -14); p.quadraticCurveTo(24, -5, 4, -4); p.closePath(); }, col);
    limb(c, [[3, -6], [3, 6]], 3, "#d9a441", 3); limb(c, [[-6, 0], [0, 0]], 3.5, M, 3);
  } else if (type === "spear") {
    limb(c, [[-38, 0], [44, 0]], 3.4, "#8d5a2b", 3.4);
    shape(c, p => { p.moveTo(42, -5); p.lineTo(62, 0); p.lineTo(42, 5); p.lineTo(46, 0); p.closePath(); }, col);
  } else if (type === "trident") {
    limb(c, [[-42, 0], [46, 0]], 3.4, "#7f5128", 3.4);
    c.lineCap = "round"; c.lineJoin = "round";
    for (const [w, k] of [[6.4, INK], [3, col]]) {
      c.strokeStyle = k; c.lineWidth = w; c.beginPath();
      c.moveTo(66, -10); c.lineTo(48, -10); c.lineTo(48, 10); c.lineTo(66, 10); c.moveTo(46, 0); c.lineTo(70, 0); c.stroke();
    }
  }
}
function shield(c, type, tm, metal) {
  if (type === "scutum") {
    shape(c, p => p.roundRect(-12, -33, 24, 66, [9, 9, 9, 9]), tm.c, 2.6);
    c.strokeStyle = metal.c; c.lineWidth = 2.6; c.beginPath(); c.roundRect(-8.6, -29.5, 17.2, 59, 6); c.stroke();
    c.strokeStyle = "#f3d27a"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -25); c.lineTo(0, -11); c.moveTo(0, 11); c.lineTo(0, 25); c.moveTo(-6, -20); c.lineTo(6, -14); c.moveTo(-6, 20); c.lineTo(6, 14); c.stroke();
    shape(c, p => p.ellipse(1, 0, 6, 8, 0, 0, 7), metal.l, 2);
  } else if (type === "parmula") {
    shape(c, p => p.roundRect(-9, -16, 18, 32, 4), tm.c, 2.4);
    c.strokeStyle = metal.c; c.lineWidth = 2.4; c.strokeRect(-5.6, -12.4, 11.2, 24.8);
    shape(c, p => p.ellipse(1, 0, 4, 5, 0, 0, 7), metal.l, 1.6);
  } else if (type === "round") {
    shape(c, p => p.ellipse(0, 0, 14, 20, 0, 0, 7), metal.c, 2.6);
    shape(c, p => p.ellipse(0, 0, 10.4, 15.6, 0, 0, 7), tm.c, 1.4);
    c.strokeStyle = "#f3d27a"; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.moveTo(Math.cos(a) * 4, Math.sin(a) * 6); c.lineTo(Math.cos(a) * 9, Math.sin(a) * 13); } c.stroke();
    shape(c, p => p.ellipse(1, 0, 4, 5.6, 0, 0, 7), metal.l, 1.6);
  }
}
const GEAR = {
  murmillo: { w: "gladius", s: "scutum" }, retiarius: { w: "trident" }, thraex: { w: "sica", s: "parmula" },
  hoplomachus: { w: "spear", s: "round" }, dimachaerus: { w: "sword", two: true }, cestus: { w: "fist" }
};

function head(c, f, tm, skin, hair, metal, blink) {
  const t = f.type;
  shape(c, p => p.ellipse(0, 0, 11, 12, 0, 0, 7), skin);
  const eye = () => { c.fillStyle = INK; c.fillRect(5, blink ? -1 : -3, 2.6, blink ? 1.4 : 4.4); c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(2.5, -6); c.lineTo(9, -4.4); c.stroke(); };
  const crest = (h, col) => shape(c, p => { p.moveTo(9, -11); p.quadraticCurveTo(6, -17 - h, -7, -15 - h * .8); p.quadraticCurveTo(-19, -11 - h * .3, -17, 4); p.quadraticCurveTo(-12, -6, -8, -9); p.closePath(); }, col);
  if (t === "retiarius") {
    shape(c, p => { p.moveTo(9, -8); p.quadraticCurveTo(2, -16, -7, -12); p.quadraticCurveTo(-15, -6, -12, 7); p.quadraticCurveTo(-7, 4, -6, -4); p.closePath(); }, hair);
    limb(c, [[-11, -4], [10, -6]], 3.2, tm.c, 2.4); limb(c, [[-11, -3], [-19, 3]], 2.6, tm.c, 2);
    eye(); return;
  }
  if (t === "cestus") {
    shape(c, p => { p.moveTo(9.5, 1); p.quadraticCurveTo(12, 13, 2, 14); p.quadraticCurveTo(-8, 12, -8, -1); p.quadraticCurveTo(-3, 5, 4, 3); p.closePath(); }, hair);
    shape(c, p => { p.moveTo(3, -12); p.quadraticCurveTo(-12, -14, -11, 2); p.quadraticCurveTo(-7, -4, -5, -8); p.closePath(); }, hair, 1.8);
    limb(c, [[-11, -5], [9, -8]], 2.6, tm.c, 2); eye(); return;
  }
  if (t === "dimachaerus") {
    eye(); crest(1, tm.c);
    shape(c, p => { p.moveTo(11, -5); p.quadraticCurveTo(9, -16, -2, -15); p.quadraticCurveTo(-13, -13, -13, 5); p.lineTo(-7, 8); p.lineTo(-5, -3); p.closePath(); }, metal.c);
    c.strokeStyle = metal.l; c.lineWidth = 2; c.beginPath(); c.arc(-1, -3, 9.5, -2.4, -1.1); c.stroke(); return;
  }
  // full helmets
  if (t === "hoplomachus") {
    crest(8, tm.c);
    shape(c, p => { p.moveTo(-12, 9); p.quadraticCurveTo(-15, -15, 0, -15); p.quadraticCurveTo(12, -14, 12, -3); p.lineTo(12.5, 9); p.lineTo(7, 12); p.lineTo(5, 3); p.lineTo(-3, 12); p.closePath(); }, metal.c);
    c.fillStyle = INK; c.beginPath(); c.moveTo(3, -4); c.lineTo(10, -5); c.lineTo(9, 0); c.lineTo(4, 1); c.fill();
  } else {
    if (t === "thraex") { crest(4, tm.c); limb(c, [[-7, -14], [-14, -32]], 4.4, tm.l, 3); limb(c, [[-3, -14], [-6, -30]], 3.6, tm.c, 3); }
    else shape(c, p => { p.moveTo(10, -12); p.lineTo(8, -23); p.quadraticCurveTo(-6, -31, -15, -17); p.lineTo(-13, -8); p.closePath(); }, tm.c);
    shape(c, p => { p.moveTo(-12, 10); p.quadraticCurveTo(-15, -15, 0, -15); p.quadraticCurveTo(13, -14, 12, 2); p.lineTo(8, 13); p.lineTo(-3, 13); p.closePath(); }, metal.c);
    shape(c, p => { p.moveTo(-18, -1); p.quadraticCurveTo(0, -8, 18, -4); p.lineTo(17, -.4); p.quadraticCurveTo(0, -3, -17, 4); p.closePath(); }, metal.d, 1.8);
    c.fillStyle = INK; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(4 + i * 3, 3.2, 1.1, 0, 7); c.arc(4 + i * 2.6, 7, 1.1, 0, 7); c.fill(); }
  }
  c.strokeStyle = metal.l; c.lineWidth = 2; c.beginPath(); c.arc(-1, -3, 9.5, -2.5, -1.3); c.stroke();
}

// Hand and body position for each moment of a move: x, y from the shoulder, r = weapon angle, l = body lean, c = crouch
const POSE = {
  slash: { idle: { x: 12, y: 21, r: -.95, l: .06, c: 2 }, lw: { x: -13, y: -10, r: -2.5, l: -.12, c: 3 }, lh: { x: 27, y: 8, r: .5, l: .26, c: 6 }, hw: { x: -8, y: -23, r: -2.9, l: -.24, c: 1 }, hh: { x: 25, y: 19, r: 1.05, l: .44, c: 11 } },
  slash2: { idle: { x: 12, y: 21, r: -.95, l: .06, c: 2 }, lw: { x: -6, y: 21, r: 2.4, l: .02, c: 5 }, lh: { x: 26, y: -7, r: -.75, l: .2, c: 2 }, hw: { x: -8, y: -23, r: -2.9, l: -.24, c: 1 }, hh: { x: 25, y: 19, r: 1.05, l: .44, c: 11 } },
  thrust: { idle: { x: 7, y: 17, r: -.12, l: .05, c: 2 }, lw: { x: -15, y: 9, r: -.03, l: -.1, c: 4 }, lh: { x: 29, y: 8, r: .03, l: .28, c: 7 }, hw: { x: -20, y: -6, r: .1, l: -.24, c: 5 }, hh: { x: 31, y: 7, r: .1, l: .46, c: 12 } },
  punch: { idle: { x: 15, y: 7, r: -.4, l: .1, c: 4 }, lw: { x: -4, y: 11, r: -.3, l: -.04, c: 5 }, lh: { x: 32, y: 1, r: 0, l: .3, c: 5 }, hw: { x: -13, y: 19, r: .4, l: -.18, c: 13 }, hh: { x: 25, y: -16, r: -1.1, l: .28, c: 0 } }
};
function mix(a, b, t) { t = ease(t); return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), r: lerp(a.r, b.r, t), l: lerp(a.l, b.l, t), c: lerp(a.c, b.c, t) }; }
function attackPose(P, m, t, h) {
  const W = P[h ? "hw" : "lw"], H = P[h ? "hh" : "lh"];
  if (t < m.w) return mix(P.idle, W, t / (m.w * .75));
  if (t < m.w + m.a) return mix(W, H, (t - m.w) / (m.a * .8));
  return mix(H, P.idle, (t - m.w - m.a - m.r * .25) / (m.r * .75));
}

function drawFighter(c, f, now) {
  const T = TYPES[f.type], tm = TEAMS[f.team % 4], ds = depth(f.y) * f.scale;
  if (f.gone) return;
  c.save();
  c.translate(f.x, f.y);
  // shadow and team ring
  const sh = 1 - Math.min(.5, f.z / 200);
  c.globalAlpha = f.fade === undefined ? 1 : f.fade;
  c.fillStyle = "rgba(70,30,10,.34)"; c.beginPath(); c.ellipse(0, 1, (T.beast ? 42 : 25) * ds * sh, 8 * ds * sh, 0, 0, 7); c.fill();
  if (f.state !== "dead") { c.strokeStyle = f.me ? "#fff4b8" : tm.c; c.globalAlpha *= f.me ? .95 : .7; c.lineWidth = f.me ? 3.4 : 2.6; c.beginPath(); c.ellipse(0, 1, (T.beast ? 44 : 28) * ds, 10 * ds, 0, 0, 7); c.stroke(); c.globalAlpha = f.fade === undefined ? 1 : f.fade; }
  c.translate(0, -f.z * depth(f.y));
  c.scale(ds * f.face, ds);
  if (T.beast) drawLion(c, f, tm, now); else drawMan(c, f, T, tm, now);
  c.restore();
}

function drawMan(c, f, T, tm, now) {
  const look = f.look, skin = SKINS[look % 5], hair = HAIR[(look >> 3) % 5], up = f.up || {}, G = GEAR[f.type];
  const armLv = up.arm || 0, strLv = up.str || 0;
  const metal = METALS[f.boss ? 3 : armLv >= 8 ? 3 : armLv >= 5 ? 2 : armLv >= 2 ? 1 : 0], bl = BLADES[f.boss ? 3 : strLv >= 9 ? 3 : strLv >= 6 ? 2 : strLv >= 3 ? 1 : 0];
  const P = POSE[T.style === "slash" && f.alt && f.state === "light" ? "slash2" : T.style];
  const speed = Math.hypot(f.mvx, f.mvy), walk = speed > 8, t = f.t, br = Math.sin(now * 2.6 + look) * .8;
  let q = { ...P.idle }, sx = 17, sy = 20, sTop = false, spin = 0, fall = 0;
  const hasS = !!G.s;
  if (f.state === "light" || f.state === "heavy") { const h = f.state === "heavy"; q = attackPose(P, h ? T.heavy : T.light, t * f.haste, h); sx = 9; }
  else if (f.state === "block") { q = { x: -6, y: 16, r: T.style === "thrust" ? -.1 : -1.5, l: -.04, c: 7 }; sx = 23; sy = 9; sTop = true; if (!hasS) q = { x: 17, y: 5, r: -1.35, l: -.08, c: 7 }; }
  else if (f.state === "stun") { q = { x: 2, y: 27, r: .7, l: -.24 + Math.sin(t * 9) * .05, c: 7 }; sx = 5; sy = 27; }
  else if (f.state === "dodge") { spin = t / f.dur * Math.PI * 2 * (Math.sign(f.dvx || 1) * f.face || 1); q.c = 17; q.l = .5; }
  else if (f.state === "special") {
    if (f.type === "murmillo") { q = { x: -10, y: 14, r: -.4, l: t < .12 ? -.1 : .42, c: 9 }; sx = 25; sy = 8; sTop = true; }
    else if (f.type === "dimachaerus") { q = { x: 27, y: 8, r: 0, l: .05, c: 5 }; }
    else if (f.type === "cestus") { q = t < .16 ? mix(P.idle, P.hw, t / .14) : mix(P.hw, { x: 16, y: -34, r: -1.5, l: -.12, c: -5 }, (t - .16) / .12); }
    else if (f.type === "retiarius" || f.type === "hoplomachus") { q = t < .22 ? mix(P.idle, { x: -18, y: -17, r: -.15, l: -.26, c: 3 }, t / .18) : mix({ x: -18, y: -17, r: -.15, l: -.26, c: 3 }, { x: 28, y: -2, r: .3, l: .38, c: 6 }, (t - .22) / .1); }
    else if (f.type === "thraex") { q = t < .5 ? mix(P.idle, { x: -7, y: -27, r: -2.6, l: -.12, c: -4 }, t / .2) : mix({ x: -7, y: -27, r: -2.6, l: -.1, c: 0 }, P.hh, (t - .5) / .1); }
  } else if (f.state === "dead") { fall = ease(t / .45); q = { x: -4, y: 24, r: 1.2, l: -.1, c: 4 }; sx = 4; sy = 28; }
  else if (f.cheer) { q = { x: 6, y: -33 + Math.sin(now * 8) * 3, r: -1.5, l: -.04, c: 0 }; }

  if (fall) { c.translate(-6 * fall, -7 * fall); c.rotate(-fall * 1.5); }
  if (spin) { c.translate(0, -34); c.rotate(spin); c.scale(.92, .92); c.translate(0, 34); }
  const twirl = f.state === "special" && f.type === "dimachaerus" && t > .1 && t < .95 ? Math.cos((t - .1) * 37) : 1;
  if (twirl !== 1) c.scale(Math.abs(twirl) < .25 ? .25 * (Math.sign(twirl) || 1) : twirl, 1);

  const hip = [0, -49 + q.c], sho = [Math.sin(q.l) * 33, hip[1] - Math.cos(q.l) * 32 + br * .5];
  // legs
  const dirw = walk ? Math.sign(f.mvx * f.face) || 1 : 0, ph = f.walk || 0;
  const foot = k => {
    if (f.state === "special" && f.z > 6) return k ? [14, -14] : [-15, -8];
    if (fall) return k ? [9, 0] : [-7, 0];
    if (walk && (f.state === "idle" || f.state === "block")) { const a = ph + k * Math.PI; return [Math.sin(a) * 18 * dirw + 1, -Math.max(0, Math.cos(a)) * 10]; }
    const wide = f.state === "heavy" || f.state === "special" ? 19 : f.state === "light" ? 16 : 11;
    return k ? [wide + q.l * 14, 0] : [-wide + 1, 0];
  };
  const leg = k => {
    const F = foot(k), H = [hip[0] + (k ? 4 : -4), hip[1]], K = joint(H, F, 27, 26, -1);
    limb(c, [H, K, F], 9.5, k ? skin : shade(skin, -.14));
    const s = [lerp(K[0], F[0], .25), lerp(K[1], F[1], .25)];
    if (armLv >= 1 || hasS || f.boss) limb(c, [s, [lerp(K[0], F[0], .85), lerp(K[1], F[1], .85)]], 9, k ? metal.c : metal.d, 2.4);
    limb(c, [[F[0] - 2, F[1] - 1], [F[0] + 7, F[1] - .5]], 5.6, "#6d3f1f", 3);
  };
  // the far arm: shield, second sword, net or fist
  const farHand = () => {
    let h = [sho[0] + sx, sho[1] + sy];
    if (G.two || G.w === "fist") {
      h = [sho[0] + 15, sho[1] + 13];
      if (f.state === "light" || f.state === "heavy") h = [sho[0] + (f.alt ? 14 : 4), sho[1] + 8];
      if (f.state === "block") h = [sho[0] + 19, sho[1] + 1];
      if (f.state === "special" && G.two) h = [sho[0] - 27, sho[1] + 8];
      if (f.state === "dead" || f.state === "stun") h = [sho[0] - 5, sho[1] + 27];
    }
    if (f.type === "retiarius") h = [sho[0] + Math.cos(q.r) * 16 + q.x + 4, sho[1] + q.y + Math.sin(q.r) * 16 + 2];
    if (f.cheer) h = [sho[0] + 14, sho[1] + 18];
    return h;
  };
  const fh = farHand();
  leg(0);
  const S0 = [sho[0] + 3, sho[1] + 3], E0 = joint(S0, fh, 18, 18, 1);
  limb(c, [S0, E0, fh], 8, shade(skin, -.14));
  if (G.two) { c.save(); c.translate(fh[0], fh[1]); c.rotate(f.state === "special" ? Math.PI : f.state === "block" ? -1.9 : f.state === "dead" ? 1.8 : -.35); blade(c, G.w, bl); c.restore(); }
  if (G.w === "fist") fist(c, fh, metal, strLv, true);
  const drawShield = () => { if (hasS) { c.save(); c.translate(fh[0] + 3, fh[1] + (G.s === "scutum" ? 3 : 0)); c.rotate(q.l * .4 + (fall ? 1 : 0)); if (G.s === "round" || G.s === "parmula") c.scale(1.12, 1.12); shield(c, G.s, tm, metal); c.restore(); } };
  if (!sTop) drawShield();
  leg(1);
  // body
  const bx = (hip[0] + sho[0]) / 2;
  shape(c, p => { p.moveTo(hip[0] - 9, hip[1] + 3); p.quadraticCurveTo(bx - 13, (hip[1] + sho[1]) / 2, sho[0] - 14, sho[1] + 1); p.quadraticCurveTo(sho[0], sho[1] - 9, sho[0] + 14, sho[1] + 2); p.quadraticCurveTo(bx + 14, (hip[1] + sho[1]) / 2, hip[0] + 9, hip[1] + 3); p.closePath(); }, armLv >= 3 || f.boss ? metal.c : tm.c, 2.4);
  c.strokeStyle = armLv >= 3 || f.boss ? metal.d : tm.d; c.lineWidth = 1.8; c.beginPath();
  c.moveTo(sho[0] + 1, sho[1] + 12); c.quadraticCurveTo(sho[0] + 8, sho[1] + 15, sho[0] + 11, sho[1] + 9); c.moveTo(bx + 4, sho[1] + 16); c.lineTo(hip[0] + 4, hip[1] - 6); c.stroke();
  // loincloth and wide belt
  const sw = walk ? Math.sin(ph * 2) * 2.5 : 0;
  shape(c, p => { p.moveTo(hip[0] - 11, hip[1] - 2); p.lineTo(hip[0] + 11, hip[1] - 2); p.lineTo(hip[0] + 12 + sw, hip[1] + 15); p.lineTo(hip[0] + 4 + sw, hip[1] + 13); p.lineTo(hip[0] + 1 + sw, hip[1] + 21); p.lineTo(hip[0] - 5 + sw, hip[1] + 13); p.lineTo(hip[0] - 13 + sw, hip[1] + 14); p.closePath(); }, tm.c);
  c.strokeStyle = "#fff6e6"; c.lineWidth = 2.6; c.lineJoin = "round"; c.beginPath(); c.moveTo(hip[0] + 10 + sw, hip[1] + 11); c.lineTo(hip[0] + 4 + sw, hip[1] + 9.5); c.lineTo(hip[0] + 1 + sw, hip[1] + 16); c.lineTo(hip[0] - 4 + sw, hip[1] + 9.5); c.lineTo(hip[0] - 11 + sw, hip[1] + 10); c.stroke();
  shape(c, p => p.roundRect(hip[0] - 11, hip[1] - 7, 22, 8, 2), metal.c, 2); c.fillStyle = metal.l; c.fillRect(hip[0] - 7, hip[1] - 5, 3, 3); c.fillRect(hip[0] - 1, hip[1] - 5, 3, 3); c.fillRect(hip[0] + 5, hip[1] - 5, 3, 3);
  // head
  c.save(); c.translate(sho[0] + 3 + q.l * 8, sho[1] - 16); c.rotate(q.l * .45); c.scale(1.08, 1.08); head(c, f, tm, skin, hair, metal, f.state === "stun" || f.state === "dead" || (now * .7 + look) % 3 < .08); c.restore();
  if (sTop) drawShield();
  // the weapon arm
  const S1 = [sho[0] - 6, sho[1] + 4], wh = [sho[0] + q.x, sho[1] + q.y], E1 = joint(S1, wh, 19, 19, 1);
  const thrown = f.state === "special" && f.fired && (f.type === "hoplomachus");
  const W = () => { if (G.w !== "fist" && !thrown) { c.save(); c.translate(wh[0], wh[1]); c.rotate(q.r); blade(c, G.w, bl); c.restore(); } };
  W();
  limb(c, [S1, E1, wh], 9, skin);
  if (f.type !== "cestus") { // padded arm guard
    c.strokeStyle = tm.d; c.lineWidth = 2.4; for (let i = 1; i < 4; i++) { const k = i / 4, mx = lerp(E1[0], wh[0], k), my = lerp(E1[1], wh[1], k), a = Math.atan2(wh[1] - E1[1], wh[0] - E1[0]) + Math.PI / 2; c.beginPath(); c.moveTo(mx - Math.cos(a) * 4.4, my - Math.sin(a) * 4.4); c.lineTo(mx + Math.cos(a) * 4.4, my + Math.sin(a) * 4.4); c.stroke(); }
  }
  if (armLv >= 2 || f.type === "retiarius" || f.boss) shape(c, p => { p.arc(S1[0], S1[1], 9, Math.PI * .95, Math.PI * 2.1); p.closePath(); }, metal.c, 2);
  if (G.w === "fist") fist(c, wh, metal, strLv); else { c.fillStyle = skin; c.beginPath(); c.arc(wh[0], wh[1], 5, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); }
  if (f.type === "retiarius" && !(f.state === "special" && f.fired) && f.cd < f.cdMax * .7) { c.strokeStyle = "#e8d9b0"; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(hip[0] - 10 + i * 3, hip[1] + 1); c.quadraticCurveTo(hip[0] - 17 + i * 3, hip[1] + 12, hip[0] - 8 + i * 2, hip[1] + 20); } c.stroke(); }
  swoosh(c, f, T, sho, q);
  overlays(c, f, now, -112);
}
function fist(c, h, metal, lv, far) {
  shape(c, p => p.arc(h[0] + 2, h[1], 7.5, 0, 7), far ? "#5f3417" : "#7d4720", 2);
  limb(c, [[h[0] + 6, h[1] - 5], [h[0] + 7, h[1] + 5]], 3, metal.l, 2.4);
  if (lv >= 3) for (const k of [-4, 0, 4]) shape(c, p => { p.moveTo(h[0] + 8, h[1] + k - 2); p.lineTo(h[0] + 14, h[1] + k); p.lineTo(h[0] + 8, h[1] + k + 2); }, metal.l, 1.2);
}
function swoosh(c, f, T, sho, q) {
  if (f.state === "light" || f.state === "heavy") {
    const h = f.state === "heavy", m = h ? T.heavy : T.light, k = (f.t * f.haste - m.w) / (m.a + .06);
    if (k < 0 || k > 1) return;
    c.globalAlpha *= (1 - k) * .75; c.fillStyle = h ? "#ffe9a8" : "#ffffff"; c.strokeStyle = c.fillStyle; const R = T.reach * .93;
    if (T.style === "thrust") { c.lineWidth = h ? 7 : 4; c.lineCap = "round"; c.beginPath(); c.moveTo(sho[0] + 14, sho[1] + q.y - 5); c.lineTo(R + 4, sho[1] + q.y - 5); c.stroke(); c.lineWidth = 2; c.beginPath(); c.moveTo(sho[0] + 22, sho[1] + q.y + 7); c.lineTo(R - 10, sho[1] + q.y + 7); c.stroke(); }
    else { const up = f.alt && !h && T.style === "slash", a0 = h ? -1.7 : -1.15, a1 = h ? .95 : .55; c.beginPath(); c.arc(sho[0], sho[1] + 10, R - 4, a0, a1); c.arc(sho[0] + (up ? 5 : 3), sho[1] + (up ? 5 : 15), R - (h ? 17 : 13), a1, a0, true); c.closePath(); if (T.style !== "punch" || h) c.fill(); }
    c.globalAlpha = f.fade === undefined ? 1 : f.fade;
  }
  if (f.state === "special" && f.type === "dimachaerus" && f.t > .1 && f.t < .95) { c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 4; for (let i = 0; i < 2; i++) { const a = f.t * 24 + i * Math.PI; c.beginPath(); c.ellipse(0, -62, 62, 17, 0, a, a + 1.9); c.stroke(); } }
  if (f.state === "special" && f.type === "murmillo" && f.t > .12 && f.t < .42) { c.strokeStyle = "rgba(255,240,190,.8)"; c.lineWidth = 4; c.beginPath(); c.arc(16, -62, 38, -1.1, 1.1); c.stroke(); }
}
function overlays(c, f, now, top) {
  if (f.state !== "dead" && (f.pow > 0 || f.fast > 0)) { // carrying a crowd gift
    let x = f.pow > 0 && f.fast > 0 ? -13 : 0; for (const [on, k] of [[f.pow, "laurel"], [f.fast, "sandals"]]) if (on > 0) { c.save(); c.translate(x, top - 30 + Math.sin(now * 6) * 2); c.scale(f.face * .8, .8); giftIcon(c, k); c.restore(); x += 26; }
  }
  if (f.root > 0 && f.state !== "dead") {
    c.strokeStyle = "#f2e6c4"; c.lineWidth = 1.8; c.beginPath();
    for (let i = -3; i <= 3; i++) { c.moveTo(i * 5, top + 6); c.quadraticCurveTo(i * 11, -50, i * 11, -3); }
    for (let i = 0; i < 6; i++) { const y = top + 18 + i * 17, w = 15 + i * 3.6; c.moveTo(-w, y); c.quadraticCurveTo(0, y + 8, w, y); } c.stroke();
  }
  if (f.state === "stun" && f.dur > .55) for (let i = 0; i < 3; i++) { const a = now * 6 + i * 2.1; star(c, Math.cos(a) * 17, top - 8 + Math.sin(a) * 5, 5, "#ffd84a"); }
}
function star(c, x, y, r, col) { c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); c.stroke(); }

function drawLion(c, f, tm, now) {
  const body = "#d9963f", dark = "#b06f28", mane = f.boss ? "#3b1f14" : "#8a4a1c", t = f.t;
  const walk = Math.hypot(f.mvx, f.mvy) > 8, ph = (f.walk || 0) * 1.15; let rear = 0, paw = 0, jaw = 0, fall = 0;
  if (f.state === "light" || f.state === "heavy") { const m = f.state === "heavy" ? TYPES.lion.heavy : TYPES.lion.light, q = t * f.haste; rear = q < m.w ? ease(q / m.w) : 1 - ease((q - m.w) / (m.a + m.r)); paw = q > m.w ? 1 - ease((q - m.w) / (m.a + m.r)) : 0; jaw = rear; }
  if (f.state === "special") { rear = f.z > 5 ? .8 : .3; paw = f.z > 5 ? .8 : 0; jaw = 1; }
  if (f.state === "dead") fall = ease(t / .45);
  if (fall) { c.translate(0, -4 * fall); c.rotate(-.1 * fall); c.scale(1, 1 - .45 * fall); }
  if (f.state === "dodge") c.translate(0, -Math.sin(t / f.dur * Math.PI) * 18);
  const lift = -rear * .32, by = -38;
  // tail
  const tw = Math.sin(now * 4 + f.look) * 6;
  c.save(); c.translate(-30, by - 4); c.lineCap = "round"; for (const [w, k] of [[8, INK], [4.4, body]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-26, 2, -30, -20 + tw); c.stroke(); } shape(c, p => p.ellipse(-30, -24 + tw, 5, 7, 0, 0, 7), mane); c.restore();
  const L = (x, k, far, front) => {
    const a = ph + k, F = walk ? [x + Math.sin(a) * 15 * (Math.sign(f.mvx * f.face) || 1), -Math.max(0, Math.cos(a)) * 9] : [x + (front ? 3 : -3), 0];
    if (front && paw > .02) { F[0] += 30 * paw; F[1] -= 34 * paw; } else if (front && rear > .02) F[1] -= 14 * rear;
    const H = [x, by + 6 + (front ? lift * 32 : 0)], K = joint(H, F, 19, 18, front ? 1 : -1); limb(c, [H, K, F], 9.5, far ? dark : body); limb(c, [[F[0], F[1] - 1.5], [F[0] + 6, F[1] - 1]], 6.5, far ? dark : body, 3);
  };
  L(-24, 0, true); L(20, Math.PI, true, true);
  c.save(); c.translate(-22, by); c.rotate(lift);
  shape(c, p => { p.moveTo(-11, 2); p.quadraticCurveTo(-13, -15, 6, -14); p.quadraticCurveTo(26, -10, 46, -18); p.quadraticCurveTo(60, -10, 56, 8); p.quadraticCurveTo(40, 19, 22, 12); p.quadraticCurveTo(4, 18, -6, 14); p.closePath(); }, body, 2.6);
  limb(c, [[20, -13], [20, 12]], 5, tm.c, 2.6); // team sash
  c.save(); c.translate(56, -18);
  shape(c, p => { for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 26 : 20; p.lineTo(Math.cos(a) * r - 3, Math.sin(a) * r); } p.closePath(); }, mane, 2.6);
  if (jaw > .1) shape(c, p => { p.moveTo(4, 4); p.lineTo(20, 7 + jaw * 8); p.lineTo(12, 11 + jaw * 8); p.lineTo(0, 10); p.closePath(); }, dark, 2);
  shape(c, p => { p.moveTo(-8, -8); p.quadraticCurveTo(2, -16, 12, -8); p.lineTo(23, -2); p.quadraticCurveTo(26, 5, 19, 7); p.lineTo(4, 9); p.quadraticCurveTo(-10, 8, -8, -8); p.closePath(); }, body, 2.4);
  if (jaw > .3) { c.fillStyle = "#fff"; c.beginPath(); c.moveTo(17, 7); c.lineTo(19, 13); c.lineTo(21, 6); c.moveTo(10, 8); c.lineTo(12, 13); c.lineTo(14, 8); c.fill(); }
  c.fillStyle = INK; c.beginPath(); c.ellipse(23, -1, 3, 2.6, 0, 0, 7); c.fill(); if (f.state === "dead") c.fillRect(6, -4, 6, 1.6); else { c.beginPath(); c.arc(9, -4, 2, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(4, -9); c.lineTo(12, -7); c.stroke(); }
  shape(c, p => p.ellipse(-6, -14, 5, 6, -.4, 0, 7), dark, 2);
  c.restore(); c.restore();
  L(-18, Math.PI, false); L(28, 0, false, true);
  if (paw > .2) { c.strokeStyle = "rgba(255,255,255," + paw * .8 + ")"; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(48 + i * 6, -62 + i * 3); c.quadraticCurveTo(66 + i * 5, -44, 56 + i * 5, -22); } c.stroke(); }
  overlays(c, f, now, -84);
}
const shadeCache = {};
function shade(hex, k) {
  const id = hex + k; if (shadeCache[id]) return shadeCache[id];
  const n = parseInt(hex.slice(1), 16), g = v => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255);
  return shadeCache[id] = `rgb(${g(n >> 16)},${g(n >> 8 & 255)},${g(n & 255)})`;
}

function drawProjectile(c, p) {
  c.save(); c.translate(p.x, p.y); const d = depth(p.y);
  c.fillStyle = "rgba(70,30,10,.3)"; c.beginPath(); c.ellipse(0, 0, 20 * d, 4 * d, 0, 0, 7); c.fill();
  c.translate(0, -66 * d); c.scale(d * Math.sign(p.vx), d);
  if (p.kind === "javelin") { c.translate(-20, 0); blade(c, "spear", "#dfe5ea"); c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 2; c.beginPath(); c.moveTo(-44, -3); c.lineTo(-90, -3); c.moveTo(-44, 4); c.lineTo(-74, 4); c.stroke(); }
  else {
    const r = 10 + Math.min(1, p.t / .25) * 24; c.rotate(p.t * 5); c.strokeStyle = "#f6ecd0"; c.lineWidth = 1.8; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } for (const k of [.4, .7, 1]) { c.moveTo(r * k, 0); for (let i = 1; i <= 8; i++) c.lineTo(Math.cos(i * Math.PI / 4) * r * k, Math.sin(i * Math.PI / 4) * r * k); } c.stroke();
    c.fillStyle = "#6c6f75"; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 2.6, 0, 7); c.fill(); }
  }
  c.restore();
}

// ---------- The arena: white marble in the sun, with the sea behind it (painted once, then reused) ----------
const STAGE = { bg: null, crowd: [] };
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function buildArena(q) {
  const mk = () => { const k = document.createElement("canvas"); k.width = BGW * q; k.height = BGH * q; const x = k.getContext("2d"); x.scale(q, q); x.translate(-BGX, -BGY); return [k, x]; };
  const [bg, c] = mk(), R = seeded(77), L = BGX, W = BGW;
  let g = c.createLinearGradient(0, BGY, 0, 130); g.addColorStop(0, "#4fb4ea"); g.addColorStop(1, "#d6f1fb"); c.fillStyle = g; c.fillRect(L, BGY, W, 400);
  c.fillStyle = "rgba(255,255,255,.75)"; for (const [x, y, s] of [[120, -90, 1.2], [520, -130, .9], [980, -70, 1.4], [1360, -120, 1]]) for (const [a, b, r] of [[0, 0, 30], [32, -10, 36], [70, 2, 28], [36, 10, 30]]) { c.beginPath(); c.ellipse(x + a * s, y + b * s, r * s * 1.3, r * s * .6, 0, 0, 7); c.fill(); }
  const curve = (x, k) => k * Math.pow((x - 640) / 900, 2); // the stands wrap around, so edges sit lower
  const band = (y0, y1, k, col) => { c.fillStyle = col; c.beginPath(); for (let x = L; x <= L + W; x += 20) c.lineTo(x, y0 + curve(x, k)); for (let x = L + W; x >= L; x -= 20) c.lineTo(x, y1 + curve(x, k)); c.fill(); };
  // the sea and a few islands
  band(20, 110, 46, "#1f8fc4"); band(20, 25, 46, "#8fd6ef"); c.fillStyle = "#7fb0a0"; for (const [x, k] of [[-60, 1.2], [330, .8], [900, 1.3], [1330, .9]]) { c.beginPath(); c.ellipse(x, 22 + curve(x, 46), 90 * k, 34 * k, 0, Math.PI, 0); c.fill(); }
  c.fillStyle = "#fff"; for (const x of [140, 600, 1130]) { const y = curve(x, 46) + 44; c.beginPath(); c.moveTo(x, y - 30); c.lineTo(x + 20, y - 4); c.lineTo(x, y - 4); c.fill(); c.fillRect(x - 12, y - 1, 36, 5); }
  // marble columns you can see through
  band(-34, -12, 46, "#fffdf6"); band(-14, -9, 46, "#cfd8dc"); band(-34, -30, 46, "#2f86d6"); band(80, 100, 46, "#f3eee2");
  for (let x = L + 6; x < L + W; x += 78) { const y = curve(x + 10, 46); c.fillStyle = "#fffdf6"; c.fillRect(x, y - 10, 20, 92); c.fillStyle = "#d3dbdd"; c.fillRect(x + 13, y - 4, 7, 82); c.fillRect(x + 5, y - 4, 2, 82); c.fillStyle = "#fff"; c.fillRect(x - 5, y - 12, 30, 9); c.fillRect(x - 5, y + 74, 30, 9); }
  // striped sun shades between the columns
  for (let x = L + 84, i = 0; x < L + W; x += 156, i++) for (let k = 0; k < 6; k++) { const y = curve(x + 39, 46) - 10, x0 = x + 20 + k * 9.7; c.fillStyle = k % 2 ? "#fff" : i % 2 ? "#ffb23f" : "#2f86d6"; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + 9.7, y); c.lineTo(x0 + 9.7, y + 20); c.arc(x0 + 4.85, y + 20, 4.85, 0, Math.PI); c.fill(); }
  // seating
  band(92, 300, 44, "#d9cdb6"); for (let i = 0; i < 6; i++) band(98 + i * 30, 104 + i * 30, 44, "#f5efe1");
  // wall with a Greek key pattern
  band(268, 352, 40, "#fbf6ea"); band(262, 274, 40, "#ffffff"); band(338, 356, 40, "#c9bfa8"); band(284, 288, 40, "#2f86d6"); band(320, 324, 40, "#2f86d6");
  c.strokeStyle = "#2f86d6"; c.lineWidth = 4; for (let x = L; x < L + W; x += 34) { const y = curve(x, 40) + 292; c.beginPath(); c.moveTo(x, y + 24); c.lineTo(x, y); c.lineTo(x + 25, y); c.lineTo(x + 25, y + 18); c.lineTo(x + 10, y + 18); c.lineTo(x + 10, y + 9); c.lineTo(x + 17, y + 9); c.stroke(); }
  const gate = (x, w) => { const y = curve(x, 40); c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(x - w - 9, 354 + y); c.lineTo(x - w - 9, 300 + y); c.arc(x, 304 + y, w + 9, Math.PI, 0); c.lineTo(x + w + 9, 354 + y); c.fill(); c.fillStyle = "#2f4a63"; c.beginPath(); c.moveTo(x - w, 354 + y); c.lineTo(x - w, 304 + y); c.arc(x, 304 + y, w, Math.PI, 0); c.lineTo(x + w, 354 + y); c.fill(); c.strokeStyle = "#9fb4c4"; c.lineWidth = 3; c.beginPath(); for (let i = -3; i < 4; i++) { c.moveTo(x + i * w / 3.6, 278 + y); c.lineTo(x + i * w / 3.6, 354 + y); } c.moveTo(x - w, 308 + y); c.lineTo(x + w, 308 + y); c.moveTo(x - w, 330 + y); c.lineTo(x + w, 330 + y); c.stroke(); };
  gate(190, 27); gate(1090, 27);
  // sand
  g = c.createLinearGradient(0, 340, 0, 900); g.addColorStop(0, "#e9d29b"); g.addColorStop(.35, "#f8e8bd"); g.addColorStop(1, "#ecd49a"); c.fillStyle = g;
  c.beginPath(); for (let x = L; x <= L + W; x += 20) c.lineTo(x, 352 + curve(x, 40)); c.lineTo(L + W, BGY + BGH); c.lineTo(L, BGY + BGH); c.fill();
  c.fillStyle = "rgba(90,80,60,.2)"; c.beginPath(); for (let x = L; x <= L + W; x += 20) c.lineTo(x, 352 + curve(x, 40)); for (let x = L + W; x >= L; x -= 20) c.lineTo(x, 374 + curve(x, 52)); c.fill();
  c.strokeStyle = "rgba(196,150,80,.38)"; c.lineWidth = 3; for (const k of [1, .55]) { c.beginPath(); c.ellipse(ARENA.x, ARENA.y + 12, (ARENA.rx + 36) * k, (ARENA.ry + 24) * k, 0, 0, 7); c.stroke(); }
  for (let i = 0; i < 1500; i++) { const x = L + R() * W, y = 385 + Math.pow(R(), .8) * 520, s = .6 + (y - 380) / 300; c.fillStyle = R() < .5 ? "rgba(190,145,80,.24)" : "rgba(255,252,236,.6)"; c.beginPath(); c.ellipse(x, y, (1 + R() * 4) * s, (.6 + R() * 1.2) * s, 0, 0, 7); c.fill(); }
  // emperor's box: a little marble temple
  c.fillStyle = "#fffdf6"; c.fillRect(566, 176, 148, 96); c.fillStyle = "#5aa9dc"; c.fillRect(578, 188, 124, 62); c.fillStyle = "#fffdf6"; c.beginPath(); c.moveTo(552, 180); c.lineTo(640, 142); c.lineTo(728, 180); c.fill(); c.strokeStyle = "#2f86d6"; c.lineWidth = 4; c.beginPath(); c.moveTo(568, 175); c.lineTo(640, 146); c.lineTo(712, 175); c.closePath(); c.stroke();
  for (const x of [568, 588, 678, 698]) { c.fillStyle = "#ffffff"; c.fillRect(x, 182, 13, 66); c.fillStyle = "#cfd8dc"; c.fillRect(x + 9, 182, 4, 66); }
  STAGE.bg = bg;
  // crowd: two halves that bounce in turn
  STAGE.crowd = [mk(), mk()].map(a => a[0]);
  const cx = STAGE.crowd.map(k => { const x = k.getContext("2d"); return x; });
  const robe = ["#ffffff", "#ffd76b", "#ff8a65", "#6cc3e8", "#ffb23f", "#c58be0", "#8fce72", "#fff4dc", "#f49ab0"];
  for (let r = 0; r < 6; r++) for (let x = L + (r % 2) * 9; x < L + W; x += 18) {
    const y = 112 + r * 26.5 + curve(x, 44) + R() * 4; if (x > 548 && x < 732 && y > 140) continue; if (R() < .06) continue;
    const c2 = cx[R() < .5 ? 0 : 1], xx = x + R() * 5, sk = SKINS[(R() * 5) | 0]; c2.fillStyle = robe[(R() * 9) | 0]; c2.beginPath(); c2.ellipse(xx, y + 12, 8, 10, 0, 0, 7); c2.fill();
    if (R() < .25) { c2.strokeStyle = sk; c2.lineWidth = 3; c2.lineCap = "round"; c2.beginPath(); c2.moveTo(xx - 6, y + 8); c2.lineTo(xx - 9, y - 7); c2.moveTo(xx + 6, y + 8); c2.lineTo(xx + 9, y - 7); c2.stroke(); }
    c2.fillStyle = sk; c2.beginPath(); c2.arc(xx, y, 5.6, 0, 7); c2.fill(); c2.fillStyle = HAIR[(R() * 5) | 0]; c2.beginPath(); c2.arc(xx, y - 1.4, 5.8, Math.PI, 0); c2.fill();
  }
}
function drawArena(c, now, hype) {
  c.drawImage(STAGE.bg, BGX, BGY, BGW, BGH);
  const b = 1.2 + hype * 7, s = 3 + hype * 7;
  STAGE.crowd.forEach((k, i) => c.drawImage(k, BGX, BGY - Math.abs(Math.sin(now * s + i * 1.6)) * b, BGW, BGH));
  // re-cover the crowd's feet with the wall top, then the emperor
  c.fillStyle = "#ffffff"; c.beginPath(); for (let x = BGX; x <= BGX + BGW; x += 40) c.lineTo(x, 262 + 40 * Math.pow((x - 640) / 900, 2)); for (let x = BGX + BGW; x >= BGX; x -= 40) c.lineTo(x, 273 + 40 * Math.pow((x - 640) / 900, 2)); c.fill();
  c.save(); c.beginPath(); c.rect(583, 150, 114, 92); c.clip();
  c.fillStyle = "#a05bc8"; c.beginPath(); c.ellipse(640, 240, 19, 26, 0, 0, 7); c.fill(); c.fillStyle = "#f6e7c8"; c.beginPath(); c.moveTo(628, 220); c.lineTo(652, 242); c.lineTo(640, 244); c.fill();
  c.fillStyle = SKINS[0]; c.beginPath(); c.arc(640, 207, 9, 0, 7); c.fill(); c.fillStyle = "#e9e2d2"; c.beginPath(); c.arc(640, 205, 9.4, Math.PI, 0); c.fill(); c.strokeStyle = "#f0c040"; c.lineWidth = 3; c.beginPath(); c.arc(640, 206, 9, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
  const arm = hype > .45 ? Math.sin(now * 9) * 3 : 0; if (hype > .45) limb(c, [[654, 226], [666, 212 + arm], [668, 200 + arm]], 5, SKINS[0], 0);
  c.restore();
  c.fillStyle = "#2f86d6"; c.fillRect(566, 246, 148, 20); c.fillStyle = "#fff"; for (let i = 0; i < 9; i++) c.fillRect(572 + i * 16, 253, 9, 6);
}

// ---------- Gifts the crowd throws in ----------
function giftIcon(c, k) {
  if (k === "bread") { shape(c, p => p.ellipse(0, 0, 15, 10, 0, 0, 7), "#e39a48"); c.strokeStyle = "#fff0cf"; c.lineWidth = 2.6; c.lineCap = "round"; c.beginPath(); for (const x of [-7, 0, 7]) { c.moveTo(x - 2, 4); c.lineTo(x + 2, -5); } c.stroke(); }
  else if (k === "laurel") { for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = .5 + i * .5; shape(c, p => p.ellipse(s * Math.sin(a) * 12, Math.cos(a) * 12, 5.4, 3, s * (Math.PI / 2 - a) + s * .5, 0, 7), i % 2 ? "#ffcf3f" : "#ffe27a", 1.5); } }
  else { shape(c, p => { p.moveTo(-13, 6); p.lineTo(13, 6); p.quadraticCurveTo(16, 1, 8, 0); p.lineTo(-2, -4); p.lineTo(-4, -11); p.lineTo(-12, -11); p.closePath(); }, "#c07a3a"); shape(c, p => { p.moveTo(-6, -7); p.lineTo(-22, -14); p.lineTo(-17, -7); p.lineTo(-21, -4); p.lineTo(-10, -1); p.closePath(); }, "#ffffff", 1.8); }
}
const GIFT_GLOW = { bread: "#ff8a65", laurel: "#ffc52e", sandals: "#4fb4ea" };
function drawGift(c, g, now) {
  const d = depth(g.y), z = g.z > 0 ? g.z : 12 + Math.sin(now * 5 + g.x) * 4; c.save(); c.translate(g.x, g.y); if (g.life < 2 && Math.sin(now * 18) > .3) c.globalAlpha = .35;
  c.fillStyle = "rgba(70,50,30,.28)"; c.beginPath(); c.ellipse(0, 0, 17 * d, 5 * d, 0, 0, 7); c.fill(); c.strokeStyle = GIFT_GLOW[g.kind]; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, (24 + Math.sin(now * 5) * 3) * d, 9 * d, 0, 0, 7); c.stroke();
  c.translate(0, -(z + 10) * d); c.scale(1.25 * d, 1.25 * d); if (g.z > 0) c.rotate(g.z * .02); giftIcon(c, g.kind); c.restore();
}

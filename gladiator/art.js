// Colosseum Clash: everything you see on the court. Fighters are drawn from bones,
// so every move, helmet and weapon is live drawing, not pictures.
"use strict";

const TEAMS = [
  { name: "Red", c: "#f04a3a", d: "#9c2230", l: "#ff9a82" },
  { name: "Blue", c: "#2f6df0", d: "#1c3f9c", l: "#8fc1ff" },
  { name: "Green", c: "#2fb457", d: "#17693a", l: "#98f0a4" },
  { name: "Purple", c: "#9a4be0", d: "#57279a", l: "#d6a5ff" }
];
const INK = "#0b1226";
const SKINS = ["#f0c39a", "#dda577", "#c4875a", "#9a6240", "#6f432b"];
const HAIR = ["#2b1a12", "#4d2c17", "#7d4a22", "#b98a45", "#1a1413"];
const METALS = [ // gets shinier with armor upgrades
  { c: "#6d7c96", d: "#465169", l: "#a9b8d0" },
  { c: "#9db0c9", d: "#61738c", l: "#e2ecf7" },
  { c: "#e6eef7", d: "#93a4ba", l: "#ffffff" },
  { c: "#f0c040", d: "#a9781c", l: "#fff0a8" }
];
const BLADES = ["#45c8ff", "#5dffb0", "#ff8bd0", "#ffc933"]; // the energy color changes with strength upgrades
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
function beam(c, pts, w, col) { // a glowing energy edge
  c.lineCap = c.lineJoin = "round";
  for (const [k, a, s] of [[w + 9, .22, col], [w + 4, .6, col], [w, 1, "#ffffff"]]) { c.save(); c.globalAlpha *= a; c.strokeStyle = s; c.lineWidth = k; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke(); c.restore(); }
}
function blade(c, type, col) {
  const H = "#3c465e";
  if (type === "gladius" || type === "sword") {
    beam(c, [[7, 0], [type === "sword" ? 32 : 37, 0]], 3.4, col); limb(c, [[-7, 0], [4, 0]], 5, H, 3); limb(c, [[4, -4], [4, 4]], 3, "#aab6cc", 3);
  } else if (type === "sica") {
    beam(c, [[7, 0], [18, 1], [29, -4], [37, -14]], 3.4, col); limb(c, [[-7, 0], [4, 0]], 5, H, 3); limb(c, [[4, -5], [4, 5]], 3, "#aab6cc", 3);
  } else if (type === "spear") {
    limb(c, [[-38, 0], [40, 0]], 3.8, H, 3.4); limb(c, [[-6, 0], [6, 0]], 4.4, "#aab6cc", 0); beam(c, [[44, 0], [62, 0]], 4, col);
  } else if (type === "trident") {
    limb(c, [[-42, 0], [44, 0]], 3.8, H, 3.4); limb(c, [[48, -10], [48, 10]], 4, "#aab6cc", 3.4); beam(c, [[52, -10], [66, -10]], 2.6, col); beam(c, [[52, 10], [66, 10]], 2.6, col);
    c.strokeStyle = col; c.lineWidth = 1.8; c.beginPath(); c.moveTo(60, -9); c.lineTo(56, -4); c.lineTo(63, 0); c.lineTo(57, 5); c.lineTo(61, 9); c.stroke(); // the spark between the prongs
  }
}
function shield(c, type, tm, metal) {
  const glass = p => { c.save(); c.globalAlpha *= .72; shape(c, p, tm.c, 0); c.restore(); };
  if (type === "scutum") {
    const p = k => k.roundRect(-11, -33, 22, 66, 7); glass(p); c.lineJoin = "round"; for (const [w, k] of [[6.4, INK], [3, metal.c]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); p(c); c.stroke(); }
    c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.moveTo(-6, -8); c.lineTo(5, -26); c.lineTo(5, -18); c.lineTo(-6, 0); c.fill();
    shape(c, k => k.roundRect(-8, 4, 16, 8, 2), metal.l, 1.8);
  } else if (type === "parmula") {
    const p = k => { k.moveTo(0, -18); k.lineTo(9, -9); k.lineTo(9, 9); k.lineTo(0, 18); k.lineTo(-9, 9); k.lineTo(-9, -9); k.closePath(); }; glass(p); for (const [w, k] of [[6, INK], [2.6, tm.l]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); p(c); c.stroke(); }
    shape(c, k => k.ellipse(0, 0, 4, 5, 0, 0, 7), metal.l, 1.6);
  } else if (type === "round") {
    const p = k => k.ellipse(0, 0, 13, 20, 0, 0, 7); glass(p); for (const [w, k] of [[6.4, INK], [3, tm.l]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); p(c); c.stroke(); }
    c.strokeStyle = "rgba(255,255,255,.65)"; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, 0, 7.6, 12, 0, 0, 7); c.stroke(); shape(c, k => k.ellipse(0, 0, 4, 5.6, 0, 0, 7), metal.l, 1.6);
  }
}
const GEAR = {
  murmillo: { w: "gladius", s: "scutum" }, retiarius: { w: "trident" }, thraex: { w: "sica", s: "parmula" },
  hoplomachus: { w: "spear", s: "round" }, dimachaerus: { w: "sword", two: true }, cestus: { w: "fist" }
};

function head(c, f, tm, skin, hair, metal, blink) {
  const t = f.type;
  const visor = (x0, y0, x1, y1, h) => { shape(c, p => { p.moveTo(x0, y0); p.lineTo(x1, y1); p.lineTo(x1 - 1, y1 + h); p.lineTo(x0 + 2, y0 + h); p.closePath(); }, blink ? "#22304a" : tm.l, 1.8); if (!blink) { c.fillStyle = "rgba(255,255,255,.85)"; c.fillRect(x1 - 5, y1 + 1.4, 3, 2); } };
  const eye = () => { c.fillStyle = INK; c.fillRect(5, blink ? -1 : -3, 2.6, blink ? 1.4 : 4.4); c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(2.5, -6); c.lineTo(9, -4.4); c.stroke(); };
  if (t === "retiarius") { // hood and goggles
    shape(c, p => p.ellipse(0, 0, 11, 12, 0, 0, 7), skin);
    shape(c, p => { p.moveTo(8, -10); p.quadraticCurveTo(-2, -19, -11, -10); p.quadraticCurveTo(-18, 2, -12, 14); p.lineTo(0, 14); p.quadraticCurveTo(-5, 4, -1, -5); p.closePath(); }, tm.c);
    limb(c, [[-10, -4], [4, -3]], 2.6, "#22304a", 0); visor(1, -6, 12, -5, 6); return;
  }
  if (t === "cestus") { // big mohawk and headphones
    shape(c, p => { p.moveTo(8, -9); p.lineTo(9, -21); p.lineTo(2, -17); p.lineTo(-1, -25); p.lineTo(-6, -17); p.lineTo(-13, -20); p.lineTo(-12, -9); p.lineTo(-17, -6); p.lineTo(-11, 3); p.closePath(); }, tm.l);
    shape(c, p => p.ellipse(0, 0, 11, 12, 0, 0, 7), skin); eye(); c.beginPath(); c.moveTo(4, 7); c.lineTo(9, 6); c.stroke();
    limb(c, [[-2, -11], [-3, -2]], 3, "#22304a", 2); shape(c, p => p.ellipse(-3, 1, 5, 6.4, 0, 0, 7), metal.c, 2); return;
  }
  if (t === "dimachaerus") { // spiky hair, mask and scarf
    shape(c, p => p.ellipse(0, 0, 11, 12, 0, 0, 7), skin);
    shape(c, p => { p.moveTo(11, -5); p.lineTo(13, -15); p.lineTo(4, -13); p.lineTo(1, -22); p.lineTo(-6, -14); p.lineTo(-16, -17); p.lineTo(-13, -7); p.lineTo(-20, -3); p.lineTo(-12, 3); p.lineTo(-6, -4); p.closePath(); }, HAIR[f.look % 5]);
    eye(); shape(c, p => { p.moveTo(11, 2); p.lineTo(9, 11); p.lineTo(-6, 12); p.lineTo(-9, 1); p.closePath(); }, tm.c, 2);
    limb(c, [[-9, 11], [-21, 14], [-29, 9]], 4, tm.c, 2.6); return;
  }
  // full helmets, the big two with a crest of light
  const crest = pts => { c.fillStyle = tm.c; c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); for (const p of pts) c.lineTo(p[0], p[1]); c.closePath(); c.fill(); c.stroke(); };
  if (t === "murmillo") { crest([[11, -12], [9, -24], [-6, -27], [-18, -15], [-13, -5]]); beam(c, [[8, -23], [-6, -25], [-16, -15]], 1.6, tm.l); }
  if (t === "hoplomachus") { crest([[8, -13], [2, -25], [-12, -24], [-22, -9], [-21, 9], [-13, 4]]); beam(c, [[2, -23], [-11, -22], [-20, -8], [-19, 6]], 1.6, tm.l); }
  if (t === "thraex") shape(c, p => { p.moveTo(6, -12); p.lineTo(-6, -29); p.lineTo(-22, -21); p.lineTo(-12, 0); p.closePath(); }, tm.c); // fin
  shape(c, p => { p.moveTo(-12, 9); p.quadraticCurveTo(-16, -15, 0, -15); p.quadraticCurveTo(13, -14, 13, -2); p.lineTo(12, 9); p.quadraticCurveTo(6, 14, -4, 13); p.closePath(); }, metal.c);
  if (t === "murmillo") { visor(-1, -8, 14, -7, 13); shape(c, p => p.roundRect(-14, -3, 6, 10, 2), metal.c, 1.8); }
  else if (t === "thraex") visor(-2, -5, 14, -7, 6.5);
  else { visor(2, -9, 14, -7, 5); c.fillStyle = INK; for (let i = 0; i < 3; i++) c.fillRect(4 + i * 3, 4, 1.6, 6); }
  c.strokeStyle = metal.l; c.lineWidth = 2; c.beginPath(); c.arc(-1, -3, 9.5, -2.5, -1.5); c.stroke();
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
  c.fillStyle = "rgba(8,20,45,.34)"; c.beginPath(); c.ellipse(0, 1, (T.beast ? 42 : 25) * ds * sh, 8 * ds * sh, 0, 0, 7); c.fill();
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
    limb(c, [H, K, F], 9.5, k ? "#36435f" : "#28334b");
    const s = [lerp(K[0], F[0], .25), lerp(K[1], F[1], .25)];
    limb(c, [s, [lerp(K[0], F[0], .85), lerp(K[1], F[1], .85)]], 9, k ? metal.c : metal.d, 2.4);
    limb(c, [[F[0] - 2, F[1] - 1], [F[0] + 7, F[1] - .5]], 6.4, "#e8eef7", 3);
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
  limb(c, [S0, E0, fh], 8, tm.d);
  if (G.two) { c.save(); c.translate(fh[0], fh[1]); c.rotate(f.state === "special" ? Math.PI : f.state === "block" ? -1.9 : f.state === "dead" ? 1.8 : -.35); blade(c, G.w, bl); c.restore(); }
  if (G.w === "fist") fist(c, fh, metal, strLv, true);
  const drawShield = () => { if (hasS) { c.save(); c.translate(fh[0] + 3, fh[1] + (G.s === "scutum" ? 3 : 0)); c.rotate(q.l * .4 + (fall ? 1 : 0)); if (G.s === "round" || G.s === "parmula") c.scale(1.12, 1.12); shield(c, G.s, tm, metal); c.restore(); } };
  if (!sTop) drawShield();
  leg(1);
  // body
  const bx = (hip[0] + sho[0]) / 2;
  shape(c, p => { p.moveTo(hip[0] - 9, hip[1] + 3); p.quadraticCurveTo(bx - 13, (hip[1] + sho[1]) / 2, sho[0] - 14, sho[1] + 1); p.quadraticCurveTo(sho[0], sho[1] - 9, sho[0] + 14, sho[1] + 2); p.quadraticCurveTo(bx + 14, (hip[1] + sho[1]) / 2, hip[0] + 9, hip[1] + 3); p.closePath(); }, armLv >= 4 || f.boss ? metal.c : tm.c, 2.4);
  c.strokeStyle = armLv >= 4 || f.boss ? tm.c : tm.l; c.lineWidth = 3; c.beginPath();
  c.moveTo(sho[0] + 11, sho[1] + 5); c.lineTo(bx + 4, (hip[1] + sho[1]) / 2 + 2); c.lineTo(hip[0] + 7, hip[1] - 8); c.stroke();
  // jacket hem and belt
  shape(c, p => { p.moveTo(hip[0] - 10, hip[1] - 3); p.lineTo(hip[0] + 10, hip[1] - 3); p.lineTo(hip[0] + 11, hip[1] + 7); p.lineTo(hip[0] - 11, hip[1] + 7); p.closePath(); }, "#36435f", 2);
  shape(c, p => p.roundRect(hip[0] - 11, hip[1] - 7, 22, 6.5, 2), metal.c, 2); c.fillStyle = tm.l; c.fillRect(hip[0] + 1, hip[1] - 5.6, 7, 3.4);
  // head
  c.save(); c.translate(sho[0] + 3 + q.l * 8, sho[1] - 16); c.rotate(q.l * .45); c.scale(1.08, 1.08); head(c, f, tm, skin, hair, metal, f.state === "stun" || f.state === "dead" || (now * .7 + look) % 3 < .08); c.restore();
  if (sTop) drawShield();
  // the weapon arm
  const S1 = [sho[0] - 6, sho[1] + 4], wh = [sho[0] + q.x, sho[1] + q.y], E1 = joint(S1, wh, 19, 19, 1);
  const thrown = f.state === "special" && f.fired && (f.type === "hoplomachus");
  const W = () => { if (G.w !== "fist" && !thrown) { c.save(); c.translate(wh[0], wh[1]); c.rotate(q.r); blade(c, G.w, bl); c.restore(); } };
  W();
  limb(c, [S1, E1, wh], 9, tm.c);
  if (f.type !== "cestus") { // light strips on the sleeve
    c.strokeStyle = tm.l; c.lineWidth = 2.4; for (let i = 1; i < 4; i++) { const k = i / 4, mx = lerp(E1[0], wh[0], k), my = lerp(E1[1], wh[1], k), a = Math.atan2(wh[1] - E1[1], wh[0] - E1[0]) + Math.PI / 2; c.beginPath(); c.moveTo(mx - Math.cos(a) * 4.4, my - Math.sin(a) * 4.4); c.lineTo(mx + Math.cos(a) * 4.4, my + Math.sin(a) * 4.4); c.stroke(); }
  }
  if (armLv >= 2 || f.type === "retiarius" || f.boss) shape(c, p => { p.arc(S1[0], S1[1], 9, Math.PI * .95, Math.PI * 2.1); p.closePath(); }, metal.c, 2);
  if (G.w === "fist") fist(c, wh, metal, strLv); else { c.fillStyle = "#28334b"; c.beginPath(); c.arc(wh[0], wh[1], 5, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); }
  if (f.type === "retiarius" && !(f.state === "special" && f.fired) && f.cd < f.cdMax * .7) { c.strokeStyle = "#7fe3ff"; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(hip[0] - 10 + i * 3, hip[1] + 1); c.quadraticCurveTo(hip[0] - 17 + i * 3, hip[1] + 12, hip[0] - 8 + i * 2, hip[1] + 20); } c.stroke(); }
  swoosh(c, f, T, sho, q);
  overlays(c, f, now, -112);
}
function fist(c, h, metal, lv, far) {
  shape(c, p => p.roundRect(h[0] - 7, h[1] - 8, 16, 16, 5), far ? "#465169" : metal.c, 2);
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
  if (f.state === "special" && f.type === "murmillo" && f.t > .12 && f.t < .42) { c.strokeStyle = "rgba(190,240,255,.85)"; c.lineWidth = 4; c.beginPath(); c.arc(16, -62, 38, -1.1, 1.1); c.stroke(); }
}
function overlays(c, f, now, top) {
  if (f.root > 0 && f.state !== "dead") {
    c.strokeStyle = "#9af0ff"; c.lineWidth = 1.8; c.beginPath();
    for (let i = -3; i <= 3; i++) { c.moveTo(i * 5, top + 6); c.quadraticCurveTo(i * 11, -50, i * 11, -3); }
    for (let i = 0; i < 6; i++) { const y = top + 18 + i * 17, w = 15 + i * 3.6; c.moveTo(-w, y); c.quadraticCurveTo(0, y + 8, w, y); } c.stroke();
  }
  if (f.state === "stun" && f.dur > .55) for (let i = 0; i < 3; i++) { const a = now * 6 + i * 2.1; star(c, Math.cos(a) * 17, top - 8 + Math.sin(a) * 5, 5, "#ffd84a"); }
}
function star(c, x, y, r, col) { c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); c.stroke(); }

function drawLion(c, f, tm, now) {
  const body = "#a9b9cf", dark = "#66768f", mane = f.boss ? "#ffc933" : tm.c, t = f.t;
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
  limb(c, [[20, -12], [20, 11]], 3, dark, 0); limb(c, [[3, -11], [3, 11]], 3, dark, 0); limb(c, [[6, -2], [17, -4]], 4, tm.l, 2); // panels and a power light
  c.save(); c.translate(56, -18);
  shape(c, p => { for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 26 : 20; p.lineTo(Math.cos(a) * r - 3, Math.sin(a) * r); } p.closePath(); }, mane, 2.6);
  if (jaw > .1) shape(c, p => { p.moveTo(4, 4); p.lineTo(20, 7 + jaw * 8); p.lineTo(12, 11 + jaw * 8); p.lineTo(0, 10); p.closePath(); }, dark, 2);
  shape(c, p => { p.moveTo(-8, -8); p.quadraticCurveTo(2, -16, 12, -8); p.lineTo(23, -2); p.quadraticCurveTo(26, 5, 19, 7); p.lineTo(4, 9); p.quadraticCurveTo(-10, 8, -8, -8); p.closePath(); }, body, 2.4);
  if (jaw > .3) { c.fillStyle = "#fff"; c.beginPath(); c.moveTo(17, 7); c.lineTo(19, 13); c.lineTo(21, 6); c.moveTo(10, 8); c.lineTo(12, 13); c.lineTo(14, 8); c.fill(); }
  c.fillStyle = INK; c.beginPath(); c.ellipse(23, -1, 3, 2.6, 0, 0, 7); c.fill(); if (f.state === "dead") c.fillRect(6, -4, 6, 1.6); else { c.fillStyle = "#c8f542"; c.beginPath(); c.arc(9, -4, 2.8, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(4, -9); c.lineTo(12, -7); c.stroke(); }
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
  c.fillStyle = "rgba(8,20,45,.3)"; c.beginPath(); c.ellipse(0, 0, 20 * d, 4 * d, 0, 0, 7); c.fill();
  c.translate(0, -66 * d); c.scale(d * Math.sign(p.vx), d);
  if (p.kind === "javelin") { c.translate(-20, 0); blade(c, "spear", BLADES[0]); c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 2; c.beginPath(); c.moveTo(-44, -3); c.lineTo(-90, -3); c.moveTo(-44, 4); c.lineTo(-74, 4); c.stroke(); }
  else {
    const r = 10 + Math.min(1, p.t / .25) * 24; c.rotate(p.t * 5); c.strokeStyle = "#9af0ff"; c.lineWidth = 1.8; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } for (const k of [.4, .7, 1]) { c.moveTo(r * k, 0); for (let i = 1; i <= 8; i++) c.lineTo(Math.cos(i * Math.PI / 4) * r * k, Math.sin(i * Math.PI / 4) * r * k); } c.stroke();
    c.fillStyle = "#6c6f75"; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 2.6, 0, 7); c.fill(); }
  }
  c.restore();
}

// ---------- The arena: a floodlit court in the middle of a night city (painted once, then reused) ----------
const STAGE = { bg: null, crowd: [] };
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function buildArena(q) {
  const mk = () => { const k = document.createElement("canvas"); k.width = BGW * q; k.height = BGH * q; const x = k.getContext("2d"); x.scale(q, q); x.translate(-BGX, -BGY); return [k, x]; };
  const [bg, c] = mk(), R = seeded(77), L = BGX, W = BGW, LIME = "#c8f542";
  let g = c.createLinearGradient(0, BGY, 0, 130); g.addColorStop(0, "#0c1430"); g.addColorStop(1, "#2b4a78"); c.fillStyle = g; c.fillRect(L, BGY, W, 400);
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${.2 + R() * .6})`; c.fillRect(L + R() * W, BGY + R() * 170, 2, 2); }
  // city towers
  for (const [n, col, lo, hi] of [[26, "#1d3158", 80, 230], [20, "#142342", 40, 170]]) for (let i = 0; i < n; i++) {
    const w = 46 + R() * 50, x = L + i * W / n + R() * 20, h = lo + R() * (hi - lo), y = 110 - h; c.fillStyle = col; c.fillRect(x, y, w, h + 40); if (R() < .4) c.fillRect(x + w / 2 - 1.5, y - 26, 3, 26);
    for (let a = x + 6; a < x + w - 7; a += 10) for (let b = y + 8; b < 108; b += 13) if (R() < .42) { c.fillStyle = R() < .7 ? "rgba(255,214,130,.8)" : "rgba(130,225,255,.75)"; c.fillRect(a, b, 5, 6); }
  }
  const curve = (x, k) => k * Math.pow((x - 640) / 900, 2); // the stands wrap around, so edges sit lower
  const band = (y0, y1, k, col) => { c.fillStyle = col; c.beginPath(); for (let x = L; x <= L + W; x += 20) c.lineTo(x, y0 + curve(x, k)); for (let x = L + W; x >= L; x -= 20) c.lineTo(x, y1 + curve(x, k)); c.fill(); };
  // the Colosseum's arches, rebuilt in steel and light, with floodlights on top
  band(-6, 100, 46, "#24344f"); band(-12, -4, 46, "#8fa6c4");
  for (let x = L + 6, i = 0; x < L + W; x += 62, i++) { const y = curve(x + 20, 46); c.fillStyle = "#0a1226"; c.beginPath(); c.moveTo(x, 84 + y); c.lineTo(x, 32 + y); c.arc(x + 20, 32 + y, 20, Math.PI, 0); c.lineTo(x + 40, 84 + y); c.fill(); for (const [w, k] of [[7, "rgba(127,227,255,.22)"], [2.6, i % 2 ? "#ff8a5c" : "#7fe3ff"]]) { c.strokeStyle = k; c.lineWidth = w; c.stroke(); } }
  for (let x = L + 80; x < L + W; x += 210) { const y = curve(x, 46) - 10; c.strokeStyle = "#5b7396"; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 74); c.stroke(); c.fillStyle = "rgba(225,245,255,.12)"; c.beginPath(); c.moveTo(x - 30, y - 84); c.lineTo(x + 30, y - 84); c.lineTo(x + 130, y + 180); c.lineTo(x - 130, y + 180); c.fill(); c.fillStyle = "#33465f"; c.fillRect(x - 36, y - 104, 72, 34); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { c.fillStyle = "#f4fbff"; c.beginPath(); c.arc(x - 25 + i * 16.6, y - 95 + j * 15, 5.4, 0, 7); c.fill(); } }
  // seating
  band(92, 300, 44, "#1b2840"); for (let i = 0; i < 6; i++) band(98 + i * 30, 102 + i * 30, 44, "#33486b");
  // screen wall around the court
  band(268, 352, 40, "#16233b"); band(262, 274, 40, "#8fa6c4"); band(343, 349, 40, LIME); band(349, 358, 40, "#0c1424");
  for (let x = L; x < L + W; x += 148) { const y = curve(x + 74, 40) + 286, k = ((x - L) / 148 | 0) % 3; c.fillStyle = ["#ff6a3d", "#1fa8a0", "#3b58c9"][k]; c.fillRect(x + 5, y, 138, 46);
    c.fillStyle = "rgba(255,255,255,.9)"; if (k === 0) for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x + 22 + i * 21, y + 10); c.lineTo(x + 34 + i * 21, y + 23); c.lineTo(x + 22 + i * 21, y + 36); c.lineTo(x + 29 + i * 21, y + 36); c.lineTo(x + 41 + i * 21, y + 23); c.lineTo(x + 29 + i * 21, y + 10); c.fill(); }
    else { c.font = '400 25px "Russo One",Impact,sans-serif'; c.textAlign = "center"; c.fillText(k === 1 ? "CLASH" : "FIGHT", x + 74, y + 32); } }
  const gate = x => { const y = curve(x, 40); c.fillStyle = "#8fa6c4"; c.fillRect(x - 38, 268 + y, 76, 88); c.fillStyle = "#060a14"; c.fillRect(x - 30, 277 + y, 60, 79); c.fillStyle = "rgba(200,245,66,.24)"; c.beginPath(); c.moveTo(x - 30, 277 + y); c.lineTo(x + 30, 277 + y); c.lineTo(x + 16, 356 + y); c.lineTo(x - 16, 356 + y); c.fill(); c.strokeStyle = LIME; c.lineWidth = 3; c.strokeRect(x - 30, 277 + y, 60, 79); };
  gate(190); gate(1090);
  // the court
  g = c.createLinearGradient(0, 340, 0, 900); g.addColorStop(0, "#3f7f93"); g.addColorStop(.35, "#5da3b1"); g.addColorStop(1, "#3c7a90"); c.fillStyle = g;
  c.beginPath(); for (let x = L; x <= L + W; x += 20) c.lineTo(x, 356 + curve(x, 40)); c.lineTo(L + W, BGY + BGH); c.lineTo(L, BGY + BGH); c.fill();
  c.save(); c.clip(); c.strokeStyle = "rgba(20,60,85,.28)"; c.lineWidth = 2; c.beginPath(); for (let i = -22; i <= 22; i++) { c.moveTo(640 + i * 52, 340); c.lineTo(640 + i * 132, 930); } for (let i = 0, y = 362; y < 930; i++, y += 24 + i * 5) { c.moveTo(L, y); c.lineTo(L + W, y); } c.stroke();
  c.fillStyle = "rgba(255,255,255,.07)"; for (const x of [300, 640, 980]) { c.beginPath(); c.ellipse(x, 520, 250, 105, 0, 0, 7); c.fill(); }
  c.strokeStyle = "#f3fbff"; c.lineWidth = 6; c.beginPath(); c.ellipse(ARENA.x, ARENA.y + 12, ARENA.rx + 36, ARENA.ry + 24, 0, 0, 7); c.stroke();
  c.strokeStyle = LIME; c.lineWidth = 5; c.beginPath(); c.ellipse(ARENA.x, ARENA.y + 6, 190, 54, 0, 0, 7); c.moveTo(640, 380); c.lineTo(640, 466); c.moveTo(640, 574); c.lineTo(640, 690); c.stroke();
  c.fillStyle = LIME; c.beginPath(); c.moveTo(652, 492); c.lineTo(606, 526); c.lineTo(636, 526); c.lineTo(626, 552); c.lineTo(676, 514); c.lineTo(645, 514); c.closePath(); c.fill(); c.restore();
  c.fillStyle = "rgba(8,20,40,.3)"; c.beginPath(); for (let x = L; x <= L + W; x += 20) c.lineTo(x, 356 + curve(x, 40)); for (let x = L + W; x >= L; x -= 20) c.lineTo(x, 372 + curve(x, 48)); c.fill();
  // the Emperor's booth
  c.fillStyle = "#8fa6c4"; c.fillRect(560, 172, 160, 100); c.fillStyle = "#0d1730"; c.fillRect(570, 182, 140, 64); c.fillStyle = "#ff6a3d"; c.fillRect(548, 158, 184, 17); c.fillStyle = "#24344f"; for (const x of [572, 684]) { c.fillRect(x, 190, 24, 54); }
  STAGE.bg = bg;
  // crowd: two halves that bounce in turn
  STAGE.crowd = [mk(), mk()].map(a => a[0]);
  const cx = STAGE.crowd.map(k => k.getContext("2d")), top = ["#3d6ea8", "#ff6a3d", "#e8eef7", "#1fa8a0", "#55617a", "#f2b632", "#7a4fc0", "#c43c5a", "#2c3850"], stick = [LIME, "#ff8a5c", "#7fe3ff"];
  for (let r = 0; r < 6; r++) for (let x = L + (r % 2) * 9; x < L + W; x += 18) {
    const y = 112 + r * 26.5 + curve(x, 44) + R() * 4; if (x > 538 && x < 742 && y > 132) continue; if (R() < .06) continue;
    const c2 = cx[R() < .5 ? 0 : 1], xx = x + R() * 5, sk = shade(SKINS[(R() * 5) | 0], -.18); c2.fillStyle = shade(top[(R() * 9) | 0], -.2); c2.beginPath(); c2.ellipse(xx, y + 12, 8, 10, 0, 0, 7); c2.fill();
    if (R() < .25) { c2.strokeStyle = sk; c2.lineWidth = 3; c2.lineCap = "round"; c2.beginPath(); c2.moveTo(xx + 6, y + 8); c2.lineTo(xx + 9, y - 5); c2.stroke(); c2.strokeStyle = stick[(R() * 3) | 0]; c2.beginPath(); c2.moveTo(xx + 9, y - 6); c2.lineTo(xx + 11, y - 17); c2.stroke(); }
    c2.fillStyle = sk; c2.beginPath(); c2.arc(xx, y, 5.6, 0, 7); c2.fill(); c2.fillStyle = R() < .3 ? shade(top[(R() * 9) | 0], -.1) : HAIR[(R() * 5) | 0]; c2.beginPath(); c2.arc(xx, y - 1.4, 5.8, Math.PI, 0); c2.fill();
  }
}
function drawArena(c, now, hype) {
  c.drawImage(STAGE.bg, BGX, BGY, BGW, BGH);
  const b = 1.2 + hype * 7, s = 3 + hype * 7;
  STAGE.crowd.forEach((k, i) => c.drawImage(k, BGX, BGY - Math.abs(Math.sin(now * s + i * 1.6)) * b, BGW, BGH));
  // re-cover the crowd's feet with the rail, then the Emperor
  c.fillStyle = "#8fa6c4"; c.beginPath(); for (let x = BGX; x <= BGX + BGW; x += 40) c.lineTo(x, 262 + 40 * Math.pow((x - 640) / 900, 2)); for (let x = BGX + BGW; x >= BGX; x -= 40) c.lineTo(x, 273 + 40 * Math.pow((x - 640) / 900, 2)); c.fill();
  c.save(); c.beginPath(); c.rect(570, 150, 140, 96); c.clip();
  c.fillStyle = "#7a35b8"; c.beginPath(); c.ellipse(640, 244, 19, 26, 0, 0, 7); c.fill();
  c.fillStyle = SKINS[2]; c.beginPath(); c.arc(640, 210, 9, 0, 7); c.fill(); c.fillStyle = HAIR[0]; c.beginPath(); c.arc(640, 208, 9.4, Math.PI, 0); c.fill();
  c.strokeStyle = "#ffc933"; c.lineWidth = 3.4; c.beginPath(); c.arc(640, 208, 10.5, Math.PI, 0); c.stroke(); c.fillStyle = "#ff6a3d"; c.fillRect(626, 206, 5, 10); c.fillRect(649, 206, 5, 10); c.fillStyle = INK; c.fillRect(633, 208, 14, 3.6);
  const arm = Math.sin(now * 9) * 3; if (hype > .45) limb(c, [[654, 230], [666, 216 + arm], [668, 200 + arm]], 5, SKINS[2], 0);
  c.restore();
  const t = Math.floor(now * 3) % 2; c.fillStyle = "#0d1730"; c.fillRect(560, 246, 160, 24); for (let i = 0; i < 15; i++) { const h = 4 + Math.abs(Math.sin(now * 5 + i * 1.7)) * (6 + hype * 9); c.fillStyle = i % 3 === t ? "#ff6a3d" : "#c8f542"; c.fillRect(567 + i * 10, 267 - h, 7, h); }
}

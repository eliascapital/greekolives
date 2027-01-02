// Arrow Climber: all the drawing. The tower is painted like an old illuminated book: ink lines, flat paint, gold leaf.
"use strict";
const INK = "#26150f", CREAM = "#fbf1d6", GOLD = "#f2b632", RED = "#d8362a";
const PAL = [
  { page: "#e3c98f", room: "#f4e4b8", dot: "#e3c88c", stone: "#3b5f9e", hi: "#7fa3da", lo: "#294676", wood: "#c97a35", woodHi: "#eba55a", text: "#9c7a47", vine: "#3f7d4a" },
  { page: "#9fbf8d", room: "#dcebc0", dot: "#bcd59c", stone: "#a8473a", hi: "#dd8a70", lo: "#7c2f28", wood: "#b8702f", woodHi: "#e29b52", text: "#5d8255", vine: "#1f6b4c" },
  { page: "#16234f", room: "#2a3f80", dot: "#3d559e", stone: "#a9b4d6", hi: "#e4eaff", lo: "#7480ab", wood: "#d08a3e", woodHi: "#f5b969", text: "#4d66b3", vine: "#d9a93f" },
  { page: "#3d1233", room: "#6e2650", dot: "#873765", stone: "#2f8a86", hi: "#74cdc0", lo: "#1d5f62", wood: "#d9893b", woodHi: "#fbbd6c", text: "#8a4470", vine: "#e0ad3c" }
];
const HOODS = [
  { id: "red", name: "Red Hood", at: 0, a: "#d8362a", b: "#8f1d1a", tunic: "#3f7d4a" },
  { id: "green", name: "Forester", at: 4, a: "#3f8a4c", b: "#22552f", tunic: "#c98a3c", feather: 1 },
  { id: "jester", name: "Jester", at: 9, a: "#7b3fa8", b: "#f2b632", tunic: "#d8362a", jester: 1 },
  { id: "frog", name: "Frog", at: 15, a: "#7cc242", b: "#4b8a24", tunic: "#3b5f9e", frog: 1 },
  { id: "knight", name: "Knight", at: 21, a: "#b9c3d6", b: "#6f7b94", tunic: "#3b5f9e", helm: 1 },
  { id: "bunny", name: "Turncoat Rabbit", at: 28, a: "#f6efe2", b: "#e79aa0", tunic: "#d8362a", ears: 1 },
  { id: "ghost", name: "Ink Blot", at: 35, a: "#2b2140", b: "#7a63c9", tunic: "#4a3a72" },
  { id: "king", name: "Tower King", at: 44, a: "#f2b632", b: "#b87a14", tunic: "#7b2a8f", crown: 1 }
];
const rng = s => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
function shape(c, fill, lw = 2.2, ink = INK) { c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = ink; c.lineJoin = c.lineCap = "round"; c.stroke(); } }
function circ(c, x, y, r, fill, lw, ink) { c.beginPath(); c.arc(x, y, r, 0, 7); shape(c, fill, lw, ink); }
function poly(c, pts, fill, lw, ink) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); shape(c, fill, lw, ink); }
function line(c, pts, col, lw) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = c.lineJoin = "round"; c.stroke(); }
function ell(c, x, y, a, b, r, fill, lw) { c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); shape(c, fill, lw); }
function spiral(c, x, y, r, turns, dir, col, lw) { c.beginPath(); for (let i = 0; i <= 40; i++) { const q = i / 40, a = q * turns * 6.283, R = r * (1 - q * .93); c.lineTo(x + Math.cos(a) * R * dir, y + Math.sin(a) * R); } c.strokeStyle = col; c.lineWidth = lw; c.stroke(); }

// ----- things that never move: painted once per band of 12 rows -----
function paintWall(c, L, x0, y, P) {
  const R = rng(y * 131 + 7);
  for (let x = x0; x < RW; x++) {
    const t = L.at(x, y), X = x * T, Y = y * T; if (t !== "#" && t !== "W" && t !== ">" && t !== "<") continue;
    const wood = t === "W", same = (a, b) => { const q = L.at(a, b); return wood ? q === "W" : q === "#" || q === ">" || q === "<"; }, open = (a, b) => a >= 0 && a < RW && !["#", "W", ">", "<"].includes(L.at(a, b));
    c.fillStyle = wood ? P.wood : P.stone; c.fillRect(X - .3, Y - .3, T + .6, T + .6);
    if (wood) {
      const up = L.at(x, y - 1) === "W" || L.at(x, y + 1) === "W"; c.strokeStyle = "rgba(60,25,5,.45)"; c.lineWidth = 1.5;
      for (let i = 1; i < 4; i++) { const o = i * 8 + R() * 3 - 1.5, b = R() * 3; c.beginPath(); if (up) { c.moveTo(X + o, Y); c.quadraticCurveTo(X + o + b, Y + 16, X + o, Y + T); } else { c.moveTo(X, Y + o); c.quadraticCurveTo(X + 16, Y + o + b, X + T, Y + o); } c.stroke(); }
      c.fillStyle = P.woodHi; if (open(x - 1, y)) c.fillRect(X + 1, Y, 4, T); if (open(x + 1, y)) c.fillRect(X + T - 5, Y, 4, T); if (open(x, y + 1)) c.fillRect(X, Y + T - 5, T, 4); if (open(x, y - 1)) c.fillRect(X, Y + 1, T, 4);
      c.fillStyle = INK; for (const q of [[9, 9], [23, 23]]) { c.beginPath(); c.arc(X + q[0], Y + q[1], 1.7, 0, 7); c.fill(); }
    } else {
      c.strokeStyle = P.lo; c.lineWidth = 1.8; c.beginPath(); c.moveTo(X, Y + 16); c.lineTo(X + T, Y + 16); c.moveTo(X + 8, Y); c.lineTo(X + 8, Y + 16); c.moveTo(X + 24, Y + 16); c.lineTo(X + 24, Y + T); if (same(x, y - 1)) { c.moveTo(X, Y); c.lineTo(X + T, Y); } c.stroke();
      c.strokeStyle = P.hi; c.lineWidth = 1.4; c.beginPath(); c.moveTo(X + 11, Y + 4); c.lineTo(X + 20 + R() * 7, Y + 4); c.moveTo(X + 3, Y + 20); c.lineTo(X + 9 + R() * 9, Y + 20); c.stroke();
      if (open(x, y - 1)) { c.fillStyle = P.hi; c.fillRect(X, Y, T, 5); }
      if (t !== "#") { const d = t === ">" ? 1 : -1; c.save(); c.translate(X + 16, Y + 16); c.scale(d, 1); c.fillStyle = INK; c.fillRect(-10, -9, 26, 18); c.fillStyle = RED; c.fillRect(8, -9, 5, 18); line(c, [[-6, 0], [8, 0]], GOLD, 3); line(c, [[3, -6], [8, 0], [3, 6]], GOLD, 2.5); c.restore(); }
    }
    c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); const e = (a, b, p, q, r, s) => { if (!same(a, b) && !(a < 0 || a >= RW || b < 0)) { c.moveTo(X + p, Y + q); c.lineTo(X + r, Y + s); } };
    e(x - 1, y, 0, 0, 0, T); e(x + 1, y, T, 0, T, T); e(x, y - 1, 0, 0, T, 0); e(x, y + 1, 0, T, T, T); c.stroke();
  }
}
function bramble(c, L, x, y) { const X = x * T, Y = y * T, R = rng(x * 77 + y * 13 + 5); c.lineCap = "round"; for (const [col, w] of [[INK, 7], [RED, 3.6]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(X, Y + 23); c.bezierCurveTo(X + 8, Y + 2, X + 14, Y + 34, X + T, Y + 23); c.moveTo(X + 1, Y + 29); c.bezierCurveTo(X + 10, Y + 36, X + 20, Y + 2, X + 31, Y + 29); c.stroke(); } for (let i = 0; i < 4; i++) { const a = X + 4 + i * 8, b = Y + 13 + R() * 8, h = 9 + R() * 5; poly(c, [[a - 3.6, b + 5], [a + R() * 4 - 2, b - h], [a + 3.6, b + 5]], RED, 2); } }
function paintBand(c, L, y0, y1, pal, seed) {
  const P = PAL[pal], X0 = T, X1 = (RW - 1) * T; c.fillStyle = P.room; c.fillRect(X0, y0 * T, X1 - X0, (y1 - y0) * T + .5);
  // diamond pattern, like the painted skies in old books
  c.save(); c.beginPath(); c.rect(X0, y0 * T, X1 - X0, (y1 - y0) * T); c.clip(); c.strokeStyle = P.dot; c.lineWidth = 1.5; c.beginPath(); for (let i = -12; i < 36; i += 2) { const a = i * T; c.moveTo(a, y0 * T); c.lineTo(a + (y1 - y0) * T, y1 * T); c.moveTo(a + (y1 - y0) * T, y0 * T); c.lineTo(a, y1 * T); } c.stroke(); c.fillStyle = P.dot; for (let j = y0; j <= y1; j++) for (let i = 0; i < RW; i++) if ((i + j - y0) % 2 === 0) { c.beginPath(); c.arc(i * T + (j % 2 ? 0 : 0), j * T, 3, 0, 7); c.fill(); }
  // pale scrolls of leaves, different on every floor
  const R = rng(seed * 313 + 17), n = 3; for (let i = 0; i < n; i++) { const r = 62 + R() * 40, x = (4 + i * 7.6 + R() * 2.5) * T, y = (y0 + 3 + R() * (y1 - y0 - 6)) * T, d = R() < .5 ? 1 : -1; spiral(c, x, y, r, 2.1, d, P.dot, 9); c.strokeStyle = P.dot; c.lineWidth = 9; c.beginPath(); c.moveTo(x + d * r, y); c.quadraticCurveTo(x + d * r * 1.05, y - r * 1.2, x - d * r * .4, y - r * 1.5); c.stroke(); for (let k = 0; k < 11; k++) { const q = k / 11 * .62, a = q * 2.1 * 6.283, e = r * (1 - q * .93) + 9; c.save(); c.translate(x + Math.cos(a) * e * d, y + Math.sin(a) * e); c.rotate(d > 0 ? a + .7 : Math.PI - a - .7); ell(c, 8, 0, 14, 6.5, 0, P.dot, 0); c.restore(); } circ(c, x, y, 13, P.dot, 0); for (let k = 0; k < 6; k++) circ(c, x + Math.cos(k * 1.047) * 15, y + Math.sin(k * 1.047) * 15, 8, P.dot, 0); circ(c, x, y, 7, P.room, 0); }
  c.restore();
  for (let y = y0; y < y1; y++) {
    paintWall(c, L, 0, y, P);
    for (let x = 0; x < RW; x++) { const t = L.at(x, y), X = x * T, Y = y * T;
      if (t === "-") { c.fillStyle = P.wood; c.fillRect(X, Y, T, 9); c.fillStyle = P.woodHi; c.fillRect(X, Y + 1, T, 3); c.strokeStyle = INK; c.lineWidth = 2.6; c.strokeRect(X, Y, T, 9); if (L.at(x - 1, y) !== "-") line(c, [[X + 3, Y + 20], [X + 13, Y + 10]], INK, 3.5); if (L.at(x + 1, y) !== "-") line(c, [[X + 29, Y + 20], [X + 19, Y + 10]], INK, 3.5); }
      if (t === "x") bramble(c, L, x, y);
      if (t === "F") { poly(c, [[X + 5, Y + 17], [X + 27, Y + 17], [X + 21, Y + 27], [X + 11, Y + 27]], "#5b5566", 2.4); line(c, [[X + 16, Y + 27], [X + 16, Y + 34]], INK, 3); }
    }
  }
}
// the page around the tower: writing and curling vines
function paintMargin(c, w, h, P, seed, flip) {
  const R = rng(seed * 91 + 3); c.fillStyle = P.page; c.fillRect(0, 0, w, h); const inner = flip ? 26 : w - 26;
  c.strokeStyle = P.text; c.lineWidth = 2.6; c.lineCap = "round"; for (let y = 24; y < h; y += 26) { let x = flip ? 62 : 14; const end = flip ? w - 14 : w - 62; while (x < end) { const n = 2 + R() * 6 | 0; c.beginPath(); for (let i = 0; i < n && x < end; i++, x += 7) { const k = R(); c.moveTo(x, y); c.lineTo(x + 2, y + 9); if (k > .75) { c.moveTo(x, y); c.lineTo(x - 1, y - 7); } if (k < .2) { c.moveTo(x + 2, y + 9); c.lineTo(x, y + 15); } c.moveTo(x + 2, y + 9); c.lineTo(x + 6, y + 1); } c.stroke(); x += 10; } }
  c.strokeStyle = P.vine; c.lineWidth = 5; c.beginPath(); for (let y = 0; y <= h; y += 6) { const x = inner + Math.sin(y / h * Math.PI * 4) * 12; y ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  for (let y = 30; y < h - 10; y += 48) { const s = (y / 48 | 0) % 2 ? 1 : -1, x = inner + Math.sin(y / h * Math.PI * 4) * 12; c.save(); c.translate(x, y); c.scale(s, 1); ell(c, 15, -5, 11, 5.5, -.5, P.vine, 2); if (R() > .4) circ(c, 10, 11, 5, GOLD, 2); else circ(c, 10, 11, 4.4, RED, 2); c.restore(); }
}

// ----- things that change -----
function flame(c, x, y, t, s = 1) { for (const [k, col] of [[1, RED], [.68, "#f58a1f"], [.38, "#ffe27a"]]) { const w = Math.sin(t * 11 + k * 4) * 3; c.beginPath(); c.moveTo(x - 9 * s * k, y); c.quadraticCurveTo(x - 12 * s * k, y - 12 * s * k, x + w * s, y - 26 * s * k); c.quadraticCurveTo(x + 12 * s * k, y - 12 * s * k, x + 9 * s * k, y); c.closePath(); shape(c, col, k === 1 ? 2 : 0); } }
function drawArrow(c, x, y, a, col = RED, lit, t = 0, len = 34) { c.save(); c.translate(x, y); c.rotate(a); line(c, [[-len, 0], [-3, 0]], INK, 5.4); line(c, [[-len, 0], [-4, 0]], "#f0d9a0", 2.4); poly(c, [[3, 0], [-7, -4.6], [-7, 4.6]], "#cfd6e4", 1.6); for (const s of [-1, 1]) poly(c, [[-len + 11, 0], [-len + 5, 6 * s], [-len - 5, 6 * s], [-len, 0]], col, 1.5); c.restore(); if (lit) flame(c, x, y + 5, t, .7); }
function leaf(c, x, y, t, got) { c.save(); c.translate(x, y + Math.sin(t * 2.6) * 2.5); c.scale(Math.cos(t * 1.7) * .25 + .85, 1); if (got) c.globalAlpha = .3; c.beginPath(); c.moveTo(0, -14); c.bezierCurveTo(15, -7, 12, 9, 0, 14); c.bezierCurveTo(-12, 9, -15, -7, 0, -14); shape(c, GOLD, 2.4); line(c, [[0, -8], [0, 17]], "#9a5f0c", 2); line(c, [[0, 1], [6, -4]], "#9a5f0c", 1.6); line(c, [[0, 6], [-6, 1]], "#9a5f0c", 1.6); line(c, [[-5, -5], [-2, -9]], "#fff3b8", 2.4); c.restore(); }
function target(c, x, y, k, on, t) { const col = k === "a" ? RED : k === "b" ? "#3b74c9" : "#8a3fb0"; circ(c, x, y, 15, CREAM, 2.6); circ(c, x, y, 10, on ? "#5fb45a" : col, 0); circ(c, x, y, 5.5, CREAM, 0); circ(c, x, y, 2.6, on ? "#5fb45a" : col, 0); if (k === "t") { c.fillStyle = col; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + t; c.beginPath(); c.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 20, 2.2, 0, 7); c.fill(); } } }
function gate(c, x, y, k, open) { const col = k === "A" ? RED : k === "B" ? "#3b74c9" : "#8a3fb0", X = x * T, Y = y * T; if (open) { c.globalAlpha = .28; } for (const i of [7, 16, 25]) { line(c, [[X + i, Y], [X + i, Y + T]], INK, 7); line(c, [[X + i, Y], [X + i, Y + T]], col, 3.4); } line(c, [[X + 2, Y + 16], [X + 30, Y + 16]], INK, 6); line(c, [[X + 2, Y + 16], [X + 30, Y + 16]], GOLD, 2.6); c.globalAlpha = 1; }
function vine(c, x, y, t) { const X = x * T, Y = y * T, s = Math.sin(t * 1.5 + x + y) * 1.2; c.fillStyle = "#1d5a38"; c.fillRect(X, Y, T + .5, T + .5); for (const [a, b, r] of [[8, 8, .6], [24, 10, -.5], [14, 21, 2.4], [27, 26, .9], [4, 27, -.8]]) ell(c, X + a + s, Y + b, 9, 5, r, (a + b) % 3 ? "#4fa452" : "#7cc255", 1.7); if ((x * 7 + y * 3) % 5 === 0) circ(c, X + 17, Y + 14, 4, "#f4a7b6", 1.5); }
function crumb(c, x, y, q, P) { const X = x * T, Y = y * T; if (q > .45) { c.globalAlpha = q > 2.5 ? (q - 2.5) * .9 : 0; if (!c.globalAlpha) return c.globalAlpha = 1; } const s = q > 0 && q < .45 ? Math.sin(q * 90) * 1.8 : 0; c.fillStyle = "#d9c49a"; c.fillRect(X + s, Y, T, 10); c.strokeStyle = INK; c.lineWidth = 2.4; c.strokeRect(X + s, Y, T, 10); line(c, [[X + 9 + s, Y], [X + 13 + s, Y + 5], [X + 9 + s, Y + 10]], INK, 1.8); line(c, [[X + 23 + s, Y], [X + 20 + s, Y + 6], [X + 24 + s, Y + 10]], INK, 1.8); c.globalAlpha = 1; }
function gearArt(c, x, y, r, a, col = "#c9a24a") { c.beginPath(); for (let i = 0; i < 20; i++) { const q = a + i / 20 * 6.283, R = i % 2 ? r : r * .74; c.lineTo(x + Math.cos(q - .08) * R, y + Math.sin(q - .08) * R); c.lineTo(x + Math.cos(q + .08) * R, y + Math.sin(q + .08) * R); } c.closePath(); shape(c, RED, 2.2); circ(c, x, y, r * .55, col, 2); circ(c, x, y, r * .2, INK, 0); }
function lift(c, e, P) { const X = e.x, Y = e.y; c.fillStyle = P.wood; c.fillRect(X, Y, e.w, 26); c.fillStyle = P.woodHi; c.fillRect(X, Y + 1, e.w, 4); c.fillRect(X, Y + 20, e.w, 4); line(c, [[X + 6, Y + 12], [X + e.w - 6, Y + 13]], "rgba(60,25,5,.5)", 1.6); c.strokeStyle = INK; c.lineWidth = 2.8; c.strokeRect(X, Y, e.w, 26); for (const q of [9, e.w - 9]) gearArt(c, X + q, Y + 13, 7, X * .03 + Y * .03, GOLD); }
function door(c, x, y, t, lit) { const X = x * T + 16, Y = y * T + T; if (lit) { c.globalAlpha = .35; circ(c, X, Y - 28, 46 + Math.sin(t * 3) * 4, "#ffe27a", 0); c.globalAlpha = 1; } c.beginPath(); c.moveTo(X - 20, Y); c.lineTo(X - 20, Y - 34); c.arc(X, Y - 34, 20, Math.PI, 0); c.lineTo(X + 20, Y); c.closePath(); shape(c, GOLD, 3); c.beginPath(); c.moveTo(X - 13, Y); c.lineTo(X - 13, Y - 33); c.arc(X, Y - 33, 13, Math.PI, 0); c.lineTo(X + 13, Y); c.closePath(); shape(c, lit ? "#fff6d0" : RED, 2.2); if (!lit) circ(c, X + 7, Y - 20, 2, GOLD, 1); }

// ----- the archer. x,y = feet -----
function archer(c, x, y, o) {
  const h = o.hood, d = o.d, t = o.t; c.save(); c.translate(x, y); c.scale(o.sx || 1, o.sy || 1); const run = o.run, air = o.air, lg = (s) => run ? Math.sin(o.leg + s) * 7 : 0;
  c.save(); c.scale(d, 1);
  // legs
  for (const [s, bx] of [[Math.PI, -3], [0, 3]]) { const fx = air ? (s ? -6 : 6) : bx + lg(s), fy = air ? (s ? -1 : -4) : run ? -Math.max(0, Math.cos(o.leg + s)) * 5 : 0; line(c, [[bx * .7, -12], [fx, fy - 3]], INK, 6.5); line(c, [[bx * .7, -12], [fx, fy - 3]], "#7a5230", 3.4); ell(c, fx + 2, fy - 2, 4.6, 2.8, 0, "#5a3218", 1.7); }
  // cape
  const wv = Math.sin(t * 9) * 2, blow = clamp((o.vx || 0) * d / 26, 0, 9); c.beginPath(); c.moveTo(-2, -24); c.quadraticCurveTo(-12 - blow, -18 + (o.vy || 0) / 90, -11 - blow * 1.4, -6 - clamp((o.vy || 0) / 45, -4, 10) + wv); c.lineTo(-1, -9); c.closePath(); shape(c, h.b, 2);
  // body
  poly(c, [[-6, -22], [6, -22], [8, -8], [-8, -8]], h.tunic, 2.2); line(c, [[-7, -12], [7, -12]], GOLD, 2.4);
  // quiver
  c.restore();
  // head
  c.save(); c.scale(d, 1); c.translate(0, -28 + (run ? Math.abs(Math.sin(o.leg)) * 1.5 : Math.sin(t * 2.5) * .6));
  if (h.helm) { c.beginPath(); c.arc(0, 0, 9.5, 0, 7); shape(c, h.a, 2.2); c.fillStyle = INK; c.fillRect(1, -2.5, 9, 3.4); line(c, [[5, 2], [5, 7]], INK, 1.4); c.beginPath(); c.moveTo(-1, -9); c.quadraticCurveTo(-8, -20, -14, -12); c.quadraticCurveTo(-9, -12, -6, -7); shape(c, RED, 1.9); }
  else {
    if (h.ears) for (const s of [-5, 1]) { ell(c, s - 1, -14, 3.2, 9, -.2, h.a, 1.9); ell(c, s - 1, -14, 1.2, 5.5, -.2, h.b, 0); }
    c.beginPath(); if (h.jester) { c.moveTo(-9, 3); c.quadraticCurveTo(-20, -8, -15, 3); c.quadraticCurveTo(-14, -14, 0, -11); c.quadraticCurveTo(14, -19, 15, -5); c.quadraticCurveTo(9, -9, 9, 2); } else { c.moveTo(-9, 7); c.quadraticCurveTo(-13, -6, h.ears || h.frog || h.crown ? -5 : -9, -10); c.quadraticCurveTo(4, -14, 9.5, -2); c.lineTo(6, 8); } c.closePath(); shape(c, h.a, 2.2);
    ell(c, 3, 0, 6, 6.4, 0, h.id === "ghost" ? "#110b1c" : "#f6cfa0", 1.7); c.fillStyle = h.id === "ghost" ? "#ffe27a" : INK; c.beginPath(); c.ellipse(5.6, -.6, 1.4, o.blink ? .3 : 2, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(1.2, -.6, 1.3, o.blink ? .3 : 2, 0, 0, 7); c.fill();
    if (h.jester) { circ(c, -15, 3, 2.6, GOLD, 1.5); circ(c, 15, -4, 2.6, GOLD, 1.5); } if (h.frog) for (const s of [-4, 5]) { circ(c, s, -11, 4.2, h.a, 1.8); circ(c, s + 1, -11, 1.7, INK, 0); } if (h.feather) { line(c, [[-6, -8], [-15, -17]], INK, 4.5); line(c, [[-6, -8], [-15, -17]], RED, 2.3); } if (h.crown) poly(c, [[-8, -7], [-9, -18], [-4, -13], [0, -19], [4, -13], [9, -18], [8, -7]], GOLD, 2);
  } c.restore();
  // bow arm
  if (o.hang) { line(c, [[0, -19], [0, -36]], INK, 6); line(c, [[0, -19], [0, -35]], h.tunic, 3.2); circ(c, 0, -36, 3, "#f6cfa0", 1.6); }
  const a = o.aim, pull = o.pull || 0; c.save(); c.translate(0, -17); c.rotate(a); line(c, [[0, 0], [11, 0]], INK, 6); line(c, [[0, 0], [11, 0]], h.tunic, 3.2); c.beginPath(); c.arc(4, 0, 13, -1.15, 1.15); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.strokeStyle = "#e0994a"; c.lineWidth = 2.4; c.stroke(); const ex = 4 + Math.cos(1.15) * 13, ey = Math.sin(1.15) * 13; line(c, [[ex, -ey], [ex - 9 * pull, 0], [ex, ey]], CREAM, 1.3); if (pull) { line(c, [[ex - 9 * pull, 0], [20, 0]], INK, 2.6); } circ(c, 13, 0, 2.8, "#f6cfa0", 1.5); c.restore(); c.restore();
}

// ----- monsters -----
function snailArt(c, x, y, d, t, s = 1, o = {}) { // y = feet
  c.save(); c.translate(x, y); c.scale(d * s, s); const q = Math.sin(t * 5) * 1.5;
  if (!o.tuck) { c.beginPath(); c.moveTo(-17 - q, 0); c.quadraticCurveTo(-8, -7, 6, -6); c.quadraticCurveTo(12, -18, 18, -17); c.quadraticCurveTo(25, -15, 20, -7); c.quadraticCurveTo(18, 0, 10 + q, 0); c.closePath(); shape(c, o.hit ? "#fff" : "#e8b46c", 2.2 / Math.sqrt(s)); for (const e of [15, 21]) { line(c, [[e - 1, -15], [e + q * .5, -24]], INK, 2.6); circ(c, e + q * .5, -24, 2.3, CREAM, 1.3); circ(c, e + .8 + q * .5, -24, .9, INK, 0); } line(c, [[17, -9], [21, -10]], INK, 1.3); }
  c.translate(-2, -13); c.rotate(o.rot || 0); circ(c, 0, 0, 12.5, o.shell || "#d8362a", 2.4 / Math.sqrt(s)); spiral(c, 0, 0, 10, 2.2, -1, CREAM, 2); c.restore();
}
function rabbitArt(c, x, y, d, t, aim, pull, s = 1, o = {}) { // y = middle
  c.save(); c.translate(x, y); c.scale(s, s); c.save(); c.scale(d, 1); const lw = 2.1 / Math.sqrt(s), fur = o.hit ? "#fff" : "#f6efe2";
  for (const e of [-5, 2]) { ell(c, e - 2, -23 + Math.sin(t * 3 + e) * .6, 3, 9.5, -.25, fur, lw); ell(c, e - 2, -23, 1, 6, -.25, "#e79aa0", 0); }
  ell(c, -5, 13, 6, 3.4, 0, fur, lw); ell(c, 5, 13, 6, 3.4, 0, fur, lw); circ(c, -9, 7, 4, fur, lw); poly(c, [[-7, -5], [7, -5], [9, 11], [-9, 11]], o.tab || RED, lw); line(c, [[0, -3], [0, 9]], GOLD, 2.4); line(c, [[-5, 2], [5, 2]], GOLD, 2.4); circ(c, 1, -11, 8.5, fur, lw); circ(c, 5, -12, 1.7, INK, 0); circ(c, 9, -9.5, 1.5, "#e0707a", 0); line(c, [[2, -16], [7, -14.5]], INK, 1.8);
  if (o.boss) { c.beginPath(); c.arc(0, -12, 9.8, Math.PI * 1.02, Math.PI * 1.98); c.closePath(); shape(c, "#b9c3d6", lw); line(c, [[-9, -12], [10, -12]], INK, 2); } c.restore();
  if (o.shield) { c.save(); c.scale(d, 1); c.beginPath(); c.moveTo(8, -12); c.lineTo(25, -12); c.quadraticCurveTo(25, 8, 16.5, 14); c.quadraticCurveTo(8, 8, 8, -12); shape(c, "#3b5f9e", 2); poly(c, [[16.5, 9], [13, -4], [20, -4]], "#f58a1f", 1.4); line(c, [[16.5, -4], [14, -9]], "#5fb45a", 2); line(c, [[16.5, -4], [19, -9]], "#5fb45a", 2); c.restore(); }
  else { c.save(); c.translate(0, -1); c.rotate(aim); c.beginPath(); c.arc(3, 0, 13, -1.15, 1.15); c.strokeStyle = INK; c.lineWidth = 4.4; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke(); line(c, [[8, -11.8], [8 - 9 * pull, 0], [8, 11.8]], INK, 1.2); if (pull) { line(c, [[8 - 9 * pull, 0], [20, 0]], INK, 2.4); } c.restore(); } c.restore();
}
function batArt(c, x, y, t) { c.save(); c.translate(x, y); const f = Math.sin(t * 16) * 9; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(4 * s, -3); c.quadraticCurveTo(14 * s, -14 - f, 24 * s, -4 - f); c.quadraticCurveTo(18 * s, -3 - f * .4, 16 * s, 4 - f * .4); c.quadraticCurveTo(11 * s, 0, 5 * s, 6); c.closePath(); shape(c, "#4a2f78", 2, "#150d26"); } circ(c, 0, 0, 8, "#33205a", 2, "#150d26"); poly(c, [[-7, -5], [-6, -13], [-1, -7]], "#33205a", 1.5, "#150d26"); poly(c, [[7, -5], [6, -13], [1, -7]], "#33205a", 1.5, "#150d26"); circ(c, -3, -1, 2, "#ffe27a", 0); circ(c, 3, -1, 2, "#ffe27a", 0); c.restore(); }
function shotArt(c, s, t, col) {
  const a = Math.atan2(s.vy, s.vx); if (!s.blob) { if (s.by === "trap") { c.save(); c.translate(s.x, s.y); c.rotate(a); line(c, [[-30, 0], [0, 0]], INK, 7.5); line(c, [[-30, 0], [0, 0]], "#9aa3b8", 3.6); poly(c, [[8, 0], [-6, -7], [-6, 7]], RED, 2); c.restore(); } else drawArrow(c, s.x, s.y, a, s.by === "p" ? col : "#8a3fb0", s.lit, t); return; }
  if (s.by === "slime") { circ(c, s.x, s.y, 9, "#8fc93a", 2.2); circ(c, s.x - 3, s.y - 3, 2.4, "#dff5a0", 0); } else if (s.by === "gear") gearArt(c, s.x, s.y, 14, t * 7); else if (s.by === "ember") flame(c, s.x, s.y + 9, t, .8); else { c.save(); c.translate(s.x, s.y); c.rotate(a); ell(c, 0, 0, 12, 4.4, 0, RED, 2); line(c, [[-9, 0], [9, 0]], CREAM, 1.4); c.restore(); }
}
function bossArt(c, b, t, G) {
  const hit = b.inv > .3; c.save(); if (b.st === "dead") { c.globalAlpha = Math.max(0, 1 - b.t / 1.8); c.translate(b.x, b.y); c.rotate(b.t * .5 * b.d); c.translate(-b.x, -b.y + b.t * 20); }
  if (b.k === "snail") {
    const tuck = b.st === "tuck" || b.st === "roll", sh = b.st === "tuck" ? Math.sin(t * 60) * 2.5 : 0, rot = b.st === "roll" ? b.x / 36 * b.d : 0; c.save(); c.translate(b.x + sh, b.y); if (!tuck) { c.save(); c.translate(0, 0); snailArt(c, b.d * 4, 0, b.d, b.st === "dizzy" ? t * 3 : t, 2.35, { hit }); c.restore(); }
    c.translate(-b.d * 4, -36); c.rotate(rot); circ(c, 0, 0, 36, "#d8362a", 3.4); spiral(c, 0, 0, 29, 2.6, -b.d, CREAM, 4); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; circ(c, Math.cos(a) * 32, Math.sin(a) * 32, 2.6, GOLD, 1.4); } c.restore();
    if (!tuck) { c.save(); c.translate(b.x - b.d * 6, b.y - 72); poly(c, [[-15, 3], [-13, -24], [13, -24], [15, 3]], "#7fa3da", 2.6); for (const i of [-12, -2, 8]) poly(c, [[i - 2, -24], [i - 2, -32], [i + 6, -32], [i + 6, -24]], "#7fa3da", 2.2); c.fillStyle = INK; c.fillRect(-4, -16, 8, 13); line(c, [[0, -32], [0, -52]], INK, 2.6); poly(c, [[0, -52], [-b.d * 20, -46 + Math.sin(t * 6) * 2], [0, -40]], GOLD, 2); c.restore(); }
    if (b.st === "dizzy") for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; circ(c, b.x + b.d * 47 + Math.cos(a) * 24, b.y - 74 + Math.sin(a) * 7, 4, GOLD, 1.8); }
  } else if (b.k === "rabbit") { const guard = b.st === "guard" || b.st === "intro", dr = b.st === "draw"; rabbitArt(c, b.x, b.y - 26, b.d, t, b.aim ?? 0, dr ? Math.min(1, b.t / .5) : 0, 1.7, { boss: 1, shield: guard, hit, tab: "#7b2a8f" }); }
  else if (b.k === "owl") {
    c.translate(b.x, b.y); const g = b.st === "guard" || b.st === "intro", fl = b.st === "fly" || b.st === "aim" ? Math.sin(t * 9) : b.st === "dive" || b.st === "lock" ? -1.3 : .5; if (b.st === "lock") c.translate(Math.sin(t * 70) * 2, 0); if (b.st === "stuck") c.rotate(Math.sin(t * 20) * .05);
    if (!g) for (const s of [-1, 1]) for (let i = 2; i >= 0; i--) { c.save(); c.scale(s, 1); c.translate(20, -6); c.rotate(-fl * .55 + i * .42 - .3); ell(c, 24, 0, 26 - i * 3, 8, 0, ["#3b74c9", "#6f9be0", "#f2b632"][i], 2.2); c.restore(); }
    for (const s of [-10, 10]) { line(c, [[s, 26], [s, 35]], INK, 4); line(c, [[s - 6, 37], [s, 33], [s + 6, 37]], GOLD, 3.4); } c.beginPath(); c.moveTo(-26, -28); c.quadraticCurveTo(0, -20, 26, -28); c.bezierCurveTo(36, 4, 28, 31, 0, 31); c.bezierCurveTo(-28, 31, -36, 4, -26, -28); shape(c, hit ? "#fff" : "#c9862f", 3);
    circ(c, 0, 12, 14, CREAM, 2.4); line(c, [[0, 12], [Math.cos(t * 3) * 10, 12 + Math.sin(t * 3) * 10]], INK, 2.2); line(c, [[0, 12], [Math.cos(t * .5) * 7, 12 + Math.sin(t * .5) * 7]], RED, 2.6); for (const s of [-11, 11]) { circ(c, s, -12, 10.5, CREAM, 2.4); circ(c, s + clamp((G.p.x - b.x) / 60, -4, 4), -12 + (b.st === "stuck" ? 0 : 2), 4.6, b.st === "stuck" ? "#8a8a8a" : RED, 1.5); } poly(c, [[-4, -6], [4, -6], [0, 3]], GOLD, 1.8);
    if (g) for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.beginPath(); c.moveTo(33, -22); c.quadraticCurveTo(38, 20, 3, 33); c.quadraticCurveTo(6, 4, 10, -2); c.quadraticCurveTo(20, -4, 33, -22); shape(c, "#3b74c9", 2.8); line(c, [[28, -8], [12, 20]], "#a9c6f5", 2.4); line(c, [[31, 2], [17, 24]], "#a9c6f5", 2.4); c.restore(); }
  } else {
    const s = b.side, op = b.st === "breath" ? 1 : b.st === "smoke" ? .35 + Math.sin(t * 20) * .06 : 0; if (b.st === "breath") { const len = Math.min(1, b.t / .3) * 20 * T, m = b.x - s * 36; for (const [k, col] of [[1, RED], [.66, "#f58a1f"], [.34, "#ffe27a"]]) { c.beginPath(); c.moveTo(m, b.y - 7 * k); for (let i = 0; i <= 20; i++) { const q = i / 20; c.lineTo(m - s * len * q, b.y - (9 + Math.min(1, q * 4) * 23 + Math.sin(i * 1.9 - t * 26) * 5) * k); } for (let i = 20; i >= 0; i--) { const q = i / 20; c.lineTo(m - s * len * q, b.y + (9 + Math.min(1, q * 4) * 23 + Math.sin(i * 2.3 - t * 24) * 5) * k); } c.closePath(); shape(c, col, k === 1 ? 3 : 0); } }
    c.translate(b.x, b.y); c.scale(-s, 1); const sk = hit ? "#fff" : "#3f9a5c"; c.beginPath(); c.moveTo(-10, -24); c.quadraticCurveTo(-60, -40 + Math.sin(t * 2) * 6, -130, -20); c.lineTo(-130, 34); c.quadraticCurveTo(-60, 26 + Math.sin(t * 2) * 6, -10, 26); c.closePath(); shape(c, sk, 3.4); for (let i = 0; i < 5; i++) { const q = -24 - i * 20; poly(c, [[q - 9, -27], [q - 5, -44], [q + 7, -29]], RED, 2.2); line(c, [[q, 8], [q + 9, 20]], "#f4d98a", 4); }
    for (const q of [[-14, -20, -38, -50], [-4, -22, -18, -56]]) { c.beginPath(); c.moveTo(q[0] - 5, q[1]); c.quadraticCurveTo(q[0] - 14, q[3] + 14, q[2], q[3]); c.quadraticCurveTo(q[0] + 2, q[3] + 16, q[0] + 7, q[1]); shape(c, GOLD, 2.4); }
    c.save(); c.translate(-6, 10); c.rotate(op * .5); c.beginPath(); c.moveTo(-8, -2); c.lineTo(44, 0); c.quadraticCurveTo(48, 10, 36, 13); c.lineTo(-6, 16); c.closePath(); shape(c, sk, 3); for (const q of [14, 25, 36]) poly(c, [[q - 4, 0], [q, -8], [q + 4, 0]], CREAM, 1.5); c.restore();
    if (op) { c.beginPath(); c.moveTo(-6, 6); c.lineTo(40, 0); c.lineTo(36, 6 + op * 22); c.closePath(); shape(c, "#7a1420", 0); circ(c, 12, 9, 8 + op * 6, "#ffe27a", 0); }
    c.save(); c.rotate(-op * .28); c.beginPath(); c.moveTo(-22, 12); c.quadraticCurveTo(-30, -26, 2, -27); c.quadraticCurveTo(22, -24, 30, -14); c.quadraticCurveTo(52, -16, 50, 0); c.quadraticCurveTo(46, 8, 30, 6); c.closePath(); shape(c, sk, 3.2); for (const q of [20, 31, 42]) poly(c, [[q - 4, 5], [q, 14], [q + 4, 4]], CREAM, 1.5); circ(c, 8, -12, 7, "#ffe27a", 2.2); ell(c, 10, -12, 1.8, 5.5, 0, INK, 0); line(c, [[-1, -21], [15, -16]], INK, 3); circ(c, 43, -8, 2.2, INK, 0); c.restore();
    if (b.st === "smoke") for (let i = 0; i < 4; i++) { const q = (t * 1.4 + i / 4) % 1; c.globalAlpha = (1 - q) * .8; circ(c, 46 + q * 30, -8 - q * 34, 5 + q * 9, "#d8d2e0", 1.5); c.globalAlpha = 1; }
  } c.restore();
}

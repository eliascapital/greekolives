// Last Goat Standing: everything you see is drawn here with plain canvas shapes, there are no image files.
"use strict";
const Art = (() => {
  const T = Math.PI * 2, INK = "#2a1b2e", { cos, sin, abs, max, min, hypot } = Math;
  const SKY = {
    dawn: { sky: ["#35508c", "#e98a78", "#ffdca0"], sun: ["#fff3cf", .68, .52, 64], far: ["#b0718f", "#ffd9c0"], mid: ["#7c5583", "#f3b9ae"], near: ["#543f6b", "#c78a9c"], cloud: "#ffe9d2", rock: ["#8d6173", "#6a465c", "#aa7b87"], cap: ["#86bd4f", "#5f9640"], dirt: "#c08d7c" },
    day: { sky: ["#2f8bd8", "#8fd0f0", "#e4f6ee"], sun: ["#fffbe0", .24, .2, 52], far: ["#8fb6d6", "#ffffff"], mid: ["#5f93bb", "#f4fbff"], near: ["#3f7393", "#cfe6ef"], cloud: "#ffffff", rock: ["#94836f", "#6f5f52", "#b19f88"], cap: ["#6fbd45", "#4b9638"], dirt: "#c9b08d" },
    autumn: { sky: ["#d9803a", "#f5b75c", "#fdeab8"], sun: ["#fff6d8", .5, .34, 80], far: ["#d99a5b", "#fff0cf"], mid: ["#b56a3f", "#f8cf96"], near: ["#87442f", "#dd9560"], cloud: "#fff2d6", rock: ["#86513a", "#613729", "#a56c4d"], cap: ["#e08a2c", "#b85f1f"], dirt: "#c98b5c" },
    night: { sky: ["#0d173c", "#263a80", "#6f7fc4"], sun: ["#f3f4ff", .78, .2, 44], far: ["#4458a0", "#cfdcff"], mid: ["#2f4083", "#a9bdf2"], near: ["#1f2c61", "#6d83c9"], cloud: "#c9d5fb", rock: ["#5a6c9e", "#404f7d", "#7689ba"], cap: ["#f3f8ff", "#b9cff0"], dirt: "#93a6d4", stars: 1 },
    dusk: { sky: ["#2b1650", "#93306e", "#ff8a55"], sun: ["#ffe0a3", .34, .6, 92], far: ["#8c3a72", "#ffb08a"], mid: ["#5f2a66", "#d96f80"], near: ["#3c1d50", "#9a4678"], cloud: "#ffc2a3", rock: ["#604270", "#432c56", "#7d5a8c"], cap: ["#5fae7c", "#3f8263"], dirt: "#9c7399" }
  };
  // Wins needed to unlock are on the right
  const SKINS = [
    { id: "billy", name: "Billy", wool: "#fffaf0", shade: "#dcd3cf", face: "#e8d9c5", horn: "#a98d6a", win: 0 },
    { id: "cocoa", name: "Cocoa", wool: "#a06a44", shade: "#7d4e33", face: "#5b3a2a", horn: "#e6d2a8", win: 0 },
    { id: "pepper", name: "Pepper", wool: "#4c4a5e", shade: "#353347", face: "#d8d5de", horn: "#c9b48c", win: 0 },
    { id: "ginger", name: "Ginger", wool: "#f0913a", shade: "#c96c22", face: "#fff0da", horn: "#70503a", win: 0 },
    { id: "berry", name: "Berry", wool: "#f58bb0", shade: "#d3658d", face: "#fff0f2", horn: "#8a5570", hat: "bow", win: 1 },
    { id: "cowgoat", name: "Cowgoat", wool: "#ecd2a4", shade: "#cbab78", face: "#8b5b3a", horn: "#f3ead6", hat: "cowboy", win: 2 },
    { id: "minty", name: "Minty", wool: "#8fdcc0", shade: "#62b799", face: "#f4fff8", horn: "#517d74", hat: "beanie", win: 4 },
    { id: "chef", name: "Chef", wool: "#ffffff", shade: "#d9dde4", face: "#f3c9a8", horn: "#93765b", hat: "chef", win: 6 },
    { id: "wizard", name: "Merlamb", wool: "#8f74dd", shade: "#6b51b8", face: "#efe6ff", horn: "#e8c767", hat: "wizard", win: 9 },
    { id: "viking", name: "Bjorn", wool: "#c8553b", shade: "#9c3c28", face: "#f6dcc0", horn: "#f6efe0", hat: "viking", win: 12 },
    { id: "pirate", name: "Captain Hoof", wool: "#3e8fc0", shade: "#2b6c96", face: "#f1dcc4", horn: "#5c4634", hat: "pirate", win: 16 },
    { id: "king", name: "The G.O.A.T.", wool: "#ffd34e", shade: "#dba526", face: "#fff6d6", horn: "#fff8e6", hat: "crown", win: 25 }
  ];
  const TEAM = ["#ff5d4d", "#35a7ff", "#ffc42e", "#4fce6b"];

  const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, max(0, r), 0, T); };
  const ell = (c, x, y, a, b, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, T); };
  const fs = (c, f, w = 2.6, s = INK) => { if (f) { c.fillStyle = f; c.fill(); } if (w) { c.strokeStyle = s; c.lineWidth = w; c.stroke(); } };
  const path = (c, p, close = true) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (close) c.closePath(); };
  function seeded(n) { let s = n * 9301 + 49297; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

  // ---------- Background: painted once per map ----------
  const bgs = {};
  function background(name) {
    if (bgs[name]) return bgs[name]; const P = SKY[name], W = 1500, H = 1000, cv = canvas(W, H), c = cv.getContext("2d"), r = seeded(name.length * 7 + name.charCodeAt(0));
    const g = c.createLinearGradient(0, 0, 0, H * .85); P.sky.forEach((s, i) => g.addColorStop(i / 2, s)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (P.stars) { c.fillStyle = "#fff"; for (let i = 0; i < 150; i++) { c.globalAlpha = .25 + r() * .7; circ(c, r() * W, r() * H * .6, .7 + r() * 1.5); c.fill(); } c.globalAlpha = 1;
      for (let k = 0; k < 3; k++) { for (let x = 0; x < W; x += 5) { const y = 190 + k * 60 + sin(x / 150 + k * 2) * 55 + sin(x / 60 + k) * 14, q = c.createLinearGradient(0, y - 130, 0, y); q.addColorStop(0, "rgba(90,255,200,0)"); q.addColorStop(1, `rgba(${90 + k * 40},${240 - k * 30},${200 + k * 20},${.12 + .06 * sin(x / 34 + k)})`); c.fillStyle = q; c.fillRect(x, y - 130, 5, 130); } } }
    const [sc, sx, sy, sr] = P.sun; c.fillStyle = sc; for (const [k, a] of [[2.6, .1], [1.8, .16], [1.35, .25], [1, 1]]) { c.globalAlpha = a; circ(c, sx * W, sy * H, sr * k); c.fill(); } c.globalAlpha = 1;
    if (name === "night") { c.fillStyle = "#cfd4f2"; for (const [x, y, q] of [[-14, -8, 9], [12, 10, 12], [14, -18, 6]]) { circ(c, sx * W + x, sy * H + y, q); c.fill(); } }
    // ridges: every peak has a lit side and a shaded side
    const ridge = (base, hi, n, [col, lit], snow) => {
      const pk = []; for (let i = -1; i <= n; i++) pk.push([(i + .5 + (r() - .5) * .5) * W / n, base - hi * (.5 + r() * .5), W / n * (.75 + r() * .35)]); pk.sort((a, b) => a[1] - b[1]);
      for (const [x, y, w] of pk) {
        c.fillStyle = col; path(c, [[x, y], [x + w * .45, y + (base - y) * .5], [x + w, base + 60], [x + w, H], [x - w, H], [x - w, base + 60], [x - w * .4, y + (base - y) * .42]]); c.fill();
        const h = base - y; c.fillStyle = lit; c.globalAlpha = snow; path(c, [[x, y], [x + w * .2, y + h * .22], [x + w * .1, y + h * .3], [x + w * .13, y + h * .42], [x + w * .02, y + h * .3], [x - w * .04, y + h * .46], [x - w * .1, y + h * .28], [x - w * .2, y + h * .34], [x - w * .17, y + h * .18]]); c.fill();
        c.globalAlpha = .13; c.fillStyle = "#150a25"; path(c, [[x, y], [x + w * .45, y + h * .5], [x + w, base + 60], [x + w, H], [x + w * .1, H], [x + w * .22, y + h * .7], [x + w * .05, y + h * .4]]); c.fill(); c.globalAlpha = 1;
      }
    };
    const haze = (y, a) => { const q = c.createLinearGradient(0, y - 170, 0, y + 80); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(1, P.cloud); c.globalAlpha = a; c.fillStyle = q; c.fillRect(0, y - 170, W, H); c.globalAlpha = 1; };
    ridge(H * .72, 400, 5, P.far, .9); haze(H * .7, .5); ridge(H * .82, 330, 6, P.mid, .75); haze(H * .82, .45); ridge(H * .95, 250, 8, P.near, .5); haze(H * .98, .5);
    return bgs[name] = cv;
  }
  let puffs = null;
  function clouds(c, y, t, name, x0, x1, bottom) { // the sea of clouds you fall into, and the fog when it rises
    const P = SKY[name]; if (!puffs) { const r = seeded(5); puffs = Array.from({ length: 3 }, () => Array.from({ length: 9 }, (_, i) => [i / 9, 34 + r() * 40, r() * 20])); }
    for (let l = 0; l < 3; l++) {
      const L = 900, off = (t * (14 + l * 12) * (l % 2 ? -1 : 1)) % L, yy = y + l * 30 + sin(t * .8 + l) * 5; c.globalAlpha = [.55, .75, 1][l]; c.fillStyle = P.cloud; c.beginPath(); c.rect(x0, yy + 20, x1 - x0, max(0, bottom - yy - 20));
      for (let k = Math.floor((x0 - off) / L) - 1; k * L + off < x1 + 100; k++) for (const [u, r, d] of puffs[l]) { const x = k * L + off + u * L; if (x + r < x0 || x - r > x1) continue; c.moveTo(x + r, yy + 20 + d); c.arc(x, yy + 20 + d, r, 0, T); } c.fill();
    } c.globalAlpha = 1;
  }

  // ---------- Islands: painted once, then bites are rubbed out ----------
  const S = 1.6, isles = new Map();
  function islandArt(s, name) {
    let a = isles.get(s.id); if (a && a.name === name) { while (a.done < s.log.length) bite(a, s.log[a.done++]); return a; }
    const P = SKY[name], pad = 44, w = s.w + pad * 2, h = s.h + pad * 2, cv = canvas(w * S, h * S), c = cv.getContext("2d"), r = seeded(s.id * 13 + Math.round(s.w)); c.scale(S, S); c.translate(w / 2, pad); c.lineJoin = "round";
    path(c, s.pts); c.strokeStyle = INK; c.lineWidth = 22; c.stroke(); c.strokeStyle = P.rock[0]; c.lineWidth = 16; c.stroke(); c.fillStyle = P.rock[0]; c.fill();
    c.globalCompositeOperation = "source-atop";
    // facets, cracks and layers
    c.fillStyle = P.rock[1]; path(c, [[s.w * .08, 0], [s.w * .2, s.h * .4], [s.w * .02, s.h * .7], [s.w * .1, s.h * 1.2], [s.w, s.h * 1.2], [s.w, 0]]); c.globalAlpha = .55; c.fill(); c.globalAlpha = 1;
    for (let i = 0; i < s.w * s.h / 3200; i++) { const x = (r() - .5) * s.w, y = 34 + r() * s.h, q = 10 + r() * 20; c.fillStyle = r() < .5 ? P.rock[2] : P.rock[1]; c.globalAlpha = .5; path(c, [[x, y], [x + q, y - q * .4], [x + q * 1.7, y + q * .2], [x + q, y + q * .6], [x + q * .2, y + q * .5]]); c.fill(); } c.globalAlpha = 1;
    c.strokeStyle = P.rock[1]; c.lineWidth = 3; for (let y = 52; y < s.h; y += 36 + r() * 16) { c.globalAlpha = .6; c.beginPath(); for (let x = -s.w / 2 - 10; x < s.w / 2 + 10; x += 24) { const yy = y + (r() - .5) * 9; x < -s.w / 2 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.stroke(); } c.globalAlpha = 1;
    // grass or snow on top, dripping over the edge
    const top = s.pts.filter(p => p[1] < 24), y0 = u => { for (let i = 0; i < top.length - 1; i++) if (top[i][0] <= u && top[i + 1][0] >= u) return top[i][1] + (top[i + 1][1] - top[i][1]) * (u - top[i][0]) / (top[i + 1][0] - top[i][0]); return 12; };
    const cap = (d, col, sd) => { const q = seeded(sd); c.beginPath(); c.moveTo(-s.w / 2 - 20, -30); for (let x = -s.w / 2 - 14; x <= s.w / 2 + 14; x += 13) { const y = y0(x) + d + (q() * 13); c.quadraticCurveTo(x - 6, y + 9, x, y - 3); } c.lineTo(s.w / 2 + 20, -30); c.closePath(); c.fillStyle = col; c.fill(); };
    cap(15, INK, s.id + 3); cap(12, P.cap[1], s.id + 3); cap(3, P.cap[0], s.id + 9);
    path(c, s.pts); c.strokeStyle = INK; c.lineWidth = 20; c.globalCompositeOperation = "destination-over"; c.stroke(); c.globalCompositeOperation = "source-atop";
    a = { cv, c, name, ox: -w / 2, oy: -pad, w, h, done: 0, P }; isles.set(s.id, a); if (!s.log) s.log = s.cuts.slice(); while (a.done < s.log.length) bite(a, s.log[a.done++]); return a;
  }
  function bite(a, [x, y, r]) { const c = a.c; c.globalCompositeOperation = "source-atop"; circ(c, x, y, r + 7); c.strokeStyle = a.P.dirt; c.lineWidth = 10; c.stroke(); circ(c, x, y, r); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.globalCompositeOperation = "destination-out"; circ(c, x, y, r); c.fill(); c.globalCompositeOperation = "source-atop"; }
  function island(c, s, name, t) {
    if (!s.log) s.log = s.cuts.slice(); const a = islandArt(s, name), P = SKY[name];
    if (s.life > 0 && s.life < 3) c.globalAlpha = .45 + .55 * abs(sin(t * 9)); const g = s.pop === undefined ? 1 : min(1, s.pop); c.save(); c.translate(s.x, s.y); if (g < 1) c.scale(g, g); c.drawImage(a.cv, a.ox, a.oy, a.w, a.h);
    c.lineCap = "round"; for (const u of s.tufts) if (u.t <= 0) { const w = sin(t * 2 + u.x * .05) * 2.5; c.strokeStyle = P.cap[1]; c.lineWidth = 4; c.beginPath(); for (const k of [-6, 0, 6]) { c.moveTo(u.x + k * .6, u.y + 5); c.quadraticCurveTo(u.x + k * .8, u.y - 5, u.x + k * 1.2 + w, u.y - 11 + abs(k) * .6); } c.stroke(); c.strokeStyle = P.cap[0]; c.lineWidth = 2; c.stroke(); }
    c.restore(); c.globalAlpha = 1;
  }
  const forget = () => isles.clear();

  // ---------- Goats ----------
  const BUMPS = [[-15, -3, 10], [-11, -12, 9.5], [-1, -15, 10], [9, -11, 10], [13, -1, 10], [7, 8, 9.5], [-4, 9, 10], [-13, 6, 9.5]];
  function horn(c, x, y, k, col) { // sweeps up and back, thick at the root and pointed at the tip
    const L = [], R = [], P = [[0, 0], [1, -21], [-13, -29], [-27, -17]], q = (u, i) => (1 - u) ** 3 * P[0][i] + 3 * u * (1 - u) ** 2 * P[1][i] + 3 * u * u * (1 - u) * P[2][i] + u ** 3 * P[3][i];
    for (let i = 0; i <= 10; i++) { const u = i / 10, dx = q(u + .01, 0) - q(u - .01, 0), dy = q(u + .01, 1) - q(u - .01, 1), l = hypot(dx, dy), w = (1 - u) * 4.6 + .5; L.push([x + (q(u, 0) - dy / l * w) * k, y + (q(u, 1) + dx / l * w) * k]); R.unshift([x + (q(u, 0) + dy / l * w) * k, y + (q(u, 1) - dx / l * w) * k]); }
    path(c, [...L, ...R]); fs(c, col, 2.4); c.strokeStyle = INK; c.globalAlpha *= .45; c.lineWidth = 1.5; c.beginPath(); for (const i of [2, 4, 6]) { c.moveTo(...L[i]); c.lineTo(...R[10 - i]); } c.stroke(); c.globalAlpha /= .45;
  }
  function hat(c, k) {
    c.save(); c.translate(4, -9); c.rotate(.06);
    if (k === "bow") { for (const d of [-1, 1]) { path(c, [[0, 0], [9 * d, -6], [9 * d, 5]]); fs(c, "#ff3f6e", 2); } circ(c, 0, 0, 3); fs(c, "#ff7d9c", 2); }
    else if (k === "cowboy") { c.beginPath(); c.moveTo(-8, 0); c.bezierCurveTo(-8, -15, -3, -12, 0, -10); c.bezierCurveTo(3, -12, 8, -15, 8, 0); fs(c, "#8d5528", 2.2); c.fillStyle = "#ffd34e"; c.fillRect(-7, -4, 14, 3); c.beginPath(); c.moveTo(-17, -4); c.quadraticCurveTo(0, 7, 17, -4); c.quadraticCurveTo(0, 1, -17, -4); fs(c, "#a4672f", 2.2); }
    else if (k === "beanie") { c.beginPath(); c.arc(0, 0, 9.5, Math.PI, 0); c.closePath(); fs(c, "#ff6b57", 2.2); c.beginPath(); c.rect(-10.5, -2, 21, 5); fs(c, "#fff3dc", 2.2); circ(c, 0, -11, 4); fs(c, "#fff3dc", 2.2); }
    else if (k === "chef") { for (const [x, y, r] of [[-7, -13, 6.5], [7, -13, 6.5], [0, -16, 7.5]]) { circ(c, x, y, r); fs(c, "#fff", 2.2); } c.beginPath(); c.rect(-8.5, -11, 17, 12); fs(c, "#fff", 2.2); c.fillStyle = "#fff"; c.fillRect(-7, -14, 14, 8); }
    else if (k === "wizard") { path(c, [[-10, 0], [-4, -16], [6, -27], [5, -14], [11, 0]]); fs(c, "#3f3a9e", 2.2); c.fillStyle = "#ffd34e"; for (const [x, y, r] of [[-2, -6, 2], [4, -13, 1.7], [5, -4, 1.4]]) { circ(c, x, y, r); c.fill(); } ell(c, 0, 0, 16, 3.6); fs(c, "#4f49bd", 2.2); }
    else if (k === "viking") { c.beginPath(); c.arc(0, 0, 10, Math.PI, 0); c.closePath(); fs(c, "#a9b4bf", 2.2); c.beginPath(); c.rect(-11, -3, 22, 4.5); fs(c, "#d9a441", 2.2); c.fillStyle = "#d9a441"; circ(c, 0, -10, 2.4); c.fill(); }
    else if (k === "pirate") { c.beginPath(); c.moveTo(-17, 0); c.quadraticCurveTo(-13, -9, -7, -9); c.quadraticCurveTo(0, -18, 7, -9); c.quadraticCurveTo(13, -9, 17, 0); c.quadraticCurveTo(0, -5, -17, 0); fs(c, "#2b2536", 2.2); circ(c, 0, -8, 3); c.fillStyle = "#fff"; c.fill(); c.fillRect(-2, -6, 4, 3); }
    else if (k === "crown") { path(c, [[-10, 1], [-12, -11], [-5, -5], [0, -14], [5, -5], [12, -11], [10, 1]]); fs(c, "#ffcf2e", 2.2); c.fillStyle = "#ff4d6d"; circ(c, 0, -2, 1.9); c.fill(); }
    c.restore();
  }
  // g: { face, coat, run, air, tilt, look, munch, blink, stiff, belly, dead }
  function goat(c, sk, g) {
    c.save(); c.scale(g.face, 1); if (g.tilt) c.rotate(g.tilt); c.lineJoin = c.lineCap = "round"; const st = g.stiff, skin = "#f3c3b0";
    // legs
    const leg = (x, ph, back) => { let a = 0, l = 12; if (st) { a = x > 0 ? -.35 : .35; l = 14; } else if (g.air) { a = x > 0 ? -.75 : .8; } else a = sin(g.run + ph) * (g.moving ? .75 : 0); const x2 = x + sin(-a) * l, y2 = 9 + cos(a) * l; c.strokeStyle = INK; c.lineWidth = 8.5; c.beginPath(); c.moveTo(x, 8); c.lineTo(x2, y2 - 1); c.stroke(); c.strokeStyle = back ? sk.shade : sk.face; c.lineWidth = 4.6; c.stroke(); c.strokeStyle = INK; c.lineWidth = 6.5; c.beginPath(); c.moveTo(x2 - 1, y2 - .5); c.lineTo(x2 + 1.5, y2 - .5); c.stroke(); };
    leg(-6, 2.2, 1); leg(12, 5.3, 1);
    // tail
    c.beginPath(); c.moveTo(-17, -6); c.quadraticCurveTo(-27, -12 + sin(g.run * .5) * 3, -23, -16); c.quadraticCurveTo(-17, -16, -14, -8); fs(c, g.coat ? sk.wool : skin, 2.4);
    if (g.coat) {
      c.fillStyle = INK; for (const [x, y, r] of BUMPS) { circ(c, x, y, r + 2.6); c.fill(); } c.fillStyle = sk.shade; for (const [x, y, r] of BUMPS) { circ(c, x, y, r); c.fill(); }
      c.save(); c.beginPath(); for (const [x, y, r] of BUMPS) { c.moveTo(x + r, y); c.arc(x, y, r, 0, T); } c.moveTo(12, 0); c.arc(0, 0, 12, 0, T); c.clip(); c.fillStyle = sk.wool; for (const [x, y, r] of BUMPS) { circ(c, x + 1, y - 4, r + .5); c.fill(); } circ(c, 0, -3, 14); c.fill(); c.restore();
      c.strokeStyle = sk.shade; c.lineWidth = 2.4; for (const [x, y] of [[-8, -7], [2, -9], [-3, 1], [7, -1]]) { c.beginPath(); c.arc(x, y, 3.6, .3, 3.4); c.stroke(); }
    } else { // no wool left, just skin and spotty shorts
      ell(c, 0, -1, 18, 11.5); fs(c, skin, 2.6); c.save(); ell(c, 0, -1, 16.7, 10.2); c.clip(); c.fillStyle = "#fff"; c.fillRect(-20, -14, 17, 30); c.fillStyle = "#ff5d6e"; for (const [x, y] of [[-14, -6], [-7, -9], [-10, 1], [-15, 6], [-5, 6], [-5, -2]]) { circ(c, x, y, 2); c.fill(); } c.restore(); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-3, -12); c.quadraticCurveTo(-1, 0, -3, 10); c.stroke();
      c.strokeStyle = "#d9998a"; c.lineWidth = 1.6; c.beginPath(); for (const x of [4, 8]) { c.moveTo(x, -5); c.quadraticCurveTo(x + 1.5, 0, x, 4); } c.stroke();
    }
    leg(-11, 0); leg(7, 3.4);
    if (g.team) { c.lineCap = "round"; for (const [w, s] of [[8.5, INK], [4.6, g.team]]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(7, -15); c.quadraticCurveTo(12, -5, 21, -4); c.stroke(); } }
    // head
    c.save(); c.translate(17, -13 + (g.moving && !g.air ? sin(g.run * 2) * 1.3 : 0)); c.rotate((g.look || 0) * .8);
    horn(c, 3, -8, .84, sk.horn);
    c.save(); c.translate(-6, -2); c.rotate(.5 + (g.air ? -.5 : 0)); ell(c, -6, 0, 7, 3.4); fs(c, sk.face, 2.2); c.restore();
    const open = g.munch > 0 ? abs(sin(g.munch * 24)) * 5 : 0;
    if (open || g.belly) { ell(c, 9, 5 + open * .6, 6, 3.4 + open * .3, .25); fs(c, sk.face, 2.4); }
    c.beginPath(); c.moveTo(3, 7); c.quadraticCurveTo(5, 16, 1, 18); c.quadraticCurveTo(-2, 13, -2, 7); fs(c, sk.wool, 2.2);
    c.beginPath(); c.moveTo(-8, -7); c.quadraticCurveTo(0, -14, 8, -8); c.quadraticCurveTo(17, -4, 17, 2); c.quadraticCurveTo(16, 8, 8, 8); c.quadraticCurveTo(-4, 10, -8, 3); c.closePath(); fs(c, sk.face, 2.6);
    if (g.belly) { circ(c, 7, 5, 5.5); fs(c, sk.face, 2); }
    c.fillStyle = INK; ell(c, 14.4, 1, 1.2, 1.8, .3); c.fill(); if (!open && !g.belly) { c.strokeStyle = INK; c.lineWidth = 1.7; c.beginPath(); c.moveTo(14, 5); c.quadraticCurveTo(10, 6.6, 7.5, 4.4); c.stroke(); }
    if (st || g.dead) { c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); for (const [a, b] of [[-3, -3], [-3, 3]]) { c.moveTo(3 + a, -3 + b); c.lineTo(3 - a, -3 - b); } c.stroke(); }
    else if (g.blink) { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-1, -3); c.lineTo(7, -3); c.stroke(); }
    else { circ(c, 3, -3.4, 4.9); fs(c, "#fff", 2); c.fillStyle = INK; c.fillRect(1.6, -4.6, 5, 2.6); if (g.angry) { c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-3, -10); c.lineTo(8, -6.4); c.stroke(); } }
    horn(c, -2, -8, .95, sk.horn); if (sk.hat) hat(c, sk.hat);
    c.restore(); c.restore();
  }

  // ---------- Powers and the things they throw ----------
  const DRAW = {
    can(c) { c.beginPath(); c.roundRect(-10, -13, 20, 26, 3); fs(c, "#c7d2da", 2.6); c.fillStyle = "#ff5d4d"; c.fillRect(-9, -6, 18, 12); c.fillStyle = "#fff"; circ(c, 0, 0, 3.6); c.fill(); ell(c, 0, -13, 10, 3.2); fs(c, "#eef3f6", 2.2); c.strokeStyle = "#8c6b3a"; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, -13); c.quadraticCurveTo(3, -20, 8, -20); c.stroke(); circ(c, 9, -21, 3.2); c.fillStyle = "#ffb12e"; c.fill(); },
    hive(c) { for (const [y, w, k] of [[10, 9, 0], [4, 14, 1], [-3, 15, 0], [-10, 11, 1]]) { ell(c, 0, y, w, 6); fs(c, k ? "#e09a2b" : "#f6bd45", 2.4); } circ(c, 0, 3, 4); c.fillStyle = INK; c.fill(); },
    boulder(c, r = 28) { const k = r / 28; c.scale(k, k); path(c, [[-26, -8], [-14, -25], [8, -27], [25, -12], [27, 8], [13, 25], [-10, 26], [-25, 13]]); c.lineJoin = "round"; fs(c, "#97908c", 3.4); c.fillStyle = "#b9b2ab"; path(c, [[-20, -7], [-11, -20], [6, -22], [2, -8]]); c.fill(); c.fillStyle = "#6f6968"; path(c, [[24, 8], [12, 22], [-8, 23], [4, 8]]); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, 4); c.lineTo(-2, 10); c.lineTo(-6, 16); c.stroke(); },
    cheese(c) { circ(c, 0, 0, 17); fs(c, "#ffd24a", 3); c.fillStyle = "#e5a828"; for (const [x, y, r] of [[-7, -5, 3.6], [5, -8, 2.4], [6, 5, 4.2], [-5, 8, 2.6]]) { circ(c, x, y, r); c.fill(); } c.strokeStyle = "#ff6a4d"; c.lineWidth = 3; circ(c, 0, 0, 13.8); c.stroke(); },
    chili(c) { c.beginPath(); c.moveTo(-10, -12); c.bezierCurveTo(4, -20, 14, 2, 14, 19); c.bezierCurveTo(4, 14, -16, 8, -10, -12); fs(c, "#f2372f", 2.8); c.strokeStyle = "#ff9a8a"; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-6, -6); c.quadraticCurveTo(-4, 4, 3, 8); c.stroke(); c.strokeStyle = INK; c.lineWidth = 6.5; c.beginPath(); c.moveTo(-5, -13); c.quadraticCurveTo(-6, -19, 0, -21); c.stroke(); c.strokeStyle = "#4fae4a"; c.lineWidth = 3.4; c.stroke(); },
    lasso(c) { for (const [w, s] of [[8, INK], [4, "#d8a35c"]]) { c.strokeStyle = s; c.lineWidth = w; ell(c, 3, -5, 14, 9, -.3); c.stroke(); c.beginPath(); c.moveTo(-9, 1); c.quadraticCurveTo(-14, 14, 4, 13); c.quadraticCurveTo(14, 12, 10, 20); c.stroke(); } },
    bell(c) { c.beginPath(); c.moveTo(-15, 11); c.quadraticCurveTo(-11, 6, -10, -5); c.quadraticCurveTo(-8, -15, 0, -15); c.quadraticCurveTo(8, -15, 10, -5); c.quadraticCurveTo(11, 6, 15, 11); c.closePath(); fs(c, "#f2b632", 2.8); c.fillStyle = "#ffe08a"; ell(c, -4, -4, 2.4, 6, .2); c.fill(); circ(c, 0, 14, 4.4); fs(c, "#b97a1c", 2.4); c.beginPath(); c.arc(0, -18, 4, 0, T); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); },
    storm(c, hot) { const b = [[-20, 4, 12], [-8, -8, 14], [9, -9, 15], [21, 3, 12], [0, 6, 14]]; c.fillStyle = INK; for (const [x, y, r] of b) { circ(c, x, y, r + 2.8); c.fill(); } c.fillStyle = hot ? "#fff2a8" : "#6b6f93"; for (const [x, y, r] of b) { circ(c, x, y, r); c.fill(); } c.fillStyle = hot ? "#fff" : "#8d92b8"; for (const [x, y, r] of b.slice(0, 4)) { circ(c, x - 1, y - 4, r * .62); c.fill(); } },
    sprout(c) { c.beginPath(); c.ellipse(0, 6, 10, 13, .5, 0, T); fs(c, "#9a5ad0", 2.8); c.fillStyle = "#c593ee"; ell(c, -4, 3, 2.4, 5, .5); c.fill(); c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(3, -5); c.quadraticCurveTo(2, -13, 8, -16); c.stroke(); c.strokeStyle = "#5fbf4c"; c.lineWidth = 3; c.stroke(); ell(c, 13, -17, 7, 3.8, -.4); fs(c, "#7ad662", 2.2); ell(c, 1, -17, 6, 3.4, .5); fs(c, "#7ad662", 2.2); },
    rocket(c) { c.rotate(.7); path(c, [[-7, 15], [0, 27], [7, 15]]); c.fillStyle = "#ffb12e"; c.fill(); c.beginPath(); c.moveTo(-8, 14); c.lineTo(-8, -6); c.quadraticCurveTo(-6, -17, 0, -23); c.quadraticCurveTo(6, -17, 8, -6); c.lineTo(8, 14); c.closePath(); fs(c, "#fff6e4", 2.8); circ(c, 0, -4, 3.8); fs(c, "#35a7ff", 2.2); for (const d of [-1, 1]) { path(c, [[8 * d, 4], [16 * d, 16], [8 * d, 14]]); fs(c, "#ff5d4d", 2.4); } },
    faint(c) { c.translate(-2, 8); c.scale(.82, .82); goat(c, { ...SKINS[0], hat: null }, { face: 1, coat: true, run: 0, tilt: Math.PI, stiff: 1 }); },
    eagle(c, f = 0) { const w = sin(f) * 16; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(-6 + d * 4, -2); c.quadraticCurveTo(-16 + d * 6, -20 - w, -34 + d * 10, -14 - w); c.quadraticCurveTo(-22, -2 - w * .3, -8, 8); c.closePath(); fs(c, d < 0 ? "#5d3a26" : "#7a4d30", 2.6); } ell(c, 0, 2, 19, 9.5, -.05); fs(c, "#7a4d30", 2.6); path(c, [[-15, -1], [-30, -5], [-31, 8], [-15, 7]]); fs(c, "#fff6e4", 2.4); circ(c, 18, -5, 9); fs(c, "#fff6e4", 2.6); c.beginPath(); c.moveTo(25, -8); c.quadraticCurveTo(38, -6, 33, 4); c.quadraticCurveTo(29, -1, 25, -1); c.closePath(); fs(c, "#ffb12e", 2.4); c.fillStyle = INK; circ(c, 20, -6, 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.moveTo(15, -11); c.lineTo(23, -8); c.stroke(); },
    swap(c) { c.beginPath(); c.moveTo(-17, -9); c.lineTo(6, -9); c.arc(6, 3, 12, -Math.PI / 2, Math.PI); c.lineTo(-6, 0); c.lineTo(-17, 0); c.closePath(); fs(c, "#35a7ff", 2.8); circ(c, 6, 3, 4.6); fs(c, INK, 0); c.fillStyle = "#a6dcff"; c.fillRect(-13, -6.5, 14, 2.6); c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); for (const [x, y, a, b] of [[8, -15, 10, -20], [15, -12, 20, -17], [2, -15, 0, -20]]) { c.moveTo(x, y); c.lineTo(a, b); } c.stroke(); },
    shroom(c) { c.beginPath(); c.moveTo(-7, 0); c.quadraticCurveTo(-9, 14, -10, 16); c.lineTo(10, 16); c.quadraticCurveTo(9, 14, 7, 0); c.closePath(); fs(c, "#fff0d8", 2.6); c.beginPath(); c.moveTo(-23, 2); c.quadraticCurveTo(-20, -20, 0, -20); c.quadraticCurveTo(20, -20, 23, 2); c.quadraticCurveTo(0, 8, -23, 2); fs(c, "#ff5d8a", 2.8); c.fillStyle = "#fff"; for (const [x, y, r] of [[-11, -6, 4], [2, -13, 4.4], [12, -4, 3.4]]) { circ(c, x, y, r); c.fill(); } }
  };
  const icons = {};
  function icon(k, size = 96) { const id = k + size; if (icons[id]) return icons[id]; const cv = canvas(size, size), c = cv.getContext("2d"); c.translate(size / 2, size / 2); const z = { faint: .9, eagle: .72, storm: .74, boulder: .8, shroom: .95, rocket: .9 }[k] || 1.08; c.scale(size / 56 * z, size / 56 * z); c.lineCap = c.lineJoin = "round"; DRAW[k](c); return icons[id] = cv; }

  function thing(c, p, t, W) {
    c.save(); c.translate(p.x, p.y); c.lineCap = c.lineJoin = "round"; const k = p.k;
    if (k === "can") { const f = p.t > 1.1 && sin(p.t * 40) > 0; c.rotate(p.a); DRAW.can(c); if (f) { c.globalAlpha = .55; c.fillStyle = "#ff3b2e"; circ(c, 0, 0, 17); c.fill(); } }
    else if (k === "hive") { c.rotate(p.a * .4); DRAW.hive(c); }
    else if (k === "boulder") { c.rotate(p.a); DRAW.boulder(c, p.r); }
    else if (k === "cheese") { c.rotate(p.a); DRAW.cheese(c); }
    else if (k === "seed") { c.rotate(p.a * .6); c.scale(.7, .7); DRAW.sprout(c); }
    else if (k === "spore") { c.rotate(p.a * .6); c.scale(.6, .6); DRAW.shroom(c); }
    else if (k === "shroom") { c.rotate(Math.atan2(p.nx, -p.ny)); const b = p.b || 0; c.scale(1.25 + b * .25, 1.25 - b * .4); c.translate(0, -1 + b * 6); DRAW.shroom(c); }
    else if (k === "bees") { for (let i = 0; i < 9; i++) { const a = t * (5 + i % 3) + i * 2.1, r = 7 + (i * 5) % 17, x = cos(a) * r, y = sin(a * 1.3) * r * .8; c.fillStyle = "rgba(255,255,255,.75)"; ell(c, x, y - 4, 4, 2.4, sin(t * 60 + i)); c.fill(); ell(c, x, y, 4.6, 3.4); fs(c, "#ffc42e", 1.6); c.fillStyle = INK; c.fillRect(x - 1, y - 3, 2, 6); } }
    else if (k === "storm") { const hot = p.c < .45; if (hot) { c.strokeStyle = `rgba(255,240,150,${.3 + .3 * sin(t * 50)})`; c.lineWidth = 4; c.setLineDash([12, 14]); c.beginPath(); c.moveTo(0, 26); c.lineTo(0, 700); c.stroke(); c.setLineDash([]); c.translate(sin(t * 70) * 2, 0); } DRAW.storm(c, hot); }
    else if (k === "eagle") { if (p.t <= 0) { c.restore(); return; } c.scale(p.vx < 0 ? -1.35 : 1.35, 1.35); DRAW.eagle(c, t * 16); }
    else if (k === "loop") { const o = W.g[p.own]; c.restore(); rope(c, o.x, o.y, p.x, p.y); c.save(); c.translate(p.x, p.y); for (const [w, s] of [[8, INK], [4, "#d8a35c"]]) { c.strokeStyle = s; c.lineWidth = w; ell(c, 0, 0, 18, 11, t * 14); c.stroke(); } }
    c.restore();
  }
  function rope(c, x, y, x2, y2) { c.lineCap = "round"; for (const [w, s] of [[7, INK], [3.4, "#d8a35c"]]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2, (y + y2) / 2 + 14, x2, y2); c.stroke(); } }
  return { SKY, SKINS, TEAM, INK, background, clouds, island, forget, goat, thing, icon, rope, circ, ell, canvas };
})();

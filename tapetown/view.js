// Tape Town: all the drawing. One unit = one square of the grid.
"use strict";
const View = (() => {
  const { W, H, X, Y, I } = Sim, TAU = Math.PI * 2;
  const COL = ["#e0413a", "#f2b01e", "#2f7fe0", "#35a055", "#8b55d9", "#ef7bb5"], DARK = ["#a82a26", "#c4850c", "#1f5cab", "#23753b", "#6236a5", "#c4528b"];
  const THEME = {
    rug: { edge: "#8a6b4b" }, kitchen: { water: "#f7a8bd", wet: "#ee89a5", shine: "#fdd3de" }, sandbox: { water: "#6db9d8", wet: "#4c9dc0", shine: "#a9dcee" },
    bedtime: {}, picnic: { water: "#6c62b8", wet: "#51479b", shine: "#9a92da" }
  };
  const ROAD = "#474a57";
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function dot(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
  // Each color also has its own shape, so you can play without telling colors apart.
  function sym(c, k, x, y, r) {
    c.beginPath();
    if (k === 0) { c.moveTo(x, y + r * .95); c.bezierCurveTo(x - r * 1.7, y - r * .1, x - r * .8, y - r * 1.25, x, y - r * .4); c.bezierCurveTo(x + r * .8, y - r * 1.25, x + r * 1.7, y - r * .1, x, y + r * .95); }
    else if (k === 1) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i & 1 ? r * .5 : r * 1.1; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } }
    else if (k === 2) { c.moveTo(x, y - r * 1.1); c.lineTo(x + r * .85, y); c.lineTo(x, y + r * 1.1); c.lineTo(x - r * .85, y); }
    else if (k === 3) { c.moveTo(x, y - r); c.lineTo(x + r, y + r * .8); c.lineTo(x - r, y + r * .8); }
    else if (k === 4) { c.arc(x, y, r, .6, TAU - .9); c.quadraticCurveTo(x - r * .35, y - r * .1, x + Math.cos(.6) * r, y + Math.sin(.6) * r); }
    else { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; c.moveTo(x + Math.cos(a) * r * .55 + r * .5, y + Math.sin(a) * r * .55); c.arc(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .5, 0, TAU); } }
    c.closePath(); c.fill();
  }
  function rnd(seed) { let a = seed; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; }

  // ---------- the floor (drawn once per map) ----------
  const MX = 14, MY = 12, PX = 36, floors = {};
  function floor(map) {
    if (floors[map.id]) return floors[map.id]; const cv = document.createElement("canvas"); cv.width = (W + 2 * MX) * PX; cv.height = (H + 2 * MY) * PX;
    const c = cv.getContext("2d"), R = rnd(7), full = f => { c.fillStyle = f; c.fillRect(-MX, -MY, W + 2 * MX, H + 2 * MY); }; c.scale(PX, PX); c.translate(MX, MY);
    const planks = (a, b, line) => { full(a); for (let y = -MY, r = 0; y < H + MY; y += 1.6, r++) for (let x = -MX - R() * 6; x < W + MX; x += 7) { c.globalAlpha = R() * .5; c.fillStyle = b; c.fillRect(x, y, 7, 1.6); c.globalAlpha = 1; c.strokeStyle = line; c.lineWidth = .05; c.strokeRect(x, y, 7, 1.6); } };
    const grass = () => { full("#7fae55"); for (let i = 0; i < 2600; i++) { const x = -MX + R() * (W + 2 * MX), y = -MY + R() * (H + 2 * MY); c.strokeStyle = R() < .5 ? "#719f49" : "#92bf66"; c.lineWidth = .06; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - .5) * .25, y - .3); c.stroke(); } };
    const weave = (n, col, a) => { c.globalAlpha = a; c.fillStyle = col; for (let i = 0; i < n; i++) c.fillRect(-.6 + R() * (W + 1.2), -.6 + R() * (H + 1.2), .28, .05); c.globalAlpha = 1; };
    const shadow = (x, y, w, h, r) => { c.fillStyle = "rgba(30,20,20,.28)"; rr(c, x + .12, y + .25, w, h, r); c.fill(); };
    if (map.id === "rug") {
      planks("#b98a5c", "#a87848", "#94683c"); c.strokeStyle = "#f3e7cd"; c.lineWidth = .1; for (let y = -.5; y < H + .7; y += .3) for (const x of [-1, W + 1]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + (x < 0 ? -.7 : .7), y + (R() - .5) * .25); c.stroke(); }
      shadow(-1, -1, W + 2, H + 2, .2); c.fillStyle = "#ecdfc4"; rr(c, -1, -1, W + 2, H + 2, .2); c.fill();
      c.strokeStyle = "#cf8d6d"; c.lineWidth = .3; c.strokeRect(-.55, -.55, W + 1.1, H + 1.1); c.strokeStyle = "#7f9c94"; c.lineWidth = .12; c.strokeRect(-.2, -.2, W + .4, H + .4);
      c.lineWidth = .32; for (const cx of [5, 15, 25]) for (let k = 1; k < 5; k++) { c.strokeStyle = k & 1 ? "#e5d3b1" : "#e6cfb4"; c.beginPath(); c.moveTo(cx, 9 - k * 2.1); c.lineTo(cx + k * 1.25, 9); c.lineTo(cx, 9 + k * 2.1); c.lineTo(cx - k * 1.25, 9); c.closePath(); c.stroke(); }
      weave(5000, "#fff8e6", .5); weave(3000, "#cbb890", .3);
    } else if (map.id === "kitchen") {
      full("#c6d3cb"); for (let y = -MY; y < H + MY; y += 2) for (let x = -MX; x < W + MX; x += 2) { const d = ((x + y) / 2) & 1; c.fillStyle = d ? "#d9e6de" : "#eef1e6"; rr(c, x + .04, y + .04, 1.92, 1.92, .1); c.fill(); c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(x + .15, y + .12, 1.5, .06); }
    } else if (map.id === "sandbox") {
      grass(); c.fillStyle = "rgba(30,40,10,.3)"; c.fillRect(-1.2, -1, W + 2.6, H + 2.5); c.fillStyle = "#b07a48"; c.fillRect(-1.2, -1.2, W + 2.4, H + 2.4); c.strokeStyle = "#8f5f33"; c.lineWidth = .06; for (const y of [-.95, -.7, H + .55, H + .85]) { c.beginPath(); c.moveTo(-1.2, y); c.lineTo(W + 1.2, y); c.stroke(); }
      c.fillStyle = "#ebd3a0"; c.fillRect(-.3, -.3, W + .6, H + .6); for (let i = 0; i < 6000; i++) { c.globalAlpha = .5; c.fillStyle = R() < .5 ? "#dcc089" : "#f6e4ba"; c.fillRect(-.3 + R() * (W + .5), -.3 + R() * (H + .5), .07, .07); } c.globalAlpha = 1;
      c.strokeStyle = "#e0c68f"; c.lineWidth = .09; for (let i = 0; i < 26; i++) { const x = R() * (W - 3), y = R() * H; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 1.2, y + .5, x + 2.6, y); c.stroke(); }
    } else if (map.id === "bedtime") {
      planks("#3a3346", "#322b3e", "#2a2435"); shadow(-1, -1, W + 2, H + 2, .8); c.fillStyle = "#4d5b86"; rr(c, -1, -1, W + 2, H + 2, .8); c.fill(); c.strokeStyle = "#7f8cba"; c.lineWidth = .14; c.setLineDash([.5, .3]); rr(c, -.65, -.65, W + 1.3, H + 1.3, .6); c.stroke(); c.setLineDash([]);
      for (let i = 0; i < 46; i++) { c.fillStyle = "#5d6b98"; sym(c, R() < .8 ? 1 : 4, R() * W, R() * H, .25 + R() * .35); } weave(5000, "#5b6a98", .35); weave(3000, "#3d4a73", .4);
    } else {
      grass(); shadow(-1, -1, W + 2, H + 2, .1); c.fillStyle = "#fbf6ee"; c.fillRect(-1, -1, W + 2, H + 2); c.fillStyle = "rgba(226,120,104,.2)"; for (let x = -1; x < W + 1; x += 2) c.fillRect(x, -1, 1, H + 2); for (let y = -1; y < H + 1; y += 2) c.fillRect(-1, y, W + 2, 1); weave(3000, "#fff", .5);
    }
    spill(c, map); for (const t of map.things) thing(c, t, R); return floors[map.id] = cv;
  }
  function spill(c, map) {
    const T = THEME[map.id]; if (!T.water) return; const wet = []; for (let y = -MY; y < H + MY; y++) for (let x = -MX; x < W + MX; x++) if (map.water(x, y) && (map.id !== "sandbox" || (x >= 0 && y >= 0 && x < W && y < H))) wet.push([x, y]);
    const has = new Set(wet.map(p => p.join())), blob = (w, col, dy) => { c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = "round"; c.beginPath(); for (const [x, y] of wet) { c.moveTo(x + .5, y + .5 + dy); c.lineTo(x + .501, y + .5 + dy); for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (has.has([x + a, y + b].join())) { c.moveTo(x + .5, y + .5 + dy); c.lineTo(x + a + .5, y + b + .5 + dy); } } c.stroke(); };
    blob(1.26, "rgba(40,30,50,.16)", .1); blob(1.2, T.wet, 0); blob(1.02, T.water, -.03);
    c.strokeStyle = T.shine; c.lineWidth = .09; const R = rnd(3); for (const [x, y] of wet) if (R() < .22) { const q = x + .2 + R() * .3, s = y + .3 + R() * .4; c.beginPath(); c.moveTo(q, s); c.quadraticCurveTo(q + .25, s - .12, q + .5, s); c.stroke(); }
  }
  function thing(c, [t, x, y, w, h], R) {
    c.save(); c.translate(x, y); const sh = (a, b, q, z, r) => { c.fillStyle = "rgba(30,20,30,.22)"; rr(c, a + .06, b + .14, q, z, r); c.fill(); };
    if (t === "block") { const k = Math.floor(R() * 6); sh(.08, .1, .84, .84, .1); c.fillStyle = "#c99f63"; rr(c, .08, .1, .84, .84, .1); c.fill(); c.fillStyle = "#f0d3a0"; rr(c, .08, -.04, .84, .8, .1); c.fill(); c.strokeStyle = COL[k]; c.lineWidth = .07; rr(c, .17, .05, .66, .62, .06); c.stroke(); c.fillStyle = COL[k]; c.font = "900 .5px 'Trebuchet MS',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("ABCDEF"[k], .5, .38); }
    else if (t === "book") { sh(.1, .1, w - .2, h - .2, .1); const k = Math.floor(R() * 6); c.fillStyle = "#f4ecdc"; rr(c, .14, .2, w - .22, h - .24, .06); c.fill(); c.fillStyle = DARK[k]; rr(c, .08, .02, w - .2, h - .22, .1); c.fill(); c.fillStyle = COL[k]; rr(c, .3, .02, w - .42, h - .22, .1); c.fill(); c.fillStyle = "#fff4dd"; rr(c, .55, .4, w - .95, .55, .06); c.fill(); c.fillStyle = "rgba(255,244,221,.8)"; sym(c, (k + 1) % 6, w / 2 + .1, h * .62, .32); }
    else if (t === "crayon") { sh(.05, .22, w - .3, .56, .08); const k = Math.floor(R() * 6); c.fillStyle = COL[k]; rr(c, .05, .2, w - .5, .56, .08); c.fill(); c.beginPath(); c.moveTo(w - .5, .24); c.lineTo(w - .08, .43); c.lineTo(w - .08, .53); c.lineTo(w - .5, .72); c.fill(); c.fillStyle = DARK[k]; c.fillRect(.35, .2, .1, .56); c.fillRect(w - .85, .2, .1, .56); c.fillStyle = "rgba(255,255,255,.28)"; c.fillRect(.08, .27, w - .6, .1); }
    else if (t === "cookie") { sh(.06, .08, .88, .84, .4); c.fillStyle = "#b97b3f"; dot(c, .5, .52, .44); c.fill(); c.fillStyle = "#d79c58"; dot(c, .5, .47, .41); c.fill(); c.fillStyle = "#5a3420"; for (const [a, b] of [[.35, .3], [.62, .36], [.45, .55], [.7, .6], [.28, .62]]) { dot(c, a, b, .065); c.fill(); } }
    else if (t === "spoon") { c.fillStyle = "rgba(30,20,30,.2)"; rr(c, 1.3, .52, w - 1.5, .2, .1); c.fill(); c.beginPath(); c.ellipse(.85, .62, .75, .4, 0, 0, TAU); c.fill(); c.fillStyle = "#aeb7bf"; rr(c, 1.3, .4, w - 1.5, .18, .09); c.fill(); c.beginPath(); c.ellipse(.82, .49, .75, .4, 0, 0, TAU); c.fill(); c.fillStyle = "#d9e0e5"; c.beginPath(); c.ellipse(.82, .51, .58, .28, 0, 0, TAU); c.fill(); }
    else { sh(.06, .16, .86, .72, .3); c.fillStyle = "#8d8a88"; c.beginPath(); c.moveTo(.1, .7); c.lineTo(.18, .3); c.lineTo(.5, .1); c.lineTo(.82, .26); c.lineTo(.92, .66); c.lineTo(.6, .9); c.closePath(); c.fill(); c.fillStyle = "#b2aeaa"; c.beginPath(); c.moveTo(.18, .3); c.lineTo(.5, .1); c.lineTo(.82, .26); c.lineTo(.55, .48); c.closePath(); c.fill(); }
    c.restore();
  }

  // ---------- pieces ----------
  function house(c, h, t) {
    const age = t - h.born, k = age < .5 ? 1 + Math.sin(age * 12) * .25 * (1 - age * 2) - (1 - Math.min(1, age * 5)) : 1; c.save(); c.translate(h.x + .5, h.y + .8); c.scale(k, k);
    c.fillStyle = "rgba(30,20,30,.25)"; rr(c, -.36, -.42, .8, .54, .08); c.fill();
    c.fillStyle = "#e9c48c"; rr(c, -.36, -.3, .72, .36, .05); c.fill(); c.fillStyle = "#8a5b34"; c.fillRect(-.08, -.16, .16, .22); c.fillStyle = "#fff1b8"; c.fillRect(-.28, -.14, .13, .11); c.fillRect(.15, -.14, .13, .11);
    c.fillStyle = DARK[h.color]; rr(c, -.42, -.72, .84, .54, .08); c.fill(); c.fillStyle = COL[h.color]; rr(c, -.42, -.74, .84, .46, .08); c.fill(); c.fillStyle = "rgba(255,255,255,.95)"; sym(c, h.color, 0, -.51, .15); c.restore();
  }
  function lot(c, d) {
    c.fillStyle = "rgba(30,20,30,.2)"; rr(c, d.x + .1, d.y + .3, d.w - .1, 1.78, .12); c.fill(); c.fillStyle = "#fffaf0"; rr(c, d.x + .02, d.y + .8, d.w - .04, 1.18, .12); c.fill(); }
  function lotTop(c, d) {
    c.fillStyle = ROAD; rr(c, d.x + .07, d.y + .85, d.w - .14, 1.08, .09); c.fill();
    c.fillStyle = "rgba(255,255,255,.6)"; const n = d.slots.length; for (let i = 0; i <= n; i++) c.fillRect(d.x + .02 + (d.w - .04) * i / n - .02 + (i ? 0 : .06) - (i === n ? .06 : 0), d.y + 1.16, .035, .34);
    c.fillStyle = COL[d.color]; const gx = X(d.gate) + .5; c.beginPath(); c.moveTo(gx - .14, d.y + 1.86); c.lineTo(gx + .14, d.y + 1.86); c.lineTo(gx, d.y + 1.68); c.fill();
  }
  function shop(c, d, t, night) {
    const age = t - d.born, pop = age < .6 ? Math.min(1, age * 4) * (1 + Math.sin(age * 11) * .15 * (1 - age / .6)) : 1, w = d.w - .16; c.save(); c.translate(d.x + d.w / 2, d.y + 1.02); c.scale(pop, pop * (1 + d.bump * .04)); const L = -w / 2;
    c.fillStyle = "#f1dcb4"; rr(c, L, -.62, w, .62, .06); c.fill(); c.fillStyle = night ? "#ffe98f" : "#bfe3ee"; for (let i = 0; i < d.w; i++) { rr(c, L + .16 + i * (w - .32 - .5) / (d.w - 1), -.3, .5, .22, .03); c.fill(); }
    c.fillStyle = DARK[d.color]; rr(c, L - .04, -1.36, w + .08, .92, .1); c.fill(); c.fillStyle = COL[d.color]; rr(c, L - .04, -1.4, w + .08, .86, .1); c.fill();
    const n = d.w * 4; for (let i = 0; i < n; i++) { c.fillStyle = i & 1 ? "#fffaf0" : COL[d.color]; const q = (w + .08) / n; c.beginPath(); c.moveTo(L - .04 + i * q, -.55); c.lineTo(L - .04 + (i + 1) * q, -.55); c.lineTo(L - .04 + (i + 1) * q, -.41); c.arc(L - .04 + (i + .5) * q, -.41, q / 2, 0, Math.PI); c.fill(); }
    c.restore();
  }
  function orders(c, d, t) {
    const per = d.w === 2 ? 5 : 7, cx = d.x + d.w / 2, sp = .345;
    for (let i = 0; i < d.pins; i++) { const row = (i / per) | 0, n = Math.min(per, d.pins - row * per), x = cx + (i % per - (n - 1) / 2) * sp, y = d.y + .24 - row * .36, hot = i >= d.cap; c.fillStyle = "rgba(30,20,30,.28)"; dot(c, x + .02, y + .04, .16); c.fill(); c.fillStyle = hot && Math.sin(t * 9) > 0 ? "#ffd9d2" : "#fffdf6"; dot(c, x, y, .158); c.fill(); c.fillStyle = COL[d.color]; sym(c, d.color, x, y, .098); }
    if (d.over > 0) { const x = d.x + d.w - .02, y = d.y - .42, r = .46 + (d.over > .6 ? Math.sin(t * 10) * .04 : 0); c.fillStyle = "#fffdf6"; dot(c, x, y, r + .07); c.fill(); c.fillStyle = "#f3c9c2"; dot(c, x, y, r); c.fill(); c.fillStyle = "#d8281f"; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * d.over); c.fill(); c.fillStyle = "#fffdf6"; dot(c, x, y, r * .5); c.fill(); c.fillStyle = "#d8281f"; c.font = "900 .4px 'Trebuchet MS',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("!", x, y + .02); }
  }
  function car(c, x, y, a, color, full, k = 1) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.fillStyle = "rgba(20,15,25,.35)"; rr(c, -.15, -.065, .32, .18, .05); c.fill();
    c.fillStyle = "#25262e"; for (const q of [-.09, .1]) { c.fillRect(q - .035, -.105, .07, .21); } c.fillStyle = COL[color]; rr(c, -.16, -.09, .32, .18, .06); c.fill(); c.fillStyle = "#e9f6fb"; rr(c, .015, -.066, .06, .132, .02); c.fill(); c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(-.12, -.07, .1, .025);
    if (full) { c.fillStyle = "#fffaf0"; c.fillRect(-.13, -.062, .12, .124); c.fillStyle = DARK[color]; c.fillRect(-.08, -.062, .025, .124); } c.restore();
  }
  function cat(c, G, t) {
    const k = G.cat; if (!k) return; const r = G.region, tx = X(k.cell) + .5, ty = Y(k.cell) + .5, ex = k.side < 0 ? r.x0 - 3 : r.x1 + 4; let f = 1; if (k.st === "in") f = k.t / 3; if (k.st === "out") f = (k.from ?? 1) * (1 - k.t / 2.5); f = Math.max(0, Math.min(1, f));
    const x = ex + (tx - ex) * f, O = "#e8923d", D = "#c26f20", L = "#fff0dc"; c.save(); c.translate(x, ty); c.fillStyle = "rgba(20,15,25,.25)";
    if (k.st === "nap") {
      c.beginPath(); c.ellipse(.05, .14, .74, .56, 0, 0, TAU); c.fill(); const b = 1 + Math.sin(t * 2) * .02; c.scale(b, b); c.fillStyle = O; c.beginPath(); c.ellipse(0, 0, .72, .55, 0, 0, TAU); c.fill(); c.strokeStyle = D; c.lineWidth = .08; c.lineCap = "round"; for (const q of [-.25, 0, .25]) { c.beginPath(); c.moveTo(q, -.5 + Math.abs(q) * .2); c.lineTo(q * .9, -.28); c.stroke(); }
      c.lineWidth = .17; c.strokeStyle = O; c.beginPath(); c.arc(0, .06, .6, .2, 2.2); c.stroke(); c.lineWidth = .17; c.strokeStyle = L; c.beginPath(); c.arc(0, .06, .6, 2.0, 2.25); c.stroke(); head(-.38, .12); c.fillStyle = "#fffdf6"; c.strokeStyle = "#3b3345"; c.lineWidth = .06; c.lineJoin = "round"; c.textAlign = "center"; for (let i = 0; i < 3; i++) { const p = (t * .5 + i / 3) % 1; c.globalAlpha = Math.sin(p * Math.PI); c.font = `900 ${.3 + p * .25}px 'Trebuchet MS',sans-serif`; c.strokeText("z", -.4 + p * .6 + i * .06, -.4 - p * .7); c.fillText("z", -.4 + p * .6 + i * .06, -.4 - p * .7); } c.globalAlpha = 1;
    } else {
      const dir = (k.st === "in" ? 1 : -1) * -k.side, s = Math.sin(t * 14); c.scale(-dir, 1); c.beginPath(); c.ellipse(0, .4, .7, .16, 0, 0, TAU); c.fill(); c.strokeStyle = D; c.lineWidth = .15; c.lineCap = "round"; for (const [q, m] of [[-.36, 1], [-.22, -1], [.28, -1], [.42, 1]]) { c.beginPath(); c.moveTo(q, .1); c.lineTo(q + s * m * .14, .4); c.stroke(); }
      c.strokeStyle = O; c.lineWidth = .14; c.beginPath(); c.moveTo(.5, -.05); c.quadraticCurveTo(.95, -.1, .85, -.6 + s * .06); c.stroke(); c.fillStyle = O; c.beginPath(); c.ellipse(0, 0, .6, .28, 0, 0, TAU); c.fill(); c.strokeStyle = D; c.lineWidth = .08; for (const q of [-.1, .1, .3]) { c.beginPath(); c.moveTo(q, -.24); c.lineTo(q, -.06); c.stroke(); } head(-.58, -.18);
    }
    c.restore();
    function head(hx, hy) { c.fillStyle = O; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(hx + q * .26, hy - .02); c.lineTo(hx + q * .25, hy - .38); c.lineTo(hx + q * .03, hy - .2); c.fill(); } dot(c, hx, hy, .28); c.fill(); c.fillStyle = L; c.beginPath(); c.ellipse(hx, hy + .12, .15, .11, 0, 0, TAU); c.fill(); c.fillStyle = "#d2607a"; dot(c, hx, hy + .06, .035); c.fill(); c.strokeStyle = "#3b2a22"; c.lineWidth = .035; for (const q of [-1, 1]) { c.beginPath(); if (k.st === "nap") c.arc(hx + q * .12, hy - .03, .06, .2, Math.PI - .2); else { c.arc(hx + q * .12, hy - .03, .03, 0, TAU); } c.stroke(); } }
  }
  function lines(c, G, list, w, col, dash) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath(); for (const l of list) { c.moveTo(X(l.a) + .5, Y(l.a) + .5); c.lineTo(X(l.b) + .5, Y(l.b) + .5); } c.stroke(); c.setLineDash([]); }
  function roads(c, G, night) {
    const all = [], tracks = [], br = []; for (const l of G.links.values()) { if (l.kind === "track") tracks.push(l); else { all.push(l); if (G.water[l.a] || G.water[l.b]) br.push(l); } } c.lineCap = c.lineJoin = "round";
    const pads = [...G.tiles], pad = (r, col) => { c.fillStyle = col; c.beginPath(); for (const i of pads) { c.moveTo(X(i) + .5 + r, Y(i) + .5); c.arc(X(i) + .5, Y(i) + .5, r, 0, TAU); } c.fill(); };
    c.save(); c.translate(.03, .08); lines(c, G, all, .6, "rgba(30,20,30,.16)"); c.restore();
    if (br.length) { c.lineCap = "butt"; c.save(); c.translate(.04, .16); lines(c, G, br, .84, "rgba(30,20,50,.28)"); c.restore(); lines(c, G, br, .84, "#d9ab6c"); lines(c, G, br, .84, "#b98544", [.045, .155]); c.lineCap = "round"; }
    const edge = night ? "#c9cfe6" : "#fffaf0"; pad(.29, edge); lines(c, G, all, .58, edge); pad(.245, ROAD); lines(c, G, all, .49, ROAD); c.lineCap = "butt"; lines(c, G, all, .04, "#ffd45e", [.14, .117]); c.lineCap = "round";
    c.fillStyle = ROAD; c.beginPath(); for (const i of pads) if (G.adj[i].length > 2) { c.moveTo(X(i) + .74, Y(i) + .5); c.arc(X(i) + .5, Y(i) + .5, .24, 0, TAU); } c.fill();
    for (const [i, it] of G.items) { const x = X(i) + .5, y = Y(i) + .5; if (it.kind === "round") { c.fillStyle = edge; dot(c, x, y, .53); c.fill(); c.fillStyle = ROAD; dot(c, x, y, .485); c.fill(); c.fillStyle = "#2b7f7a"; dot(c, x, y + .03, .165); c.fill(); c.fillStyle = "#3fb3a9"; dot(c, x, y, .165); c.fill(); c.fillStyle = "#1f5f5b"; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { dot(c, x + a * .05, y + b * .05, .026); c.fill(); } } }
    return tracks;
  }
  function lamps(c, G) {
    for (const [i, it] of G.items) if (it.kind === "light") for (const l of G.adj[i]) { const on = G.green(i, l.to), x = X(i) + .5 + l.ux * .42 + l.uy * .36, y = Y(i) + .5 + l.uy * .42 - l.ux * .36; c.fillStyle = "#23242c"; dot(c, x, y, .125); c.fill(); c.fillStyle = on ? "#43e07a" : "#ff4b3e"; dot(c, x, y, .085); c.fill(); }
  }
  function trackLine(c, l, ghost) {
    const ax = X(l.a) + .5, ay = Y(l.a) + .5, bx = X(l.b) + .5, by = Y(l.b) + .5, s = (w, col, dy = 0, dash) => { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath(); c.moveTo(ax, ay + dy); c.lineTo(bx, by + dy); c.stroke(); c.setLineDash([]); }; c.lineCap = "round";
    if (ghost) { c.globalAlpha = .6; s(.6, "#ff7a1c"); c.globalAlpha = 1; return; } s(.6, "rgba(20,15,30,.25)", .2); s(.66, "#c94f05"); s(.56, "#ff8a2b"); s(.46, "#f4700f"); s(.045, "#ffd9b0", 0, [.22, .2]);
  }

  // ---------- one picture ----------
  const fx = [];
  function effect(e) { if (e.type === "score" || e.type === "pickup" || e.type === "house" || e.type === "dest") fx.push({ ...e, t: 0 }); }
  function draw(c, G, cam, dt, ui) {
    const t = ui.time, night = !!G.map.night, r = G.region; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#2c2836"; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(cam.s, 0, 0, cam.s, cam.x, cam.y); c.imageSmoothingQuality = "high"; c.drawImage(floor(G.map), -MX, -MY, W + 2 * MX, H + 2 * MY);
    if (!ui.demo) { c.fillStyle = night ? "rgba(10,8,25,.42)" : "rgba(50,35,45,.3)"; c.beginPath(); c.rect(-60, -60, 160, 160); const a = cam.r; c.moveTo(a.x0, a.y0); c.lineTo(a.x0, a.y1); c.lineTo(a.x1, a.y1); c.lineTo(a.x1, a.y0); c.closePath(); c.fill(); c.strokeStyle = "rgba(255,253,246,.75)"; c.lineWidth = .07; c.setLineDash([.3, .22]); c.strokeRect(a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0); c.setLineDash([]); }
    if (ui.grid) { c.fillStyle = night ? "rgba(220,228,255,.28)" : "rgba(60,45,60,.2)"; c.beginPath(); for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (!G.occ[I(x, y)]) { c.moveTo(x + .56, y + .5); c.arc(x + .5, y + .5, .06, 0, TAU); } c.fill(); }
    for (const d of G.dests) lot(c, d); const tracks = roads(c, G, night); for (const d of G.dests) lotTop(c, d);
    if (ui.marks) for (const i of ui.marks) { c.strokeStyle = "#fffdf6"; c.lineWidth = .09; dot(c, X(i) + .5, Y(i) + .5, .46 + Math.sin(t * 5) * .04); c.stroke(); }
    const up = [], cars = []; for (const k of G.cars) { if (k.st === "home") { k.va = undefined; continue; } const p = G.carPos(k); let d = p[2] - (k.va ?? p[2]); d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI; k.va = (k.va ?? p[2]) + d * Math.min(1, dt * 16); ((k.lane && k.lane.kind === "track") ? up : cars).push([k, p]); }
    if (night) { c.save(); c.globalCompositeOperation = "lighter"; for (const [k, p] of [...cars, ...up]) { if (k.st !== "drive") continue; c.save(); c.translate(p[0], p[1]); c.rotate(k.va); const g = c.createLinearGradient(.12, 0, 1, 0); g.addColorStop(0, "rgba(255,225,140,.55)"); g.addColorStop(1, "rgba(255,225,140,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(.12, -.05); c.lineTo(1, -.26); c.lineTo(1, .26); c.lineTo(.12, .05); c.fill(); c.restore(); } c.restore(); }
    for (const [k, p] of cars) car(c, p[0], p[1], k.va, k.color, k.full);
    const b = [...G.houses.map(h => [h.y + 1, h, 0]), ...G.dests.map(d => [d.y + 1, d, 1])].sort((p, q) => p[0] - q[0]); for (const [, o, s] of b) s ? shop(c, o, ui.clock, night) : house(c, o, ui.clock);
    lamps(c, G); for (const l of tracks) trackLine(c, l); if (ui.ghost) trackLine(c, ui.ghost, true); for (const [k, p] of up) car(c, p[0], p[1], k.va, k.color, k.full, 1.1);
    for (const d of G.dests) orders(c, d, t); cat(c, G, t);
    if (ui.lonely) for (const h of G.houses) if (!ui.lonely(h) && ui.clock - h.born > 1) { const y = h.y - .3 + Math.sin(t * 5 + h.x) * .07; c.fillStyle = "#fffdf6"; c.strokeStyle = "#3b3345"; c.lineWidth = .05; dot(c, h.x + .86, y + .1, .2); c.fill(); c.stroke(); c.fillStyle = "#3b3345"; c.font = "900 .32px 'Trebuchet MS',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("!", h.x + .86, y + .12); }
    for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i]; e.t += dt; const life = e.type === "score" ? .8 : .7; if (e.t > life) { fx.splice(i, 1); continue; } const k = e.t / life; c.globalAlpha = 1 - k;
      if (e.type === "score") { c.fillStyle = "#fffdf6"; dot(c, e.x, e.y - .2 - k * 1.1, .26); c.fill(); c.fillStyle = COL[e.color]; sym(c, e.color, e.x, e.y - .2 - k * 1.1, .17); } else if (e.type === "pickup") car(c, e.x, e.y - k * 1.2, -.3, e.color, false, 1 + k * 1.6); else { c.strokeStyle = "#fffdf6"; c.lineWidth = .1 * (1 - k); dot(c, e.x, e.y, (e.type === "dest" ? 1 : .4) + k * 1.1); c.stroke(); } c.globalAlpha = 1; }
    if (ui.hint) { const [p, q] = ui.hint, k = (t * .45) % 1, e = Math.min(1, k * 1.35), x = p[0] + (q[0] - p[0]) * e, y = p[1] + (q[1] - p[1]) * e; c.globalAlpha = k > .85 ? (1 - k) / .15 : 1; c.strokeStyle = "rgba(255,253,246,.85)"; c.lineWidth = .16; c.lineCap = "round"; c.setLineDash([.02, .3]); c.beginPath(); c.moveTo(...p); c.lineTo(x, y); c.stroke(); c.setLineDash([]); c.save(); c.translate(x, y); c.rotate(-.35); c.fillStyle = "#fffdf6"; c.strokeStyle = "#3b3345"; c.lineWidth = .06; rr(c, -.13, -.04, .26, .75, .13); c.fill(); c.stroke(); rr(c, -.16, .4, .66, .52, .18); c.fill(); c.stroke(); c.fillRect(-.1, .3, .2, .3); c.restore(); c.globalAlpha = 1; }
  }
  function thumb(map, w, h) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(floor(map), (MX - 1) * PX, (MY - 1) * PX, (W + 2) * PX, (W + 2) * PX * h / w, 0, 0, w, h); return cv; }
  return { draw, effect, thumb, COL, DARK, sym, clear() { fx.length = 0; } };
})();

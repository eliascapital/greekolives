// Last Goat Standing: the camera, drawing the fight, and all the puffs, sparks and flying wool.
"use strict";
const View = (() => {
  const cv = document.getElementById("game"), c = cv.getContext("2d"), { clamp, rnd, W, H, DT } = Sim, T = Math.PI * 2, INK = Art.INK;
  let vw = 1, vh = 1, dpr = 1, cam = { x: W / 2, y: H / 2, z: 1 }, bits = [], shake = 0, time = 0, flash = 0;
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  function resize() { dpr = Math.min(2, devicePixelRatio || 1); vw = innerWidth; vh = innerHeight; cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); } addEventListener("resize", resize); resize();
  const add = (n, f) => { for (let i = 0; i < n && bits.length < 420; i++) bits.push(f(i)); };
  const bit = (k, x, y, vx, vy, life, size, col, o) => Object.assign({ k, x, y, vx, vy, t: 0, life, size, col, a: rnd(T), va: rnd(-6, 6), g: 0 }, o);
  const word = (x, y, s, col = "#fff4df", size = 34) => bits.push(bit("word", x, y, 0, -70, .75, size, col, { s, a: rnd(-.18, .18), va: 0 }));
  const jolt = v => { if (!calm) shake = Math.max(shake, v); };
  const dirt = w => Art.SKY[Sim.MAPS[w.map].sky];

  // Turns something that happened in the fight into particles and sound
  function event(w, e, quiet) {
    const { x, y } = e, P = dirt(w), snd = k => { if (!quiet) Snd.play(k); }, g = e.i !== undefined ? w.g[e.i] : null, sk = g ? Art.SKINS[g.skin] : null;
    switch (e.k) {
      case "cut": { const s = w.isl.find(s => s.id === e.i); if (s) { if (s.log) s.log.push([e.x, e.y, e.r]); const n = Math.min(14, e.r / 4); add(n, () => bit("rock", s.x + e.x + rnd(-e.r, e.r) * .7, s.y + e.y + rnd(-e.r, e.r) * .7, rnd(-190, 190), rnd(-320, 40), rnd(.5, 1), rnd(3, 8), Sim.pick([P.rock[0], P.rock[2], P.dirt, P.cap[0]]), { g: 1100 })); } return; }
      case "jump": case "land": add(4, i => bit("puff", x, y, (i - 1.5) * 50, rnd(-30, 0), .35, 8, "rgba(255,255,255,.75)")); snd(e.k); return;
      case "flap": add(5, () => bit("puff", x + rnd(-14, 14), y + 18, rnd(-40, 40), rnd(60, 140), .35, 8, "rgba(255,255,255,.8)")); snd("flap"); return;
      case "butt": snd("butt"); return;
      case "bonk": word(x, y - 34, Sim.pick(["BONK!", "WHAM!", "BUTT!"]), "#ffc42e"); add(7, () => bit("star", x, y, rnd(-320, 320), rnd(-320, 160), .4, rnd(5, 10), "#ffe27a")); jolt(8); snd("bonk"); return;
      case "clash": word(x, y - 34, "CLASH!", "#6cc7ff"); add(10, () => bit("star", x, y, rnd(-350, 350), rnd(-350, 160), .45, rnd(5, 10), "#c7ecff")); jolt(10); snd("clash"); return;
      case "clank": add(5, () => bit("star", x, y, rnd(-220, 220), rnd(-260, 0), .3, 6, "#fff")); snd("clank"); return;
      case "shear": add(16, () => bit("wool", x + rnd(-14, 14), y + rnd(-12, 12), rnd(-240, 240), rnd(-330, 20), rnd(.9, 1.6), rnd(6, 11), sk.wool, { g: 330, drag: .95, ed: sk.shade })); word(x, y - 44, "BAA!"); jolt(7); snd("shear"); return;
      case "ko": bits.push(bit("dead", x, y, clamp(e.vx * .7, -500, 500), Math.min(-520, -Math.abs(e.vy) * .4 - 420), 2.4, 1, null, { g: 1500, va: (e.vx < 0 ? -1 : 1) * 9, sk, face: g.face, a: 0 })); add(12, () => bit("star", x, y, rnd(-380, 380), rnd(-480, 60), .6, rnd(6, 13), Art.TEAM[e.i])); if (e.how === "fall") add(10, () => bit("puff", x + rnd(-30, 30), y, rnd(-90, 90), rnd(-320, -90), .7, rnd(14, 24), P.cloud)); jolt(14); snd("ko"); return;
      case "boom": bits.push(bit("ring", x, y, 0, 0, .35, e.r * 1.2, "#fff")); add(16, () => bit("puff", x + rnd(-24, 24), y + rnd(-24, 24), rnd(-260, 260), rnd(-300, 160), rnd(.35, .7), rnd(16, 34), Sim.pick(["#ffc42e", "#ff8a3c", "#ff5d4d", "#fff0c9", "#6b5a68"]))); word(x, y - 40, "KABOOM!", "#ff8a3c", 40); jolt(16); snd("boom"); return;
      case "crash": case "thud": add(6, () => bit("puff", x, y, rnd(-130, 130), rnd(-130, 60), .45, rnd(8, 16), "rgba(255,255,255,.7)")); jolt(5); snd(e.k); return;
      case "slam": bits.push(bit("ring", x, y, 0, 0, .3, 110, "#fff")); word(x, y - 40, "THUD!", "#fff4df", 40); add(10, i => bit("puff", x, y, (i - 4.5) * 80, rnd(-60, 0), .5, 14, "rgba(255,255,255,.8)")); jolt(15); snd("slam"); return;
      case "munch": if (!quiet) tipSeen("munch"); snd("munch"); return;
      case "graze": { const s = w.isl.find(s => Math.abs(s.x - x) < s.w && s.tufts.some(t => Math.abs(s.x + t.x - x) < 6 && Math.abs(s.y + t.y - y) < 12)); if (s && w.remote) for (const t of s.tufts) if (Math.abs(s.x + t.x - x) < 6) t.t = 14; add(6, () => bit("rock", x, y, rnd(-110, 110), rnd(-220, -40), .5, 4, P.cap[0], { g: 800 })); snd("graze"); return; }
      case "snap": snd("snap"); return;
      case "gulp": word(x, y - 40, "GULP!", "#7fd35c"); snd("gulp"); return;
      case "spit": word(x, y - 40, "PTOO!", "#7fd35c"); snd("spit"); return;
      case "wool": word(x, y - 44, "FLUFFY!", "#fff4df"); add(9, () => bit("wool", x, y, rnd(-150, 150), rnd(-190, 40), .6, 6, sk.wool, { ed: sk.shade, drag: .92 })); snd("wool"); return;
      case "use": snd({ chili: "fire", rocket: "rocket", eagle: "eagle" }[e.p] || "use"); return;
      case "swap": for (const [a, b] of [[x, y], [e.x2, e.y2]]) { bits.push(bit("ring", a, b, 0, 0, .35, 56, "#6cc7ff")); add(8, () => bit("star", a, b, rnd(-190, 190), rnd(-190, 190), .4, 7, "#a6dcff")); } snd("swap"); return;
      case "bell": for (const q of [.3, .42, .55]) bits.push(bit("ring", x, y, 0, 0, q, 255, "#ffd75e")); word(x, y - 46, "CLANG!", "#ffc42e", 40); jolt(8); snd("bell"); return;
      case "bolt": bits.push(bit("bolt", x, y, 0, 0, .28, 1, "#fff2a8", { y2: e.y2, seed: Math.random() * 99 })); add(8, () => bit("star", x, e.y2, rnd(-240, 240), rnd(-280, 0), .4, 8, "#fff2a8")); if (!calm) flash = .22; jolt(11); snd("bolt"); return;
      case "sprout": { if (w.remote) w.isl.push(Sim.finishIsland(e.s)); const s = w.isl.find(s => s.id === e.s.id); if (s) s.pop = .1; add(9, () => bit("rock", x + rnd(-60, 60), y, rnd(-90, 90), rnd(-240, -40), .6, 5, P.cap[0], { g: 800 })); snd("sprout"); return; }
      case "gone": { const s = w.remote && w.isl.find(s => s.id === e.i); if (s) w.isl = w.isl.filter(q => q !== s); add(14, () => bit("rock", x + rnd(-70, 70), y + rnd(0, 40), rnd(-60, 60), rnd(-60, 60), .8, rnd(5, 11), Sim.pick(P.rock), { g: 900 })); snd("gone"); return; }
      case "crack": add(8, () => bit("rock", x, y, rnd(-210, 210), rnd(-260, 40), .6, 6, "#f6bd45", { g: 900 })); snd("crack"); return;
      case "poof": add(6, () => bit("puff", x, y, rnd(-80, 80), rnd(-80, 80), .4, 12, "rgba(255,255,255,.85)")); snd("poof"); return;
      case "tink": case "plop": case "boing": case "yank": snd(e.k); return;
    }
  }
  let tipSeen = () => {};

  function drawBit(b) {
    const u = b.t / b.life; c.save(); c.translate(b.x, b.y);
    if (b.k === "puff") { c.globalAlpha = 1 - u * u; c.fillStyle = b.col; Art.circ(c, 0, 0, b.size * (1 - u * .5)); c.fill(); }
    else if (b.k === "rock") { c.rotate(b.a); c.fillStyle = b.col; c.strokeStyle = INK; c.lineWidth = 1.6; const s = b.size * (1 - u * .4); c.beginPath(); c.moveTo(-s, -s * .5); c.lineTo(s * .4, -s); c.lineTo(s, s * .4); c.lineTo(-s * .3, s); c.closePath(); c.fill(); c.stroke(); }
    else if (b.k === "wool") { c.rotate(b.a); c.globalAlpha = Math.min(1, (1 - u) * 2.5); const s = b.size; c.fillStyle = INK; for (const [x, y] of [[-.6, 0], [.6, 0], [0, -.6], [0, .5]]) { Art.circ(c, x * s, y * s, s * .72 + 1.8); c.fill(); } c.fillStyle = b.col; for (const [x, y] of [[-.6, 0], [.6, 0], [0, -.6], [0, .5]]) { Art.circ(c, x * s, y * s, s * .72); c.fill(); } }
    else if (b.k === "star") { c.rotate(b.a); c.fillStyle = b.col; const s = b.size * (1 - u); c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * .4 : s * 1.3; c.lineTo(Math.cos(i * T / 8) * r, Math.sin(i * T / 8) * r); } c.fill(); }
    else if (b.k === "ring") { c.globalAlpha = 1 - u; c.strokeStyle = b.col; c.lineWidth = 14 * (1 - u) + 2; Art.circ(c, 0, 0, b.size * (1 - (1 - u) ** 3)); c.stroke(); }
    else if (b.k === "word") { c.rotate(b.a); const s = Math.min(1, u * 7) * (u > .7 ? 1 - (u - .7) * 1.5 : 1); c.scale(s, s); c.font = `${b.size}px "Rammetto One","Arial Black",sans-serif`; c.textAlign = "center"; c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = 8; c.strokeText(b.s, 0, 0); c.fillStyle = b.col; c.fillText(b.s, 0, 0); }
    else if (b.k === "bolt") { c.globalAlpha = 1 - u * u; const len = b.y2 - b.y; for (const [w, s] of [[15, INK], [9, "#ffd23e"], [4, "#fff"]]) { c.strokeStyle = s; c.lineWidth = w * (1 - u * .5); c.lineJoin = "miter"; c.beginPath(); c.moveTo(0, 0); for (let i = 1; i < 8; i++) c.lineTo(Math.sin(b.seed + i * 4.1) * 17, len * i / 8); c.lineTo(0, len); c.stroke(); } }
    else if (b.k === "dead") { c.rotate(b.a); c.scale(1.15, 1.15); Art.goat(c, b.sk, { face: b.face, coat: false, run: 0, air: 1, dead: 1 }); }
    c.restore();
  }
  const lerp = (o, k, a) => { const p = o["p" + k]; return p === undefined || Math.abs(o[k] - p) > 90 ? o[k] : p + (o[k] - p) * a; };

  function goat(w, g, x, y, opt) {
    const sk = Art.SKINS[g.skin], moving = g.ground && Math.abs(g.vx - (g.ground.vx || 0)) > 40; g.run = (g.run || 0) + (moving ? Math.abs(g.vx) * .0011 : 0);
    if (g.fire > 0) for (let i = 0; i < 26; i++) { const u = ((time * 3.2 + i / 26) % 1), d = 24 + u * 165, a = Math.sin(i * 7.7 + time * 9) * .34 * u; const dx = g.adx * Math.cos(a) - g.ady * Math.sin(a), dy = g.ady * Math.cos(a) + g.adx * Math.sin(a); c.globalAlpha = 1 - u * u; c.fillStyle = u < .35 ? "#fff0a0" : u < .7 ? "#ffa62e" : "#ff5338"; Art.circ(c, x + dx * d, y - 8 + dy * d, 8 + u * 25); c.fill(); } c.globalAlpha = 1;
    if (g.rocket > 0) add(2, () => bit("puff", x - g.vx * .03, y - g.vy * .03, rnd(-50, 50), rnd(-50, 50), .4, rnd(10, 18), Sim.pick(["#ffc42e", "#ff8a3c", "#fff"])));
    if (g.lasso && g.lasso.goat === undefined || g.lasso) { const L = g.lasso, o = L.goat >= 0 ? w.g[L.goat] : L; if (o) Art.rope(c, x, y, o.x, o.y); }
    c.save(); c.translate(x, y); if (g.inv > 0 && Math.sin(time * 38) > .2) c.globalAlpha = .45;
    let tilt = 0; const f = g.face; if (g.butt > 0 || g.rocket > 0) { tilt = Math.atan2(g.vy, Math.abs(g.vx) + 1) * .9 + .25; if (Math.abs(g.vx) < 90) tilt = g.vy < 0 ? -1.2 : 1.2; } else if (g.stun > 0) tilt = -Math.min(1, g.stun * 2) * .7; else if (g.ground && g.gn) tilt = Math.atan2(g.gn[0], -g.gn[1]) * f * .8; else if (!g.ground) tilt = clamp(g.vy / 1800, -.35, .35); if (g.stiff > 0) tilt = -Math.min(1, (1.7 - g.stiff) * 6) * Math.PI;
    g.tilt = (g.tilt || 0) + (tilt - (g.tilt || 0)) * (g.butt > 0 || g.rocket > 0 ? .6 : .28);
    if (g.stiff > 0) { c.fillStyle = "rgba(255,255,255,.28)"; Art.circ(c, 0, 0, 34 + Math.sin(time * 20) * 2); c.fill(); }
    const aim = g.aimSlot >= 0; Art.goat(c, sk, { face: f, coat: g.coat, run: g.run, moving, air: !g.ground, tilt: g.tilt, look: aim ? g.ady : 0, munch: g.munch, belly: g.belly, stiff: g.stiff > 0, team: Art.TEAM[g.i], angry: aim || g.butt > 0, blink: (time * .37 + g.i * .23) % 1 < .035 }); c.restore();
    if (aim) { const col = Art.TEAM[g.i]; for (let i = 0; i < 6; i++) { const d = 48 + i * 19 + (time * 60) % 19; Art.circ(c, x + g.adx * d, y + g.ady * d, 6.5 - i * .75); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); c.fill(); } c.drawImage(Art.icon(g.powers[g.aimSlot]), x + g.adx * 184 - 20, y + g.ady * 184 - 20, 40, 40); }
    // who is who
    const ty = y - 62 + (g.belly ? -8 : 0); c.fillStyle = Art.TEAM[g.i]; c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = "round";
    if (opt.names && opt.names[g.i]) { c.font = '900 17px Nunito,"Trebuchet MS",sans-serif'; c.textAlign = "center"; c.lineWidth = 6; c.strokeText(opt.names[g.i], x, ty); c.fillText(opt.names[g.i], x, ty); } else { c.beginPath(); c.moveTo(x - 7, ty - 8); c.lineTo(x + 7, ty - 8); c.lineTo(x, ty + 2); c.closePath(); c.stroke(); c.fill(); }
    if (g.grass > 0) for (let i = 0; i < 3; i++) { Art.circ(c, x - 12 + i * 12, y + 38, 4.4); c.fillStyle = i < g.grass ? "#7fd35c" : "rgba(42,27,46,.5)"; c.lineWidth = 2; c.strokeStyle = INK; c.fill(); c.stroke(); }
    if (g.belly) { const q = { seed: "sprout", spore: "shroom", bees: "hive" }[g.belly] || g.belly; Art.circ(c, x + 26 * -f, y - 44, 15); c.fillStyle = "#fff4df"; c.lineWidth = 2.4; c.strokeStyle = INK; c.fill(); c.stroke(); c.drawImage(Art.icon(q), x + 26 * -f - 12, y - 56, 24, 24); }
  }

  function draw(w, alpha, dt, opt = {}) {
    time += dt; const name = Sim.MAPS[w.map].sky, bg = Art.background(name);
    // camera: keep everyone who is still in on the screen
    const live = w.g.filter(g => !g.ko); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const g of live.length ? live : w.g) { x0 = Math.min(x0, g.x); x1 = Math.max(x1, g.x); y0 = Math.min(y0, g.y); y1 = Math.max(y1, Math.min(g.y, H)); }
    const uh = vh * (1 - (opt.pad || 0)), full = Math.min(vw / (W + 60), uh / (H + 40)), fit = Math.min(vw / (x1 - x0 + 560), uh / (y1 - y0 + 440)); // pad leaves room for the touch buttons
    let z = opt.wide ? Math.max(vw / W, vh / (H + 60)) : clamp(fit, full, full * (vw < 900 ? 2.1 : 1.65));
    const hw = vw / z / 2, hh = uh / z / 2, low = (vh - uh) / z / 2, tx = hw * 2 > W + 60 ? W / 2 : clamp((x0 + x1) / 2, hw - 40, W - hw + 40), ty = hh * 2 > H + 40 ? H / 2 : clamp((y0 + y1) / 2 - 20, hh - 60, H - hh + 30) + low, k = opt.cut ? 1 : 1 - Math.exp(-dt * 3.2);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (z - cam.z) * k; z = cam.z; shake *= Math.exp(-dt * 9); const sx = Math.sin(time * 91) * shake, sy = Math.cos(time * 77) * shake;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); const bs = Math.max(vw / bg.width, vh / bg.height) * 1.12, bw = bg.width * bs, bh = bg.height * bs; c.drawImage(bg, (vw - bw) / 2 - clamp((cam.x - W / 2) * .06, -vw * .05, vw * .05), (vh - bh) / 2 - clamp((cam.y - H / 2) * .06, -vh * .05, vh * .05), bw, bh);
    c.setTransform(dpr * z, 0, 0, dpr * z, dpr * (vw / 2 - (cam.x + sx) * z), dpr * (vh / 2 - (cam.y + sy) * z));
    const L = cam.x - vw / z / 2 - 20, Rr = cam.x + vw / z / 2 + 20, B = cam.y + vh / z / 2 + 20;
    for (const s of w.isl) { if (s.pop !== undefined) s.pop += dt * 5; const X = s.x, Y = s.y; s.x = lerp(s, "x", alpha); s.y = lerp(s, "y", alpha); Art.island(c, s, name, time); s.x = X; s.y = Y; }
    for (const p of w.p) if (p.k === "shroom") thing(p, alpha, w);
    for (const g of w.g) if (!g.ko) goat(w, g, lerp(g, "x", alpha), lerp(g, "y", alpha), opt);
    for (const p of w.p) if (p.k !== "shroom") thing(p, alpha, w);
    for (const b of bits) { b.t += dt; b.vy += b.g * dt; if (b.drag) { b.vx *= b.drag; b.vy *= .985; } b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; if (b.t < b.life && b.k !== "word") drawBit(b); } bits = bits.filter(b => b.t < b.life);
    Art.clouds(c, w.fog - 14, time, name, L, Rr, B);
    for (const b of bits) if (b.k === "word") drawBit(b);
    if (w.t > w.fogAt - 1 && !w.over) { c.setTransform(dpr, 0, 0, dpr, 0, 0); } if (flash > 0) { flash -= dt; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = Math.max(0, flash) * 1.6; c.fillStyle = "#fff"; c.fillRect(0, 0, vw, vh); c.globalAlpha = 1; }
    // arrows for goats that left the screen
    c.setTransform(dpr, 0, 0, dpr, 0, 0); for (const g of live) { const X = vw / 2 + (g.x - cam.x) * z, Y = vh / 2 + (g.y - cam.y) * z; if (X > -10 && X < vw + 10 && Y > -10) continue; const ax = clamp(X, 34, vw - 34), ay = clamp(Y, 34, vh - 34); c.save(); c.translate(ax, ay); Art.circ(c, 0, 0, 25); c.fillStyle = Art.TEAM[g.i]; c.strokeStyle = INK; c.lineWidth = 3; c.fill(); c.stroke(); c.scale(.72, .72); Art.goat(c, Art.SKINS[g.skin], { face: g.face, coat: g.coat, run: 0, air: 1 }); c.restore(); }
  }
  function thing(p, a, w) { const X = p.x, Y = p.y; p.x = lerp(p, "x", a); p.y = lerp(p, "y", a); if (p.k === "eagle" && p.t <= 0) { const d = p.vx < 0 ? -1 : 1; c.fillStyle = "rgba(255,93,77,.3)"; c.fillRect(-100, Y - 30, W + 200, 60); } Art.thing(c, p, time, w); p.x = X; p.y = Y; }
  function portrait(canvas, skin, o = {}) { const s = canvas.width / 90, k = canvas.getContext("2d"); k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, canvas.width, canvas.height); k.setTransform(s, 0, 0, s, canvas.width / 2 - 1 * s, canvas.height / 2 + (o.up || 11) * s); Art.goat(k, Art.SKINS[skin], { face: 1, coat: o.coat !== false, run: 0, air: o.air }); }
  return { draw, event, portrait, clear() { bits = []; Art.forget(); shake = 0; }, get size() { return [vw, vh]; }, set onMunch(f) { tipSeen = f; }, canvas: cv };
})();

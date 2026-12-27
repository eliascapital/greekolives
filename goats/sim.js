// Last Goat Standing: the rules of the fight. No drawing and no sound in here, so it can also run in Node for testing.
"use strict";
const Sim = (() => {
  const W = 1600, H = 900, DT = 1 / 60, R = 22, GRAV = 1900;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // ---------- Powers ----------
  // aim: hold the button to aim, let go to use. The others happen as soon as you press.
  const POWERS = {
    can: { name: "Tin Can Bomb", cd: 6, aim: 1, text: "Bounces, then blows a hole in the island." },
    hive: { name: "Beehive", cd: 9, aim: 1, text: "Breaks open and the bees chase the nearest goat." },
    boulder: { name: "Boulder", cd: 8, aim: 1, text: "A heavy rock that rolls over everyone." },
    cheese: { name: "Cheese Wheel", cd: 8, aim: 1, text: "Rolls around the whole island, even underneath." },
    chili: { name: "Hot Chili", cd: 8, aim: 1, text: "Breathe fire. It pushes you backwards too." },
    lasso: { name: "Lasso", cd: 5, aim: 1, text: "Yank a goat to you, or zip over to an island." },
    bell: { name: "Cowbell", cd: 7, text: "A loud clang that blasts everything away from you." },
    storm: { name: "Storm Cloud", cd: 11, aim: 1, text: "Follows a rival and strikes three times." },
    sprout: { name: "Magic Bean", cd: 7, aim: 1, text: "Grows a new little island in mid-air." },
    rocket: { name: "Rocket Horns", cd: 7, aim: 1, text: "Blast off head first and smash into things." },
    faint: { name: "Fainting Goat", cd: 7, text: "Go stiff. Nothing hurts you, and you land hard." },
    eagle: { name: "Eagle", cd: 9, aim: 1, text: "Swoops across the sky and knocks rivals away." },
    swap: { name: "Swap Whistle", cd: 8, text: "Trade places with the nearest rival." },
    shroom: { name: "Bouncy Mushroom", cd: 5, aim: 1, text: "Plant a trampoline that flings goats high." }
  };
  const POWER_IDS = Object.keys(POWERS);
  const EDIBLE = { can: 1, hive: 1, bees: 1, boulder: 1, cheese: 1, seed: 1, spore: 1 };

  // ---------- Maps: islands are [x, y (top), width, height, drift x, drift y, drift speed] ----------
  const MAPS = [
    { name: "Breakfast Ridge", sky: "dawn", isl: [[800, 610, 560, 190], [270, 470, 300, 150], [1330, 470, 300, 150], [800, 300, 250, 100]] },
    { name: "Twin Peaks", sky: "day", isl: [[420, 520, 480, 260], [1180, 520, 480, 260], [800, 330, 200, 90, 0, 60, .7], [800, 700, 220, 90]] },
    { name: "Stepping Stones", sky: "autumn", isl: [[250, 640, 270, 140], [530, 510, 220, 110], [800, 390, 260, 120], [1070, 510, 220, 110], [1350, 640, 270, 140], [800, 690, 240, 100]] },
    { name: "Ski Lift", sky: "night", isl: [[320, 600, 400, 180], [1280, 600, 400, 180], [800, 480, 230, 90, 230, 0, .5], [320, 290, 210, 90], [1280, 290, 210, 90]] },
    { name: "The Big One", sky: "dusk", isl: [[800, 470, 860, 340], [210, 330, 200, 90, 0, 50, .6], [1390, 330, 200, 90, 0, -50, .6]] },
    { name: "Merry Go Goat", sky: "autumn", isl: [[800, 500, 330, 170], [800, 260, 210, 90, 120, 0, .6], [300, 420, 260, 120, 0, 90, .6], [1300, 420, 260, 120, 0, -90, .6], [520, 730, 220, 90], [1080, 730, 220, 90]] },
    { name: "Frozen Shelf", sky: "night", isl: [[560, 640, 520, 170], [1200, 500, 440, 160], [380, 350, 340, 110], [1010, 260, 230, 90]] },
    { name: "Needle Rocks", sky: "dusk", isl: [[300, 500, 210, 330], [630, 420, 200, 380], [970, 420, 200, 380], [1300, 500, 210, 330], [800, 250, 180, 80, 180, 0, .7]] }
  ];

  // ---------- Islands: a polygon with bites (circles) taken out of it ----------
  let nextId = 1;
  function makeIsland(d) {
    const [x, y, w, h, ax = 0, ay = 0, sp = 0] = d, pts = [], n = Math.max(4, Math.round(w / 70));
    for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; pts.push([u * w / 2, (i === 0 || i === n ? 10 : rnd(-7, 7)) + Math.abs(u) ** 4 * 8]); }
    const m = Math.max(3, Math.round(w / 90)), side = Math.min(.42, 26 / h + .1);
    pts.push([w * .485, h * side]);
    for (let i = 1; i < m; i++) { const u = 1 - i / m * 2; pts.push([u * w * .42 + rnd(-8, 8), h * (side + (1 - side) * (1 - Math.abs(u) ** 1.5) * rnd(.72, 1))]); }
    pts.push([-w * .485, h * side]);
    return finishIsland({ id: nextId++, x, y, hx: x, hy: y, ax, ay, sp, vx: 0, vy: 0, w, h, pts, cuts: [], life: 0 });
  }
  function finishIsland(s) {
    s.ox = s.oy = 0; s.cy = s.h / 2; s.br = hyp(s.w / 2, s.h / 2) + 30; s.tufts = s.tufts || [];
    if (!s.tufts.length) for (let x = -s.w / 2 + 22; x < s.w / 2 - 15; x += 30) s.tufts.push({ x: x + rnd(-5, 5), y: 0, t: 0 });
    for (const t of s.tufts) t.y = topAt(s, t.x);
    return s;
  }
  function topAt(s, x) { const p = s.pts; for (let i = 0; i < p.length - 1; i++) if (p[i][0] <= x && p[i + 1][0] >= x) return p[i][1] + (p[i + 1][1] - p[i][1]) * (x - p[i][0]) / (p[i + 1][0] - p[i][0] || 1) - 8; return 0; }
  function sdfLocal(s, x, y) {
    const p = s.pts, n = p.length; let d = 1e12, sg = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const a = p[i], b = p[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t;
      d = Math.min(d, bx * bx + by * by);
      const c1 = y >= a[1], c2 = y < b[1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) sg = -sg;
    }
    d = sg * Math.sqrt(d) - 8; // the 8 rounds the corners
    for (const c of s.cuts) { const e = c[2] - hyp(x - c[0], y - c[1]); if (e > d) d = e; }
    return d;
  }
  const sdf = (s, x, y) => { const dx = x - s.x, dy = y - s.y, far = hyp(dx, dy - s.cy) - s.br; return far > 60 ? far : sdfLocal(s, dx, dy); };
  function normal(s, x, y) { const e = 1.5, nx = sdf(s, x + e, y) - sdf(s, x - e, y), ny = sdf(s, x, y + e) - sdf(s, x, y - e), l = hyp(nx, ny); return l < .01 ? [0, -1] : [nx / l, ny / l]; }
  function contact(w, x, y, r) { let best = null; for (const s of w.isl) { const d = sdf(s, x, y); if (d < r && (!best || d < best.d)) best = { d, s }; } if (best) best.n = normal(best.s, x, y); return best; }
  function groundBelow(w, x, y, max = 700) { let t = 0; while (t < max) { let d = 1e9; for (const s of w.isl) d = Math.min(d, sdf(s, x, y + t)); if (d < 2) return y + t; t += Math.max(3, d); } return null; }
  function cut(w, x, y, r) {
    for (const s of w.isl) {
      const lx = x - s.x, ly = y - s.y; if (sdf(s, x, y) > r - 1) continue;
      if (s.cuts.some(c => hyp(c[0] - lx, c[1] - ly) + r <= c[2])) continue;
      applyCut(s, lx, ly, r); w.ev.push({ k: "cut", i: s.id, x: lx, y: ly, r });
    }
  }
  function applyCut(s, x, y, r) { s.cuts = s.cuts.filter(c => hyp(c[0] - x, c[1] - y) + c[2] > r); s.cuts.push([x, y, r]); s.tufts = s.tufts.filter(t => hyp(t.x - x, t.y - y) > r); }

  // ---------- World ----------
  const newInput = () => ({ x: 0, y: 0, ax: 0, ay: 0, jump: false, pw: [false, false], tap: [0, 0], q: {} });
  function makeGoat(o, i) {
    return { i, name: o.name, skin: o.skin, bot: o.bot, x: 0, y: 0, vx: 0, vy: 0, face: 1, coat: true, inv: 0, ko: false, powers: o.powers.slice(), cds: [0, 0], belly: null, grass: 0, kos: 0,
      ground: null, wall: 0, jumps: 1, coyote: 0, butt: 0, buttCd: 0, airButt: 1, bdx: 1, bdy: 0, munch: 0, stun: 0, stiff: 0, rocket: 0, fire: 0, lasso: null, aimSlot: -1, adx: 1, ady: 0, last: -1, lastT: 0, in: newInput(), ai: { t: 0 } };
  }
  function makeWorld(mapIndex, opts, islands) {
    const map = MAPS[mapIndex], w = { map: mapIndex, t: -1.6, fog: H + 40, isl: islands ? islands.map(s => finishIsland({ ...s, pts: s.pts, cuts: [] })) : map.isl.map(makeIsland), g: opts.map(makeGoat), p: [], ev: [], over: false, winner: -1, fogAt: 42 };
    const xs = [[.2, .8], [.2, .8, .5], [.16, .84, .4, .6]][clamp(w.g.length, 2, 4) - 2], order = xs.map((_, i) => i).sort(() => Math.random() - .5);
    w.g.forEach((g, i) => { let x = xs[order[i % xs.length]] * W, best = null; for (let k = 0; k < 40 && best === null; k++) { const tx = x + (k % 2 ? 1 : -1) * k * 11; if (groundBelow(w, tx - 20, 60, 760) !== null && groundBelow(w, tx + 20, 60, 760) !== null) { best = groundBelow(w, tx, 60, 760); x = tx; } } g.x = x; g.y = (best === null ? 300 : best) - R - 2; g.face = x < W / 2 ? 1 : -1; g.adx = g.face; });
    return w;
  }
  const press = (g, k) => { g.in.q[k] = .13; };
  const take = (g, k) => { if (g.in.q[k] > 0) { g.in.q[k] = 0; return true; } return false; };
  const alive = w => w.g.filter(g => !g.ko);
  const nearest = (w, x, y, not) => { let b = null, bd = 1e9; for (const g of w.g) if (!g.ko && g.i !== not) { const d = hyp(g.x - x, g.y - y); if (d < bd) { bd = d; b = g; } } return b; };
  const ev = (w, k, x, y, o) => w.ev.push(Object.assign({ k, x: Math.round(x), y: Math.round(y) }, o));

  function knockout(w, g, how) {
    if (g.ko || w.over) return; g.ko = true; const by = g.last >= 0 && g.last !== g.i && w.t - g.lastT < 5 ? g.last : -1; if (by >= 0) w.g[by].kos++;
    ev(w, "ko", g.x, clamp(g.y, 0, w.fog), { i: g.i, by, how, vx: Math.round(g.vx), vy: Math.round(g.vy) });
  }
  // One hit knocks the wool off, the next one knocks you out.
  function hurt(w, g, by, dx, dy, force, how) {
    if (g.ko || g.inv > 0 || w.over) return false; const l = hyp(dx, dy) || 1; dx /= l; dy /= l;
    if (g.stiff > 0) { ev(w, "clank", g.x, g.y); g.vx += dx * force * .35; return true; }
    if (by >= 0) { g.last = by; g.lastT = w.t; }
    g.vx = dx * force; g.vy = dy * force - 180; g.ground = null; g.butt = g.rocket = g.fire = 0; g.lasso = null; g.aimSlot = -1; g.stun = .32;
    if (g.coat) { g.coat = false; g.grass = 0; g.inv = 1.1; ev(w, "shear", g.x, g.y, { i: g.i }); } else knockout(w, g, how);
    return true;
  }
  function blast(w, x, y, r, by, how) {
    cut(w, x, y, r * .66); ev(w, "boom", x, y, { r });
    for (const g of w.g) if (!g.ko) { const d = hyp(g.x - x, g.y - y); if (d < r + R * .6) hurt(w, g, by, g.x - x, g.y - y - 20, 560, how); }
    for (const s of w.isl) { const d = hyp(s.x - x, s.y + s.cy - y); if (d < s.br + r) { s.vx += (s.x - x) / (d || 1) * 60; s.vy += 40; } }
  }
  const shoot = (w, k, g, dx, dy, sp, o) => { const p = Object.assign({ id: nextId++, k, x: g.x + dx * (R + 12), y: g.y + dy * (R + 12), vx: dx * sp + g.vx * .25, vy: dy * sp + Math.min(0, g.vy * .2), r: 14, own: g.i, t: 0, a: 0 }, o); w.p.push(p); return p; };
  const SHOTS = {
    can: [760, { r: 13 }], hive: [700, { r: 15 }], boulder: [560, { r: 28 }], cheese: [520, { r: 17, dir: 0 }], seed: [620, { r: 10 }], spore: [680, { r: 11 }], bees: [420, { r: 16 }]
  };
  function launch(w, g, k, dx, dy) { const s = SHOTS[k]; return shoot(w, k, g, dx, dy, s[0], { ...s[1], dir: dx < 0 ? -1 : 1 }); }

  function usePower(w, g, slot, dx, dy) {
    const k = g.powers[slot]; if (g.cds[slot] > 0) return; g.cds[slot] = POWERS[k].cd; g.adx = dx; g.ady = dy; if (Math.abs(dx) > .2) g.face = dx < 0 ? -1 : 1;
    ev(w, "use", g.x, g.y, { i: g.i, p: k });
    if (SHOTS[k]) launch(w, g, k, dx, dy);
    else if (k === "sprout") launch(w, g, "seed", dx, dy);
    else if (k === "shroom") launch(w, g, "spore", dx, dy);
    else if (k === "lasso") shoot(w, "loop", g, dx, dy, 1250, { r: 16 });
    else if (k === "chili") { g.fire = .95; }
    else if (k === "rocket") { g.rocket = .55; g.bdx = dx; g.bdy = dy; g.ground = null; g.hitl = []; }
    else if (k === "faint") { g.stiff = 1.7; g.vy = Math.max(g.vy, 120); }
    else if (k === "storm") shoot(w, "storm", g, dx, dy, 460, { r: 34, n: 3, c: 1 });
    else if (k === "eagle") { const d = dx < 0 ? -1 : 1; w.p.push({ id: nextId++, k: "eagle", x: d > 0 ? -160 : W + 160, y: clamp(g.y - 8 + dy * 90, 60, H - 60), vx: d * 820, vy: 0, r: 34, own: g.i, t: -.35, a: 0, hit: [] }); }
    else if (k === "swap") {
      const o = nearest(w, g.x, g.y, g.i); if (!o) return; const s = [g.x, g.y, g.vx, g.vy];
      ev(w, "swap", g.x, g.y, { x2: Math.round(o.x), y2: Math.round(o.y) }); g.x = o.x; g.y = o.y; g.vx = o.vx * .3; g.vy = Math.min(0, o.vy); [o.x, o.y, o.vx, o.vy] = s; o.last = g.i; o.lastT = w.t; o.stun = .25; g.ground = o.ground = null; g.jumps = 1; g.airButt = 1; g.rocket = o.rocket = 0; o.lasso = g.lasso = null;
    } else if (k === "bell") {
      ev(w, "bell", g.x, g.y);
      for (const o of w.g) if (o !== g && !o.ko) { const x = o.x - g.x, y = o.y - g.y, d = hyp(x, y) || 1; if (d < 250 && o.stiff <= 0) { const f = 980 * (1 - d / 420); o.vx = x / d * f; o.vy = y / d * f - 260; o.stun = .4; o.ground = null; o.butt = o.rocket = 0; o.last = g.i; o.lastT = w.t; } }
      for (const p of w.p) if (p.k !== "eagle" && p.k !== "shroom") { const x = p.x - g.x, y = p.y - g.y, d = hyp(x, y) || 1; if (d < 270) { p.vx = x / d * 760; p.vy = y / d * 760; p.own = g.i; p.dir = x < 0 ? -1 : 1; } }
      for (const s of w.isl) { const x = s.x - g.x, d = Math.abs(x); if (s !== g.ground && d < 520) s.vx += Math.sign(x) * 90; }
    }
  }

  // ---------- Goats ----------
  function stepGoat(w, g) {
    const I = g.in, dt = DT; for (const k in I.q) I.q[k] -= dt;
    for (const k of ["inv", "buttCd", "munch", "stun", "stiff", "fire"]) if (g[k] > 0) g[k] = Math.max(0, g[k] - dt);
    for (let s = 0; s < 2; s++) if (g.cds[s] > 0) g.cds[s] = Math.max(0, g.cds[s] - dt);
    const il = hyp(I.x, I.y), sx = il > .25 ? I.x / Math.max(1, il) : 0, sy = il > .25 ? I.y / Math.max(1, il) : 0, free = g.stun <= 0 && g.stiff <= 0 && g.rocket <= 0;
    // aiming a power
    const drag = hyp(I.ax, I.ay) > .3;
    if (free) for (let s = 0; s < 2; s++) {
      const P = POWERS[g.powers[s]];
      if ((I.pw[s] && !g["was" + s] || I.tap[s]) && g.cds[s] <= 0 && g.aimSlot < 0) { if (P.aim) { g.aimSlot = s; g.adx = g.face; g.ady = g.powers[s] === "rocket" || g.powers[s] === "sprout" || g.powers[s] === "lasso" ? -.35 : -.2; } else usePower(w, g, s, g.face, 0); }
    }
    if (g.aimSlot >= 0) {
      const ax = drag ? I.ax : sx, ay = drag ? I.ay : sy, l = hyp(ax, ay); if (l > .3) { g.adx = ax / l; g.ady = ay / l; if (Math.abs(g.adx) > .2) g.face = g.adx < 0 ? -1 : 1; }
      if (!I.pw[g.aimSlot]) { const s = g.aimSlot, m = hyp(g.adx, g.ady) || 1; g.aimSlot = -1; if (free) usePower(w, g, s, g.adx / m, g.ady / m); }
    }
    g.was0 = I.pw[0]; g.was1 = I.pw[1]; I.tap[0] = I.tap[1] = 0; if (!I.pw[0] && !I.pw[1]) I.ax = I.ay = 0;
    const aiming = g.aimSlot >= 0 && !drag, mx = free && !aiming && g.butt <= 0 ? sx : 0;
    if (Math.abs(mx) > .2 && g.fire <= 0) g.face = mx < 0 ? -1 : 1;
    // jump, flutter, wall jump
    if (g.ground) { g.jumps = 1; g.airButt = 1; g.coyote = .09; } else g.coyote -= dt;
    if (free && I.q.jump > 0) {
      if (g.coyote > 0) { take(g, "jump"); g.vy = -700; g.ground = null; g.coyote = 0; ev(w, "jump", g.x, g.y + R); }
      else if (g.wall) { take(g, "jump"); g.vy = -690; g.vx = g.wall * 360; g.face = g.wall; g.wall = 0; g.jumps = 1; g.noAir = .14; ev(w, "jump", g.x, g.y); }
      else if (g.jumps > 0) { take(g, "jump"); g.jumps--; g.vy = -610; ev(w, "flap", g.x, g.y); }
    }
    // headbutt
    if (free && g.buttCd <= 0 && g.aimSlot < 0 && (g.ground || g.airButt > 0) && take(g, "butt")) {
      g.butt = .2; g.buttCd = .62; if (!g.ground) g.airButt--; const l = hyp(sx, sy); g.bdx = l ? sx / l : g.face; g.bdy = l ? sy / l : 0; if (g.ground && g.bdy > 0) { g.bdy = 0; g.bdx = g.face; } if (g.ground && Math.abs(g.bdy) < .3) g.bdy = -.06; g.hitl = []; ev(w, "butt", g.x, g.y, { i: g.i });
    }
    if (free && g.munch <= 0 && take(g, "munch")) munch(w, g, sx, sy);
    // forces
    g.noAir = Math.max(0, (g.noAir || 0) - dt);
    if (g.lasso) {
      const L = g.lasso, o = L.goat >= 0 ? w.g[L.goat] : null, x = (o ? o.x : L.x) - g.x, y = (o ? o.y : L.y) - g.y, d = hyp(x, y); L.t -= dt;
      if (L.t <= 0 || d < R * 2 + 6 || (o && o.ko)) { g.lasso = null; g.vx *= .45; g.vy = Math.min(g.vy * .45, -200); g.jumps = 1; } else { g.vx = x / d * 880; g.vy = y / d * 880; g.ground = null; }
    } else if (g.rocket > 0) {
      g.rocket -= dt; g.vx = g.bdx * 960; g.vy = g.bdy * 960; if (g.rocket <= 0) { g.vx *= .35; g.vy *= .35; }
    } else if (g.butt > 0) {
      g.butt -= dt; g.vx = g.bdx * 740; g.vy = g.bdy * 740; if (g.butt <= 0) { g.vx *= .4; g.vy *= .45; }
    } else {
      if (g.ground && g.stiff <= 0) {
        const [nx, ny] = g.gn, tx = -ny, ty = nx, sp = clamp((g.vx - g.ground.vx) * tx + (g.vy - g.ground.vy) * ty, -900, 900), want = mx * 330, ac = (g.stun > 0 ? 700 : 3200) * dt, v = sp + clamp(want - sp, -ac, ac);
        g.vx = g.ground.vx + tx * v - nx * 30; g.vy = g.ground.vy + ty * v - ny * 30;
      } else {
        if (mx && g.noAir <= 0) { const want = mx * 330; if (Math.abs(g.vx) < 330 || Math.sign(want) !== Math.sign(g.vx)) g.vx += clamp(want - g.vx, -1900 * dt, 1900 * dt); } else g.vx *= g.stun > 0 ? .995 : .97;
        g.vy += GRAV * (g.stiff > 0 ? 1.7 : I.jump && g.vy < 0 ? .78 : 1) * dt; if (g.wall && mx * g.wall < -.2 && g.vy > 90 && g.stiff <= 0) g.vy = 90;
        g.vy = Math.min(g.vy, g.stiff > 0 ? 1200 : 900);
      }
    }
    if (g.fire > 0) breathe(w, g);
    // move and collide
    const was = g.vy; g.ground = null; g.wall = 0;
    for (let k = 0; k < 3; k++) {
      g.x += g.vx * dt / 3; g.y += g.vy * dt / 3;
      for (let it = 0; it < 2; it++) {
        const c = contact(w, g.x, g.y, R); if (!c) break; const [nx, ny] = c.n, push = Math.min(R - c.d, 14); g.x += nx * push; g.y += ny * push;
        const vn = (g.vx - c.s.vx) * nx + (g.vy - c.s.vy) * ny;
        if (g.rocket > 0 && vn < -300) { g.rocket = 0; cut(w, g.x - nx * R, g.y - ny * R, 54); ev(w, "crash", g.x, g.y, { r: 50 }); c.s.vx -= nx * 170; c.s.vy -= ny * 120; g.vx = nx * 330; g.vy = ny * 330 - 120; g.stun = .15; break; }
        if (g.butt > 0 && g.bdx * nx + g.bdy * ny < -.65) { g.butt = 0; cut(w, g.x - nx * (R + 8), g.y - ny * (R + 8), 25); ev(w, "crash", g.x - nx * R, g.y - ny * R, { r: 22 }); c.s.vx -= nx * 170; c.s.vy -= ny * 110; g.vx = nx * 240; g.vy = ny * 240 - 160; break; }
        if (g.stiff > 0 && vn < -560) { cut(w, g.x, g.y + R, 44); ev(w, "slam", g.x, g.y + R); g.vy = -160; for (const o of w.g) if (o !== g && !o.ko && hyp(o.x - g.x, o.y - g.y) < 120) hurt(w, o, g.i, o.x - g.x, -40, 520, "slam"); break; }
        if (vn < 0) { g.vx -= vn * nx; g.vy -= vn * ny; }
        if (ny < -.5) { g.ground = c.s; g.gn = c.n; if (was > 420) ev(w, "land", g.x, g.y + R); } else if (Math.abs(nx) > .6) g.wall = nx > 0 ? 1 : -1;
      }
    }
    // hold on to the ground when walking down slopes and on drifting islands
    if (!g.ground && was >= 0 && g.coyote > .08 && g.butt <= 0 && g.rocket <= 0 && !g.lasso) { const c = contact(w, g.x, g.y + 7, R); if (c && c.n[1] < -.5) { g.ground = c.s; g.gn = c.n; } }
    // running into other goats
    if (g.butt > 0 || g.rocket > 0 || (g.stiff > 0 && g.vy > 350)) for (const o of w.g) {
      if (o === g || o.ko || (g.hitl && g.hitl.includes(o.i)) || hyp(o.x - g.x, o.y - g.y) > R * 2 + 10) continue;
      const dx = g.stiff > 0 ? 0 : g.bdx, dy = g.stiff > 0 ? 1 : g.bdy; if (g.stiff <= 0 && (o.x - g.x) * dx + (o.y - g.y) * dy < -8) continue; if (g.hitl) g.hitl.push(o.i);
      if (o.butt > 0 && g.butt > 0 && o.bdx * dx + o.bdy * dy < -.2) { ev(w, "clash", (g.x + o.x) / 2, (g.y + o.y) / 2); g.butt = o.butt = 0; g.vx = -dx * 520; g.vy = -260; o.vx = dx * 520; o.vy = -260; g.stun = o.stun = .3; if (o.hitl) o.hitl.push(g.i); continue; }
      const stiff = o.stiff > 0; if (hurt(w, o, g.i, dx, dy - .15, g.rocket > 0 ? 760 : 640, g.rocket > 0 ? "rocket" : g.stiff > 0 ? "slam" : "butt")) { ev(w, "bonk", (g.x + o.x) / 2, (g.y + o.y) / 2); if (stiff) { g.vx = -dx * 500; g.vy = -220; g.butt = g.rocket = 0; g.stun = .3; } else if (g.butt > 0) { g.butt = 0; g.vx *= .2; g.vy = -120; } }
    }
    if (g.y > w.fog + 12 || g.x < -260 || g.x > W + 260) { if (w.over) { g.y = Math.min(g.y, w.fog + 200); } else knockout(w, g, "fall"); }
  }
  // Swallow something flying, spit it back, eat grass, or take a bite out of the island.
  function munch(w, g, sx, sy) {
    g.munch = .34; let dx = sx, dy = sy, l = hyp(dx, dy); if (l) { dx /= l; dy /= l; } else { dx = g.face; dy = 0; }
    if (g.belly) { if (!l) dy = -.15; const k = g.belly; g.belly = null; const p = launch(w, g, k, dx, dy); p.vx *= 1.25; p.vy *= 1.25; ev(w, "spit", g.x, g.y, { i: g.i }); return; }
    for (const p of w.p) if (EDIBLE[p.k] && hyp(p.x - g.x, p.y - g.y) < R + p.r + 34 && !(p.own === g.i && p.t < .25)) { p.dead = true; g.belly = p.k; ev(w, "gulp", g.x, g.y, { i: g.i }); return; }
    const s = g.ground;
    if (s && !g.coat) { let b = null, bd = 44; for (const t of s.tufts) if (t.t <= 0) { const d = Math.abs(s.x + t.x - g.x - g.face * 10); if (d < bd && Math.abs(s.y + t.y - g.y) < 60) { bd = d; b = t; } } if (b) { b.t = 14; g.grass++; ev(w, "graze", s.x + b.x, s.y + b.y, { i: g.i }); if (g.grass >= 3) { g.coat = true; g.grass = 0; ev(w, "wool", g.x, g.y, { i: g.i }); } return; } }
    if (s && Math.abs(dy) < .5) { let wall = false; for (const q of w.isl) if (sdf(q, g.x + dx * (R + 14), g.y - 14) < 6) wall = true; if (!wall) { dx = (dx < 0 ? -1 : 1) * .7; dy = .72; } }
    const x = g.x + dx * (R + 12), y = g.y + dy * (R + 12); let hit = false; for (const q of w.isl) if (sdf(q, x, y) < 22) hit = true;
    if (hit) { cut(w, x, y, 28); for (let k = 0; k < 2; k++) g.cds[k] = Math.max(0, g.cds[k] - 1); ev(w, "munch", x, y, { i: g.i }); } else ev(w, "snap", x, y);
  }
  function breathe(w, g) {
    const I = g.in, ax = hyp(I.ax, I.ay) > .3 ? I.ax : I.x, ay = hyp(I.ax, I.ay) > .3 ? I.ay : I.y, l = hyp(ax, ay); if (l > .3) { g.adx += (ax / l - g.adx) * .12; g.ady += (ay / l - g.ady) * .12; const m = hyp(g.adx, g.ady) || 1; g.adx /= m; g.ady /= m; }
    if (Math.abs(g.adx) > .2) g.face = g.adx < 0 ? -1 : 1; if (g.ground && g.ady > .3) g.ground = null; g.vx -= g.adx * 1500 * DT; g.vy -= g.ady * 3200 * DT;
    for (const o of w.g) if (o !== g && !o.ko) { const x = o.x - g.x, y = o.y - g.y, d = hyp(x, y); if (d < 185 && (x * g.adx + y * g.ady) / (d || 1) > .84) hurt(w, o, g.i, g.adx, g.ady - .3, 420, "fire"); }
    for (const p of w.p) if (p.k === "bees" || p.k === "spore" || p.k === "seed" || p.k === "shroom") { const x = p.x - g.x, y = p.y - g.y, d = hyp(x, y); if (d < 185 && (x * g.adx + y * g.ady) / (d || 1) > .84) { p.dead = true; ev(w, "poof", p.x, p.y); } }
  }

  // ---------- Things that fly, roll and buzz ----------
  function stepThing(w, p) {
    const dt = DT; p.t += dt; const k = p.k;
    const touch = extra => { for (const g of w.g) if (!g.ko && !(g.i === p.own && p.t < (extra || .5)) && hyp(g.x - p.x, g.y - p.y) < R + p.r) return g; return null; };
    const bounce = (e, fr) => { const c = contact(w, p.x, p.y, p.r); if (!c) return null; const [nx, ny] = c.n, q = Math.min(p.r - c.d, 16); p.x += nx * q; p.y += ny * q; const vn = (p.vx - c.s.vx) * nx + (p.vy - c.s.vy) * ny; if (vn < 0) { p.vx -= (1 + e) * vn * nx; p.vy -= (1 + e) * vn * ny; p.vx = c.s.vx + (p.vx - c.s.vx) * fr; } c.vn = vn; return c; };
    // a headbutt sends things flying back
    if (k !== "eagle" && k !== "shroom" && k !== "storm" && k !== "loop") for (const g of w.g) if (!g.ko && g.butt > 0 && g.i !== p.own && hyp(g.x - p.x, g.y - p.y) < R + p.r + 16) { p.own = g.i; p.t = Math.min(p.t, .1); p.vx = g.bdx * 900; p.vy = g.bdy * 900 - 120; p.dir = g.bdx < 0 ? -1 : 1; ev(w, "bonk", p.x, p.y); }
    if (k === "can" || k === "hive" || k === "boulder" || k === "seed" || k === "spore") {
      p.vy += (k === "seed" ? 500 : 1300) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.vx * dt / p.r;
    }
    if (k === "can") { const c = bounce(.5, .85), g = touch(); if (c && c.vn < -120) ev(w, "tink", p.x, p.y); if (g || p.t > 1.9) { p.dead = true; blast(w, p.x, p.y, 96, p.own, "bomb"); } }
    else if (k === "hive") { const g = touch(); if (contact(w, p.x, p.y, p.r) || g || p.t > 2.5) { p.dead = true; ev(w, "crack", p.x, p.y); w.p.push({ id: nextId++, k: "bees", x: p.x, y: p.y - 24, vx: 0, vy: -60, r: 16, own: p.own, t: 0, a: 0 }); } }
    else if (k === "bees") {
      let b = null, bd = 1e9; for (const g of w.g) if (!g.ko && (g.i !== p.own || p.t > 3.4)) { const d = hyp(g.x - p.x, g.y - p.y); if (d < bd) { bd = d; b = g; } }
      if (b) { p.vx += ((b.x - p.x) / bd * 285 - p.vx) * .05; p.vy += ((b.y - p.y) / bd * 285 - p.vy) * .05; if (p.t > .35 && bd < R + 16 && hurt(w, b, p.own, p.vx, -60, 300, "bees")) p.dead = true; }
      p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > 5) { p.dead = true; ev(w, "poof", p.x, p.y); }
    } else if (k === "boulder") {
      const c = bounce(.12, .998); if (c && c.vn < -420) { cut(w, p.x - c.n[0] * p.r, p.y - c.n[1] * p.r, 30); ev(w, "thud", p.x, p.y); } if (c && Math.abs(p.vx) < 220 && p.t < 3) p.vx += p.dir * 420 * dt;
      const g = touch(); if (g && hyp(p.vx, p.vy) > 130 && hurt(w, g, p.own, p.vx, -Math.abs(p.vx) * .4 - 60, 560, "boulder")) { p.vx *= .8; } if (p.t > 6) { p.dead = true; ev(w, "crash", p.x, p.y, { r: 30 }); }
    } else if (k === "cheese") {
      const c = contact(w, p.x, p.y, p.r + 5);
      if (c) { p.on = 1; const [nx, ny] = c.n, tx = -ny * p.dir, ty = nx * p.dir; p.x += nx * (p.r - c.d) * .8; p.y += ny * (p.r - c.d) * .8; p.vx = tx * 400 - nx * 60 + c.s.vx; p.vy = ty * 400 - ny * 60 + c.s.vy; p.a += p.dir * 400 * dt / p.r; p.gx = nx; p.gy = ny; }
      else if (p.on && p.on < 12) { p.on++; p.vx += -p.gx * 2600 * dt; p.vy += -p.gy * 2600 * dt; } else { p.on = 0; p.vy += 1300 * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; const g = touch(.7); if (g && hurt(w, g, p.own, p.vx, p.vy - 160, 500, "cheese")) { p.dead = true; ev(w, "poof", p.x, p.y); } if (p.t > 5) { p.dead = true; ev(w, "poof", p.x, p.y); }
    } else if (k === "loop") {
      p.x += p.vx * dt; p.y += p.vy * dt; const o = w.g[p.own], g = touch(9); if (!o || o.ko) { p.dead = true; return; }
      if (g && g !== o) { p.dead = true; if (g.stiff <= 0) { g.lasso = { goat: o.i, t: .7 }; g.stun = .75; g.butt = g.rocket = 0; g.last = o.i; g.lastT = w.t; } ev(w, "yank", g.x, g.y); }
      else if (contact(w, p.x, p.y, 8)) { p.dead = true; o.lasso = { goat: -1, x: p.x, y: p.y, t: .75 }; o.airButt = 1; ev(w, "yank", p.x, p.y); } else if (p.t > .42) p.dead = true;
    } else if (k === "seed") {
      if (p.t > .46 || contact(w, p.x, p.y, 40) && p.t > .12) { p.dead = true; const s = makeIsland([p.x, p.y - 6, 150, 56]); s.life = 15; w.isl.push(s); ev(w, "sprout", p.x, p.y, { s: packIsland(s) }); }
    } else if (k === "spore") { const c = contact(w, p.x, p.y, p.r); if (c) { p.k = "shroom"; p.s = c.s.id; p.lx = p.x - c.n[0] * p.r - c.s.x; p.ly = p.y - c.n[1] * p.r - c.s.y; p.nx = c.n[0]; p.ny = c.n[1]; p.r = 26; p.t = 0; p.b = 0; ev(w, "plop", p.x, p.y); } }
    else if (k === "shroom") {
      const s = w.isl.find(s => s.id === p.s); if (!s || p.t > 16 || sdfLocal(s, p.lx - p.nx * 6, p.ly - p.ny * 6) > 6) { p.dead = true; ev(w, "poof", p.x, p.y); return; }
      p.x = s.x + p.lx + p.nx * 16; p.y = s.y + p.ly + p.ny * 16; p.b = Math.max(0, p.b - dt * 3);
      for (const g of w.g) if (!g.ko && hyp(g.x - p.x, g.y - p.y) < R + 24 && g.vx * p.nx + g.vy * p.ny < 200) { g.vx = p.nx * 900 + g.vx * .4; g.vy = p.ny * 1010 + (Math.abs(p.ny) < .5 ? -350 : 0); g.ground = null; g.coyote = 0; g.jumps = 1; g.airButt = 1; g.butt = g.rocket = 0; if (g.i !== p.own) { g.stun = .28; g.last = p.own; g.lastT = w.t; } p.b = 1; ev(w, "boing", p.x, p.y); }
      for (const q of w.p) if (q !== p && q.vy !== undefined && (q.k === "can" || q.k === "boulder" || q.k === "hive") && hyp(q.x - p.x, q.y - p.y) < q.r + 24) { q.vx = p.nx * 800 + q.vx * .4; q.vy = p.ny * 850; p.b = 1; ev(w, "boing", p.x, p.y); }
    } else if (k === "storm") {
      const o = nearest(w, p.x, p.y, p.own); if (p.t > .5) { const tx = o ? clamp((o.x - p.x) * 1.6, -150, 150) : 0; p.vx += (tx - p.vx) * .06; p.vy += ((o ? clamp((o.y - 210 - p.y) * 1.2, -120, 120) : 0) - p.vy) * .06; p.c -= dt; if (p.c < .5) p.vx *= .82; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.c <= 0) { p.c = 1.25; p.n--; const gy = groundBelow(w, p.x, p.y + 26, 900) || H + 60; let end = gy; for (const g of w.g) if (!g.ko && Math.abs(g.x - p.x) < R + 14 && g.y > p.y && g.y < gy + 14) { hurt(w, g, p.own, (g.x - p.x) || .1, -30, 420, "storm"); end = Math.min(end, g.y + R); } if (end === gy) cut(w, p.x, gy, 34); ev(w, "bolt", p.x, p.y + 20, { y2: Math.round(end) }); if (p.n <= 0) p.dead = true; }
    } else if (k === "eagle") { if (p.t > 0) { p.x += p.vx * dt; for (const g of w.g) if (!g.ko && g.i !== p.own && !p.hit.includes(g.i) && hyp(g.x - p.x, g.y - p.y) < R + 36) { p.hit.push(g.i); hurt(w, g, p.own, p.vx, -500, 620, "eagle"); } if (p.x < -300 || p.x > W + 300) p.dead = true; } }
    if (p.y > w.fog + 60 || p.x < -400 || p.x > W + 400 || p.y < -900) p.dead = true;
  }
  const packIsland = s => ({ id: s.id, x: s.x, y: s.y, w: s.w, h: s.h, pts: s.pts.map(p => p.map(Math.round)), tufts: s.tufts.map(t => ({ x: Math.round(t.x), y: t.y, t: 0 })), life: s.life, cuts: [], hx: s.hx, hy: s.hy, ax: s.ax, ay: s.ay, sp: s.sp, vx: 0, vy: 0 });

  function step(w) {
    w.t += DT; if (w.t < 0) { for (const g of w.g) g.in.q = {}; return; }
    for (const s of w.isl) {
      s.ox += s.vx * DT; s.oy += s.vy * DT; s.vx -= (s.ox * 5 + s.vx * 1.8) * DT; s.vy -= (s.oy * 7 + s.vy * 2.2) * DT;
      const nx = s.hx + s.ox + s.ax * Math.sin(w.t * s.sp), ny = s.hy + s.oy + s.ay * Math.sin(w.t * s.sp) + Math.sin(w.t * .9 + s.id) * 3; s.dx = nx - s.x; s.dy = ny - s.y; s.x = nx; s.y = ny;
      for (const t of s.tufts) if (t.t > 0) t.t -= DT; if (s.life > 0) { s.life -= DT; if (s.life <= 0) { s.gone = true; ev(w, "gone", s.x, s.y, { i: s.id }); } }
    }
    if (w.isl.some(s => s.gone)) w.isl = w.isl.filter(s => !s.gone);
    if (w.t > w.fogAt && !w.over) w.fog = Math.max(w.t > w.fogAt + 35 ? -80 : 250, w.fog - 17 * DT * (w.t > w.fogAt + 30 ? 2.5 : 1));
    for (const g of w.g) if (!g.ko) { if (g.bot !== undefined && g.bot !== null) think(w, g); if (g.ground) { g.x += g.ground.dx || 0; g.y += g.ground.dy || 0; } stepGoat(w, g); }
    for (let i = 0; i < w.g.length; i++) for (let j = i + 1; j < w.g.length; j++) { const a = w.g[i], b = w.g[j]; if (a.ko || b.ko) continue; const x = b.x - a.x, y = b.y - a.y, d = hyp(x, y); if (d < R * 1.8 && d > 0) { const q = (R * 1.8 - d) * .25; a.x -= x / d * q; b.x += x / d * q; a.y -= y / d * q * .3; b.y += y / d * q * .3; } }
    for (const p of w.p.slice()) if (!p.dead) stepThing(w, p); w.p = w.p.filter(p => !p.dead);
    if (!w.over) { const l = alive(w); if (l.length <= 1) { w.over = true; w.winner = l.length ? l[0].i : -1; ev(w, "over", 0, 0, { i: w.winner }); if (l[0]) { l[0].inv = 0; } } }
  }

  // ---------- Computer goats ----------
  const BRAIN = [{ every: .42, err: .3, power: .3, dodge: .08, butt: .4, eat: .3 }, { every: .22, err: .13, power: .6, dodge: .4, butt: .7, eat: .7 }, { every: .1, err: .04, power: .9, dodge: .85, butt: .95, eat: 1 }];
  function think(w, g) {
    const A = g.ai, B = BRAIN[g.bot], I = g.in; A.t -= DT;
    if (A.hold > 0) { A.hold -= DT; if (A.hold <= 0) { I.pw[A.slot] = false; } return; }
    I.ax = I.ay = 0;
    if (w.over) { I.x = I.y = 0; if (g.ground && Math.random() < .03) press(g, "jump"); const under = groundBelow(w, g.x, g.y, 900); if (under === null) steerHome(w, g); return; }
    const below = groundBelow(w, g.x, g.y + R, 620), safe = below !== null && below < w.fog - 10;
    if (!g.ground && !safe) { I.jump = true; steerHome(w, g); return; }
    if (A.t > 0) { walkSafely(w, g); return; }
    A.t = B.every * rnd(.7, 1.3); I.jump = true; I.y = 0;
    const o = nearest(w, g.x, g.y, g.i); if (!o) { I.x = 0; return; }
    const dx = o.x - g.x, dy = o.y - g.y, d = hyp(dx, dy);
    // something is coming at me
    for (const p of w.p) if (p.k !== "shroom" && p.k !== "storm" && (p.own !== g.i || p.t > 1)) { const x = p.x - g.x, y = p.y - g.y, q = hyp(x, y); if (q < 125 && (p.vx * x + p.vy * y < 0 || q < 70) && Math.random() < B.dodge) { if (EDIBLE[p.k] && !g.belly && q < R + p.r + 32) press(g, "munch"); else if (p.k !== "eagle" && g.buttCd <= 0 && Math.random() < .4) { I.x = x / q; I.y = y / q; press(g, "butt"); } else press(g, "jump"); return; } }
    if (g.belly && d < 520 && Math.random() < .7) { const s = SHOTS[g.belly][0] * 1.25, a = arc(dx, dy, s, g.belly === "seed" || g.belly === "bees" || g.belly === "cheese" ? 0 : 1300, B.err); I.x = a[0]; I.y = a[1]; press(g, "munch"); return; }
    // fog is coming: get higher
    const low = g.ground && g.y > w.fog - 190;
    if (d < 105 && g.buttCd <= 0 && o.inv <= 0 && o.stiff <= 0 && Math.random() < B.butt) { const e = rnd(-B.err, B.err); I.x = dx / d + e; I.y = dy / d + e; const land = groundBelow(w, g.x + clamp(I.x, -1, 1) * 170, g.y - 30, 420); if (land !== null || g.bot === 0) { press(g, "butt"); A.t = Math.max(A.t, .2); return; } I.y = 0; }
    if (!low && Math.random() < B.power) for (const s of Math.random() < .5 ? [0, 1] : [1, 0]) if (g.cds[s] <= 0) { const a = botAim(w, g, o, g.powers[s], dx, dy, d, B.err); if (a) { A.slot = s; A.hold = POWERS[g.powers[s]].aim ? rnd(.12, .3) + (2 - g.bot) * .15 : .04; I.pw[s] = true; I.ax = a[0]; I.ay = a[1]; I.x = 0; return; } }
    // grow the wool back when it is safe
    if (!g.coat && g.ground && (d > 230 || o.ground !== g.ground) && Math.random() < B.eat) { let b = null, bd = 1e9; for (const t of g.ground.tufts) if (t.t <= 0) { const q = Math.abs(g.ground.x + t.x - g.x); if (q < bd) { bd = q; b = t; } } if (b) { if (bd < 34) { I.x = 0; press(g, "munch"); A.t = .36; } else { I.x = Math.sign(g.ground.x + b.x - g.x) * .8; } walkSafely(w, g); return; } }
    // bite through the floor at someone below, or just to charge up
    if (g.ground && g.munch <= 0 && !low && g.coat && (g.cds[0] > 3 && g.cds[1] > 3) && d > 260 && Math.random() < B.eat * .16) { I.x = 0; press(g, "munch"); return; }
    if (g.ground || g.stun > 0) A.goal = null; // a jump in progress keeps its goal
    if (g.ground && (low || o.ground && o.ground !== g.ground || !o.ground && Math.abs(dx) > 260)) {
      let best = null, bs = low ? 1e9 : hyp(dx, dy) - 30; const c = g.ground;
      for (const s of w.isl) if (s !== c && s.y < w.fog - 90) { const ex = clamp(g.x, s.x - s.w / 2 + 30, s.x + s.w / 2 - 30), gap = Math.abs(ex - g.x), edge = Math.abs(s.x - c.x) - (s.w + c.w) / 2, up = g.y - s.y; if (up > 235 || edge > 330 - Math.max(0, up) * .7) continue; const sc = low ? s.y + gap * .3 : hyp(clamp(o.x, s.x - s.w / 2, s.x + s.w / 2) - o.x, s.y - o.y) + gap * .15; if (sc < bs) { bs = sc; best = s; } }
      if (best) A.goal = best.id;
    }
    const goal = A.goal && w.isl.find(s => s.id === A.goal);
    if (goal) { const ex = clamp(g.x, goal.x - goal.w / 2 + 40, goal.x + goal.w / 2 - 40), gx = ex - g.x; I.x = Math.abs(gx) < 20 ? 0 : Math.sign(gx); const up = g.y - goal.y; if (up > 40 && Math.abs(gx) < 190) { const under = Math.abs(gx) < 20; if (under) I.x = goal.x < g.x ? 1 : -1; if (g.ground || g.vy > 40) press(g, "jump"); } if (g.wall) press(g, "jump"); }
    else { const keep = !g.coat ? 200 : g.cds[0] > 0 && g.cds[1] > 0 ? 40 : 150; I.x = Math.abs(dx) > keep ? Math.sign(dx) : Math.random() < .5 ? 0 : !g.coat ? -Math.sign(dx) : Math.sign(dx); if (dy < -70 && Math.abs(dx) < 260 && Math.random() < .5 || Math.random() < .05) if (g.ground || g.vy > 150) press(g, "jump"); if (g.wall) press(g, "jump"); }
    if (!g.ground && g.vy > 60 && goal && g.y > goal.y - 30) press(g, "jump");
    walkSafely(w, g);
  }
  // Don't stroll off an edge unless there is something to land on.
  function walkSafely(w, g) {
    const I = g.in, A = g.ai; if (!g.ground || Math.abs(I.x) < .2) { if (!g.ground && A.goal) { const s = w.isl.find(s => s.id === A.goal); if (s) { const ex = clamp(g.x, s.x - s.w / 2 + 36, s.x + s.w / 2 - 36) - g.x; I.x = Math.abs(ex) < 12 ? 0 : Math.sign(ex); if (g.vy > 80 && g.y > s.y - 70 && g.jumps > 0) press(g, "jump"); } } return; }
    const d = Math.sign(I.x), a = groundBelow(w, g.x + d * 46, g.y - 10, 260); if (a !== null && a < w.fog - 20) return;
    const s = A.goal && w.isl.find(s => s.id === A.goal); if (s && Math.sign(s.x - g.x) === d) { press(g, "jump"); return; }
    I.x = 0;
  }
  function steerHome(w, g) {
    const I = g.in; let best = null, bs = 1e9; for (const s of w.isl) { const ex = clamp(g.x, s.x - s.w / 2 + 34, s.x + s.w / 2 - 34), sc = Math.abs(ex - g.x) + Math.max(0, s.y - g.y) * .3 + Math.max(0, g.y - s.y) * 1.3 + (s.y > w.fog - 60 ? 900 : 0) - (s.id === g.ai.goal ? 260 : s.id === g.ai.home ? 130 : 0); if (sc < bs) { bs = sc; best = [ex, s]; } }
    if (!best) return; g.ai.home = best[1].id; const x = best[0] - g.x, y = best[1].y - 40 - g.y, l = hyp(x, y) || 1, inside = Math.abs(x) < 8 && y < 0; I.x = inside ? (g.x > best[1].x ? 1 : -1) : clamp(x / 30, -1, 1); I.y = 0;
    if (g.wall) { press(g, "jump"); I.x = -g.wall; return; }
    if (g.vy > 140 && g.jumps > 0) { press(g, "jump"); return; }
    if (g.vy > 120 && g.jumps <= 0 && g.bot > 0) {
      for (let s = 0; s < 2; s++) if (g.cds[s] <= 0) { const k = g.powers[s]; if (k === "rocket" || k === "lasso" || k === "swap" || k === "sprout") { const a = k === "sprout" ? [clamp(x / l, -.5, .5), .85] : k === "lasso" ? [x / l, (y + 70) / l] : [x / l, y / l - .1]; I.pw[s] = true; I.ax = a[0]; I.ay = a[1]; g.ai.slot = s; g.ai.hold = .04; return; } }
      if (g.airButt > 0 && g.buttCd <= 0) { I.x = x / l * .8; I.y = Math.min(-.6, y / l); press(g, "butt"); }
    }
  }
  function arc(dx, dy, v, grav, err) { // the low throw that lands on the target
    let a = Math.atan2(dy, dx); if (grav) { const x = Math.abs(dx) || 1, y = -dy, q = v ** 4 - grav * (grav * x * x + 2 * y * v * v); const th = q > 0 ? Math.atan((v * v - Math.sqrt(q)) / (grav * x)) : .8; a = dx < 0 ? Math.PI + th : -th; } a += rnd(-err, err); return [Math.cos(a), Math.sin(a)];
  }
  function clear(w, a, b) { const n = Math.ceil(hyp(b.x - a.x, b.y - a.y) / 24); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; for (const s of w.isl) if (sdf(s, x, y) < 4) return false; } return true; }
  function botAim(w, g, o, k, dx, dy, d, err) {
    const see = clear(w, g, o), lead = d / 800, x = dx + o.vx * lead * .7, y = dy + (o.ground ? 0 : o.vy * lead * .4);
    if (o.inv > .4 && k !== "sprout") return null;
    switch (k) {
      case "can": return d < 480 && d > 110 && see ? arc(x, y, 760, 1300, err) : null;
      case "hive": return d < 520 && see ? arc(x, y, 700, 1300, err) : null;
      case "boulder": return d < 420 && dy > -90 && see ? arc(x, y, 560, 1300, err) : null;
      case "cheese": return g.ground && g.ground === o.ground || d < 330 && see ? arc(x, y, 520, 0, err) : null;
      case "chili": return d < 175 && see ? arc(x, y, 1, 0, err) : null;
      case "lasso": return d < 430 && d > 120 && see ? arc(x, y, 1250, 0, err) : null;
      case "bell": { const edge = groundBelow(w, o.x + Math.sign(dx) * 190, o.y, 420) === null; return d < 170 && (edge || Math.random() < .3) ? [1, 0] : null; }
      case "storm": return d < 700 ? arc(dx, -220, 1, 0, err) : null;
      case "rocket": { if (d > 430 || d < 90 || !see) return null; const e = groundBelow(w, g.x + dx * 1.3, g.y - 60, 600); return e !== null || dy < -60 ? arc(x, y, 1, 0, err) : null; }
      case "faint": return (Math.abs(dx) < 45 && dy > 90 && !g.ground) || w.p.some(p => p.own !== g.i && hyp(p.x - g.x, p.y - g.y) < 130 && p.k !== "shroom") ? [1, 0] : null;
      case "eagle": return Math.abs(dy) < 95 && Math.abs(dx) > 60 ? [Math.sign(dx) * .9, clamp(dy / 90, -.95, .95)] : null;
      case "shroom": return d < 260 && see && Math.random() < .3 ? arc(x, y + 30, 680, 1300, err) : null;
      case "sprout": case "swap": return null; // kept for getting home
    }
    return null;
  }
  return { W, H, DT, R, POWERS, POWER_IDS, MAPS, EDIBLE, makeWorld, makeIsland, finishIsland, packIsland, applyCut, step, press, newInput, groundBelow, sdfLocal, clamp, rnd, pick };
})();
if (typeof module !== "undefined") module.exports = Sim;

// Tape Town: the rules. Roads, cars, buildings and weeks. No drawing in here, so it also runs in Node for testing.
"use strict";
const Sim = (() => {
  const W = 30, H = 18, N = W * H;
  const WEEK = 75;                       // seconds in a week
  const V = 2.1, ACC = 5;                // car speed (cells per second) and acceleration
  const OFF = .115, TRIM = .25, RTRIM = .43, RING = .27; // lane offset, junction size, roundabout size
  const GAP = .37, NOSE = .14;           // space between cars, half a car
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const X = i => i % W, Y = i => (i / W) | 0, I = (x, y) => y * W + x, inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const TAU = Math.PI * 2, mod = a => ((a % TAU) + TAU) % TAU;

  // ---------- maps ----------
  // water(x,y) says where the spill is. things are toys lying around that block the road.
  const MAPS = [
    { id: "rug", name: "Bedroom Rug", note: "Nothing in the way but a few toys", unlock: 0, water: () => false,
      things: [["block", 10, 5, 1, 1], ["block", 11, 5, 1, 1], ["crayon", 18, 12, 3, 1], ["book", 3, 11, 2, 3], ["block", 25, 4, 1, 1], ["crayon", 22, 15, 3, 1], ["block", 5, 2, 1, 1]] },
    { id: "kitchen", name: "Kitchen Floor", note: "Strawberry milk runs down the middle", unlock: 0, spill: "strawberry milk", bridges: 2,
      water: (x, y) => { const c = 15 + 2.2 * Math.sin(y * .42 + .4); return x >= c - 1 && x < c + 1; },
      things: [["cookie", 8, 6, 1, 1], ["cookie", 21, 11, 1, 1], ["spoon", 22, 3, 4, 1], ["cookie", 4, 14, 1, 1]] },
    { id: "sandbox", name: "Sandbox", note: "Puddles and stones all over", unlock: 150, spill: "puddle", bridges: 2,
      water: (x, y) => ((x - 14.5) / 2.7) ** 2 + ((y - 8.5) / 1.8) ** 2 < 1 || ((x - 4) / 2.4) ** 2 + ((y - 13.5) / 1.9) ** 2 < 1 || ((x - 25) / 2.2) ** 2 + ((y - 4) / 2.3) ** 2 < 1,
      things: [["rock", 9, 11, 1, 1], ["rock", 20, 6, 1, 1], ["rock", 21, 13, 1, 1], ["rock", 6, 5, 1, 1], ["rock", 13, 2, 1, 1], ["rock", 15, 15, 1, 1], ["rock", 27, 12, 1, 1]] },
    { id: "bedtime", name: "Bedtime", note: "Lights out, headlights on, books everywhere", unlock: 400, night: true, water: () => false,
      things: [["book", 12, 6, 2, 3], ["book", 18, 9, 2, 3], ["book", 6, 10, 2, 3], ["book", 24, 4, 2, 3], ["crayon", 9, 2, 3, 1], ["crayon", 21, 15, 3, 1], ["block", 3, 4, 1, 1], ["block", 15, 14, 1, 1], ["block", 14, 1, 1, 1]] },
    { id: "picnic", name: "Picnic Blanket", note: "Two rivers of blueberry juice", unlock: 800, spill: "blueberry juice", bridges: 3,
      water: (x, y) => { const c = 11.2 + 1.2 * Math.sin(y * .55), d = 6.6 + 1.3 * Math.sin(x * .4); return (x >= c - 1 && x < c + .9) || (x > 11 && y >= d && y < d + 1.5); },
      things: [["cookie", 7, 9, 1, 1], ["rock", 20, 12, 1, 1], ["cookie", 23, 3, 1, 1], ["spoon", 3, 3, 4, 1], ["cookie", 17, 15, 1, 1]] }
  ];
  const COLORS = 6;

  // ---------- paths through a junction ----------
  const curves = new Map(), clashes = new Map();
  function measure(p) { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, c, len: c[c.length - 1] }; }
  function bez(a, b, c, d, n = 10) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; o.push([0, 1].map(j => k[0] * a[j] + k[1] * b[j] + k[2] * c[j] + k[3] * d[j])); } return o; }
  // a1: heading when driving in, a2: heading when driving out. Points are relative to the middle of the junction.
  function curve(a1, a2, ring) {
    const key = a1.toFixed(2) + "|" + a2.toFixed(2) + (ring ? "r" : ""); let v = curves.get(key); if (v) return v;
    const T = ring ? RTRIM : TRIM, u = [Math.cos(a1), Math.sin(a1)], w = [Math.cos(a2), Math.sin(a2)];
    const s = [-u[0] * T - u[1] * OFF, -u[1] * T + u[0] * OFF], e = [w[0] * T - w[1] * OFF, w[1] * T + w[0] * OFF];
    if (ring) {
      const t1 = Math.atan2(s[1], s[0]), t2 = Math.atan2(e[1], e[0]), d = mod(t1 - t2), m = Math.min(.3, d / 3), p = [s], n = Math.max(2, Math.ceil(d * 4));
      for (let i = 0; i <= n; i++) { const a = t1 - m - (d - 2 * m) * i / n; p.push([Math.cos(a) * RING, Math.sin(a) * RING]); }
      p.push(e); v = measure(p); v.t1 = t1; v.arc = d;
    } else { const k = Math.hypot(e[0] - s[0], e[1] - s[1]) * .42 + .03; v = measure(bez(s, [s[0] + u[0] * k, s[1] + u[1] * k], [e[0] - w[0] * k, e[1] - w[1] * k], e)); }
    v.key = key; curves.set(key, v); return v;
  }
  function clash(a, b) {
    const k = a.key < b.key ? a.key + "&" + b.key : b.key + "&" + a.key; let v = clashes.get(k);
    if (v === undefined) { v = a.p.some(p => b.p.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .17)); clashes.set(k, v); }
    return v;
  }
  function along(cv, d) {
    const { p, c } = cv; let i = 1; while (i < p.length - 1 && c[i] < d) i++;
    const a = p[i - 1], b = p[i], L = c[i] - c[i - 1] || 1, t = Math.max(0, Math.min(1, (d - c[i - 1]) / L));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
  }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  class Game {
    constructor(mapId, opt = {}) {
      this.map = MAPS.find(m => m.id === mapId) || MAPS[0]; this.chill = !!opt.chill; this.rand = rng(opt.seed ?? (Math.random() * 2 ** 32));
      this.t = 0; this.week = 0; this.score = 0; this.over = null; this.offer = null; this.events = [];
      this.occ = new Uint8Array(N); this.water = new Uint8Array(N); this.who = new Array(N).fill(null);
      for (let i = 0; i < N; i++) this.water[i] = this.map.water(X(i), Y(i)) ? 1 : 0;
      for (const [, x, y, w, h] of this.map.things) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.occ[I(x + i, y + j)] = 1;
      this.tiles = new Set(); this.links = new Map(); this.adj = Array.from({ length: N }, () => []); this.items = new Map(); this.nodes = new Map();
      this.houses = []; this.dests = []; this.cars = []; this.net = 0; this.fields = new Map();
      this.inv = { tape: 34, bridge: this.map.bridges || 0, light: 0, round: 0, track: 0 };
      this.colors = 1; this.nextHouse = 7; this.nextDest = WEEK * .8; this.nextCat = WEEK * 2.3; this.cat = null; this.assignT = 0; this.clock = 0;
      this.setRegion(); this.start();
    }
    get day() { return Math.floor((this.t % WEEK) / WEEK * 7); }
    setRegion() { const k = Math.min(7, this.week), v = Math.ceil(k * 4 / 7); this.region = { x0: 7 - k, x1: 22 + k, y0: 4 - v, y1: 13 + v }; }
    inRegion(i) { const r = this.region, x = X(i), y = Y(i); return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1; }

    // ---------- counting what is used ----------
    bridgesUsed() {
      const seen = new Set(); let n = 0;
      for (const i of this.tiles) if (this.water[i] && !seen.has(i)) { n++; const q = [i]; seen.add(i); while (q.length) for (const l of this.adj[q.pop()]) if (l.kind !== "track" && this.water[l.to] && !seen.has(l.to)) { seen.add(l.to); q.push(l.to); } }
      return n;
    }
    used(k) { if (k === "tape") return this.tiles.size; if (k === "bridge") return this.bridgesUsed(); if (k === "track") { let n = 0; for (const l of this.links.values()) if (l.kind === "track") n++; return n; } let n = 0; for (const v of this.items.values()) if (v.kind === k) n++; return n; }
    left(k) { return this.inv[k] - this.used(k); }

    // ---------- building roads ----------
    canRoad(i) { return this.inRegion(i) && (this.occ[i] === 0 || this.occ[i] === 3 || this.occ[i] === 4); }
    key(a, b) { return a < b ? a * N + b : b * N + a; }
    neighbors(a, b) { return Math.max(Math.abs(X(a) - X(b)), Math.abs(Y(a) - Y(b))) === 1; }
    addRoad(a, b) {
      const no = why => ({ ok: false, why });
      if (a === b || !this.neighbors(a, b) || !this.canRoad(a) || !this.canRoad(b)) return no("blocked");
      if (this.links.has(this.key(a, b))) return { ok: true, old: true };
      if (this.occ[a] >= 3 && this.occ[b] >= 3 && this.occ[a] === this.occ[b]) return no("blocked");
      if (X(a) !== X(b) && Y(a) !== Y(b)) { const c = I(X(a), Y(b)), d = I(X(b), Y(a)); if (this.links.has(this.key(c, d))) return no("cross"); if (this.occ[c] === 2 || this.occ[d] === 2 || (this.occ[c] === 4 && this.occ[a] !== 4 && this.occ[b] !== 4 && this.occ[d] === 4)) return no("blocked"); }
      for (const c of [a, b]) if (this.water[c] && this.adj[c].length >= 2) return no("bridge2");
      const fresh = [a, b].filter(c => !this.occ[c] && !this.tiles.has(c));
      if (fresh.length > this.left("tape")) return no("tape");
      for (const c of fresh) this.tiles.add(c);
      for (const c of [a, b]) if (this.occ[c] === 3) for (const l of [...this.adj[c]]) this.cut(l.link);
      this.connect(a, b, "road");
      if ((this.water[a] || this.water[b]) && this.bridgesUsed() > this.inv.bridge) { this.cut(this.links.get(this.key(a, b))); for (const c of fresh) this.tiles.delete(c); this.changed(); return no("bridge"); }
      this.changed(); return { ok: true, fresh: fresh.length };
    }
    addTrack(a, b) {
      const no = why => ({ ok: false, why });
      if (a === b) return no("blocked");
      for (const c of [a, b]) if (!this.inRegion(c) || this.occ[c] || this.water[c]) return no("blocked");
      if (Math.hypot(X(a) - X(b), Y(a) - Y(b)) < 2.9) return no("short");
      if (this.links.has(this.key(a, b))) return no("blocked");
      if (this.left("track") < 1) return no("track");
      const fresh = [a, b].filter(c => !this.tiles.has(c)); if (fresh.length > this.left("tape")) return no("tape");
      for (const c of fresh) this.tiles.add(c);
      this.connect(a, b, "track"); this.changed(); return { ok: true };
    }
    removeTrack(cell) { const l = this.adj[cell].find(l => l.kind === "track"); if (!l) return false; this.cut(l.link); this.changed(); return true; }
    canItem(i) { return this.tiles.has(i) && this.adj[i].length >= 3; }
    setItem(i, kind) {
      const cur = this.items.get(i);
      if (cur && cur.kind === kind) { this.items.delete(i); this.relay(i); this.changed(); return { ok: true, gone: true }; }
      if (!this.canItem(i)) return { ok: false, why: "junction" };
      if (this.left(kind) < 1) return { ok: false, why: kind };
      this.items.set(i, { kind, phase: 0, t: 0 }); this.relay(i); this.changed(); return { ok: true };
    }
    erase(i) {
      if (!this.tiles.has(i) && !this.adj[i].length) return false;
      for (const l of [...this.adj[i]]) this.cut(l.link);
      this.tiles.delete(i); this.items.delete(i); this.changed(); return true;
    }
    connect(a, b, kind) {
      const link = { a, b, kind, key: this.key(a, b) }; link.ab = { from: a, to: b, link, cars: [], kind }; link.ba = { from: b, to: a, link, cars: [], kind };
      this.links.set(link.key, link); this.adj[a].push(link.ab); this.adj[b].push(link.ba); this.shape(link); return link;
    }
    shape(link) {
      const tr = i => this.items.get(i)?.kind === "round" ? RTRIM : TRIM;
      for (const l of [link.ab, link.ba]) {
        const dx = X(l.to) - X(l.from), dy = Y(l.to) - Y(l.from), L = Math.hypot(dx, dy); l.ang = Math.atan2(dy, dx); l.ux = dx / L; l.uy = dy / L; l.full = L; l.trim = tr(l.from);
        l.len = L - tr(l.from) - tr(l.to); l.x = X(l.from) + .5 + l.ux * l.trim - l.uy * OFF; l.y = Y(l.from) + .5 + l.uy * l.trim + l.ux * OFF;
        for (const c of l.cars) c.pos = Math.min(c.pos, Math.max(0, l.len - NOSE));
      }
    }
    relay(i) { for (const l of this.adj[i]) this.shape(l.link); for (const c of [...this.node(i).claims]) if (c.tr) { if (c.tr.to) this.endTransit(c, 0); } else { c.claim = null; this.unclaim(i, c); } }
    cut(link) {
      this.links.delete(link.key);
      for (const e of [link.a, link.b]) this.adj[e] = this.adj[e].filter(l => l.link !== link);
      for (const c of [...this.cars]) if (c.lane?.link === link || c.tr?.to?.link === link || c.claim?.to?.link === link) this.pickUp(c);
      for (const e of [link.a, link.b]) if (this.items.has(e) && this.adj[e].length < 3) { this.items.delete(e); this.relay(e); }
    }
    changed() {
      this.net++; this.fields.clear();
      for (const c of [...this.cars]) { if (c.st !== "drive") continue; const at = c.lane ? c.lane.to : c.tr.to ? c.tr.to.to : null; if (at !== null && this.dist(c.goal, at) === Infinity) this.pickUp(c); }
    }
    // Road gone under a car: a hand picks the toy up and puts it back home.
    pickUp(c) {
      const p = this.carPos(c); this.events.push({ type: "pickup", x: p[0], y: p[1], color: c.color }); this.release(c);
      if (c.dest) { if (!c.full) c.dest.coming--; if (c.slot >= 0) c.dest.slots[c.slot] = null; } c.dest = null; c.slot = -1; c.full = false; c.st = "home"; c.wait = 3;
    }
    release(c) { if (c.lane) { const k = c.lane.cars.indexOf(c); if (k >= 0) c.lane.cars.splice(k, 1); } if (c.at !== null) this.unclaim(c.at, c); c.lane = null; c.tr = null; c.claim = null; c.v = 0; c.asked = 0; }
    node(i) { let n = this.nodes.get(i); if (!n) this.nodes.set(i, n = { claims: [], asks: [] }); return n; }
    unclaim(i, c) { const n = this.node(i), k = n.claims.indexOf(c); if (k >= 0) n.claims.splice(k, 1); const j = n.asks.indexOf(c); if (j >= 0) n.asks.splice(j, 1); c.at = null; }

    // ---------- finding the way ----------
    cost(l) { const b = l.to, d = this.adj[b].length; return l.full / (l.kind === "track" ? 2.2 : 1) + (d >= 3 ? (this.items.has(b) ? .2 : .6) : 0); }
    field(goal) {
      let f = this.fields.get(goal); if (f) return f; f = new Float64Array(N).fill(Infinity); f[goal] = 0; const heap = [[0, goal]];
      const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
      const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
      while (heap.length) { const [d, b] = pop(); if (d > f[b]) continue; if (this.occ[b] >= 3 && b !== goal) continue; for (const l of this.adj[b]) { const back = l === l.link.ab ? l.link.ba : l.link.ab, nd = d + this.cost(back); if (nd < f[l.to]) { f[l.to] = nd; push([nd, l.to]); } } }
      this.fields.set(goal, f); return f;
    }
    dist(goal, i) { return this.field(goal)[i]; }
    next(goal, i) { const f = this.field(goal); let best = null, bd = Infinity; for (const l of this.adj[i]) { if (this.occ[l.to] >= 3 && l.to !== goal) continue; const d = this.cost(l) + f[l.to]; if (d < bd) { bd = d; best = l; } } return best; }

    // ---------- buildings ----------
    free(i) { return this.inRegion(i) && !this.occ[i] && !this.water[i] && !this.tiles.has(i); }
    open(i) { let n = 0; for (const [dx, dy] of DIRS) { const x = X(i) + dx, y = Y(i) + dy; if (inside(x, y) && this.inRegion(I(x, y)) && !this.occ[I(x, y)] && !this.water[I(x, y)]) n++; } return n; }
    reach(from, wet) { const s = new Set([from]), q = [from]; while (q.length) { const c = q.pop(); for (const [dx, dy] of DIRS) { const x = X(c) + dx, y = Y(c) + dy, i = I(x, y); if (!inside(x, y) || s.has(i) || !this.inRegion(i) || this.occ[i] || (!wet && this.water[i] && !this.tiles.has(i))) continue; s.add(i); q.push(i); } } return s; }
    addHouse(i, color) {
      const h = { cell: i, color, born: this.t, wait: 0, x: X(i), y: Y(i) }; this.occ[i] = 3; this.who[i] = h; this.houses.push(h);
      for (let k = 0; k < 2; k++) this.cars.push({ id: this.cars.length, home: h, color, st: "home", wait: 0, lane: null, tr: null, claim: null, at: null, pos: 0, v: 0, goal: i, dest: null, slot: -1, full: false, asked: 0 });
      this.events.push({ type: "house", x: h.x + .5, y: h.y + .5, color }); return h;
    }
    addDest(x, y, w, gx, color) {
      const d = { x, y, w, gate: I(gx, y + 1), color, pins: 0, coming: 0, over: 0, cap: w === 2 ? 6 : 9, born: this.t, wait: 5, slots: new Array(w === 2 ? 4 : 6).fill(null), bump: 0 };
      for (let i = 0; i < w; i++) { this.occ[I(x + i, y)] = 2; this.occ[I(x + i, y + 1)] = 2; this.who[I(x + i, y)] = this.who[I(x + i, y + 1)] = d; }
      this.occ[d.gate] = 4; this.dests.push(d); this.events.push({ type: "dest", x: x + w / 2, y: y + 1, color }); return d;
    }
    destFits(x, y, w, gx) {
      const r = this.region; if (x < r.x0 || x + w - 1 > r.x1 || y < r.y0 + 1 || y + 2 > r.y1) return false;
      for (let j = 0; j < 2; j++) for (let i = 0; i < w; i++) if (!this.free(I(x + i, y + j))) return false;
      for (let j = -1; j <= 2; j++) for (let i = -1; i <= w; i++) { if (!inside(x + i, y + j)) continue; const o = this.occ[I(x + i, y + j)]; if (o >= 2) return false; }
      for (const i of [-1, 0, 1]) { const c = I(gx + i, y + 2); if (gx + i < r.x0 || gx + i > r.x1 || this.occ[c] || this.water[c]) return false; }
      return true;
    }
    pick(n, make, rate) { let best = null, bs = -Infinity; for (let k = 0; k < n; k++) { const c = make(); if (!c) continue; const s = rate(c); if (s > bs) { bs = s; best = c; } } return best; }
    ri(a, b) { return a + Math.floor(this.rand() * (b - a + 1)); }
    // No bridges left? Then new buildings only appear where their own color can already get to by land or bridge.
    dry(from) { if (!this.map.bridges || !from.length || this.left("bridge") > 0) return null; const all = new Set(); for (const i of from) for (const j of this.reach(i)) all.add(j); return all; }
    spawnDest(color) {
      const dry = this.dry(this.houses.filter(h => h.color === color).map(h => h.cell)), r = this.region, big = this.week >= 3 && this.rand() < .45, near = (a, b, c, d) => Math.hypot(a - c, b - d);
      const c = this.pick(90, () => { const w = big ? 3 : 2, x = this.ri(r.x0, r.x1), y = this.ri(r.y0, r.y1), gx = x + this.ri(0, w - 1); return this.destFits(x, y, w, gx) && (!dry || dry.has(I(gx, y + 2))) ? { x, y, w, gx } : null; }, c => {
        let s = this.rand() * 2; for (const d of this.dests) { const q = near(c.x, c.y, d.x, d.y); s -= q < 5 ? (5 - q) * 1.2 : 0; }
        let own = Infinity; for (const h of this.houses) { const q = near(c.x, c.y, h.x, h.y); if (h.color === color) { own = Math.min(own, q); s -= q < 4 ? (4 - q) * 2 : 0; } else s -= q < 2.5 ? 1 : 0; } return own < Infinity ? s - Math.max(0, own - 7) * .8 : s; });
      return c && this.addDest(c.x, c.y, c.w, c.gx, color);
    }
    spawnHouse(color) {
      const r = this.region, same = this.houses.filter(h => h.color === color), ds = this.dests.filter(d => d.color === color), dry = this.dry(ds.map(d => d.gate));
      const c = this.pick(70, () => {
        const i = I(this.ri(r.x0, r.x1), this.ri(r.y0, r.y1)); if (!this.free(i) || this.open(i) < 3 || (dry && !dry.has(i))) return null;
        for (const d of this.dests) if (X(i) >= d.x - 1 && X(i) <= d.x + d.w && Y(i) >= d.y - 1 && Y(i) <= d.y + 2) return null;
        for (const h of this.houses) if (this.neighbors(i, h.cell) && this.open(h.cell) < 3) return null; return i;
      }, i => {
        let s = this.rand() * 2.5; const x = X(i), y = Y(i);
        if (same.length) { const q = Math.min(...same.map(h => Math.hypot(h.x - x, h.y - y))); s -= Math.max(0, q - 2.5) * .55; }
        if (ds.length) { const q = Math.min(...ds.map(d => Math.hypot(X(d.gate) - x, Y(d.gate) - y))); s -= q < 4 ? (4 - q) * 1.6 : q > 9 ? (q - 9) * .5 : 0; }
        for (const [dx, dy] of DIRS) if (inside(x + dx, y + dy) && this.tiles.has(I(x + dx, y + dy))) s -= .25; return s; });
      return c === null ? null : this.addHouse(c, color);
    }
    start() {
      for (let k = 0; k < 300; k++) {
        const x = this.ri(9, 19), y = this.ri(5, 10), gx = x + this.ri(0, 1); if (!this.destFits(x, y, 2, gx)) continue;
        const gate = I(gx, y + 1), land = this.reach(I(gx, y + 2)), spots = [...land].filter(i => { const q = Math.hypot(X(i) - gx, Y(i) - y - 1); return q >= 3.6 && q < 6.5 && this.free(i) && this.open(i) >= 5 && !(X(i) >= x - 1 && X(i) <= x + 2 && Y(i) >= y - 1 && Y(i) <= y + 2); });
        if (!spots.length) continue; const a = spots[this.ri(0, spots.length - 1)], b = spots.find(i => { const q = Math.hypot(X(i) - X(a), Y(i) - Y(a)); return q >= 1.4 && q < 2.9; }); if (b === undefined) continue;
        this.addDest(x, y, 2, gx, 0); this.addHouse(a, 0); this.addHouse(b, 0); return void gate;
      }
      throw new Error("no start on " + this.map.id);
    }
    // A brand new shop across the spill waits patiently while there is no bridge to get there.
    stranded(d) { return !!this.map.bridges && !d.served && this.left("bridge") < 1 && !this.houses.some(h => h.color === d.color && this.dist(d.gate, h.cell) < Infinity); }
    rate(d) { const w = this.t / WEEK, age = (this.t - d.born) / WEEK; return Math.max(d.w === 2 ? 3.4 : 2.5, (d.w === 2 ? 11.5 : 8.5) - age * .75 - w * .5) * .94 ** Math.max(0, w - 9); }
    director(dt) {
      if ((this.nextDest -= dt) <= 0) {
        const fresh = this.colors < COLORS && (this.colors < 2 || this.dests.length >= this.colors * 1.35);
        let color = this.colors; if (!fresh) { const n = c => this.dests.filter(d => d.color === c).length + this.rand() * .9; color = [...Array(this.colors).keys()].sort((a, b) => n(a) - n(b))[0]; }
        if (this.spawnDest(color)) { if (fresh) { this.colors++; this.spawnHouse(color); this.nextHouse = Math.min(this.nextHouse, 3); } this.nextDest = WEEK * (.8 - Math.min(.25, this.week * .025)) * (.9 + this.rand() * .2); } else this.nextDest = 4;
      }
      if ((this.nextHouse -= dt) <= 0) {
        let worst = 0, who = -1; for (let c = 0; c < this.colors; c++) { const have = this.houses.filter(h => h.color === c).length; let need = 0; for (const d of this.dests) if (d.color === c) need += 17 / this.rate(d) + .8; const q = need / (have + .001); if (q > worst) { worst = q; who = c; } }
        if (who >= 0 && worst > .75) this.spawnHouse(who); this.nextHouse = (worst > 1.15 ? 4.5 : 8) * (.8 + this.rand() * .4);
      }
    }

    // ---------- weekly choice ----------
    makeOffer() {
      const pool = [{ tape: 34 }, { tape: 18, light: 2 }, { tape: 18, round: 1 }, { tape: 16, track: 1 }]; if (this.map.bridges) pool.push({ tape: 20, bridge: 1 });
      if (this.map.bridges && (this.week % 2 === 1 || this.left("bridge") < 1)) { const b = pool.pop(); return [b, pool[this.ri(0, pool.length - 1)]]; }
      const a = pool.splice(this.ri(0, pool.length - 1), 1)[0], b = pool.splice(this.ri(0, pool.length - 1), 1)[0]; return [a, b];
    }
    choose(k) { if (!this.offer) return; const o = this.offer[k]; for (const i in o) this.inv[i] += o[i]; this.offer = null; }

    // ---------- the cat ----------
    catStep(dt) {
      if (!this.cat) {
        if ((this.nextCat -= dt) > 0) return; const spots = [...this.tiles].filter(i => !this.water[i] && this.adj[i].length >= 2 && !this.items.has(i)); if (spots.length < 6) { this.nextCat = 10; return; }
        const busy = spots.filter(i => this.node(i).claims.length), s = busy.length ? busy : spots; this.cat = { cell: s[this.ri(0, s.length - 1)], st: "in", t: 0, side: this.rand() < .5 ? -1 : 1 }; this.events.push({ type: "cat" }); return;
      }
      const c = this.cat; c.t += dt;
      if (c.st === "in" && c.t > 3) { c.st = "nap"; c.t = 0; } else if (c.st === "nap" && (c.t > 18 || !this.tiles.has(c.cell))) { c.st = "out"; c.t = 0; } else if (c.st === "out" && c.t > 2.5) { this.cat = null; this.nextCat = WEEK * (.75 + this.rand() * .6); }
    }
    shoo() { if (!this.cat || this.cat.st === "out") return false; if (this.cat.st === "in") this.cat.from = Math.min(1, this.cat.t / 3); this.cat.st = "out"; this.cat.t = 0; this.events.push({ type: "shoo" }); return true; }

    // ---------- traffic ----------
    slotPos(d, s) { const n = d.slots.length; return [d.x + d.w * (s + .5) / n, d.y + 1.36]; }
    carPos(c) {
      if (c.lane) { const l = c.lane; return [l.x + l.ux * c.pos, l.y + l.uy * c.pos, l.ang]; }
      if (c.tr) { const p = along(c.tr.cv, c.pos); return [X(c.at) + .5 + p[0], Y(c.at) + .5 + p[1], p[2]]; }
      if (c.slot >= 0 && c.dest) { const p = this.slotPos(c.dest, c.slot); return [p[0], p[1], -Math.PI / 2]; }
      return [c.home.x + .5, c.home.y + .5, 0];
    }
    phases(i) { const out = []; for (const l of this.adj[i]) { const g = out.find(p => p.length === 1 && Math.abs(mod(l.ang - p[0].ang) - Math.PI) < .9); if (g) g.push(l); else out.push([l]); } return out; }
    green(i, from) { const it = this.items.get(i), p = this.phases(i); return p[it.phase % p.length].some(l => l.to === from); }
    lights(dt) {
      for (const [i, it] of this.items) { if (it.kind !== "light") continue; it.t += dt; const p = this.phases(i), want = k => p[k % p.length].some(l => { const back = l === l.link.ab ? l.link.ba : l.link.ab; return back.cars.length; });
        if (it.t > 3.6 || (it.t > .9 && !want(it.phase))) for (let k = 1; k < p.length; k++) if (want(it.phase + k)) { it.phase = (it.phase + k) % p.length; it.t = 0; break; } }
    }
    room(l, node, me) {
      let k = 0; for (const c of node.claims) if (c !== me && (c.tr ? c.tr.to : c.claim.to) === l) k++;
      const last = l.cars[l.cars.length - 1]; return !last && !k || (last ? last.pos : l.len) >= GAP * (k + 1) - .02;
    }
    ask(c, dt) { // front car of a lane, close to the junction: may it drive on?
      const l = c.lane, i = l.to, n = this.node(i); c.asked += dt; if (!n.asks.includes(c)) n.asks.push(c);
      if (this.cat && this.cat.st === "nap" && this.cat.cell === i) { c.asked = 0; return; }
      if (c.asked > 24) return this.pickUp(c); // hopelessly jammed: a hand lifts the car out
      if (i === c.goal) {
        if (c.dest && !c.full) { const s = c.dest.slots.indexOf(null); if (s < 0) return; c.dest.slots[s] = c; c.slot = s; const p = this.slotPos(c.dest, s), e = [p[0] - X(i) - .5, p[1] - Y(i) - .5], a = [-l.ux * TRIM - l.uy * OFF, -l.uy * TRIM + l.ux * OFF]; return this.grant(c, i, null, measure(bez(a, [a[0] + l.ux * .25, a[1] + l.uy * .25], [e[0], e[1] + .22], e))); }
        const a = [-l.ux * TRIM - l.uy * OFF, -l.uy * TRIM + l.ux * OFF]; return this.grant(c, i, null, measure([a, [0, 0]]));
      }
      const to = this.next(c.goal, i); if (!to) return this.pickUp(c);
      const it = this.items.get(i), ring = it?.kind === "round", cv = curve(l.ang, to.ang, ring);
      if (this.adj[i].length > 2 || to.link === l.link) {
        if (!this.room(to, n, c)) { c.stuck = true; return; } c.stuck = false;
        if (ring) for (const o of n.claims) {
          let th, rest; if (o.tr?.cv.arc) { const p = along(o.tr.cv, o.pos); th = Math.atan2(p[1], p[0]); rest = o.tr.cv.arc * (1 - o.pos / o.tr.cv.len); } else if (o.claim?.cv.arc) { th = o.claim.cv.t1; rest = o.claim.cv.arc; } else continue;
          const till = mod(th - cv.t1), past = mod(cv.t1 - th); if ((till < 1.7 && rest > till - .5) || past < 1.0) return;
        } else {
          if (it && !this.green(i, l.from)) return;
          for (const o of n.claims) { const q = o.tr || o.claim; if (q.from !== l && clash(cv, q.cv)) return; }
          if (!it && c.asked < 15) for (const o of n.asks) if (o !== c && !o.stuck && o.asked > c.asked && o.want && clash(cv, o.want)) return;
        }
      }
      this.grant(c, i, to, cv);
    }
    grant(c, i, to, cv) { const n = this.node(i), k = n.asks.indexOf(c); if (k >= 0) n.asks.splice(k, 1); c.claim = { from: c.lane, to, cv }; c.at = i; n.claims.push(c); c.asked = 0; c.want = null; c.stuck = false; }
    go(c, limit, vmax, dt) { const gap = limit - c.pos, want = gap <= 0 ? 0 : Math.min(vmax, Math.sqrt(2 * ACC * gap)); c.v = want < c.v ? want : Math.min(want, c.v + ACC * dt); c.pos = Math.max(c.pos, Math.min(limit, c.pos + c.v * dt)); }
    leave(c, i, cv) { // drive out of a house or a shop
      const to = this.next(c.goal, i); if (!to) return false; const n = this.node(i); if (!this.room(to, n, c)) return false;
      c.st = "drive"; c.at = i; c.pos = 0; c.v = 0; c.tr = { from: null, to, cv: cv(to) }; n.claims.push(c); return true;
    }
    endTransit(c, pos) {
      const to = c.tr.to, i = c.at; this.unclaim(i, c); c.tr = null; c.claim = null;
      if (to) { c.lane = to; c.pos = Math.max(0, Math.min(pos, to.len)); to.cars.push(c); return; }
      c.v = 0; c.pos = 0;
      if (c.full || !c.dest) { c.st = "home"; c.full = false; c.dest = null; c.slot = -1; c.wait = .5; } else { c.st = "lot"; c.wait = .9; }
    }
    traffic(dt) {
      for (const link of this.links.values()) for (const l of [link.ab, link.ba]) {
        const fast = l.kind === "track" ? V * 2.2 : V;
        for (let k = 0; k < l.cars.length; k++) {
          const c = l.cars[k]; let lim = Infinity;
          if (k === 0) {
            const plain = this.adj[l.to].length > 2 && !this.items.has(l.to), ring = this.items.get(l.to)?.kind === "round";
            if (!c.claim && l.len - c.pos < (ring ? .22 : l.kind === "track" ? .7 : .34)) { if (plain && !c.want) { const to = l.to === c.goal ? null : this.next(c.goal, l.to); c.want = to ? curve(l.ang, to.ang) : null; } this.ask(c, dt); if (c.lane !== l) { k--; continue; } }
            if (!c.claim) lim = Math.max(0, l.len - NOSE);
            for (const o of this.node(l.to).claims) if (o !== c && o.tr && o.tr.from === l) lim = Math.min(lim, l.len + o.pos - GAP);
          } else lim = l.cars[k - 1].pos - GAP;
          this.go(c, lim, fast, dt);
          if (c.claim && c.pos >= l.len) { l.cars.shift(); c.tr = c.claim; c.claim = null; c.lane = null; c.pos -= l.len; k--; }
        }
      }
      for (const c of this.cars) {
        if (c.st === "drive" && c.tr) {
          const { to, from, cv } = c.tr, n = this.node(c.at); let lim = Infinity;
          if (to) { const last = to.cars[to.cars.length - 1]; if (last) lim = cv.len + last.pos - GAP; }
          for (const o of n.claims) { if (o === c || !o.tr) continue; if (to && o.tr.to === to) { const mine = cv.len - c.pos, his = o.tr.cv.len - o.pos; if (his < mine || (his === mine && o.id < c.id)) lim = Math.min(lim, cv.len - his - GAP); } else if (from && o.tr.from === from && o.pos > c.pos) lim = Math.min(lim, o.pos - GAP * .8); }
          const plain = this.adj[c.at].length > 2 && !this.items.has(c.at) && !this.occ[c.at];
          this.go(c, lim, V * (this.occ[c.at] ? .7 : plain ? .6 : .9), dt); if (c.pos >= cv.len) this.endTransit(c, c.pos - cv.len);
        } else if (c.st === "lot" && (c.wait -= dt) <= 0) {
          const d = c.dest; if (!c.full) { c.full = true; d.pins = Math.max(0, d.pins - 1); d.coming--; d.bump = 1; d.served = true; this.score++; this.events.push({ type: "score", x: X(d.gate) + .5, y: d.y + 1, color: c.color }); c.goal = c.home.cell; }
          const i = d.gate, slot = c.slot; if (this.dist(c.goal, i) === Infinity) { if (c.wait < -4) { const p = this.carPos(c); this.events.push({ type: "pickup", x: p[0], y: p[1], color: c.color }); d.slots[slot] = null; c.st = "home"; c.slot = -1; c.dest = null; c.full = false; c.wait = 2; } continue; }
          if (this.node(i).claims.some(o => o.tr && !o.tr.from && o.pos < .3)) continue;
          if (this.leave(c, i, to => { const p = this.slotPos(d, slot), s = [p[0] - X(i) - .5, p[1] - Y(i) - .5], e = [to.ux * TRIM - to.uy * OFF, to.uy * TRIM + to.ux * OFF]; return measure(bez(s, [s[0], s[1] + .22], [e[0] - to.ux * .25, e[1] - to.uy * .25], e)); })) { d.slots[slot] = null; c.slot = -1; }
        } else if (c.st === "home" && c.wait > 0) c.wait -= dt;
      }
    }
    assign() {
      for (const d of [...this.dests].sort((a, b) => (b.pins - b.coming) - (a.pins - a.coming))) {
        if (d.pins <= d.coming) continue; const f = this.field(d.gate); let best = null, bd = Infinity;
        for (const c of this.cars) if (c.st === "home" && c.wait <= 0 && c.color === d.color && c.home.wait <= 0 && f[c.home.cell] < bd) { bd = f[c.home.cell]; best = c; }
        if (!best) continue; best.goal = d.gate; best.dest = d; best.full = false;
        if (this.leave(best, best.home.cell, to => measure([[0, 0], [to.ux * TRIM - to.uy * OFF, to.uy * TRIM + to.ux * OFF]]))) { d.coming++; best.home.wait = .7; } else best.dest = null;
      }
    }
    step(dt) {
      if (this.over || this.offer) return; this.t += dt;
      if (this.t >= (this.week + 1) * WEEK) { this.week++; this.setRegion(); this.offer = this.makeOffer(); this.events.push({ type: "week" }); return; }
      this.director(dt); this.catStep(dt);
      for (const h of this.houses) if (h.wait > 0) h.wait -= dt;
      for (const d of this.dests) {
        d.bump = Math.max(0, d.bump - dt * 3);
        if ((d.wait -= dt) <= 0) { d.wait = this.rate(d) * (.75 + this.rand() * .5); if (d.pins < (this.stranded(d) ? d.cap : d.cap + 5)) { d.pins++; this.events.push({ type: "pin", x: d.x + d.w / 2, y: d.y, color: d.color }); } }
        const was = d.over; if (d.pins > d.cap) { d.over += dt / 42; if (!was) this.events.push({ type: "warn", d }); } else d.over = Math.max(0, d.over - dt / 14);
        if (d.over >= 1) { if (this.chill) d.over = 1; else { this.over = d; this.events.push({ type: "over" }); return; } }
      }
      this.lights(dt); if ((this.assignT -= dt) <= 0) { this.assignT = .15; this.assign(); } this.traffic(dt);
    }
  }
  return { Game, MAPS, W, H, N, WEEK, X, Y, I, DIRS, COLORS };
})();
if (typeof module !== "undefined") module.exports = Sim;

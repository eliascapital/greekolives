// Gravity Flip: the rules. No drawing in here, so levels can be tested in Node.
"use strict";
const T = 32, HALF = 11, RUN = 4.6, GRAV = .7, MAXF = 12;
// Gravity directions: 0 down, 1 left, 2 up, 3 right
const DIR = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const dirOf = (x, y) => x ? (x > 0 ? 3 : 1) : (y > 0 ? 0 : 2);
const WALL = 1, JELLY = 2, CRUMBLE = 3, DOOR = 4;

class Level {
  constructor(w, h) { this.w = w; this.h = h; this.g = new Uint8Array(w * h); this.spikes = []; this.pats = []; this.jets = []; this.guns = []; this.arrows = []; this.orbs = []; this.keys = []; this.treats = []; this.marks = []; this.b(0, 0, w, 1).b(0, h - 1, w, 1).b(0, 0, 1, h).b(w - 1, 0, 1, h); }
  fill(x, y, w, h, v) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.g[j * this.w + i] = v; return this; }
  at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? WALL : this.g[y * this.w + x]; }
  b(x, y, w, h) { return this.fill(x, y, w, h, WALL); }          // solid block
  e(x, y, w, h) { return this.fill(x, y, w, h, 0); }             // cut a hole
  j(x, y, w, h) { return this.fill(x, y, w, h, JELLY); }         // bouncy
  c(x, y, w, h) { return this.fill(x, y, w, h, CRUMBLE); }       // falls apart
  D(x, y, w, h) { return this.fill(x, y, w, h, DOOR); }          // opens with all bells
  sp(x, y, n, d) { const v = d % 2 === 0; for (let i = 0; i < n; i++) this.spikes.push({ x: v ? x + i : x, y: v ? y : y + i, d }); return this; }
  su(x, y, n) { return this.sp(x, y, n, 2); } sd(x, y, n) { return this.sp(x, y, n, 0); }   // spikes pointing up / down (row of n)
  sl(x, y, n) { return this.sp(x, y, n, 1); } sr(x, y, n) { return this.sp(x, y, n, 3); }   // pointing left / right (column of n)
  pat(x, y, x2, y2, sp = 2, ph = 0) { this.pats.push({ x, y, x2, y2, sp, ph }); return this; } // rolling thing between two cells
  jet(x, y, d, ph = 0, on = 60, off = 80) { this.jets.push({ x, y, d, ph, on, off }); return this; }
  gun(x, y, d, ph = 0, per = 100, sp = 4) { this.guns.push({ x, y, d, ph, per, sp }); return this; }
  a(x, y, w, h, d) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.arrows.push({ x: i, y: j, d }); return this; }
  o(x, y) { this.orbs.push({ x, y }); return this; }
  k(x, y) { this.keys.push({ x, y }); return this; }
  t(...p) { for (let i = 0; i < p.length; i += 2) this.treats.push({ x: p[i], y: p[i + 1] }); return this; }
  m(x, y, g = 0, rx = 1.4, ry = 1.4, f = 1) { this.marks.push({ x, y, g, rx, ry, f }); return this; } // checkpoint
  S(x, y, g = 0) { this.start = { x, y, g }; return this; }
  X(x, y, g = 0) { this.exit = { x, y, g }; return this; }
  // How far things fly before they hit something solid
  ray(o) { let n = 0, [dx, dy] = DIR[o.d]; while (n < 60 && !this.at(o.x + dx * n, o.y + dy * n)) n++; return n; }
  done() { for (const o of [...this.jets, ...this.guns]) o.len = this.ray(o); this.arrowAt = new Map(this.arrows.map(a => [a.y * this.w + a.x, a.d])); this.spikeRows = new Map(); for (const s of this.spikes) { const k = s.y * this.w + s.x; if (!this.spikeRows.has(k)) this.spikeRows.set(k, []); this.spikeRows.get(k).push(s); } return this; }
}
// Where moving things are at time t (always the same for the same t, so runs are fair and testable)
function patPos(p, t) { const L = Math.hypot(p.x2 - p.x, p.y2 - p.y) * T || 1, u = ((t * p.sp + p.ph * T) % (2 * L) + 2 * L) % (2 * L), f = (u < L ? u : 2 * L - u) / L; return [(p.x + (p.x2 - p.x) * f + .5) * T, (p.y + (p.y2 - p.y) * f + .5) * T]; }
function jetState(j, t) { const c = j.on + j.off, u = (((t + j.ph) % c) + c) % c; return u < j.on ? 2 : u > c - 28 ? 1 : 0; } // 2 on, 1 about to start
function gunShots(g, t) { const out = [], L = g.len * T, u = (((t + g.ph) % g.per) + g.per) % g.per; for (let d = u * g.sp; d < L; d += g.per * g.sp) out.push(d); return out; }

class Game {
  constructor(L, cp) {
    this.L = L; this.t = 0; this.treats = 0; this.keys = 0; this.orbs = {}; this.crumb = {}; this.state = "play"; this.ev = [];
    const s = cp || L.start; this.x = (s.x + .5) * T; this.y = (s.y + .5) * T; this.g = s.g || 0; this.vx = this.vy = 0; this.ground = 0; this.can = false; this.buf = 0; this.face = s.f || 1; this.maxP = 0; this.flips = 0;
    if (L.path) { this.ps = L.project(this.x, this.y, 0, 1e9); this.bs = this.ps - 9.5 * T; this.bt = 0; this.shots = []; }
  }
  clone() { const c = Object.create(Game.prototype); Object.assign(c, this); c.orbs = { ...this.orbs }; c.crumb = { ...this.crumb }; if (this.shots) c.shots = this.shots.map(s => ({ ...s })); c.ev = []; return c; }
  solid(cx, cy) { const v = this.L.at(cx, cy); if (v === CRUMBLE) { const b = this.crumb[cy * this.L.w + cx]; return !(b && this.t > b + 24 && this.t < b + 150); } if (v === DOOR) return this.keys !== (1 << this.L.keys.length) - 1; return v > 0; }
  hits(x, y) { const a = Math.floor((x - HALF) / T), b = Math.floor((x + HALF - .001) / T), c = Math.floor((y - HALF) / T), d = Math.floor((y + HALF - .001) / T); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (this.solid(i, j)) return true; return false; }
  // Move along one axis and stop at walls. Returns true if something was hit.
  slide(ax, v) {
    if (!v) return false; const s = Math.sign(v), nx = ax ? this.x : this.x + v, ny = ax ? this.y + v : this.y;
    if (!this.hits(nx, ny)) { this.x = nx; this.y = ny; return false; }
    const p = ax ? this.y : this.x, edge = s > 0 ? Math.floor((p + v + HALF - .001) / T) * T - HALF : (Math.floor((p + v - HALF) / T) + 1) * T + HALF; if ((edge - p) * s >= 0) { if (ax) this.y = edge; else this.x = edge; } return true;
  }
  touch(d) { const [dx, dy] = DIR[d]; return this.hits(this.x + dx * 2.5, this.y + dy * 2.5); }
  under(kind) { // the special blocks the cat stands on
    const [dx, dy] = DIR[this.g], out = []; for (const s of [-HALF + 1, HALF - 1]) { const cx = Math.floor((this.x + dx * (HALF + 3) + (dx ? 0 : s)) / T), cy = Math.floor((this.y + dy * (HALF + 3) + (dy ? 0 : s)) / T); if (this.L.at(cx, cy) === kind && this.solid(cx, cy)) out.push(cy * this.L.w + cx); } return out;
  }
  step(mx, my, flip) {
    this.ev.length = 0; if (this.state !== "play") return; this.t++;
    const vert = this.g % 2 === 0, along = vert ? mx : my; if (along) this.face = along;
    if (flip) this.buf = 7; else if (this.buf) this.buf--;
    // Run
    let v = vert ? this.vx : this.vy; const goal = along * RUN, acc = this.ground ? 1.15 : .75; v += Math.max(-acc, Math.min(acc, goal - v));
    // Flip: push against a wall to stand on it, otherwise go to the opposite side
    if (this.buf) {
      const side = along ? (vert ? dirOf(along, 0) : dirOf(0, along)) : -1, grab = side >= 0 && this.touch(side);
      if (grab || this.can) { const from = this.g; this.g = grab ? side : (this.g + 2) % 4; this.buf = 0; this.can = false; this.ground = 0; this.flips++; if (grab) { if (vert) { this.vx = Math.sign(along) * 2; this.vy *= .4; } else { this.vy = Math.sign(along) * 2; this.vx *= .4; } } else { const [dx, dy] = DIR[this.g]; if (vert) { this.vx = v; this.vy = dy * 2.5; } else { this.vy = v; this.vx = dx * 2.5; } } v = this.g % 2 === 0 ? this.vx : this.vy; this.ev.push(["flip", from, this.g, grab]); }
    }
    let [dx, dy] = DIR[this.g], vt = this.g % 2 === 0;
    if (vt) { this.vx = v; this.vy += dy * GRAV; if (Math.abs(this.vy) > MAXF) this.vy = Math.sign(this.vy) * MAXF; } else { this.vy = v; this.vx += dx * GRAV; if (Math.abs(this.vx) > MAXF) this.vx = Math.sign(this.vx) * MAXF; }
    if (this.slide(vt ? 0 : 1, vt ? this.vx : this.vy)) { if (vt) this.vx = 0; else this.vy = 0; }
    const fall = vt ? this.vy : this.vx, was = this.ground;
    if (this.slide(vt ? 1 : 0, fall)) {
      const down = Math.sign(fall) === (vt ? dy : dx); if (vt) this.vy = 0; else this.vx = 0;
      if (down) {
        if (!was) this.ev.push(["land", Math.abs(fall)]); this.ground = 6; this.can = true;
        if (this.under(JELLY).length) { this.g = (this.g + 2) % 4;[dx, dy] = DIR[this.g]; if (vt) this.vy = dy * 9; else this.vx = dx * 9; this.ground = 0; this.can = false; this.ev.push(["bounce"]); }
        for (const k of this.under(CRUMBLE)) if (!(this.t < this.crumb[k] + 150)) { this.crumb[k] = this.t; this.ev.push(["crack", k]); }
      }
    } else if (this.ground) { this.ground--; if (!this.ground) this.can = false; }
    this.things();
  }
  things() {
    const L = this.L, cx = Math.floor(this.x / T), cy = Math.floor(this.y / T), near = (o, r) => Math.abs((o.x + .5) * T - this.x) < r && Math.abs((o.y + .5) * T - this.y) < r;
    const a = L.arrowAt.get(cy * L.w + cx); if (a !== undefined && a !== this.g) { const from = this.g; this.g = a; this.can = false; this.ground = 0; this.ev.push(["flip", from, a, false, true]); }
    L.orbs.forEach((o, i) => { if (!this.can && near(o, 27) && !(this.t < this.orbs[i] + 120)) { this.orbs[i] = this.t; this.can = true; this.ground = 0; this.ev.push(["orb", i]); } });
    L.keys.forEach((o, i) => { if (!(this.keys >> i & 1) && near(o, 27)) { this.keys |= 1 << i; this.ev.push(["key", i]); if (this.keys === (1 << L.keys.length) - 1) this.ev.push(["open"]); } });
    L.treats.forEach((o, i) => { if (!(this.treats >> i & 1) && near(o, 27)) { this.treats |= 1 << i; this.ev.push(["treat", i]); } });
    const die = why => { if (this.state === "play") { this.state = "dead"; this.ev.push(["die", why]); } }, H = HALF - 2;
    for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) for (const s of L.spikeRows.get(j * L.w + i) || []) {
      let x0 = i * T + 6, x1 = x0 + T - 12, y0 = j * T + 6, y1 = y0 + T - 12; if (s.d === 2) { y0 = j * T + 15; y1 = j * T + T; } else if (s.d === 0) { y0 = j * T; y1 = j * T + 17; } else if (s.d === 1) { x0 = i * T + 15; x1 = i * T + T; } else { x0 = i * T; x1 = i * T + 17; }
      if (this.x + H > x0 && this.x - H < x1 && this.y + H > y0 && this.y - H < y1) die("spike");
    }
    for (const p of L.pats) { if (Math.abs(p.x * T - this.x) > 700 && Math.abs(p.x2 * T - this.x) > 700) continue; const [x, y] = patPos(p, this.t); if (Math.hypot(x - this.x, y - this.y) < 21) die("saw"); }
    for (const q of L.jets) if (jetState(q, this.t) === 2 && this.inRay(q, 0, q.len * T, 8)) die("jet");
    for (const q of L.guns) if (this.inRay(q, -T, q.len * T, 12)) for (const d of gunShots(q, this.t)) if (this.inRay(q, d - 8, d + 8, 7)) die("shot");
    if (L.path) this.chase(die);
    if (L.exit && this.state === "play" && near(L.exit, 24)) { this.state = "won"; this.ev.push(["win"]); }
  }
  inRay(o, a, b, w) { const [dx, dy] = DIR[o.d], sx = (o.x + .5) * T - dx * T / 2, sy = (o.y + .5) * T - dy * T / 2, u = (this.x - sx) * dx + (this.y - sy) * dy, v = Math.abs((this.x - sx) * dy) + Math.abs((this.y - sy) * dx), H = HALF - 2; return u + H > a && u - H < b && v < w + H; }
  // Boss chase: the boss follows the tunnel. Hang back and it catches you, run far ahead and it speeds up.
  chase(die) {
    const L = this.L, B = L.boss; this.ps = L.project(this.x, this.y, this.ps, 6 * T); if (this.ps > this.maxP) this.maxP = this.ps; this.bt++;
    const gap = this.ps - this.bs, base = Math.min(3.9, B.sp + (B.ramp || 0) * this.bt); if (this.bt > 40) this.bs += base * (gap > 14 * T ? 1.5 : gap > 9 * T ? 1.12 : gap < 4 * T ? .85 : 1);
    if (gap < 20) die("boss");
    // It throws things down one lane, with a warning first
    if (this.bt % B.every === 0 && this.bt > 60 && this.ps < L.len - 14 * T) { const n = this.bt / B.every; this.shots.push({ lane: [.18, .82, .5, .82, .18, .5, .82, .5][(n * 5 + (B.seed || 0)) % 8], s: this.bs, wait: 50 }); this.ev.push(["warn"]); }
    for (const s of this.shots) { if (s.wait) { s.wait--; s.s = this.bs; if (!s.wait) this.ev.push(["throw"]); continue; } s.s += 7.6; const p = L.along(s.s, s.lane); if (Math.hypot(p.x - this.x, p.y - this.y) < 20) die("shot"); }
    this.shots = this.shots.filter(s => s.wait || s.s < this.bs + 34 * T && s.s < L.len);
  }
}
// The tunnel of a boss chase: straight pieces, each {x,y (start corner of the piece, in cells), d (direction), n (length in cells)}
Object.assign(Level.prototype, {
  setPath(segs, wide, boss) { this.path = segs; this.wide = wide; this.boss = boss; let s = 0; for (const q of segs) { q.s0 = s; s += q.n * T;[q.dx, q.dy] = DIR[q.d]; } this.len = s; return this; },
  project(x, y, prev, win) { let best = prev, bd = 1e9; for (const q of this.path) { const u = Math.max(0, Math.min(q.n * T, (x - q.x * T) * q.dx + (y - q.y * T) * q.dy)), d = Math.hypot(q.x * T + q.dx * u - x, q.y * T + q.dy * u - y), s = q.s0 + u; if (Math.abs(s - prev) < win && d < bd - .01) { bd = d; best = s; } } return best; },
  along(s, lane = .5) { let q = this.path[0]; for (const p of this.path) if (s >= p.s0) q = p; const u = s - q.s0, o = (lane - .5) * this.wide * T; return { x: q.x * T + q.dx * u - q.dy * o, y: q.y * T + q.dy * u + q.dx * o, d: q.d }; }
});
if (typeof module !== "undefined") { module.exports = { T, HALF, RUN, DIR, dirOf, WALL, JELLY, CRUMBLE, DOOR, Level, Game, patPos, jetState, gunShots }; Object.assign(globalThis, module.exports); }

// Arrow Climber: the rules. No drawing in here, so it also runs without a browser.
"use strict";
const T = 32, DT = 1 / 60, GRAV = 1500, RUN = 210, JUMP = 505, PW = 9, PH = 28, AV = 1100, STEP = 32, ROPE = 5 * T, MAXA = 3, OPEN = 4;
const SOLID = new Set(["#", "W", "A", "B", "G", "V", ">", "<"]);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
class Game {
  constructor(L, room = 0) {
    this.L = L; this.room = room; this.t = 0; this.ev = []; this.opened = {}; this.burnt = new Set(); this.timer = 0; this.crumb = {}; this.arrows = []; this.shots = []; this.fires = []; this.dead = false; this.won = false; this.got = null; this.flood = null;
    const m = room % 2; this.p = { x: (L.boss ? 3.5 : m ? RW - 3.5 : 3.5) * T, y: (L.top(room) + RH - 1) * T, vx: 0, vy: 0, d: m ? -1 : 1, g: true, coy: 0, buf: 0, held: false, rope: null, noRope: 0, on: null, cd: 0, hp: L.boss ? 4 : 1, inv: 0 };
    this.enter(room); if (L.boss) this.boss = newBoss(L.boss, L);
  }
  enter(i) { this.room = i; this.rt = 0; this.ents = (this.L.ents[i] || []).map(e => ({ ...e, x: e.x ?? e.bx, y: e.y ?? e.by, sx: e.x, cd: e.k === "rabbit" ? 1 : 0 })); }
  clone() { const c = Object.create(Game.prototype); Object.assign(c, this); c.ev = []; c.p = { ...this.p }; c.ents = this.ents.map(e => ({ ...e })); const map = new Map(); c.arrows = this.arrows.map(a => { const b = { ...a }; map.set(a, b); if (a.lift) b.lift = c.ents[this.ents.indexOf(a.lift)]; return b; }); c.shots = this.shots.map(s => ({ ...s })); c.fires = this.fires.map(s => ({ ...s })); c.opened = { ...this.opened }; c.crumb = { ...this.crumb }; if (c.p.rope) c.p.rope = { ...c.p.rope, a: map.get(c.p.rope.a) }; if (c.p.on && typeof c.p.on === "object") c.p.on = map.get(c.p.on) || c.ents[this.ents.indexOf(c.p.on)]; if (this.boss) c.boss = { ...this.boss }; return c; }
  at(x, y) { const c = this.L.at(x, y); if (c === "V") return this.burnt.has(y * RW + x) ? "." : c; if (c === "A" && this.opened.a || c === "B" && this.opened.b || c === "G" && this.timer > 0) return "."; if (c === "k") return this.crumb[y * RW + x] > .45 ? "." : c; return c; }
  solid(x, y) { return SOLID.has(this.at(x, y)); }
  box(x, y) { const x0 = Math.floor((x - PW) / T), x1 = Math.floor((x + PW - .01) / T), y0 = Math.floor((y - PH) / T), y1 = Math.floor((y - .01) / T); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (this.solid(i, j)) return true; return false; }
  say(n, x, y, o) { this.ev.push({ n, x, y, o }); }

  step(inp) {
    if (this.dead || this.won) return; this.t += DT; this.rt += DT;
    if (this.timer > 0) { this.timer -= DT; if (this.timer <= 0) { this.say("shut"); if (this.box(this.p.x, this.p.y)) this.timer = .2; } }
    for (const k in this.crumb) { this.crumb[k] += DT; if (this.crumb[k] > 3) delete this.crumb[k]; }
    this.movers(); this.player(inp); this.fly(); this.foes(); if (this.boss) bossStep(this); if (this.flood !== null) { this.flood -= this.fv * DT; if (this.p.y > this.flood + 6) this.hurt("ink", true); }
    for (const f of this.fires) f.t -= DT; this.fires = this.fires.filter(f => f.t > 0);
    const L = this.L, p = this.p; if (!L.boss) {
      const gold = L.gold[this.room]; if (gold && !(this.goldTaken || {})[this.room] && Math.hypot(gold.x - p.x, gold.y - p.y + 14) < 25) { this.goldTaken = { ...this.goldTaken, [this.room]: 1 }; this.say("gold", gold.x, gold.y, this.room); }
      if (p.g && p.y <= L.top(this.room) * T - T + 1) { if (this.room < L.n - 1) { this.enter(this.room + 1); this.opened = {}; this.timer = 0; this.say("room", p.x, p.y, this.room); } else if (!this.up) { this.up = true; this.ents = []; this.say("top"); } }
      if (this.up && Math.abs(p.x - (L.door.x + .5) * T) < 16 && p.g) { this.won = true; this.say("win"); }
    }
  }
  movers() { for (const e of this.ents) if (e.k === "lift" || e.k === "gear") { const s = (1 - Math.cos(this.rt * 2 * Math.PI / e.p)) / 2, nx = e.bx + e.dx * s, ny = e.by + e.dy * s; e.mx = nx - e.x; e.my = ny - e.y; e.x = nx; e.y = ny; if (e.k === "gear" && Math.hypot(e.x - this.p.x, e.y - this.p.y + 14) < 25) this.hurt("gear"); } for (const a of this.arrows) if (a.lift) { a.x += a.lift.mx; a.y += a.lift.my; } const on = this.p.on, c = on && (on.k === "lift" ? on : on.lift); if (c && this.p.g) { if (!this.box(this.p.x + c.mx, this.p.y)) this.p.x += c.mx; if (!this.box(this.p.x, this.p.y + c.my)) this.p.y += c.my; else if (c.my < 0) this.p.g = false, this.p.on = null; } }

  // Everything you can stand on but jump up through. Returns the first top between y0 and y1.
  ledge(x, y0, y1) {
    let best = null, on = null; const take = (y, o) => { if (y >= y0 - .5 && y <= y1 && (best === null || y < best)) { best = y; on = o; } };
    for (let j = Math.floor((y0 - 1) / T); j <= Math.floor(y1 / T); j++) for (const i of [Math.floor((x - PW + 1) / T), Math.floor((x + PW - 1) / T)]) { const c = this.at(i, j); if (c === "-" || c === "k") take(j * T, c === "k" ? "k" + (j * RW + i) : "-"); }
    for (const a of this.arrows) if (a.st === "step") { const l = a.d > 0 ? a.x - STEP : a.x; if (x + PW > l && x - PW < l + STEP) take(a.y, a); }
    for (const e of this.ents) if (e.k === "lift" && x + PW > e.x && x - PW < e.x + e.w) take(e.y, e);
    return best === null ? null : { y: best, on };
  }
  player(inp) {
    const p = this.p; p.inv = Math.max(0, p.inv - DT); p.cd = Math.max(0, p.cd - DT); p.noRope = Math.max(0, p.noRope - DT); const press = inp.jump && !p.held; p.held = !!inp.jump; p.buf = press ? .11 : Math.max(0, p.buf - DT); if (inp.x) p.d = Math.sign(inp.x);
    if (p.rope) this.swing(inp, press); else {
      const ac = p.g ? 2400 : 1500, tx = (inp.x || 0) * RUN; if (Math.abs(p.vx) > RUN && Math.sign(tx) === Math.sign(p.vx) && !p.g) p.vx -= Math.sign(p.vx) * 200 * DT; else p.vx += clamp(tx - p.vx, -ac * DT, ac * DT);
      p.coy = p.g ? .09 : p.coy - DT; if (p.buf > 0 && p.coy > 0) { p.vy = -JUMP; p.g = false; p.on = null; p.buf = 0; p.coy = 0; p.cut = true; this.say("jump", p.x, p.y); }
      if (p.cut && !inp.jump && p.vy < -170) { p.vy = -170; p.cut = false; } if (p.vy >= 0) p.cut = false;
      p.vy = Math.min(p.vy + GRAV * DT, 640);
      let nx = p.x + p.vx * DT; if (this.box(nx, p.y)) { const s = Math.sign(p.vx); nx = s > 0 ? Math.floor((nx + PW) / T) * T - PW - .01 : Math.ceil((nx - PW) / T) * T + PW + .01; if (Math.abs(nx - p.x) > 8 || this.box(nx, p.y)) nx = p.x; p.vx = 0; } p.x = nx;
      const wasG = p.g, oy = p.y, ny = p.y + p.vy * DT, v = p.vy; p.g = false;
      if (p.vy >= 0) { const l = this.ledge(p.x, oy, Math.max(ny, oy + (wasG ? 1.5 : 0))); if (this.box(p.x, ny)) { const f = Math.floor((ny - .01) / T) * T; if (l && l.y < f) { p.y = l.y; p.on = l.on; } else { p.y = this.box(p.x, f) ? oy : f; p.on = "#"; } p.g = true; } else if (l) { p.y = l.y; p.g = true; p.on = l.on; } else { p.y = ny; p.on = null; } if (p.g) { p.vy = 0; if (!wasG) this.say("land", p.x, p.y, v); if (typeof p.on === "string" && p.on[0] === "k") { const c = +p.on.slice(1), y = Math.floor(c / RW); for (let x = c % RW; this.L.at(x, y) === "k"; x--) this.crack(x, y); for (let x = c % RW + 1; this.L.at(x, y) === "k"; x++) this.crack(x, y); } } }
      else if (this.box(p.x, ny)) { let q = 0; for (const o of [4, -4, 8, -8]) if (!this.box(p.x + o, ny)) { q = o; break; } if (q) { p.x += q; p.y = ny; } else { p.vy = 0; } } else { p.y = ny; }
      if (!p.g && p.noRope <= 0) for (const a of this.arrows) if (a.st === "rope") { const hy = p.y - 24, r = hy - a.y; if (Math.abs(p.x - a.x) < 13 && r > 14 && r < a.len + 6) { p.rope = { a, r: Math.min(r, a.len), th: Math.atan2(p.x - a.x, r), om: clamp(p.vx / Math.max(r, 50), -4, 4) }; p.on = null; p.vx = p.vy = 0; this.say("grab", p.x, p.y); break; } }
    }
    const x0 = Math.floor((p.x - PW + 4) / T), x1 = Math.floor((p.x + PW - 4) / T), y0 = Math.floor((p.y - PH + 6) / T), y1 = Math.floor((p.y - 5) / T); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (this.at(i, j) === "x") this.hurt("thorn");
    if (inp.shoot && p.cd <= 0) { const bx = p.x, by = p.y - 15, a = Math.atan2(inp.shoot.y - by, inp.shoot.x - bx); p.cd = .24; p.aim = a; p.aimT = this.t; if (Math.abs(Math.cos(a)) > .1) p.d = Math.sign(Math.cos(a)); this.shots.push({ x: bx, y: by, vx: Math.cos(a) * AV, vy: Math.sin(a) * AV, by: "p", t: 0 }); this.say("shoot", bx, by, a); }
  }
  crack(x, y) { const k = y * RW + x; if (!(k in this.crumb)) { this.crumb[k] = 0; this.say("crack", (x + .5) * T, y * T); } }
  swing(inp, press) {
    const p = this.p, r = p.rope; if (!this.arrows.includes(r.a)) { p.rope = null; p.noRope = .1; return; }
    r.om += (-GRAV * .8 / Math.max(r.r, 60) * Math.sin(r.th) + (inp.x || 0) * 7.5 * Math.cos(r.th) * Math.min(1, 120 / r.r)) * DT; r.om *= .996; const or = r.r, ot = r.th; r.r = clamp(r.r + (inp.y || 0) * 120 * DT, 16, r.a.len); r.th = clamp(r.th + r.om * DT, -1.35, 1.35); if (Math.abs(r.th) >= 1.35) r.om = 0;
    const put = () => { p.x = r.a.x + Math.sin(r.th) * r.r; p.y = r.a.y + Math.cos(r.th) * r.r + 24; }; put(); if (this.box(p.x, p.y)) { r.th = ot; put(); if (this.box(p.x, p.y)) { r.th = ot; r.r = or; put(); } r.om *= -.3; }
    if (this.box(p.x, p.y)) { p.rope = null; p.noRope = .3; return; }
    p.vx = clamp(Math.cos(r.th) * r.om * r.r, -330, 330); p.vy = -Math.sin(r.th) * r.om * r.r; if (press) { p.vy = Math.min(p.vy * .6, 0) - JUMP * .8; p.vx = clamp(p.vx + (inp.x || 0) * 60, -340, 340); p.rope = null; p.noRope = .35; p.buf = 0; p.coy = 0; this.say("jump", p.x, p.y); }
  }
  hurt(why, sure) {
    const p = this.p; if (this.dead || p.inv > 0 && !sure) return; p.hp--; this.say("hurt", p.x, p.y - 14, why); if (p.hp <= 0 || sure) { this.dead = true; this.why = why; this.say("die", p.x, p.y - 14, why); return; } p.inv = 1.4; if (why === "thorn") { p.vy = -420; p.g = false; }
  }
  stick(s, tile, side, vert, lift) {
    const own = s.by === "p", bolt = s.by === "trap", wood = tile === "W" || lift; if (!(wood || bolt)) { this.say("ping", s.x, s.y); return; }
    if (vert && (bolt || s.vy > 0 || !own)) { this.say("ping", s.x, s.y); return; }
    const a = { st: vert ? "rope" : "step", x: s.x, y: s.y, d: Math.sign(s.vx) || 1, by: s.by, lit: s.lit, t: this.t, lift: lift || null };
    if (vert) { let len = ROPE; for (let q = 8; q < ROPE + 40; q += 8) if (this.solid(Math.floor(a.x / T), Math.floor((a.y + q) / T))) { len = Math.max(20, Math.min(ROPE, q - 36)); break; } a.len = len; }
    this.arrows.push(a); this.say(vert ? "rope" : "stick", a.x, a.y); if (own) { const mine = this.arrows.filter(q => q.by === "p"); if (mine.length > MAXA) { let old = mine[0]; if (this.p.rope && this.p.rope.a === old || this.p.on === old) old = mine[1]; this.drop(old); } }
  }
  drop(a) { this.arrows.splice(this.arrows.indexOf(a), 1); if (this.p.on === a) { this.p.on = null; } this.say("drop", a.x, a.y, a); }
  fly() {
    const p = this.p; for (const a of this.arrows.slice()) if (a.by !== "p" && this.t - a.t > 5.5) this.drop(a);
    for (const s of this.shots) {
      s.t += DT; if (s.g) s.vy += s.g * DT; const sp = Math.hypot(s.vx, s.vy), n = Math.max(1, Math.ceil(sp * DT / 6));
      for (let i = 0; i < n && !s.gone; i++) {
        const ox = s.x, oy = s.y; s.x += s.vx * DT / n; s.y += s.vy * DT / n; const cx = Math.floor(s.x / T), cy = Math.floor(s.y / T), c = this.at(cx, cy);
        if (c === "F" && !s.blob && !s.lit) { s.lit = true; this.say("light", s.x, s.y); }
        if ((c === "a" || c === "b" || c === "t") && !s.blob && Math.hypot(s.x - (cx + .5) * T, s.y - (cy + .5) * T) < 15 && (c === "t" ? true : !this.opened[c])) { if (c === "t") this.timer = OPEN; else this.opened[c] = true; this.say("target", s.x, s.y, c); s.gone = true; break; }
        if (SOLID.has(c)) {
          if (s.trap === cy * RW + cx) continue; s.gone = true; if (s.blob) { this.say("splat", ox, oy); break; }
          if (c === "V") { if (s.lit) this.burn(cx, cy); else this.say("ping", ox, oy); break; }
          const pc = Math.floor(ox / T), pr = Math.floor(oy / T); let vert; if (pc === cx) vert = true; else if (pr === cy) vert = false; else vert = this.solid(pc, cy) && !this.solid(cx, pr) ? true : false;
          s.x = vert ? s.x : s.vx > 0 ? cx * T : (cx + 1) * T; s.y = vert ? s.vy < 0 ? (cy + 1) * T : cy * T : clamp(s.y, cy * T + 2, cy * T + T - 2); this.stick(s, c, 0, vert); break;
        }
        if (!s.blob && s.by !== "trap") { let hit = null; for (const e of this.ents) if (e.k === "lift" && s.x > e.x && s.x < e.x + e.w && s.y > e.y && s.y < e.y + 26) hit = e; if (hit) { s.gone = true; const vert = ox > hit.x && ox < hit.x + hit.w; if (!vert) s.x = s.vx > 0 ? hit.x : hit.x + hit.w; else s.y = s.vy < 0 ? hit.y + 26 : hit.y; this.stick(s, "W", 0, vert, hit); break; } }
        if (s.by === "p") { for (const e of this.ents) if ((e.k === "snail" || e.k === "bat" || e.k === "rabbit") && Math.hypot(e.x - s.x, e.y - s.y) < 17) { e.k = "gone"; s.gone = true; this.say("kill", e.x, e.y, e); break; } if (!s.gone && this.boss) bossHit(this, s, ox, oy); }
        else if (Math.abs(s.x - p.x) < PW + (s.r || 2) && s.y > p.y - PH - (s.r || 0) && s.y < p.y + (s.r || 0)) { if (p.inv <= 0) s.gone = true; this.hurt(s.by); }
      }
      if (s.t > 4) s.gone = true;
    }
    this.shots = this.shots.filter(s => !s.gone);
  }
  burn(x, y) { const q = [[x, y]]; this.burnt = new Set(this.burnt); this.say("burn", (x + .5) * T, (y + .5) * T); while (q.length) { const [a, b] = q.pop(), k = b * RW + a; if (this.L.at(a, b) !== "V" || this.burnt.has(k)) continue; this.burnt.add(k); this.say("ash", (a + .5) * T, (b + .5) * T); q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } }
  sees(x, y) { const p = this.p, dx = p.x - x, dy = p.y - 14 - y, n = Math.ceil(Math.hypot(dx, dy) / 10); for (let i = 1; i < n; i++) if (this.solid(Math.floor((x + dx * i / n) / T), Math.floor((y + dy * i / n) / T))) return false; return true; }
  foes() {
    const p = this.p; for (const e of this.ents) {
      if (e.k === "snail") { const nx = e.x + e.d * 38 * DT, cx = Math.floor((nx + e.d * 13) / T), cy = Math.floor(e.y / T); if (this.solid(cx, cy) || !this.solid(cx, cy + 1)) e.d = -e.d; else e.x = nx; }
      if (e.k === "bat") { e.x = e.sx + e.d * Math.sin(this.rt * 1.1) * 3.4 * T; e.y += Math.cos(this.rt * 3.3) * .8; e.x = clamp(e.x, 1.6 * T, 22.4 * T); }
      if (e.k === "rabbit") { e.d = Math.sign(p.x - e.x) || 1; if (e.draw > 0) { e.draw -= DT; if (e.draw > .25) e.aim = Math.atan2(p.y - 14 - e.y, p.x - e.x); if (e.draw <= 0) { this.shots.push({ x: e.x, y: e.y, vx: Math.cos(e.aim) * 480, vy: Math.sin(e.aim) * 480, by: "rabbit", t: 0 }); this.say("bow", e.x, e.y); e.cd = 1.7; } } else { e.cd -= DT; if (e.cd <= 0 && Math.hypot(p.x - e.x, p.y - e.y) < 15 * T && this.sees(e.x, e.y)) { e.draw = .8; e.aim = Math.atan2(p.y - 14 - e.y, p.x - e.x); this.say("draw", e.x, e.y); } } }
      if (e.k === "trap") { const per = 2.4, ph = (this.rt + e.n * .5) % per; if (ph < DT && this.rt > .3) { this.shots.push({ x: (e.x + .5) * T, y: (e.y + .5) * T, vx: e.d * 330, vy: 0, by: "trap", t: 0, trap: e.y * RW + e.x }); this.say("bolt", (e.x + .5) * T, (e.y + .5) * T); } }
      if ((e.k === "snail" || e.k === "bat" || e.k === "rabbit") && Math.abs(e.x - p.x) < 19 && Math.abs(e.y + 2 - (p.y - 14)) < 22) this.hurt(e.k);
    }
  }
}

// ---------- bosses ----------
const FLOOR = L => (L.top(0) + RH - 1) * T, PERCH = [[5, 8], [19, 8], [12, 6], [6, 3], [18, 3]];
function newBoss(k, L) { const f = FLOOR(L), b = { k, hp: 9, max: 9, t: 0, st: "intro", d: -1, inv: 0, n: 0, x: 18 * T, y: f, vx: 0, vy: 0, sd: 7, rage: 0 }; if (k === "rabbit") { b.perch = 1; b.x = 19 * T; b.y = (1 + 8) * T; } if (k === "owl") { b.y = 4 * T; b.hp = b.max = 15; } if (k === "dragon") { b.hp = b.max = 15; b.side = 1; b.y = 5 * T; b.x = 26 * T; } return b; }
const roll = b => { b.sd = (b.sd * 16807) % 2147483647; return (b.sd % 1000) / 1000; };
function go(b, s) { b.st = s; b.t = 0; }
// Where the boss can be hit (weak) and where arrows bounce off (hard)
function bossParts(b) {
  if (b.k === "snail") { const out = b.st !== "roll" && b.st !== "tuck"; return { weak: out ? [[b.x + b.d * 47, b.y - 34, 19]] : [], hard: [[b.x - b.d * 4, b.y - 36, 35]] }; }
  if (b.k === "rabbit") { const open = b.st !== "guard" && b.st !== "intro"; return { weak: open ? [[b.x, b.y - 26, 25]] : [], hard: open ? [] : [[b.x, b.y - 26, 29]] }; }
  if (b.k === "owl") { const g = b.st === "guard" || b.st === "intro"; return { weak: g ? [] : [[b.x, b.y, 33]], hard: g ? [[b.x, b.y, 36]] : [] }; }
  const open = b.st === "smoke" || b.st === "breath"; return { weak: open ? [[b.x - b.side * 24, b.y + 4, 27]] : [], hard: [[b.x + b.side * 20, b.y - 6, 36]] };
}
function bossHit(G, s) {
  const b = G.boss; if (b.hp <= 0) return; const P = bossParts(b), inC = c => Math.hypot(s.x - c[0], s.y - c[1]) < c[2];
  if (P.weak.some(inC)) { s.gone = true; if (b.inv > 0) { G.say("ping", s.x, s.y); return; } b.hp--; b.inv = .45; b.n++; G.say("bosshit", s.x, s.y); if (b.hp <= 0) { go(b, "dead"); G.shots = G.shots.filter(q => q.by === "p"); G.fires = []; G.say("bossdead", b.x, b.y); } else if (b.k === "snail" && b.hp % 3 === 0) go(b, "tuck"); else if (b.k === "owl" && b.hp % 4 === 0) go(b, "guard"); }
  else if (P.hard.some(inC)) { s.gone = true; G.say("ping", s.x, s.y); }
}
function blob(G, x, y, vx, vy, by, g = 700, r = 7) { G.shots.push({ x, y, vx, vy, g, r, by, blob: true, t: 0 }); }
function bossStep(G) {
  const b = G.boss, p = G.p, L = G.L, fl = FLOOR(L); b.t += DT; b.inv = Math.max(0, b.inv - DT); const mad = b.hp <= b.max / 3, half = b.hp <= b.max * 2 / 3, touch = (x, y, r) => { if (Math.hypot(x - p.x, y - p.y + 14) < r + 9) G.hurt(b.k); };
  if (b.st === "dead") { if (b.t > 2.2) { G.won = true; G.say("win"); } return; }
  if (b.k === "snail") {
    if (b.st === "intro") { b.d = -1; if (b.t > 1.2) go(b, "crawl"); }
    else if (b.st === "crawl") { const dx = p.x - b.x; if (Math.abs(dx) > 30) b.d = Math.sign(dx); b.x = clamp(b.x + b.d * (mad ? 70 : 48) * DT, 3.2 * T, 20.8 * T); b.spit = (b.spit || 1.4) - DT; if (b.spit <= 0) { b.spit = mad ? 1.5 : 2.2; for (let i = 0; i < (half ? 3 : 2); i++) blob(G, b.x + b.d * 48, b.y - 46, clamp(dx * (.7 + i * .35), -330, 330), -430 - i * 40, "slime"); G.say("spit", b.x + b.d * 48, b.y - 44); } if (b.t > 7) go(b, "tuck"); }
    else if (b.st === "tuck") { if (b.t > .9) { b.vx = (p.x > b.x ? 1 : -1) * (mad ? 400 : 320); b.b = 0; go(b, "roll"); G.say("roll", b.x, b.y); } }
    else if (b.st === "roll") { b.x += b.vx * DT; if (b.x < 3.1 * T && b.vx < 0 || b.x > 20.9 * T && b.vx > 0) { b.vx = -b.vx; b.b++; G.say("bump", b.x, b.y - 30); if (b.b >= (mad ? 4 : 3)) { b.d = Math.sign(b.vx); go(b, "dizzy"); } } }
    else if (b.st === "dizzy") { if (b.t > 1.8) go(b, "crawl"); }
    touch(b.x - b.d * 4, b.y - 34, 30); if (b.st !== "roll" && b.st !== "tuck") touch(b.x + b.d * 47, b.y - 30, 14);
  } else if (b.k === "rabbit") {
    b.d = Math.sign(p.x - b.x) || b.d;
    if (b.st === "intro") { if (b.t > 1) go(b, "draw"); }
    else if (b.st === "guard") { if (b.t > (mad ? .6 : 1)) { go(b, "draw"); G.say("draw", b.x, b.y - 26); } }
    else if (b.st === "draw") { const len = mad ? .75 : 1; if (b.t < len - .22) b.aim = Math.atan2(p.y - 14 - (b.y - 28), p.x - b.x); if (b.t > len) { const n = mad ? 3 : half ? 2 : 1; for (let i = 0; i < n; i++) { const a = b.aim + (i - (n - 1) / 2) * .22; G.shots.push({ x: b.x, y: b.y - 28, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, by: "rabbit", t: 0 }); } G.say("bow", b.x, b.y - 26); b.c = (b.c || 0) + 1; go(b, b.c % 2 ? "guard" : "ready"); } }
    else if (b.st === "ready") { if (b.t > .35) { let q = b.perch; while (q === b.perch || Math.hypot(PERCH[q][0] * T - p.x, (PERCH[q][1] + 1) * T - p.y) < 90) q = roll(b) * 5 | 0; b.perch = q; b.ox = b.x; b.oy = b.y; go(b, "hop"); G.say("hop", b.x, b.y); } }
    else if (b.st === "hop") { const q = Math.min(1, b.t / .75), [tx, ty] = PERCH[b.perch]; b.x = b.ox + (tx * T - b.ox) * q; b.y = b.oy + ((ty + 1) * T - b.oy) * q - Math.sin(q * Math.PI) * 60; if (q >= 1) { go(b, "guard"); G.say("land", b.x, b.y, 400); } }
    touch(b.x, b.y - 26, 18);
  } else if (b.k === "owl") {
    const fx = (12 + Math.sin(G.t * .9) * 7.5) * T, fy = (3.4 + Math.sin(G.t * 1.8) * .9) * T, ease = (x, y, k) => { b.x += (x - b.x) * k * DT; b.y += (y - b.y) * k * DT; };
    if (b.st === "intro") { if (b.t > 1.1) go(b, "fly"); }
    else if (b.st === "fly") { ease(fx, fy, 3); b.drop = (b.drop || .8) - DT; if (b.drop <= 0) { b.drop = mad ? .75 : half ? 1 : 1.3; blob(G, b.x, b.y + 26, (p.x - b.x) * .35, 0, "gear", 600, 10); G.say("spit", b.x, b.y); } if (b.t > (mad ? 2.6 : 3.6)) go(b, "aim"); }
    else if (b.st === "aim") { ease(clamp(p.x, 2.6 * T, 21.4 * T), 2.6 * T, 7); if (b.t > .85) { go(b, "lock"); G.say("roar", b.x, b.y); } }
    else if (b.st === "lock") { if (b.t > .32) go(b, "dive"); }
    else if (b.st === "dive") { b.y += 760 * DT; if (b.y > fl - 30) { b.y = fl - 30; go(b, "stuck"); G.say("bump", b.x, b.y + 20); if (half) for (const s of [-1, 1]) blob(G, b.x, fl - 20, s * 240, -220, "gear", 700, 10); } }
    else if (b.st === "stuck") { if (b.t > (mad ? 1.3 : 1.7)) go(b, "fly"); }
    else if (b.st === "guard") { ease(12 * T, 4.2 * T, 4); if (b.t > .8 && !b.f) { b.f = 1; const n = mad ? 12 : 9; for (let i = 0; i < n; i++) { const a = (i + roll(b)) / n * 2 * Math.PI; blob(G, b.x, b.y, Math.cos(a) * 210, Math.sin(a) * 210, "feather", 0, 5); } G.say("bow", b.x, b.y); } if (b.t > 1.5) { b.f = 0; go(b, "fly"); } }
    if (b.st !== "stuck" && b.st !== "intro") touch(b.x, b.y, 26);
  } else {
    const inX = b.side > 0 ? 20.6 * T : 3.4 * T, out = b.side > 0 ? 26 * T : -2 * T;
    if (b.st === "intro") { if (b.t > .9) go(b, "hide"); }
    else if (b.st === "hide") { b.x += (out - b.x) * 6 * DT; if (b.t > (mad ? .5 : .9)) { b.side = roll(b) < .5 ? 1 : -1; const H = [3.2, 6.4, 9.9]; let q = roll(b) * 3 | 0; if (roll(b) < .45) q = p.y < 5.5 * T ? 0 : p.y < 9 * T ? 1 : 2; b.y = H[q] * T; b.x = b.side > 0 ? 26 * T : -2 * T; go(b, "smoke"); G.say("roar", inX, b.y); } }
    else if (b.st === "smoke") { b.x += (inX - b.x) * 7 * DT; if (b.t > (mad ? .95 : 1.25)) { go(b, "breath"); G.say("fire", b.x, b.y); } }
    else if (b.st === "breath") { const len = Math.min(1, b.t / .3) * 20 * T, m = b.x - b.side * 40, x = (m - p.x) * b.side; if (x > -10 && x < len && Math.abs(p.y - 14 - b.y) < 30 + 12) G.hurt("fire"); if (b.t > 1.2) { b.c = (b.c || 0) + 1; if (half) { const n = mad ? 3 : 2; for (let i = 0; i < n; i++) blob(G, b.x - b.side * 40, b.y, -b.side * (150 + i * 110), -260, "ember", 620, 7); } go(b, "hide"); } }
    if (b.st === "smoke" || b.st === "breath") touch(b.x, b.y, 30);
  }
}
if (typeof module !== "undefined") Object.assign(globalThis, { T, DT, Game, bossParts, PERCH, SOLID, FLOOR });

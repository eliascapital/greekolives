// Colosseum Clash: the fighting itself. No drawing in here, so the same code
// can run a fight on screen, or run dozens of fights in secret to work out betting odds.
"use strict";

const ARENA = { x: 640, y: 514, rx: 585, ry: 142 };
const LANE = 30; // how far up or down the sand a swing still connects

// ---------- Gladiator types ----------
// light/heavy: w = wind-up, a = hitting, r = recovery (seconds), m = damage multiplier
const TYPES = {
  murmillo: {
    name: "Murmillo", kit: "Sword and tower shield", hp: 113, dmg: 10.1, spd: 152, armor: .1, reach: 66, block: .92, style: "slash",
    light: { w: .16, a: .1, r: .22, m: 1 }, heavy: { w: .4, a: .13, r: .36, m: 2.1 },
    special: "Shield Bash", specialText: "Charge forward and stun them, even through a block.", cd: 7, sRange: [50, 215],
    plus: "Best block", minus: "Slow", bars: [4, 3, 2, 2]
  },
  retiarius: {
    name: "Retiarius", kit: "Trident and net", hp: 106, dmg: 12.4, spd: 182, armor: 0, reach: 100, block: .55, style: "thrust",
    light: { w: .2, a: .1, r: .26, m: 1 }, heavy: { w: .44, a: .13, r: .38, m: 2 },
    special: "Net Throw", specialText: "Throw a net that traps them where they stand.", cd: 7.5, sRange: [70, 330],
    plus: "Longest reach", minus: "No armor", bars: [2, 3, 3, 5]
  },
  thraex: {
    name: "Thraex", kit: "Curved blade and small shield", hp: 108, dmg: 12.2, spd: 186, armor: .04, reach: 64, block: .7, style: "slash", pierce: .5,
    light: { w: .15, a: .1, r: .2, m: 1 }, heavy: { w: .38, a: .13, r: .34, m: 2.1 },
    special: "Leaping Slash", specialText: "Jump across the sand and slam down on everyone nearby.", cd: 7, sRange: [90, 250],
    plus: "Cuts past shields", minus: "Small shield", bars: [3, 4, 4, 2]
  },
  hoplomachus: {
    name: "Hoplomachus", kit: "Spear and round shield", hp: 117, dmg: 11.1, spd: 165, armor: .07, reach: 92, block: .86, style: "thrust",
    light: { w: .19, a: .1, r: .25, m: 1 }, heavy: { w: .43, a: .13, r: .37, m: 2.05 },
    special: "Javelin", specialText: "Hurl a javelin clean across the arena.", cd: 6.5, sRange: [130, 560],
    plus: "Hits from far away", minus: "Weak up close", bars: [3, 3, 3, 4]
  },
  dimachaerus: {
    name: "Dimachaerus", kit: "Two swords, no shield", hp: 104, dmg: 9.2, spd: 192, armor: .02, reach: 63, block: .5, style: "slash",
    light: { w: .1, a: .08, r: .13, m: 1 }, heavy: { w: .32, a: .13, r: .3, m: 2.3 },
    special: "Whirlwind", specialText: "Spin with both blades and cut everyone around you.", cd: 7.5, sRange: [0, 85],
    plus: "Fast combos", minus: "Bad at blocking", bars: [2, 5, 4, 2]
  },
  cestus: {
    name: "Cestus", kit: "Spiked fists", hp: 104, dmg: 7.5, spd: 204, armor: .05, reach: 50, block: .66, style: "punch",
    light: { w: .08, a: .07, r: .12, m: 1 }, heavy: { w: .3, a: .12, r: .28, m: 2.3 },
    special: "Titan Uppercut", specialText: "Dash in and launch them off their feet.", cd: 6, sRange: [30, 150],
    plus: "Fastest feet", minus: "Shortest reach", bars: [4, 3, 5, 1]
  },
  lion: {
    name: "Lion", kit: "Teeth and claws", hp: 129, dmg: 14.4, spd: 225, armor: 0, reach: 60, block: 0, style: "claw", beast: true,
    light: { w: .18, a: .1, r: .28, m: 1 }, heavy: { w: .36, a: .13, r: .4, m: 1.8 },
    special: "Pounce", specialText: "", cd: 5.5, sRange: [100, 270], bars: [3, 4, 5, 2]
  }
};
const HUMAN_TYPES = Object.keys(TYPES).filter(t => !TYPES[t].beast);

const NAMES = ["Maximus", "Brutus", "Flamma", "Priscus", "Verus", "Crixus", "Gannicus", "Oenomaus", "Tetraites", "Rufus", "Cassius", "Drusus",
  "Nero", "Titus", "Lucius", "Marcus", "Varro", "Ajax", "Hector", "Leonidas", "Felix", "Magnus", "Vulcan", "Corvus", "Aquila", "Ursus", "Lupus", "Ferox",
  "Pugnax", "Celer", "Hermes", "Atlas", "Draco", "Cato", "Remus", "Romulus", "Silvanus", "Triton", "Orion", "Castor", "Pollux", "Nikos"];
const LION_NAMES = ["Leo", "Nemea", "Simba Rex", "Goldmane", "Claws", "Hunger"];

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

let nextId = 1;
/* o: {type, team, name, level, up (career upgrades), skill 0..1, ctl, scale, hpMul, dmgMul} */
function makeFighter(o) {
  const T = TYPES[o.type], L = (o.level || 1) - 1, up = o.up || {};
  const u = k => up[k] || 0;
  const f = {
    id: nextId++, type: o.type, team: o.team, name: o.name || pick(T.beast ? LION_NAMES : NAMES), level: o.level || 1, up,
    skill: o.skill === undefined ? .5 : o.skill, ctl: o.ctl || "ai", scale: o.scale || 1, boss: !!o.boss, look: o.look === undefined ? (Math.random() * 1e6) | 0 : o.look,
    x: 0, y: 0, z: 0, face: 1, vx: 0, vy: 0, mvx: 0, mvy: 0,
    state: "idle", t: 0, dur: 0, act: 0, alt: 0, hits: null, want: null, wantT: 0, in: { mx: 0, my: 0, b: false },
    fav: 0, lastMove: "", pow: 0, fast: 0, inv: 0, poise: 0, root: 0, flash: 0, parry: 0, exhausted: 0, kills: 0
  };
  f.maxhp = Math.round(T.hp * (1 + .07 * L) * (1 + .12 * u("hp")) * (o.hpMul || 1));
  f.hp = f.maxhp;
  f.dmg = T.dmg * (1 + .05 * L) * (1 + .1 * u("str")) * (o.dmgMul || 1);
  f.spd = T.spd * (1 + .035 * u("spd"));
  f.haste = 1 + .025 * u("spd");
  f.armor = Math.min(.6, T.armor + .035 * u("arm"));
  f.maxst = 100 * (1 + .12 * u("sta"));
  f.st = f.maxst;
  f.spPow = 1 + .12 * u("spc");
  f.cdMax = T.cd * Math.pow(.94, u("spc"));
  f.cd = 1.5;
  f.ai = { t: rnd(0, .3), tgt: null, re: 0, atk: rnd(.2, .8), seen: 0, side: rnd(-1, 1), hold: 0, back: 0 };
  return f;
}

const facing = (a, b) => (b.x - a.x) * a.face >= 0;
const gap = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.7);

class World {
  constructor(fighters, opt = {}) {
    this.f = fighters; this.p = []; this.gifts = []; this.ev = []; this.t = 0; this.done = false; this.winner = null;
    this.quiet = !!opt.quiet; this.rage = opt.rage || 45;
    this.place();
  }
  // Line the teams up on their own sides of the sand.
  place() {
    const teams = [...new Set(this.f.map(f => f.team))], n = teams.length;
    teams.forEach((tm, i) => {
      const g = this.f.filter(f => f.team === tm);
      const spots = n === 2 ? [[330, 505, 1], [950, 505, -1]] : n === 3 ? [[270, 505, 1], [1010, 505, -1], [640, 402, 1]] : [[330, 432, 1], [950, 432, -1], [330, 590, 1], [950, 590, -1]];
      const [cx, cy, dir] = spots[i];
      const rows = n === 2 ? 5 : n === 3 && i === 2 ? 2 : 3;
      g.forEach((f, k) => {
        const col = (k / rows) | 0, inCol = Math.min(rows, g.length - col * rows), row = k % rows;
        f.x = cx - dir * col * 72 + (row % 2) * 16 * dir; f.y = cy + (row - (inCol - 1) / 2) * (n === 2 ? 50 : 42); f.face = dir;
        this.bound(f);
      });
    });
  }
  emit(k, o) { if (!this.quiet) this.ev.push(Object.assign({ k }, o)); }
  bound(f) {
    const dx = (f.x - ARENA.x) / ARENA.rx, dy = (f.y - ARENA.y) / ARENA.ry, d = Math.hypot(dx, dy);
    if (d > 1) { f.x = ARENA.x + dx / d * ARENA.rx; f.y = ARENA.y + dy / d * ARENA.ry; }
  }
  set(f, state, dur) { f.state = state; f.t = 0; f.dur = dur || 0; }
  start(f, k) {
    const T = TYPES[f.type];
    f.act++; f.alt ^= 1; f.hits = new Set();
    const mx = f.in.mx;
    if (mx && Math.abs(mx) > .3) f.face = Math.sign(mx);
    if (k === "l" || k === "h") {
      const c = k === "l" ? 11 : 25;
      if (f.st < c * .5) { f.exhausted = .5; return false; }
      f.st = Math.max(0, f.st - c * (T.style === "punch" || f.type === "dimachaerus" ? .72 : 1));
      const m = k === "l" ? T.light : T.heavy;
      this.set(f, k === "l" ? "light" : "heavy", (m.w + m.a + m.r) / f.haste);
      this.emit("swing", { x: f.x, y: f.y, h: k === "h" });
    } else if (k === "d") {
      if (f.st < 12) { f.exhausted = .5; return false; }
      f.st = Math.max(0, f.st - 22);
      let dx = f.in.mx, dy = f.in.my; if (!dx && !dy) dx = -f.face;
      const d = Math.hypot(dx, dy) || 1;
      f.dvx = dx / d * 430; f.dvy = dy / d * 260; f.inv = .3;
      this.set(f, "dodge", .36); this.emit("dodge", { x: f.x, y: f.y });
    } else if (k === "s") {
      if (f.cd > 0 || (T.beast && f.ctl !== "ai")) return false;
      f.cd = f.cdMax;
      this.set(f, "special", { murmillo: .62, retiarius: .55, thraex: .85, hoplomachus: .6, dimachaerus: 1.05, cestus: .62, lion: .8 }[f.type]);
      f.fired = 0;
      if (f.type === "thraex" || f.type === "lion") {
        const e = this.nearest(f, 270, true); // land on somebody if anyone is in front
        const dist = e ? clamp(Math.abs(e.x - f.x) - 34, 30, 240) : 200;
        f.lvx = f.face * dist / .45; f.lvy = e ? clamp((e.y - f.y) / .45, -260, 260) : f.in.my * 160;
      }
      this.emit("special", { x: f.x, y: f.y, id: f.id, n: T.special });
    }
    return true;
  }
  nearest(f, range, front) {
    let best = null, bd = range;
    for (const e of this.f) if (e.team !== f.team && e.state !== "dead" && (!front || facing(f, e))) { const d = gap(f, e); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  // The crowd: show off with different moves and perfect blocks and they cheer for you.
  // Doing the same move twice in a row bores them. A full cheer bar gets you a gift, but anyone can grab it.
  cheer(f, move, n) {
    if (move) { if (move === f.lastMove) n *= .3; f.lastMove = move; }
    f.fav += n * (this.f.length > 6 ? .45 : 1) * (f.boss ? .6 : 1); this.emit("cheer", { id: f.id, n });
    if (f.fav < 100 || this.done) return;
    f.fav = 0; if (this.gifts.length >= 3) return;
    const kind = f.hp < f.maxhp * .45 && Math.random() < .6 ? "bread" : pick(["bread", "laurel", "sandals"]);
    const g = { kind, x: f.x + rnd(-120, 120), y: clamp(f.y + rnd(-50, 50), ARENA.y - ARENA.ry * .75, ARENA.y + ARENA.ry * .85), z: 380, life: 9, state: "" };
    this.bound(g); this.gifts.push(g); this.emit("gift", { x: g.x, y: g.y, id: f.id, kind });
  }
  grab(f, g) {
    if (g.kind === "bread") f.hp = Math.min(f.maxhp, f.hp + f.maxhp * .22); else if (g.kind === "laurel") f.pow = 7; else { f.fast = 7; f.st = f.maxst; }
    g.life = 0; this.emit("grab", { x: f.x, y: f.y, id: f.id, kind: g.kind });
  }
  hurt(a, d, dmg, o = {}) {
    if (d.state === "dead" || d.inv > 0) return false;
    const heavy = !!o.heavy, dir = o.dir || Math.sign(d.x - a.x) || 1, Td = TYPES[d.type];
    if (this.t > this.rage) dmg *= 1 + (this.t - this.rage) * .06; // long fights turn deadly
    if (a.pow > 0) dmg *= 1.4;
    dmg *= rnd(.92, 1.08) * (1 - d.armor);
    let blocked = false;
    if (d.state === "block" && !o.unblockable && dir * d.face < 0) {
      if (d.t < .16 && d.parry <= 0 && !o.ranged) { // perfect block
        d.parry = .8; d.st = Math.min(d.maxst, d.st + 20);
        this.set(a, "stun", .75); a.poise = 1.2;
        this.cheer(d, "parry", 42);
        this.emit("parry", { x: (a.x + d.x) / 2, y: d.y });
        return true;
      }
      blocked = true;
      const pierce = TYPES[a.type].pierce || 0, full = dmg;
      dmg *= 1 - Td.block * (1 - (o.ranged ? 0 : pierce));
      d.st -= full * (heavy ? 1.7 : 1.05);
      if (d.st <= 0) { d.st = 0; this.set(d, "stun", 1); d.poise = 1.3; this.emit("break", { x: d.x, y: d.y }); }
    }
    d.hp -= dmg; d.flash = .12;
    if (!blocked) { const m = a.state === "heavy" || a.state === "light" ? a.state : "special"; this.cheer(a, m, m === "light" ? 14 : m === "heavy" ? 26 : 24); }
    d.vx += dir * (blocked ? 90 : heavy ? 260 : 110) * (o.push || 1) / d.scale;
    this.emit(blocked ? "clang" : "hit", { x: d.x - dir * 8, y: d.y, z: 58 * d.scale, n: Math.max(1, Math.round(dmg)), h: heavy, dir, id: d.id });
    if (d.hp <= 0) {
      d.hp = 0; a.kills++; this.cheer(a, "", 30); this.set(d, "dead", 0); d.z = 0; d.fallDir = dir;
      this.emit("death", { x: d.x, y: d.y, id: d.id, by: a.id, name: d.name });
    } else if (!blocked && (o.stun || d.poise <= 0) && !(d.boss && !heavy && !o.stun)) {
      const s = o.stun || (heavy ? .42 : .2);
      if (d.state !== "special" || o.stun) { this.set(d, "stun", s); d.z = 0; d.poise = s + (heavy ? .7 : .45); }
    }
    return true;
  }
  swing(f, reach, dmg, o = {}) {
    let n = 0;
    const cand = this.f.filter(e => e.team !== f.team && e.state !== "dead" && !f.hits.has(e.id)).sort((a, b) => gap(f, a) - gap(f, b));
    for (const e of cand) {
      const dx = (e.x - f.x) * (o.around ? Math.sign(e.x - f.x) || 1 : f.face);
      if (dx < -16 || dx > reach * f.scale + 14 * e.scale || Math.abs(e.y - f.y) > (o.lane || LANE)) continue;
      if (e.inv > 0) continue;
      if (e.z > 40) continue;
      f.hits.add(e.id); this.hurt(f, e, dmg, o); n++;
      if (f.state === "stun" || (o.one && n >= 1)) break;
    }
    return n;
  }
  special(f, dt) {
    const T = TYPES[f.type], p = f.dmg * f.spPow, t = f.t;
    if (f.type === "murmillo") {
      if (t > .12 && t < .4) { f.x += f.face * 600 * dt; this.swing(f, 44, p * 1.25, { heavy: true, stun: 1.15, unblockable: true, dir: f.face, push: 1.1 }); }
    } else if (f.type === "cestus") {
      if (t > .1 && t < .32) { f.x += f.face * 480 * dt; }
      if (t > .16 && t < .4) this.swing(f, 48, p * 2.5, { heavy: true, stun: .7, dir: f.face, push: 1.6 });
    } else if (f.type === "retiarius" || f.type === "hoplomachus") {
      if (!f.fired && t > .24) {
        f.fired = 1;
        const net = f.type === "retiarius";
        const e = this.nearest(f, 600, true), sp = net ? 560 : 860;
        const vy = e ? clamp((e.y - f.y) / Math.max(.12, Math.abs(e.x - f.x) / sp), -230, 230) : 0;
        this.p.push({ kind: net ? "net" : "javelin", x: f.x + f.face * 30, y: f.y, vx: f.face * sp, vy, life: net ? .62 : 1.1, by: f, dmg: p * (net ? .5 : 2.3), t: 0 });
        this.emit("throw", { x: f.x, y: f.y });
      }
    } else if (f.type === "dimachaerus") {
      if (t > .1 && t < .95) {
        const beat = Math.floor((t - .1) / .17); if (beat !== f.fired) { f.fired = beat; f.hits = new Set(); this.emit("swing", { x: f.x, y: f.y }); }
        this.swing(f, 62, p * .72, { around: true, lane: 44 });
        f.x += f.in.mx * f.spd * .75 * dt; f.y += f.in.my * f.spd * .45 * dt;
      }
    } else { // leaps
      const a = .14, b = .59;
      if (t > a && t < b) { const q = (t - a) / (b - a); f.z = Math.sin(q * Math.PI) * 74; f.x += f.lvx * dt; f.y += f.lvy * dt; }
      else f.z = 0;
      if (!f.fired && t >= b) { f.fired = 1; f.hits = new Set(); this.emit("slam", { x: f.x + f.face * 20, y: f.y }); this.swing(f, 74, p * (T.beast ? 1.6 : 1.9), { heavy: true, around: true, lane: 48, stun: .5 }); }
    }
  }
  step(dt) {
    this.t += dt;
    for (const f of this.f) this.tick(f, dt);
    // nobody stands inside anybody else
    const L = this.f;
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (a.state === "dead" || a.z > 10) continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j]; if (b.state === "dead" || b.z > 10) continue;
        const dx = b.x - a.x, dy = (b.y - a.y) * 1.8, r = 19 * (a.scale + b.scale), d2 = dx * dx + dy * dy;
        if (d2 < r * r) { const d = Math.sqrt(d2) || 1, o = (r - d) * .5 * Math.min(1, dt * 14), nx = d2 ? dx / d : 1, ny = dy / d; a.x -= nx * o; b.x += nx * o; a.y -= ny * o * .56; b.y += ny * o * .56; }
      }
    }
    for (const f of L) if (f.state !== "dead") this.bound(f);
    for (const p of this.p) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      for (const e of L) {
        if (p.life <= 0) break;
        if (e.team === p.by.team || e.state === "dead" || e.inv > 0 || e.z > 40) continue;
        const net = p.kind === "net";
        if (Math.abs(e.x - p.x) < (net ? 34 : 22) * e.scale + 6 && Math.abs(e.y - p.y) < (net ? 34 : 24)) {
          p.life = 0;
          const dir = Math.sign(p.vx);
          if (net) { this.hurt(p.by, e, p.dmg, { ranged: true, dir, unblockable: true }); if (e.state !== "dead") { e.root = e.boss ? 1.2 : 1.9; this.emit("net", { x: e.x, y: e.y }); } }
          else this.hurt(p.by, e, p.dmg, { ranged: true, heavy: true, dir });
        }
      }
    }
    this.p = this.p.filter(p => p.life > 0);
    for (const g of this.gifts) {
      if (g.z > 0) { g.z -= 460 * dt; continue; }
      g.life -= dt; if (g.life <= 0) continue;
      for (const f of L) if (f.state !== "dead" && !TYPES[f.type].beast && f.z < 10 && Math.abs(f.x - g.x) < 30 && Math.abs(f.y - g.y) < 20) { this.grab(f, g); break; }
    }
    this.gifts = this.gifts.filter(g => g.life > 0);
    if (!this.done) {
      const alive = new Set(); for (const f of L) if (f.state !== "dead") alive.add(f.team);
      if (alive.size <= 1) { this.done = true; this.winner = alive.size ? [...alive][0] : null; this.emit("end", {}); }
    }
  }
  tick(f, dt) {
    f.t += dt;
    if (f.flash > 0) f.flash -= dt;
    if (Math.abs(f.vx) > 1) { f.x += f.vx * dt; f.vx *= Math.exp(-7 * dt); }
    if (f.state === "dead") return;
    f.inv -= dt; f.poise -= dt; f.parry -= dt; f.exhausted -= dt; f.wantT -= dt;
    if (f.cd > 0) f.cd = Math.max(0, f.cd - dt);
    if (f.root > 0) f.root -= dt;
    if (f.pow > 0) f.pow -= dt;
    if (f.fast > 0) { f.fast -= dt; f.st = Math.min(f.maxst, f.st + 60 * dt); }
    if (f.ctl === "ai") this.think(f, dt);
    const T = TYPES[f.type], I = f.in;
    f.mvx = f.mvy = 0;
    if (f.wantT <= 0) f.want = null;
    const free = f.state === "idle" || f.state === "block";
    if (free) {
      const canAct = f.root <= 0;
      if (f.want && canAct && !this.done) { const k = f.want; f.want = null; if (this.start(f, k)) return; }
      if (I.b && canAct && T.block && f.st > 0) { if (f.state !== "block") this.set(f, "block"); }
      else if (f.state === "block") this.set(f, "idle");
      let m = Math.hypot(I.mx, I.my), s = f.spd * (f.fast > 0 ? 1.4 : 1) * (f.state === "block" ? .42 : 1) * (f.root > 0 ? 0 : 1);
      if (m > .01) {
        if (m < 1) m = 1;
        f.mvx = I.mx / m * s; f.mvy = I.my / m * s * .62;
        f.x += f.mvx * dt; f.y += f.mvy * dt;
      }
      if (f.state === "block" || f.ctl === "ai") { if (I.look) f.face = I.look; else if (I.mx && f.state !== "block") f.face = Math.sign(I.mx); }
      else if (Math.abs(I.mx) > .2) f.face = Math.sign(I.mx);
      f.st = Math.min(f.maxst, f.st + (f.state === "block" ? 9 : 34) * (f.maxst / 100) * dt);
      return;
    }
    if (f.state === "light" || f.state === "heavy") {
      const m = f.state === "light" ? T.light : T.heavy, t = f.t * f.haste;
      if (t < m.w + m.a && f.root <= 0) f.x += f.face * (t < m.w ? 30 : 170) * dt; // step into the swing
      if (t >= m.w && t < m.w + m.a) this.swing(f, T.reach * (f.state === "heavy" ? 1.08 : 1), f.dmg * m.m, { heavy: f.state === "heavy", one: f.state === "light", dir: f.face });
    } else if (f.state === "dodge") { const k = 1 - f.t / f.dur * .6; f.x += f.dvx * k * dt; f.y += f.dvy * k * dt; }
    else if (f.state === "special") this.special(f, dt);
    if ((f.state !== "stun" || f.t >= f.dur) && f.t >= f.dur && f.state !== "idle") { this.set(f, "idle"); f.z = 0; }
  }
  // ---------- Computer gladiators ----------
  think(f, dt) {
    const a = f.ai, T = TYPES[f.type], I = f.in;
    a.t -= dt; a.re -= dt; a.atk -= dt; a.hold -= dt; a.back -= dt;
    if (!a.tgt || a.tgt.state === "dead" || a.re <= 0) {
      let best = null, bs = 1e9;
      for (const e of this.f) {
        if (e.team === f.team || e.state === "dead") continue;
        let s = gap(f, e) * (e === a.tgt ? .75 : 1); if (e.aimed) s += e.aimed * 28;
        if (s < bs) { bs = s; best = e; }
      }
      if (a.tgt) a.tgt.aimed = Math.max(0, (a.tgt.aimed || 0) - 1);
      a.tgt = best; if (best) best.aimed = (best.aimed || 0) + 1;
      a.re = rnd(1, 2);
    }
    const e = a.tgt;
    if (!e) { I.mx = I.my = 0; I.b = false; return; }
    const dx = e.x - f.x, dy = e.y - f.y, ax = Math.abs(dx), dir = Math.sign(dx) || f.face, reach = T.reach * f.scale;
    I.look = dir;
    // see a swing coming?
    const near = ax < TYPES[e.type].reach * e.scale + 34 && Math.abs(dy) < LANE + 8;
    if (near && e.act !== a.seen && (e.state === "light" || e.state === "heavy" || (e.state === "special" && e.type !== "retiarius")) && -dir === e.face) {
      a.seen = e.act;
      const r = Math.random(), s = f.skill;
      if (T.block && r < s * .52 && f.st > 22) { a.hold = rnd(.25, .5); }
      else if (r < s * .52 + s * .2 && f.st > 34) { I.mx = -dir * rnd(.3, 1); I.my = pick([-1, 1]); f.want = "d"; f.wantT = .15; a.hold = 0; return; }
    }
    I.b = a.hold > 0 && f.st > 6;
    if (a.t > 0) return;
    a.t = rnd(.07, .16) + (1 - f.skill) * .12;
    if (f.st < 18 && a.back <= 0 && Math.random() < .3 + f.skill * .4) a.back = rnd(.5, 1.1);
    if (a.back > 0) { I.mx = ax < 190 ? -dir : 0; I.my = clamp(-dy / 60, -.4, .4); return; }
    if (!T.beast && !near) { // go for a gift if it is closer than the fight
      let g = null, gd = 240; for (const q of this.gifts) { const k = gap(f, q); if (q.z < 200 && k < gd && !(q.kind === "bread" && f.hp > f.maxhp * .85)) { gd = k; g = q; } }
      if (g && Math.random() < .35 + f.skill * .6) { I.mx = Math.abs(g.x - f.x) > 8 ? clamp((g.x - f.x) / 30, -1, 1) : 0; I.my = clamp((g.y - f.y) / 18, -1, 1); return; }
    }
    const goal = reach * .82;
    const inLane = Math.abs(dy) < 17;
    // walk up beside the target, then line up with it
    let wx = ax > goal ? dir : ax < goal * .45 ? -dir * .6 : 0;
    const wy = clamp((dy + (ax > 170 ? a.side * 40 : 0)) / 26, -1, 1);
    if (!inLane && ax < goal) wx = ax < goal * .7 ? -dir * .4 : 0;
    I.mx = wx; I.my = Math.abs(wy) < .2 ? 0 : wy;
    if (I.b) return;
    const [s0, s1] = T.sRange;
    if (f.cd <= 0 && gap(f, e) >= s0 && ax <= s1 && Math.abs(dy) < (T.sRange[1] > 300 ? 90 : 26) && Math.random() < .12 + f.skill * .22) { f.face = dir; I.mx = 0; f.want = "s"; f.wantT = .15; return; }
    if (ax < reach + 6 && inLane && a.atk <= 0) {
      f.face = dir; I.mx = 0;
      const h = e.state === "stun" || e.root > 0 ? .6 : .2;
      f.want = Math.random() < h && f.st > 30 ? "h" : "l"; f.wantT = .15;
      a.atk = Math.random() < .35 + f.skill * .25 ? 0 : rnd(.2, 1.1) * (1.35 - f.skill);
    }
  }
}

// Run a whole fight at once. Returns the winning team.
function quickFight(make, dt = 1 / 30) {
  const w = new World(make(), { quiet: true });
  while (!w.done && w.t < 120) w.step(dt);
  return w;
}

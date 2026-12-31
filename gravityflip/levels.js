// Gravity Flip: every level. Cells are [column, row] from the top left; the outer border is always solid.
"use strict";
const lv = (w, h) => new Level(w, h);
// Long levels: floors of tunnel pieces stacked in a zigzag. up = start at the bottom.
function serp(floors, up, treats) {
  const LEAD = 6, size = f => LEAD * 2 + f.reduce((a, k) => a + CHUNKS[k][0] + 2, 0), W = Math.max(...floors.map(size)), n = floors.length, M = new Level(W, 12 * n + 1), oy = k => 12 * (up ? n - 1 - k : k), tr = [];
  floors.forEach((f, k) => {
    const d = k % 2 ? 1 : 3, D = DIR[d][0], x0 = d === 3 ? 0 : W - 1, spare = (W - size(f)) / f.length; M.b(0, oy(k), W, 1).b(0, oy(k) + 12, W, 1); let s = LEAD;
    f.forEach((c, i) => { s += stamp(M, c, x0 + D * Math.round(s + spare * i), oy(k), d) + 2; if (i === (k ? 0 : f.length - 2)) tr.push(x0 + D * Math.round(s - 1 + spare * i), oy(k) + [6, 1, 11][k % 3]); });
  });
  floors.forEach((f, k) => { if (k < n - 1) M.e(k % 2 ? 1 : W - 5, up ? oy(k) : oy(k + 1), 4, 1); });
  const last = (n - 1) % 2 ? 1 : 3; floors.forEach((f, k) => { if (k) M.m(up ? (k % 2 ? W - 6 : 5) : (k % 2 ? W - 3 : 2), oy(k) + 11, 0, 5, 5.5, k % 2 ? -1 : 1); }); M.S(2, oy(0) + 11); M.X(last === 3 ? W - 3 : 2, oy(n - 1) + 11); if (n === 2) tr.push(W - 2, oy(up ? 1 : 0) + (up ? 1 : 1)); if (n === 1) tr.push(3, 1, W - 3, 1); return M.t(...(treats || tr).slice(0, 6));
}
const WORLDS = [
  { name: "Midnight Kitchen", levels: [
    ["Up Is Down", () => lv(38, 11).b(11, 4, 2, 6).b(19, 1, 2, 6).b(27, 4, 2, 6).S(2, 9).X(35, 9).t(7, 1, 15, 9, 32, 1), "Press FLIP and fall to the ceiling."],
    ["Fork Drawer", () => lv(48, 11).su(8, 9, 6).sd(16, 1, 6).b(23, 4, 1, 4).su(25, 9, 6).sd(33, 1, 6).b(41, 4, 1, 6).S(2, 9).X(45, 9).t(11, 1, 19, 9, 45, 1), "Forks are bad. Boxes are good."],
    ["Climb the Curtains", () => lv(20, 31).b(7, 24, 12, 1).b(1, 18, 12, 1).b(7, 12, 12, 1).b(1, 6, 12, 1).sd(1, 19, 8).sd(11, 13, 8).S(16, 29).m(3, 17).X(2, 1, 2).t(18, 22, 1, 10, 18, 1), "Run into a wall and press FLIP to stand on it."],
    ["Pizza Night", () => serp([["cutter", "pillars"], ["rollers", "island"]], false)],
    ["Stove Top", () => serp([["burner", "chimney"], ["stovewave", "jetgate"]], true), "Wait for the burners to go out."],
    ["Dinner Rush", () => serp([["shelf", "jetgate", "forks2"], ["crush", "narrow", "zig"], ["cutter", "stovewave", "chimney"]], false)]
  ], boss: { name: "THE SUCKER", d: 3, sp: 2.2, every: 230, chunks: ["pillars", "forks", "gate", "zig", "burner", "low", "rollers", "zig2", "forks2"] } },
  { name: "Bathtime Panic", levels: [
    ["Spray Bottle", () => lv(46, 13).b(8, 8, 1, 4).b(15, 1, 1, 5).b(22, 7, 1, 5).b(29, 1, 1, 6).b(36, 7, 1, 5).gun(44, 10, 1, 0, 90, 4).gun(44, 2, 1, 45, 90, 4).su(10, 11, 3).sd(24, 1, 3).su(31, 11, 3).S(2, 11).X(43, 6).b(43, 7, 2, 1).t(8, 7, 15, 6, 29, 11), "Cats hate water."],
    ["Bubble Hop", () => lv(42, 15).su(7, 13, 28).sd(7, 1, 28).b(12, 1, 1, 6).b(19, 8, 1, 6).b(26, 1, 1, 6).b(33, 8, 1, 6).o(9, 7).o(13, 9).o(16, 6).o(20, 6).o(23, 9).o(27, 9).o(30, 6).S(2, 13).X(39, 13).t(12, 9, 19, 5, 26, 10), "Popping a bubble gives you one more flip in the air."],
    ["This Way Up", () => lv(46, 13).a(9, 1, 1, 11, 2).b(10, 5, 2, 7).su(12, 11, 7).a(18, 1, 1, 11, 0).b(19, 1, 2, 7).sd(21, 1, 7).a(28, 1, 1, 11, 2).b(29, 4, 1, 8).su(30, 11, 5).a(35, 1, 1, 11, 0).b(37, 1, 1, 8).S(2, 11).X(43, 1, 2).t(14, 6, 23, 8, 43, 11), "Drains push you the way they point."],
    ["Shower Climb", () => lv(17, 38).b(1, 30, 11, 1).b(5, 24, 11, 1).b(1, 18, 11, 1).b(5, 12, 11, 1).b(1, 6, 11, 1).sr(1, 26, 3).sl(15, 20, 3).sr(1, 14, 3).gun(1, 28, 3, 0, 110, 3.4).gun(15, 21, 1, 50, 110, 3.4).gun(1, 9, 3, 30, 100, 3.6).sd(6, 25, 4).su(6, 17, 4).S(2, 36).m(13, 23).X(2, 1, 2).t(1, 23, 14, 14, 14, 1)],
    ["Rinse Cycle", () => lv(33, 25).b(9, 8, 15, 9).b(24, 11, 8, 1).pat(3, 23, 29, 23, 3).pat(1, 4, 1, 20, 3).pat(3, 1, 29, 1, 3, 11).su(12, 7, 4).sl(8, 9, 6).sd(12, 17, 4).sr(1, 10, 2).sd(17, 1, 4).gun(1, 21, 3, 0, 120, 3.4).gun(31, 4, 1, 40, 110, 3.4).S(29, 23).X(29, 10).t(4, 12, 20, 18, 20, 7)],
    ["Overflow", () => serp([["sprays", "orbgap", "drain"], ["drainpipe", "crush", "bubbles"], ["narrow", "sprays", "island"]], true)]
  ], boss: { name: "ADMIRAL QUACK", d: 2, sp: 2.35, every: 210, chunks: ["pillars", "bubbles", "sprays", "zig2", "forks2", "drain", "rollers", "low", "gate", "zig"] } },
  { name: "Toy Box", levels: [
    ["Trampoline", () => lv(46, 13).su(7, 11, 4).j(11, 12, 4, 1).b(17, 1, 1, 7).su(15, 11, 8).j(23, 12, 4, 1).b(28, 5, 1, 7).su(29, 11, 5).sd(9, 1, 3).sd(19, 1, 3).sd(29, 1, 2).j(33, 0, 4, 1).b(38, 1, 1, 7).S(2, 11).X(43, 11).t(13, 6, 25, 5, 42, 2), "Trampolines flip you all by themselves."],
    ["Block Party", () => lv(46, 13).b(6, 9, 2, 3).c(8, 9, 6, 1).b(15, 6, 1, 6).su(8, 11, 30).c(17, 3, 6, 1).b(24, 1, 1, 6).sd(8, 1, 30).c(25, 9, 5, 1).b(31, 5, 1, 7).c(32, 3, 5, 1).b(38, 9, 2, 3).S(2, 11).X(43, 11).t(11, 5, 20, 6, 28, 5), "Keep moving. These blocks don't hold."],
    ["Pinball", () => lv(30, 25).b(1, 18, 21, 1).b(8, 12, 21, 1).b(1, 6, 21, 1).j(23, 24, 5, 1).j(1, 12, 5, 1).b(7, 12, 1, 1).pat(6, 21, 20, 21, 2.4).pat(9, 15, 26, 15, 2.8).pat(3, 9, 20, 9, 2.8, 6).su(12, 23, 5).sd(12, 13, 4).su(14, 11, 4).S(2, 23).X(2, 3).sl(28, 13, 2).su(8, 5, 4).sd(14, 1, 4).t(27, 14, 2, 14, 26, 8)],
    ["Tower of Blocks", () => lv(19, 38).b(1, 30, 17, 1).c(1, 30, 4, 1).b(1, 23, 17, 1).c(14, 23, 4, 1).b(1, 16, 17, 1).c(1, 16, 4, 1).b(1, 9, 17, 1).c(14, 9, 4, 1).sd(7, 31, 5).sd(6, 24, 6).sd(7, 17, 5).sd(6, 10, 6).su(9, 29, 3).su(8, 15, 3).sl(17, 17, 3).pat(5, 27, 13, 27, 2).pat(5, 20, 13, 20, 2.2).pat(5, 12, 13, 12, 2.6).su(7, 8, 5).S(16, 36).X(2, 1, 2).m(6, 29).m(6, 15).t(9, 34, 2, 21, 16, 14)],
    ["Marble Run", () => lv(44, 21).b(1, 5, 37, 1).b(6, 10, 37, 1).b(1, 15, 37, 1).pat(3, 4, 36, 4, 3).pat(8, 9, 41, 9, 3.2).pat(8, 6, 41, 6, 3.2, 16).pat(3, 14, 36, 14, 3.2).pat(3, 11, 36, 11, 3, 20).pat(8, 19, 38, 19, 2.6).sd(12, 1, 4).sd(24, 1, 4).su(18, 4, 3).sd(28, 6, 3).su(20, 9, 3).sd(17, 11, 4).su(24, 14, 4).su(24, 19, 4).sd(15, 16, 4).S(2, 1, 2).m(41, 9).m(2, 14).X(2, 19).t(41, 1, 2, 6, 41, 14)],
    ["Tantrum", () => serp([["bouncepost", "bridge", "orbgap"], ["crush", "bouncy2", "island"], ["blocks", "bouncy", "narrow"]], false)]
  ], boss: { name: "GOOD BOY", d: 1, sp: 2.5, every: 190, chunks: ["pillars", "bouncy", "blocks", "zig", "rollers", "bouncy2", "forks2", "gate", "blocks", "sprays", "zig2"] } },
  { name: "The Gravity Machine", levels: [
    ["Ring the Bells", () => lv(34, 17).b(10, 6, 13, 5).e(15, 6, 3, 3).D(27, 1, 1, 15).k(2, 1).k(16, 7).k(25, 14).su(11, 5, 3).su(19, 5, 3).sd(11, 11, 4).sr(23, 6, 4).pat(3, 15, 25, 15, 2.4).pat(8, 1, 25, 1, 2.4, 9).S(2, 15).X(31, 8, 3).b(32, 8, 1, 1).t(2, 8, 16, 2, 31, 1), "Collect every bell to open the door."],
    ["Cogs", () => lv(48, 15).b(8, 6, 3, 3).b(17, 6, 3, 3).b(26, 6, 3, 3).b(35, 6, 3, 3).pat(9, 13, 9, 10, 1.6).pat(9, 1, 9, 4, 1.6, 3).pat(18, 13, 18, 10, 1.8, 2).pat(18, 1, 18, 4, 1.8).pat(27, 13, 27, 10, 2).pat(27, 1, 27, 4, 2, 3).pat(36, 13, 36, 10, 2.2).pat(36, 1, 36, 4, 2.2, 3).b(13, 9, 1, 5).b(22, 1, 1, 7).b(31, 7, 1, 7).b(41, 1, 1, 8).su(14, 13, 3).sd(23, 1, 3).su(32, 13, 3).jet(43, 13, 2).S(2, 13).X(45, 1, 2).t(13, 7, 22, 9, 31, 5)],
    ["Zero G", () => lv(50, 17).su(6, 15, 36).sd(6, 1, 36).b(12, 1, 1, 8).b(19, 8, 1, 8).b(26, 1, 1, 8).b(33, 8, 1, 8).o(9, 8).o(13, 11).o(16, 7).o(20, 5).o(23, 9).o(27, 11).o(30, 7).o(34, 5).o(37, 9).jet(16, 15, 2, 0, 40, 90).jet(30, 15, 2, 60, 40, 90).S(2, 15).X(47, 15).t(12, 11, 19, 6, 37, 5)],
    ["Elevator Trouble", () => lv(21, 40).b(1, 33, 13, 1).b(7, 26, 13, 1).D(1, 19, 19, 1).b(5, 12, 15, 1).b(1, 6, 13, 1).k(2, 32).k(18, 21).sd(7, 34, 6).su(9, 25, 6).sr(1, 27, 3).sl(19, 13, 4).jet(10, 18, 2, 0).pat(5, 15, 15, 15, 2.4).pat(4, 9, 16, 9, 3).gun(19, 4, 1, 0, 100, 4).S(2, 38).m(10, 32).m(17, 11).X(3, 1, 2).t(18, 38, 2, 22, 18, 11)],
    ["The Long Way Round", () => serp([["orbgap", "stovewave", "bridge", "crush"], ["cutter", "drainpipe", "jetgate", "bouncepost"], ["shelf", "island", "chimney", "bubbles"]], true)],
    ["Final Exam", () => serp([["narrow", "bouncepost", "orbgap", "jetgate"], ["bridge", "sprays", "crush", "stovewave"], ["drainpipe", "bubbles", "cutter", "zig"], ["chimney", "bouncy2", "island", "narrow"]], true)]
  ], boss: { name: "THE GRAVITY MACHINE", loop: true, sp: 2.6, every: 175, seed: 3, chunks: ["pillars", "forks2", "zig", "burner", "sprays", "drain", "bouncy", "rollers", "blocks", "zig2", "gate", "bubbles", "low"] } }
];
// Pieces of tunnel for boss chases and Endless. Rows 1 to 11 are open; the first and last two columns stay clear.
const CHUNKS = {
  pillars: [12, L => L.b(4, 6, 2, 6).b(9, 1, 2, 6)],
  forks: [13, L => L.su(3, 11, 4).sd(8, 1, 4)],
  forks2: [15, L => L.su(3, 11, 5).sd(3, 1, 1).sd(9, 1, 5).su(12, 11, 2)],
  gate: [12, L => L.b(5, 1, 2, 4).b(5, 8, 2, 4)],
  zig: [16, L => L.b(3, 1, 2, 7).b(8, 5, 2, 7).b(13, 1, 2, 7)],
  zig2: [15, L => L.b(4, 5, 5, 2).su(5, 11, 4).sd(10, 1, 4)],
  low: [14, L => L.b(3, 7, 8, 5).sd(5, 1, 4).su(9, 6, 2)],
  burner: [14, L => L.jet(4, 11, 2, 0, 40, 60).su(6, 11, 3).jet(10, 1, 0, 50, 40, 60)],
  rollers: [14, L => L.pat(3, 11, 11, 11, 1.8).pat(3, 1, 11, 1, 1.8, 8)],
  bubbles: [17, L => L.su(4, 11, 10).sd(4, 1, 10).o(6, 6).o(10, 6)],
  sprays: [14, L => L.b(12, 5, 1, 3).gun(11, 6, 1, 0, 80, 3).su(4, 11, 3).sd(8, 1, 3)],
  drain: [14, L => L.a(4, 1, 1, 11, 2).su(5, 11, 4).a(9, 1, 1, 11, 0).sd(10, 1, 2)],
  bouncy: [14, L => L.j(4, 12, 3, 1).sd(4, 1, 1).su(7, 11, 4)],
  bouncy2: [15, L => L.j(4, 0, 3, 1).j(9, 12, 3, 1).su(4, 11, 3).sd(9, 1, 3)],
  blocks: [14, L => L.c(3, 8, 7, 1).su(3, 11, 7).sd(6, 1, 4)],
  chimney: [14, L => L.b(4, 1, 2, 8).b(9, 4, 2, 8).su(6, 11, 2)],
  island: [15, L => L.b(4, 4, 7, 5).su(5, 3, 2).sd(8, 9, 2).pat(5, 11, 9, 11, 1.5)],
  cutter: [16, L => L.b(3, 6, 1, 6).pat(5, 11, 12, 11, 2.2).pat(5, 1, 12, 1, 2.2, 7).b(9, 4, 1, 5).b(13, 1, 1, 6)],
  jetgate: [12, L => L.b(5, 1, 1, 4).b(5, 8, 1, 4).jet(5, 5, 0, 0, 45, 75)],
  stovewave: [17, L => L.jet(3, 11, 2, 0, 36, 84).jet(6, 11, 2, 90, 36, 84).b(8, 5, 1, 3).jet(10, 1, 0, 60, 36, 84).jet(13, 1, 0, 30, 36, 84)],
  crush: [14, L => L.pat(4, 1, 4, 11, 2.6).b(6, 1, 1, 6).pat(8, 11, 8, 1, 2.6).b(10, 6, 1, 6)],
  shelf: [14, L => L.b(3, 1, 8, 3).sd(4, 4, 2).sd(8, 4, 2).su(6, 11, 2).b(6, 7, 1, 2)],
  narrow: [14, L => L.b(3, 1, 8, 3).b(3, 9, 8, 3).su(4, 8, 2).sd(8, 4, 2)],
  orbgap: [18, L => L.su(4, 11, 11).sd(4, 1, 11).b(7, 1, 1, 5).b(12, 7, 1, 5).o(5, 6).o(9, 8).o(11, 5).o(14, 5)],
  drainpipe: [15, L => L.a(3, 1, 1, 11, 2).b(4, 5, 2, 7).a(9, 1, 1, 11, 0).b(10, 1, 2, 7).su(6, 11, 2)],
  bouncepost: [15, L => L.j(3, 12, 3, 1).b(7, 5, 1, 7).su(8, 11, 5).sd(8, 1, 2).b(11, 1, 1, 5)],
  bridge: [15, L => L.b(3, 8, 1, 4).c(4, 8, 6, 1).b(10, 5, 1, 7).su(4, 11, 6).sd(4, 1, 6)]
};
// Copy a piece of tunnel into a level, turned so that it runs in direction d
function stamp(M, ch, ox, oy, d) {
  const [n, make] = CHUNKS[ch], P = new Level(n, 13); P.e(0, 1, n, 11); make(P);
  const X = { 3: (x, y) => [x, y], 1: (x, y) => [-x, y], 2: (x, y) => [y, -x], 0: (x, y) => [y, x] }[d], at = (x, y) => { const q = X(x, y); return [q[0] + ox, q[1] + oy]; }, turn = g => { const q = X(DIR[g][0], DIR[g][1]); return dirOf(q[0], q[1]); };
  for (let y = 0; y < 13; y++) for (let x = 0; x < n; x++) { const [a, b] = at(x, y); M.fill(a, b, 1, 1, P.at(x, y)); }
  const pt = o => { const [x, y] = at(o.x, o.y); return { ...o, x, y }; };
  for (const s of P.spikes) M.spikes.push({ ...pt(s), d: turn(s.d) }); for (const s of P.arrows) M.arrows.push({ ...pt(s), d: turn(s.d) }); for (const s of P.jets) M.jets.push({ ...pt(s), d: turn(s.d) }); for (const s of P.guns) M.guns.push({ ...pt(s), d: turn(s.d) });
  for (const s of P.orbs) M.orbs.push(pt(s)); for (const s of P.pats) { const [x2, y2] = at(s.x2, s.y2); M.pats.push({ ...pt(s), x2, y2 }); }
  return n;
}
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function bossLevel(B) {
  const LEAD = 12, TAIL = 12, GAP = 2, len = c => c.reduce((a, k) => a + CHUNKS[k][0] + GAP, 0);
  if (!B.loop) {
    const n = LEAD + len(B.chunks) + TAIL, up = B.d === 2, M = up ? new Level(13, n) : new Level(n, 13), ox = B.d === 1 ? n - 1 : 0, oy = up ? n - 1 : 0, D = DIR[B.d], at = (s, l) => up ? [l, oy - s] : [ox + D[0] * s, l];
    let s = LEAD, i = 0; const tr = []; M.cps = []; for (const c of B.chunks) { if (i && i % 3 === 0) { M.cps.push({ s: (s - 1) * T, x: at(s - 1, 11)[0], y: at(s - 1, 11)[1], g: up ? 3 : 0, f: B.d === 3 ? 1 : -1 }); } if (i % 4 === 2) tr.push(...at(s - 1, 6)); s += stamp(M, c, ...at(s, 0), B.d) + GAP; i++; }
    M.t(...tr.slice(0, 6)); const st = at(9, 11), ex = at(n - 4, 11); M.S(...st, up ? 3 : 0); M.start.f = B.d === 3 ? 1 : -1; M.X(...ex, up ? 3 : 0);
    M.setPath([{ x: up ? 6.5 : ox + (B.d === 1 ? 1 : 0), y: up ? oy + 1 : 6.5, d: B.d, n }], 11, B); return M;
  }
  // The last boss: right, up, then left, around a corner twice
  const a = B.chunks.slice(0, 5), b = B.chunks.slice(5, 8), c = B.chunks.slice(8), na = LEAD + len(a), nb = len(b), nc = len(c) + TAIL, W = Math.max(na, nc) + 13, H = nb + 26, M = new Level(W, H); M.b(0, 0, W, H);
  const X0 = W - 13 - na; M.e(X0 + 1, H - 12, na + 11, 11); M.e(W - 12, 1, 11, H - 2); M.e(W - 13 - nc + 1, 1, nc + 11, 11);
  let s = LEAD; for (const k of a) s += stamp(M, k, X0 + s, H - 13, 3) + GAP; s = 0; for (const k of b) s += stamp(M, k, W - 13, H - 14 - s, 2) + GAP; s = 0; for (const k of c) s += stamp(M, k, W - 14 - s, 0, 1) + GAP;
  M.S(X0 + 9, H - 2); M.X(W - 13 - nc + 4, 11); M.t(X0 + na - 1, H - 7, W - 7, 14, W - 14, 6);
  M.cps = [{ s: (na + 1) * T, x: W - 12, y: H - 2, g: 0, f: 1 }, { s: (na + 6.5 + nb + 5.5) * T, x: W - 2, y: 11, g: 3, f: -1 }];
  M.setPath([{ x: X0, y: H - 6.5, d: 3, n: na + 6.5 }, { x: W - 6.5, y: H - 6.5, d: 2, n: nb + 13 }, { x: W - 6.5, y: 6.5, d: 1, n: nc + 6.5 }], 11, B); return M;
}
function endlessLevel(seed) {
  const R = rng(seed), names = Object.keys(CHUNKS), easy = ["pillars", "forks", "gate", "low", "rollers"], list = []; let n = 12, last = ""; for (let i = 0; i < 90; i++) { let k; do { const pool = i < 5 ? easy : names; k = pool[Math.floor(R() * pool.length)]; } while (k === last); last = k; list.push(k); n += CHUNKS[k][0] + 2; }
  const M = new Level(n + 20, 13); let s = 12; for (const k of list) { if (R() < .75) M.t(s - 1, [2, 6, 10][Math.floor(R() * 3)]); s += stamp(M, k, s, 0, 3) + 2; } M.S(9, 11); M.setPath([{ x: 0, y: 6.5, d: 3, n: n + 20 }], 11, { name: "", sp: 2.1, ramp: .00016, every: 230, seed: seed % 8 }); M.X(n + 15, 11); return M;
}
const LEVELS = []; WORLDS.forEach((W, w) => { W.levels.forEach(([name, make, tip], i) => LEVELS.push({ w, i, name, make, tip })); LEVELS.push({ w, i: W.levels.length, name: W.boss.name, make: () => bossLevel(W.boss), boss: true, tip: w ? "" : "Run! Don't let it catch you." }); });
if (typeof module !== "undefined") module.exports = { WORLDS, LEVELS, CHUNKS, bossLevel, endlessLevel, stamp };

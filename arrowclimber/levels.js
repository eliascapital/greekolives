// Arrow Climber: every room of the tower. Each room is entered bottom left and left through the top right;
// every second room in a level is mirrored. A room is a list of pieces: what x,y[,width[,height]].
//   #  stone (arrows bounce off)     W  wood (arrows stick: side = step, underside = rope)
//   -  plank    k  crumbling plank   x  brambles   *  gold leaf
//   a b  targets that open gates A B for good      t  target that opens gate G for a few seconds
//   F  brazier (lights arrows)       V  vines (burn)
//   s  snail    r  rabbit archer     u  ink bat    > <  crossbow trap (its bolts stick in anything)
//   L  moving beam x,y,w,dx,dy,seconds             O  rolling gear x,y,dx,dy,seconds
"use strict";
const ROOMS = {
  c1: ["W10,5,1,6 #11,5,2,6 W13,5,1,6 -15,3,4 -18,1,4 *20,9", "Arrows stick in wood. Shoot the wooden wall, then jump on your arrows!"],
  c2: ["x7,10,8,1 W10,9,1,2 W15,6,1,5 #16,6,7,5 -18,4,4 W22,0,1,4 *12,7", "You can have 3 arrows in the walls. A 4th one pulls out the oldest."],
  c3: ["W8,7,1,4 #9,7,14,4 A14,3,1,4 #14,2,5,1 -19,5,3 -19,3,3 -19,1,3 a3,3 W1,2,1,6 *2,1", "Shoot the round target to open the gate."],
  c4: ["W6,8 #7,8,16,1 s14,7 W16,5 #1,5,15,1 s6,4 W6,2 #7,2,16,1 s13,1 W22,0,1,2 *2,2", "Snails hate arrows."],
  c5: ["#8,0,1,8 W9,0,1,8 W14,2,1,9 #15,2,8,9 x10,5,1,1 x13,7,1,1 W22,0,1,2 *10,1", "Climb from wall to wall."],
  c6: ["W5,8 #6,8,17,1 s12,10 a21,10 #12,0,1,4 A12,4,1,4 B19,0,3,1 b14,1 W22,0,1,8 W1,1,1,9 *2,0", "Two targets, two gates."],
  c7: ["W12,3,1,8 #13,3,10,8 -19,1,3 u3,7 u8,4 W1,3,1,5 *2,2", "Bats fly back and forth. Shoot them or wait."],
  c8: ["W7,8 #8,8,15,1 s13,7 t4,3 #17,0,1,4 G17,4,1,4 W22,0,1,8 s14,10 *20,10", "A target with a ring of dots only opens its gate for a moment. Shoot and run!"],
  c9: ["x6,10,17,1 W8,8,1,3 W12,5,1,6 W16,3,1,8 -18,2,4 W22,0,1,2 u14,2 *12,2", ""],

  g1: ["x7,10,9,1 W9,3,5,1 #16,8,7,3 W22,2,1,6 -18,1,4 *11,7", "Shoot the underside of a wooden beam and a rope drops down. Swing, then jump!"],
  g2: ["W7,6,1,5 #8,6,3,5 x11,10,6,1 #17,3,6,8 W11,0,5,1 -19,1,3 *14,2", "Up and down climb the rope."],
  g3: ["W8,7,1,4 #9,7,14,4 F11,5 V14,0,2,7 W22,0,1,7 W11,0,2,1 *12,2", "Shoot through the fire to light your arrow. Vines burn."],
  g4: ["x6,10,17,1 W7,2,4,1 W12,7,1,4 W14,2,4,1 #20,6,3,5 W22,0,1,6 *12,4", ""],
  g5: ["W6,8 #7,8,16,1 r17,7 W18,5 #1,5,17,1 r4,4 -19,3,3 -19,1,3 *2,3", "Rabbits shoot back. Their arrows stick in wood too."],
  g6: ["W9,7,1,4 #10,7,13,4 V3,1,3,3 a4,2 F8,4 A16,0,1,7 W22,0,1,7 W12,0,3,1 *13,2", "Something is hiding in the vines."],
  g7: ["#1,7,5,1 W6,7 x8,10,7,1 W9,1,3,1 #15,5,8,6 W22,0,1,5 u11,4 *11,7", ""],
  g8: ["#7,0,1,8 W13,3,1,8 #14,3,9,8 V8,5,5,1 F10,8 r18,2 -19,1,3 *10,1", ""],
  g9: ["x6,10,17,1 W6,8,1,3 W8,1,2,1 #11,7,1,4 W13,1,3,1 #18,6,5,5 W22,0,1,6 r21,5 *11,4", ""],

  k1: ["x6,10,17,1 L8,9,3,0,-5,6 W13,4,3,1 #16,4,7,1 W22,0,1,4 *15,8", "Moving beams are wood too."],
  k2: ["L9,7,2,0,-5,6 #13,2,10,1 W22,0,1,2 -14,5,4 *17,4", "Too high to jump on? Put an arrow in it and ride along."],
  k3: ["x5,10,18,1 k6,9,2 k10,8,2 k14,7,2 W18,4,1,7 #19,4,4,7 W22,0,1,4 *12,5", "Cracked planks fall right after you land on them."],
  k4: ["x6,10,17,1 L4,2,3,12,0,9 #19,6,4,5 W22,0,1,6 *12,7", "Hang on and enjoy the ride."],
  k5: ["W6,8 #7,8,16,1 O9,7,12,0,5 W17,5 #1,5,16,1 O3,4,12,0,5 -19,3,3 -19,1,3 *2,2", "Jump over the gears."],
  k6: ["W8,6,1,5 #9,6,14,5 O11,5,4,0,3 #17,0,1,2 G17,2,1,4 t2,2 W22,0,1,6 *20,3", ""],
  k7: ["x6,10,17,1 L7,9,2,0,-4,5 L12,3,2,0,5,5 #16,3,7,1 W22,0,1,3 O10,3,0,4,4 *10,2", ""],
  k8: ["W7,7,1,4 x8,10,12,1 k9,6,2 W12,1,3,1 k16,5,2 #20,4,3,7 W22,0,1,4 u12,4 *13,7", ""],
  k9: ["#8,0,1,8 L10,9,3,0,-8,8 #14,2,9,9 O9,6,4,0,4 O13,3,-4,0,4 W22,0,1,2 *9,1", ""],

  r1: [">0,9 >0,7 >0,5 #14,5,9,6 W22,0,1,5 *13,3", "Crossbow bolts stick even in stone. Use them as steps!"],
  r2: ["#8,0,1,9 >0,9 >8,5 #13,2,10,9 <13,7 <13,3 W22,0,1,2 *9,1", "Let them build your ladder."],
  r3: ["W7,7,1,4 #8,7,15,4 V13,0,2,7 F10,5 r18,6 W22,0,1,7 W10,0,3,1 *11,2", ""],
  r4: ["x6,10,17,1 L4,2,3,12,0,9 >0,4 #19,5,4,6 W22,0,1,5 *13,7", ""],
  r5: ["W6,8 #7,8,16,1 a21,10 s14,10 #12,0,1,4 A12,4,1,4 #17,0,1,4 B17,4,1,4 b14,1 r20,7 W22,0,1,8 *15,4", ""],
  r6: ["x5,10,18,1 k6,9,2 k10,7,2 k14,5,2 #18,4,5,7 <18,6 W22,0,1,4 *11,4", ""],
  r7: ["x6,10,13,1 W7,2,3,1 W13,2,3,1 O11,3,0,5,3.5 #19,5,4,6 W22,0,1,5 *17,3", ""],
  r8: ["L9,8,2,0,-6,7 #13,2,10,1 r19,1 >0,5 W22,0,1,2 -14,5,4 *17,4", ""],
  r9: ["x6,10,17,1 W8,8,1,3 W11,1,3,1 #17,5,6,6 V19,0,3,1 F20,2 W22,1,1,4 r21,4 *12,7", ""]
};
const WORLDS = [
  { name: "Snail Cellar", boss: "snail", bossName: "The Great Snail", tip: "Its shell is arrow-proof. Aim for the head, and get off the floor when it rolls!", levels: [["First Steps", "c1", "c2", "c3"], ["Snail Trail", "c4", "c5", "c6"], ["Bat Hours", "c7", "c8", "c9"]] },
  { name: "Wild Garden", boss: "rabbit", bossName: "Sir Rabbit", tip: "His shield drops when he draws his bow or hops.", levels: [["Rope Tricks", "g1", "g2", "g3"], ["Rabbit Season", "g4", "g5", "g6"], ["Burning Hedge", "g7", "g8", "g9"]] },
  { name: "Clock Loft", boss: "owl", bossName: "The Clockwork Owl", tip: "Dodge the dive, then shoot while it is stuck. Arrows bounce off folded wings.", levels: [["Wind It Up", "k1", "k2", "k3"], ["Tick Tock", "k4", "k5", "k6"], ["Grinding Gears", "k7", "k8", "k9"]] },
  { name: "Dragon's Crown", boss: "dragon", bossName: "The Ink Dragon", tip: "Shoot into its open mouth. Get above or below the fire!", levels: [["Bolt Ladder", "r1", "r2", "r3"], ["High Wire", "r4", "r5", "r6"], ["Last Page", "r7", "r8", "r9"]] }
];
const ARENAS = {
  snail: "-5,8,4 -15,8,4 -9,5,6 W1,2,1,7 W22,2,1,7",
  rabbit: "W1,1,1,9 W22,1,1,9 -3,8,4 -17,8,4 -10,6,4 -4,3,4 -16,3,4",
  owl: "W1,2,1,8 W22,2,1,8 -5,7,4 -15,7,4 -10,8,4",
  dragon: "W1,1,1,10 W22,1,1,10 -5,8,4 -15,8,4 -10,5,4 W9,0,6,1"
};
// The list the menu shows: 3 levels and a boss per world
const LEVELS = []; WORLDS.forEach((w, i) => { w.levels.forEach((l, j) => LEVELS.push({ w: i, n: j + 1, name: l[0], rooms: l.slice(1) })); LEVELS.push({ w: i, name: w.bossName, boss: w.boss, tip: w.tip, rooms: [] }); });

const RW = 24, RH = 12, CAP = 7;
class Level {
  constructor(rooms, boss) {
    this.boss = boss; this.n = boss ? 1 : rooms.length; this.names = rooms; this.h = boss ? RH + 1 : this.n * RH + CAP; this.g = []; this.ents = []; this.tips = []; this.gold = [];
    for (let y = 0; y < this.h; y++) this.g.push(("#" + ".".repeat(RW - 2) + "#").split(""));
    if (boss) { this.g[0].fill("#"); this.put(ARENAS[boss], 1, false, 0); return; }
    this.g[0].fill("#"); const last = this.n % 2 === 1; this.g[CAP - 1].fill("#"); this.hole(CAP - 1, this.n); this.door = { x: last ? 5 : 18, y: CAP - 2 };
    rooms.forEach((r, i) => { this.tips.push(ROOMS[r][1]); this.put(ROOMS[r][0], this.top(i), i % 2 === 1, i); if (i) this.hole(this.top(i) + RH - 1, i); });
  }
  top(i) { return this.boss ? 1 : CAP + (this.n - 1 - i) * RH; }
  hole(y, i) { for (let x = 2; x < 5; x++) this.g[y][i % 2 ? RW - 1 - x : x] = "-"; }
  put(src, top, mir, room) {
    this.g[top + RH - 1].fill("#"); const E = []; this.ents[room] = E; this.gold[room] = null;
    for (const p of src.split(" ")) {
      const c = p[0], [x, y, a = 1, b = 1, d, e] = p.slice(1).split(",").map(Number), flip = (q, w) => mir ? RW - q - w : q;
      if (c === "L") E.push({ k: "lift", bx: flip(x, a) * T, by: (top + y) * T, w: a * T, dx: (mir ? -b : b) * T, dy: d * T, p: e });
      else if (c === "O") E.push({ k: "gear", bx: (flip(x, 1) + .5) * T, by: (top + y + .5) * T, dx: (mir ? -a : a) * T, dy: b * T, p: d });
      else if (c === "s" || c === "r" || c === "u") E.push({ k: { s: "snail", r: "rabbit", u: "bat" }[c], x: (flip(x, 1) + .5) * T, y: (top + y + .5) * T, d: mir ? -1 : 1 });
      else if (c === "*") this.gold[room] = { x: (flip(x, 1) + .5) * T, y: (top + y + .5) * T };
      else for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const X = flip(x + i, 1), ch = mir && c === ">" ? "<" : mir && c === "<" ? ">" : c; this.g[top + y + j][X] = ch; if (c === ">" || c === "<") E.push({ k: "trap", x: X, y: top + y + j, d: ch === ">" ? 1 : -1, n: E.filter(q => q.k === "trap").length }); }
    }
  }
  at(x, y) { return y < 0 || y >= this.h || x < 0 || x >= RW ? "#" : this.g[y][x]; }
}
// Endless tower: a shuffled pile of rooms, easy ones first
function endlessRooms(rnd) { const all = Object.keys(ROOMS), out = []; let bag = []; const ease = all.filter(r => r[0] === "c" && r !== "c1"); for (let i = 0; i < 120; i++) { const pool = i < 3 ? ease : all.slice(1); bag = bag.filter(r => pool.includes(r)); if (!bag.length) bag = pool.filter(r => r !== out[i - 1]); out.push(bag.splice(rnd() * bag.length | 0, 1)[0]); } return out; }
if (typeof module !== "undefined") Object.assign(globalThis, { ROOMS, WORLDS, LEVELS, Level, RW, RH, CAP, endlessRooms });

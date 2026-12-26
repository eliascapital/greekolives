// Colosseum Clash: menus, betting, the career, 1v1 and online play.
"use strict";
const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search);
const cv = $("game"), cx = cv.getContext("2d"), ui = $("ui"), hud = $("hud");

// ---------- Save ----------
const SAVE = Object.assign({ coins: 500, best: 500, betW: 0, betL: 0, career: {}, last: "murmillo" }, (() => { try { return JSON.parse(localStorage.getItem("colosseum")) || {}; } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem("colosseum", JSON.stringify(SAVE)); } catch (e) {} };
const career = t => SAVE.career[t] || (SAVE.career[t] = { n: 1, gold: 0, up: {} });
const upsOf = t => (SAVE.career[t] || { up: {} }).up;

// ---------- State ----------
const G = { mode: "menu", world: null, phase: "demo", pt: 0, speed: 1, acc: 0, now: 0, hype: 0, slow: 0, stop: 0, shake: 0, paused: false };
const FX = [], cam = { x: 640, y: 360, z: 1 };
let V = null, B = null; // the 1v1 match and the bet

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = n => Math.round(n).toLocaleString("en-US");

function show(html, cls = "dim", wrap = "") {
  ui.className = "on " + cls; ui.innerHTML = `<div class="wrap ${wrap}">${html}</div>`; ui.scrollTop = 0;
  ui.querySelectorAll("canvas[data-t]").forEach(k => portrait(k, k.dataset.t, +k.dataset.team || 0, k.dataset.up ? JSON.parse(k.dataset.up) : {}));
}
function hide() { ui.className = ""; ui.innerHTML = ""; if (document.activeElement) document.activeElement.blur(); }
function on(id, fn) { const e = $(id); if (e) e.onclick = () => { Snd.init(); Snd.play("click"); fn(e); }; }
function banner(text, sub = "", ms = 1300) { const b = $("banner"); b.innerHTML = esc(text).replace(/\d+/g, '<span class="n">$&</span>') + (sub ? `<small>${esc(sub)}</small>` : ""); b.classList.add("on"); clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove("on"), ms); }
function portrait(k, type, team, up, o = {}) {
  k.width = k.height = 240; const c = k.getContext("2d"), f = makeFighter({ type, team, up, look: 2 + HUMAN_TYPES.indexOf(type) * 7, boss: k.dataset.boss === "1" });
  f.x = TYPES[type].beast ? 112 : 108; f.y = 212; f.scale = (TYPES[type].beast ? 1.35 : 1.52) / depth(212); f.cd = 0; drawFighter(c, f, 1.3);
}
function tools() {
  const f = G.mode !== "menu";
  $("bmenu").hidden = !f || (ui.classList.contains("on") && G.mode !== "bet"); $("bspeed").hidden = !(G.mode === "bet" && G.phase !== "pick"); $("bspeed").textContent = G.speed + "x speed";
  $("bsfx").classList.toggle("off", !Snd.sfx); $("bmus").classList.toggle("off", !Snd.music);
  $("touch").classList.toggle("on", touchOn && (G.mode === "career" || G.mode === "versus") && !ui.classList.contains("on") && !(V && !V.net && G.mode === "versus"));
}

// ---------- Starting a fight ----------
function begin(fighters, opt = {}) {
  G.world = new World(fighters, { rage: opt.rage }); G.phase = "intro"; G.pt = opt.intro || 1.5; G.acc = 0; G.slow = 0; G.stop = 0; G.paused = false; FX.length = 0;
  for (const f of fighters) { f.walk = 0; f.showHp = f.hp; }
  buildHud(); Snd.play("horn"); Snd.cheer(.5, 1);
}
function demo() {
  const n = 2 + (Math.random() * 3 | 0); G.mode = "menu"; G.speed = 1; V = null; B = null;
  G.world = new World(Array.from({ length: n * 2 }, (_, i) => makeFighter({ type: pick(Object.keys(TYPES)), team: i % 2, skill: .6 }))); G.phase = "demo"; G.paused = false; FX.length = 0;
  hud.className = ""; $("hint").innerHTML = "";
}

// ---------- Menu ----------
function menu() {
  if (NET.role || NET.peer) netStop();
  demo();
  const best = Object.values(SAVE.career).reduce((m, c) => Math.max(m, c.n), 0);
  show(`<h1>Colosseum<small>Clash</small></h1>
    <div class="modes">
      <button class="mode" id="mbet"><b>Betting</b>Random gladiators clash. Pick a side and bet your ${fmt(SAVE.coins)} coins.</button>
      <button class="mode" id="mcar"><b>Fighter</b>${best > 1 ? "Your best gladiator is on fight " + best + "." : "Start with nothing, train up and fight harder and harder rivals."}</button>
      <button class="mode" id="mvs"><b>1v1</b>Fight a friend on this computer or online.</button>
      <button class="alt" id="mhow">Controls</button>
    </div>`, "", "menu");
  on("mbet", betStart); on("mcar", pickCareer); on("mvs", () => versusScreen()); on("mhow", () => howTo(menu)); tools();
}
const KEYS = [["Move", "WASD or arrows", "WASD", "Arrows"], ["Attack", "J or F", "F", "K"], ["Heavy attack", "K or G", "G", "L"], ["Special move", "L or H", "H", ";"], ["Block (hold)", "Shift or V", "V", ","], ["Dodge roll", "Space or B", "B", "."]];
function keyTable(two) { return `<div class="keys" style="grid-template-columns:repeat(${two ? 3 : 2},auto)">${two ? "<b></b><b>Player 1</b><b>Player 2</b>" : ""}${KEYS.map(k => `<span>${k[0]}</span>` + (two ? `<span><kbd>${k[2]}</kbd></span><span><kbd>${k[3]}</kbd></span>` : `<span><kbd>${k[1]}</kbd></span>`)).join("")}</div>`; }
function howTo(back) {
  show(`<div class="panel"><h2 style="font-size:2.2rem;margin-bottom:1rem">Controls</h2>
    <div style="display:flex;gap:3rem;flex-wrap:wrap"><div><h3>Playing alone or online</h3><br>${keyTable(false)}</div><div><h3>Two on one keyboard</h3><br>${keyTable(true)}</div></div>
    <p style="max-width:52rem"><b>Win over the crowd:</b> mix up your moves and do perfect blocks to fill the orange Cheers bar. When it fills up, the crowd throws in a gift: bread heals you, a gold laurel makes you hit harder, and winged sandals make you faster. Anyone can grab it, so be quick! Using the same move again and again bores the crowd.</p><p style="max-width:52rem">Block at the very last moment for a perfect block, which stuns your attacker. Blocking, dodging and swinging all use stamina, the yellow bar. Game controllers work too. Esc pauses, M turns the music off.</p>
    <button id="back">Back</button></div>`); on("back", back); tools();
}

// ---------- Betting ----------
function betStart() { G.mode = "bet"; B = { team: null, stake: Math.min(50, SAVE.coins) }; newMatch(); }
function makeMatch() {
  const r = Math.random(), teams = r < .7 ? 2 : r < .88 ? 3 : 4, max = teams === 2 ? 10 : teams === 3 ? 6 : 4, base = 1 + (Math.random() * max | 0), list = [];
  for (let t = 0; t < teams; t++) {
    let n = clamp(base + Math.round(rnd(-1.6, 1.6)), 1, max), theme = Math.random() < .2 ? pick(Object.keys(TYPES)) : null;
    const giant = base >= 3 && Math.random() < .13; // one huge champion against a crowd
    if (giant) { list.push({ type: pick(Object.keys(TYPES)), team: t, level: 6 + (Math.random() * 5 | 0), scale: 1.32, hpMul: .9 + base * .62, dmgMul: 1.1 + base * .1, boss: true, skill: .8 }); continue; }
    const lv = 5 + (base - n) * 1.4;
    for (let i = 0; i < n; i++) list.push({ type: theme || pick(Object.keys(TYPES)), team: t, level: clamp(Math.round(lv + rnd(-3.4, 3.4)), 1, 10), skill: rnd(.35, .8) });
  }
  return { teams, list };
}
function newMatch(tries = 0) {
  const m = makeMatch(); B.m = m; B.team = null; B.odds = null; B.sims = 0; B.wins = Array(m.teams).fill(0); B.tries = tries; B.busy = true; G.speed = 1;
  if (SAVE.coins < 10) { SAVE.coins = 100; save(); B.gift = true; }
  B.stake = clamp(B.stake || 50, 10, SAVE.coins);
  G.world = new World(m.list.map(o => makeFighter(o))); m.list.forEach((o, i) => { o.name = G.world.f[i].name; o.look = G.world.f[i].look; });
  G.phase = "pick"; FX.length = 0; hud.className = ""; $("hint").innerHTML = ""; betScreen();
}
// The bookies secretly run the same fight many times to see who usually wins.
function bookies() {
  if (!B || !B.busy || G.phase !== "pick") return;
  const N = 60, t0 = performance.now();
  while (B.sims < N && performance.now() - t0 < 9) { const w = quickFight(() => B.m.list.map(o => makeFighter(o))); if (w.winner !== null) B.wins[w.winner]++; B.sims++; }
  if (B.sims >= N) {
    if (Math.max(...B.wins) > N * .92 && B.tries < 6) { const g = B.gift; newMatch(B.tries + 1); B.gift = g; return; }
    B.busy = false; B.odds = B.wins.map(w => Math.max(1.05, Math.min(15, Math.round(.95 / ((w + .7) / (N + .7 * B.wins.length)) * 20) / 20))); betScreen();
  }
}
function betScreen() {
  const m = B.m, tm = [...Array(m.teams).keys()].map(t => {
    const l = m.list.filter(o => o.team === t), by = {}; for (const o of l) (by[o.type] = by[o.type] || []).push(o.level);
    return `<button class="team ${B.team === t ? "on" : ""}" data-team="${t}" style="background:${TEAMS[t].d}"><span class="top"><span>${TEAMS[t].name}</span><span class="odds">${B.odds ? "Pays " + B.odds[t].toFixed(2) + "x" : "..."}</span></span>
      <span>${l[0].boss ? "1 giant champion" : l.length + (l.length === 1 ? " fighter" : " fighters")}</span>
      <ul>${Object.entries(by).map(([k, v]) => `<li>${v.length > 1 ? v.length + " " + plural(k) : TYPES[k].name} <span style="font-weight:500">lv ${[Math.min(...v), Math.max(...v)].filter((x, i, a) => !i || x !== a[0]).join("-")}</span></li>`).join("")}</ul></button>`;
  }).join("");
  const win = B.odds && B.team !== null ? Math.floor(B.stake * B.odds[B.team]) : 0;
  show(`<div class="cards">${tm}</div>
    <div class="panel betbar">
      <span class="coin" title="Your coins">${fmt(SAVE.coins)}</span>
      ${[10, 50, 250].map(v => `<button class="alt" data-add="${v}">+${v}</button>`).join("")}<button class="alt" data-set="half">Half</button><button class="alt" data-set="all">All in</button><button class="alt" data-set="min">Clear</button>
      <span class="stake">Your bet<br><b class="cz" style="font-size:1.7rem">${fmt(B.stake)}</b></span>
      <button class="big" id="go" ${B.team === null || !B.odds ? "disabled" : ""}>${!B.odds ? "Working out the odds..." : B.team === null ? "Pick a side" : "Fight! Win " + fmt(win)}</button>
      <button class="alt" id="skip">New matchup</button>
    </div>${B.gift ? `<div class="panel" style="position:absolute;top:44%;padding:.8rem 1.4rem">You were out of coins, so the Emperor gave you 100.</div>` : ""}`, "", "bet");
  ui.querySelectorAll("[data-team]").forEach(b => b.onclick = () => { Snd.init(); Snd.play("click"); B.team = +b.dataset.team; B.gift = false; betScreen(); });
  ui.querySelectorAll("[data-add]").forEach(b => b.onclick = () => { Snd.init(); Snd.play("click"); B.stake = Math.min(SAVE.coins, (B.fresh ? 0 : B.stake) + +b.dataset.add); B.fresh = false; betScreen(); });
  ui.querySelectorAll("[data-set]").forEach(b => b.onclick = () => { Snd.init(); Snd.play("click"); const s = b.dataset.set; B.stake = s === "all" ? SAVE.coins : s === "half" ? Math.max(10, Math.floor(SAVE.coins / 2)) : 10; B.fresh = s === "min"; betScreen(); });
  on("skip", () => { B.gift = false; newMatch(); }); on("go", betGo); tools();
}
const plural = k => ({ murmillo: "Murmillones", retiarius: "Retiarii", thraex: "Thraeces", hoplomachus: "Hoplomachi", dimachaerus: "Dimachaeri", cestus: "Cestus fighters", lion: "Lions" }[k]);
function betGo() {
  if (B.team === null || !B.odds || B.stake > SAVE.coins || G.phase !== "pick") return;
  B.gift = false; B.before = SAVE.coins; SAVE.coins -= B.stake; save(); // paid up front, so closing the page can't undo a loss
  hide(); begin(B.m.list.map(o => makeFighter(o)), { intro: 1.2 });
  banner("Fight!", `${fmt(B.stake)} coins on ${TEAMS[B.team].name}`); tools();
}
function betEnd(w) {
  const won = w === B.team, draw = w === null, pay = draw ? B.stake : won ? Math.floor(B.stake * B.odds[B.team]) : 0;
  SAVE.coins += pay; if (won) SAVE.betW++; else if (!draw) SAVE.betL++; SAVE.best = Math.max(SAVE.best, SAVE.coins); save();
  Snd.play(won ? "coin" : draw ? "click" : "lose"); G.speed = 1;
  const mvp = G.world.f.slice().sort((a, b) => b.kills - a.kills)[0];
  show(`<div class="panel" style="text-align:center;min-width:30rem"><h2 style="font-size:2.8rem">${draw ? "Nobody survived" : TEAMS[w].name + " wins"}</h2>
    <p style="font-size:1.45rem">${draw ? "You get your bet back." : won ? `You won ${fmt(pay)} coins.` : `You lost ${fmt(B.stake)} coins.`}</p>
    <p>Best fighter: ${esc(mvp.name)} the ${TYPES[mvp.type].name} (${TEAMS[mvp.team].name}) beat ${mvp.kills}.</p>
    <p><span class="coin">${fmt(SAVE.coins)}</span> &nbsp; Bets won: ${SAVE.betW} of ${SAVE.betW + SAVE.betL}. Richest ever: ${fmt(SAVE.best)}.</p>
    <div class="row"><button class="big" id="again">Next matchup</button><button class="alt" id="quit">Main menu</button></div></div>`, "dim");
  on("again", () => newMatch()); on("quit", menu); tools();
}

// ---------- Fighter career ----------
const UPS = [["str", "Strength", "+10% damage"], ["hp", "Health", "+12% health"], ["arm", "Armor", "Take less damage"], ["spd", "Speed", "Move and swing faster"], ["sta", "Stamina", "+12% stamina"], ["spc", "Special move", "Stronger, ready sooner"]];
const UPMAX = 12, upCost = l => Math.round(45 * Math.pow(1.24, l) / 5) * 5;
const BOSSES = ["Flamma the Undefeated", "Invictus", "Ursus the Bear", "Carpophorus", "Crixus the Gaul", "Tetraites", "Commodus", "The Minotaur's Son"];
const TITLES = [[1, "Tiro"], [4, "Veteran"], [8, "Fourth Sword"], [12, "Third Sword"], [16, "Second Sword"], [20, "First Sword"], [26, "Champion of Rome"], [36, "Living Legend"], [51, "Son of Mars"]];
const titleOf = n => TITLES.filter(t => n >= t[0]).pop()[1];
function encounter(type, n) {
  const R = seeded(n * 7919 + type.length * 131 + type.charCodeAt(0)), p = a => a[(R() * a.length) | 0], skill = Math.min(.95, .06 + n * .05), level = 1 + (n - 1) * 1.3 + n * n * .012;
  R(); R();
  const one = (o = {}) => Object.assign({ type: p(HUMAN_TYPES), team: 1, level, skill, name: p(NAMES), look: (R() * 1e6) | 0, up: { arm: Math.min(9, n / 3 | 0), str: Math.min(9, n / 3 | 0) }, raw: true }, o);
  if (n % 5 === 0) return { kind: "Boss fight", foes: [one({ name: BOSSES[(n / 5 - 1) % BOSSES.length], boss: true, scale: 1.26, hpMul: 1.5, dmgMul: 1.1 })] };
  if (n % 10 === 7) { const k = Math.min(4, 1 + Math.ceil(n / 14)); return { kind: "Beast hunt", foes: Array.from({ length: k }, () => one({ type: "lion", name: p(LION_NAMES), hpMul: .5, dmgMul: .52 })) }; }
  if (n % 5 === 3 && n > 3) { const k = n > 20 ? 3 : 2; return { kind: k + " against 1", foes: Array.from({ length: k }, () => one({ hpMul: k === 3 ? .4 : .55, dmgMul: k === 3 ? .5 : .62 })) }; }
  return { kind: "Duel", foes: [one(n === 1 ? { hpMul: .7, dmgMul: .8 } : {})] };
}
// Gear on rivals is only for looks: their strength comes from their level.
function foe(o) { const f = makeFighter(Object.assign({}, o, { up: {} })); f.up = o.up; return f; }
const reward = n => Math.round((70 + n * 17) * (n % 5 === 0 ? 1.8 : 1) / 5) * 5;

function typePicker(sel, label) {
  return `<div class="types">${HUMAN_TYPES.map(t => `<button class="tcard ${t === sel ? "on" : ""}" data-type="${t}"><canvas data-t="${t}" data-team="${label || 0}" data-up='${JSON.stringify(upsOf(t))}'></canvas><b>${TYPES[t].name}</b><span>${TYPES[t].kit}</span></button>`).join("")}</div>`;
}
function typeInfo(t) {
  const T = TYPES[t];
  return `<div class="info panel"><div><h3 style="font-size:1.6rem">${T.name}</h3><p style="margin:.4rem 0"><b>${T.special}:</b> ${T.specialText}</p><p style="margin:0">${T.plus}. ${T.minus}.</p></div>
    <div>${["Health", "Power", "Speed", "Reach"].map((n, i) => `<div class="stat"><span>${n}</span><span class="pips">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= T.bars[i] ? "on" : ""}"></i>`).join("")}</span></div>`).join("")}</div></div>`;
}
function pickCareer() {
  const s = SAVE.last, c = SAVE.career[s];
  show(`<h2 style="font-size:2.6rem">Choose your gladiator</h2>${typePicker(s)}${typeInfo(s)}
    <div class="row"><button class="big" id="go">${c && c.n > 1 ? "Continue at fight " + c.n : "Start as a " + TYPES[s].name}</button><button class="alt" id="back">Back</button></div>`);
  ui.querySelectorAll("[data-type]").forEach(b => b.onclick = () => { Snd.init(); Snd.play("click"); SAVE.last = b.dataset.type; save(); pickCareer(); });
  on("go", () => { G.type = SAVE.last; career(G.type); save(); school(); }); on("back", menu); tools();
}
function school(msg = "") {
  if (G.phase !== "demo") demo();
  G.mode = "menu"; const t = G.type, c = career(t), e = encounter(t, c.n);
  show(`<div class="train"><div><canvas data-t="${t}" data-up='${JSON.stringify(c.up)}'></canvas></div>
      <div><div class="row" style="justify-content:space-between;margin-bottom:.7rem"><div><h2 style="font-size:2rem">${TYPES[t].name}, ${titleOf(c.n)}</h2>${msg ? esc(msg) : `${c.n - 1} ${c.n === 2 ? "win" : "wins"} so far`}</div><span class="coin">${fmt(c.gold)}</span></div>
      <div class="ups">${UPS.map(([k, n, d]) => { const l = c.up[k] || 0, m = l >= UPMAX; return `<button class="up" data-up="${k}" ${m || c.gold < upCost(l) ? "disabled" : ""}><b>${n}</b><em>${k === "spc" ? TYPES[t].special + ": s" + d.slice(1) : d}</em><span class="cost">${m ? "Max" : fmt(upCost(l))}</span><span class="pips">${Array.from({ length: UPMAX }, (_, i) => `<i class="${i < l ? "on" : ""}"></i>`).join("")}</span></button>`; }).join("")}</div></div></div>
    <div class="panel foe"><canvas data-t="${e.foes[0].type}" data-team="1" data-boss="${e.foes[0].boss ? 1 : 0}" data-up='${JSON.stringify(e.foes[0].up)}' style="width:7rem;height:7rem;background:var(--sand);border-radius:.3rem"></canvas>
      <div style="flex:1"><h3 style="font-size:1.6rem">Fight ${c.n}: ${e.kind}</h3>${e.foes.map(f => esc(f.name) + " the " + TYPES[f.type].name).join(", ")}<br>Win ${fmt(reward(c.n))} gold</div>
      <button class="big" id="go">Enter the arena</button><button class="alt" id="how">Controls</button><button class="alt" id="back">Back</button></div>`);
  ui.querySelectorAll("button[data-up]").forEach(b => b.onclick = () => { const k = b.dataset.up, l = c.up[k] || 0, p = upCost(l); if (c.gold < p || l >= UPMAX) return; Snd.init(); c.gold -= p; c.up[k] = l + 1; save(); school(); Snd.play("buy"); });
  on("go", careerFight); on("how", () => howTo(() => school())); on("back", pickCareer); tools();
}
function careerFight() {
  const t = G.type, c = career(t), e = encounter(t, c.n);
  G.mode = "career"; G.speed = 1; hide();
  const me = makeFighter({ type: t, team: 0, up: c.up, ctl: "p0", name: "You", look: 2 + HUMAN_TYPES.indexOf(t) * 7 }); me.me = true;
  begin([me, ...e.foes.map(foe)], { rage: 75 }); banner("Fight " + c.n, e.kind + (e.foes.length === 1 ? ": " + e.foes[0].name : ""), 1700); hints(); tools();
}
function careerEnd(w) {
  const c = career(G.type), n = c.n, won = w === 0;
  const pay = won ? reward(n) : Math.round(reward(n) * .3 / 5) * 5; c.gold += pay; const old = titleOf(n); if (won) c.n++; save();
  Snd.play(won ? "horn" : "lose"); const t2 = titleOf(c.n), free = won && n === 25;
  show(`<div class="panel" style="text-align:center;max-width:44rem"><h2 style="font-size:3rem">${free ? "Freedom!" : won ? "Victory" : "Defeated"}</h2>
    <p style="font-size:1.35rem">${free ? "The Emperor hands you the wooden sword. You are free, but Rome wants more." : won ? (n % 5 === 0 ? "The crowd chants your name. The boss is beaten." : "The crowd roars for you.") : "The crowd spares you. Train up and try that fight again."}</p>
    ${t2 !== old ? `<p class="cz" style="font-size:1.4rem;color:#b84a14">New rank: ${t2}</p>` : ""}<p><span class="coin">+${fmt(pay)}</span></p>
    <div class="row"><button class="big" id="go">Train</button>${won ? "" : `<button id="retry">Fight again</button>`}<button class="alt" id="quit">Main menu</button></div></div>`);
  on("go", () => school()); on("retry", careerFight); on("quit", menu); tools();
}

// ---------- 1v1 ----------
const VS = { a: "murmillo", b: "thraex", ups: false, tab: "local" };
function versusScreen(msg = "") {
  const loc = VS.tab === "local";
  show(`<div class="row"><h2 style="font-size:2.4rem;margin-right:1rem">1v1</h2><button id="tl" class="${loc ? "" : "alt"}">Same computer</button><button id="to" class="${loc ? "alt" : ""}">Online</button></div>
    ${loc ? `<h3>Player 1</h3><div id="pa" style="width:100%;display:contents">${vsRow("a", 0)}</div><h3>Player 2</h3>${vsRow("b", 1)}` : typePicker(VS.a) + typeInfo(VS.a)}
    <div class="row"><button class="alt" id="ups">${VS.ups ? "Using Fighter mode upgrades" : "Even fight, no upgrades"}</button>
    ${loc ? `<button class="big" id="go">Fight, first to 2</button>` : `<button class="big" id="host">Host a match</button><span>or</span><input id="code" maxlength="4" placeholder="CODE" aria-label="Room code" autocomplete="off"><button id="join">Join</button>`}
    <button class="alt" id="back">Back</button></div><p id="nmsg" style="margin:0;min-height:1.5em;font-weight:700">${esc(msg)}</p>`);
  ui.querySelectorAll("[data-type]").forEach(b => b.onclick = () => { Snd.init(); Snd.play("click"); VS[b.dataset.p || "a"] = b.dataset.type; const code = $("code") && $("code").value; versusScreen(); if (code) $("code").value = code; });
  on("tl", () => { VS.tab = "local"; versusScreen(); }); on("to", () => { VS.tab = "online"; versusScreen(); }); on("ups", () => { VS.ups = !VS.ups; versusScreen(); });
  on("go", localStart); on("host", () => netHost()); on("join", () => netJoin($("code").value)); on("back", menu);
  if ($("code")) $("code").onkeydown = e => { if (e.key === "Enter") netJoin($("code").value); }; tools();
}
function vsRow(p, team) { return `<div class="types" style="max-width:56rem">${HUMAN_TYPES.map(t => `<button class="tcard ${VS[p] === t ? "on" : ""}" data-p="${p}" data-type="${t}"><canvas data-t="${t}" data-team="${team}" data-up='${JSON.stringify(VS.ups ? upsOf(t) : {})}'></canvas><b>${TYPES[t].name}</b></button>`).join("")}</div>`; }
const vsOpt = (type, team, ups, ctl, name) => ({ type, team, up: ups || {}, ctl, name, hpMul: 1.35, look: 2 + HUMAN_TYPES.indexOf(type) * 7 + team * 3 });
function localStart() {
  V = { wins: [0, 0], round: 1, net: null, names: ["Player 1", "Player 2"] };
  V.opts = [vsOpt(VS.a, 0, VS.ups && upsOf(VS.a), "p0", "Player 1"), vsOpt(VS.b, 1, VS.ups && upsOf(VS.b), "p1", "Player 2")]; round();
}
function round() {
  G.mode = "versus"; G.speed = 1; hide();
  const fs = V.opts.map(o => makeFighter(o)); begin(fs, { rage: 60, intro: 1.8 });
  if (V.net === "host") { fs[0].me = true; send({ t: "round", round: V.round, wins: V.wins, opts: V.opts, ids: fs.map(f => f.id) }); }
  banner("Round " + V.round, TYPES[fs[0].type].name + " against " + TYPES[fs[1].type].name, 1500); hints(); tools();
}
function roundEnd(w) { // same computer or host
  if (w !== null) V.wins[w]++; V.round++;
  const over = Math.max(...V.wins) >= 2; if (V.net) send({ t: "end", w, wins: V.wins, over });
  roundShow(w, over); if (!over) V.next = 2.2;
}
function roundShow(w, over) {
  buildHud(); if (!over) { banner(w === null ? "Draw" : V.names[w] + " takes it", V.wins.join(" - "), 1900); return; }
  const mine = V.net ? (V.net === "host" ? 0 : 1) : null; V.again = [false, false];
  Snd.play(mine === null || mine === w ? "horn" : "lose");
  show(`<div class="panel" style="text-align:center"><h2 style="font-size:3rem">${mine === null ? esc(V.names[w]) + " wins" : mine === w ? "You win" : "You lose"}</h2><p style="font-size:1.6rem" class="n">${V.wins.join(" - ")}</p>
    ${V.net ? `<p>Change gladiator for the rematch:</p><div class="row" style="margin-bottom:1rem">${HUMAN_TYPES.map(t => `<button class="${VS.a === t ? "" : "alt"}" data-type="${t}">${TYPES[t].name}</button>`).join("")}</div>` : ""}
    <div class="row"><button class="big" id="again">Rematch</button>${V.net ? "" : `<button id="chg">Change gladiators</button>`}<button class="alt" id="quit">Main menu</button></div><p id="nmsg" style="font-weight:700"></p></div>`);
  ui.querySelectorAll("[data-type]").forEach(b => b.onclick = () => { if ($("again").disabled) return; VS.a = b.dataset.type; Snd.play("click"); ui.querySelectorAll("[data-type]").forEach(x => x.classList.toggle("alt", x !== b)); });
  on("again", () => {
    if (!V.net) { localStart(); return; }
    $("again").disabled = true; $("nmsg").textContent = "Waiting for your friend...";
    if (V.net === "host") { V.again[0] = true; V.opts[0] = vsOpt(VS.a, 0, V.ups && upsOf(VS.a), "p0", V.names[0]); tryRematch(); } else send({ t: "again", type: VS.a, up: upsOf(VS.a) });
  });
  on("chg", () => { demo(); versusScreen(); }); on("quit", menu); tools();
}
function tryRematch() { if (V.again[0] && V.again[1]) { V.wins = [0, 0]; V.round = 1; round(); } }

// ---------- Online (PeerJS: the host runs the fight, the guest sends button presses) ----------
const NET = { role: null, peer: null, conn: null, heard: 0, snap: 0, tick: 0 };
const peerOptions = () => { const h = qs.get("peerhost"); return h ? { host: h.split(":")[0], port: +h.split(":")[1] || 9000, path: "/", secure: false } : {}; }; // peerhost is only for local testing
const loadPeer = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "../treesimulator/peerjs.min.js"; s.onload = ok; s.onerror = no; document.head.append(s); });
const send = m => { if (NET.conn && NET.conn.open) try { NET.conn.send(m); } catch (e) {} };
const nmsg = t => { const e = $("nmsg"); if (e) e.textContent = t; };
const roomId = c => "colosseumclash-" + c.toLowerCase();
function netStop() { const p = NET.peer, c = NET.conn; NET.role = NET.peer = NET.conn = null; if (c) try { c.close(); } catch (e) {} if (p) try { p.destroy(); } catch (e) {} }
function netLost() { if (!NET.role) return; netStop(); demo(); VS.tab = "online"; versusScreen("Your friend left the match."); }
const cleanUp = u => { const o = {}; for (const [k] of UPS) o[k] = clamp(Math.floor(+((u || {})[k])) || 0, 0, UPMAX); return o; };
const cleanType = t => HUMAN_TYPES.includes(t) ? t : "murmillo";
async function netHost(tries = 0) {
  nmsg("Opening the gates..."); try { await loadPeer(); } catch (e) { nmsg("Couldn't load online play. Check your internet and try again."); return; }
  netStop(); const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ", code = Array.from({ length: 4 }, () => pick([...abc])).join(""), peer = new Peer(roomId(code), peerOptions()); NET.peer = peer;
  peer.on("open", () => { if (NET.peer !== peer) return; show(`<div class="panel" style="text-align:center"><h2>Room code</h2><div class="code" id="room">${code}</div><p>Your friend opens 1v1, picks Online, types this code and presses Join.<br>The fight starts as soon as they join.</p><button class="alt" id="back">Cancel</button></div>`); on("back", () => { netStop(); versusScreen(); }); tools(); });
  peer.on("error", e => { if (NET.peer !== peer || NET.role) return; if (e.type === "unavailable-id" && tries < 5) return netHost(tries + 1); netStop(); versusScreen("Online play isn't reachable right now (" + e.type + "). Your network may block it."); });
  peer.on("connection", c => {
    if (NET.conn) { c.on("open", () => { c.send({ t: "full" }); setTimeout(() => c.close(), 500); }); return; }
    NET.conn = c; c.on("data", m => { if (NET.conn === c) hostGot(m); }); c.on("close", () => { if (NET.conn === c) { if (NET.role) netLost(); else NET.conn = null; } });
  });
}
function hostGot(m) {
  NET.heard = performance.now(); if (!m) return;
  if (m.t === "hi" && !NET.role) {
    NET.role = "host"; const ty = cleanType(m.type);
    V = { wins: [0, 0], round: 1, net: "host", ups: VS.ups, names: ["Host", "Challenger"] };
    V.opts = [vsOpt(VS.a, 0, VS.ups && upsOf(VS.a), "p0", V.names[0]), vsOpt(ty, 1, VS.ups && cleanUp(m.up), "net", V.names[1])]; round();
  } else if (!V || V.net !== "host") return;
  else if (m.t === "i") { const f = G.world.f[1]; f.in.mx = clamp(+m.x || 0, -1, 1); f.in.my = clamp(+m.y || 0, -1, 1); f.in.b = !!m.b; }
  else if (m.t === "a") { if ("lhsd".includes(m.k) && G.phase === "fight") { G.world.f[1].want = m.k; G.world.f[1].wantT = .22; } }
  else if (m.t === "again" && V.again) { V.again[1] = true; V.opts[1] = vsOpt(cleanType(m.type), 1, V.ups && cleanUp(m.up), "net", V.names[1]); nmsg("Your friend wants a rematch."); tryRematch(); }
}
async function netJoin(raw) {
  const code = (raw || "").trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(code)) { nmsg("Room codes are 4 letters."); return; }
  nmsg("Looking for the match..."); try { await loadPeer(); } catch (e) { nmsg("Couldn't load online play. Check your internet and try again."); return; }
  netStop(); const peer = new Peer(undefined, peerOptions()); NET.peer = peer;
  const nope = t => { if (NET.peer === peer && !NET.role) { netStop(); nmsg(t); } };
  setTimeout(() => nope("Couldn't connect. Check the code, or your network may block online play."), 12000);
  peer.on("error", e => nope(e.type === "peer-unavailable" ? "No match with that code. Check the letters." : "Online play isn't reachable right now (" + e.type + "). Your network may block it."));
  peer.on("open", () => {
    const c = peer.connect(roomId(code), { reliable: true }); NET.conn = c;
    c.on("open", () => c.send({ t: "hi", type: VS.a, up: upsOf(VS.a) }));
    c.on("data", m => { if (NET.conn === c) guestGot(m); }); c.on("close", () => { if (NET.conn === c) netLost(); });
  });
}
const ST = ["idle", "light", "heavy", "special", "block", "dodge", "stun", "dead"], r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 1000) / 1000;
function snapshot() {
  const w = G.world;
  send({ t: "s", c: r1(w.t), ph: G.phase, f: w.f.map(f => [r1(f.x), r1(f.y), r1(f.z), f.face, r1(f.hp), r1(f.st), ST.indexOf(f.state), r2(f.t), r2(f.dur), r2(f.cd), f.act, f.alt, r2(f.root), r1(f.mvx), r1(f.mvy), f.fired || 0, r1(f.dvx || 0), r1(f.fav), r1(f.pow), r1(f.fast)]), g: w.gifts.map(g => [g.kind, r1(g.x), r1(g.y), r1(g.z), r1(g.life)]), p: w.p.map(p => [p.kind, r1(p.x), r1(p.y), r1(p.vx), r1(p.vy), r2(p.t)]), e: NET.ev || [] });
  NET.ev = [];
}
function guestGot(m) {
  NET.heard = performance.now(); if (!m) return;
  if (m.t === "full") { netStop(); nmsg("That match already has two players."); return; }
  if (m.t === "round") {
    NET.role = "guest"; V = { wins: m.wins, round: m.round, net: "guest", names: ["Host", "Challenger"], opts: m.opts };
    G.mode = "versus"; G.speed = 1; hide(); const fs = m.opts.map((o, i) => { const f = makeFighter(Object.assign({}, o, { ctl: "remote" })); f.id = m.ids[i]; return f; }); fs[1].me = true;
    begin(fs, { intro: 1.8 }); G.remote = null; banner("Round " + m.round, TYPES[fs[0].type].name + " against " + TYPES[fs[1].type].name, 1500); hints(); tools();
  } else if (!V || V.net !== "guest") return;
  else if (m.t === "s") {
    const w = G.world; w.t = m.c; if (G.phase !== "over" || m.ph !== "fight") G.phase = m.ph;
    m.f.forEach((a, i) => { const f = w.f[i], st = ST[a[6]];
      f.tx = a[0]; f.ty = a[1]; f.tz = a[2]; f.face = a[3]; f.hp = a[4]; f.st = a[5]; if (st !== f.state || a[10] !== f.act || Math.abs(a[7] - f.t) > .1) f.t = a[7]; f.state = st; f.dur = a[8]; f.cd = a[9]; f.act = a[10]; f.alt = a[11]; f.root = a[12]; f.mvx = a[13]; f.mvy = a[14]; f.fired = a[15]; f.dvx = a[16]; f.fav = a[17]; f.pow = a[18]; f.fast = a[19]; });
    w.gifts = m.g.map(g => ({ kind: g[0], x: g[1], y: g[2], z: g[3], life: g[4] }));
    w.p = m.p.map(p => ({ kind: p[0], x: p[1], y: p[2], vx: p[3], vy: p[4], t: p[5], life: 1 })); w.ev.push(...m.e);
  } else if (m.t === "end") { V.wins = m.wins; roundShow(m.w, m.over); }
}
setInterval(() => { // both sides notice when the other goes quiet
  if (!NET.role) return; send({ t: "ping" }); if (!NET.heard) NET.heard = performance.now(); if (performance.now() - NET.heard > 9000) netLost();
}, 1000);

// ---------- Fight screen ----------
function hints() {
  const two = G.mode === "versus" && V && !V.net;
  $("hint").innerHTML = touchOn ? "" : two ? `<span>P1: <kbd>WASD</kbd> <kbd>F</kbd> attack <kbd>G</kbd> heavy <kbd>H</kbd> special <kbd>V</kbd> block <kbd>B</kbd> dodge</span><span>P2: <kbd>Arrows</kbd> <kbd>K</kbd> attack <kbd>L</kbd> heavy <kbd>;</kbd> special <kbd>,</kbd> block <kbd>.</kbd> dodge</span>`
    : `<span><kbd>J</kbd> attack</span><span><kbd>K</kbd> heavy</span><span><kbd>L</kbd> special</span><span><kbd>Shift</kbd> block</span><span><kbd>Space</kbd> dodge</span>`;
}
function buildHud() {
  const w = G.world, teams = [...new Set(w.f.map(f => f.team))]; hud.className = "on";
  const side = (t, i) => { const l = w.f.filter(f => f.team === t), solo = l.length === 1 && G.mode !== "bet";
    const nm = G.mode === "bet" ? TEAMS[t].name + (B.team === t ? " (your bet)" : "") : solo ? l[0].name + (V && V.net && l[0].me ? " (you)" : "") : "Rivals";
    return `<div class="side ${i % 2 && teams.length === 2 ? "r" : ""}" data-side="${t}"><div class="nm"><span>${esc(nm)}</span><span class="cnt">${V ? "●".repeat(V.wins[t]) + "○".repeat(Math.max(0, 2 - V.wins[t])) : ""}</span></div><div class="bar"><i class="lag"></i><i class="hp" style="background:${TEAMS[t].c}"></i></div>${solo ? `<div class="bar sm"><i></i><b>Stamina</b></div><div class="bar sp"><i></i><b>Special</b></div><div class="bar cr"><i></i><b>Cheers</b></div>` : ""}</div>`; };
  const h = teams.map(side); if (teams.length === 2) h.splice(1, 0, `<div id="clock"></div>`); hud.innerHTML = h.join(""); hudRefs = [...hud.querySelectorAll(".side")].map(e => ({ t: +e.dataset.side, hp: e.querySelector(".hp"), lag: e.querySelector(".lag"), st: e.querySelector(".sm i"), sp: e.querySelector(".sp i"), cr: e.querySelector(".cr i"), cnt: e.querySelector(".cnt") }));
}
let hudRefs = [];
function drawHud() {
  if (!hud.className) return; const w = G.world;
  for (const r of hudRefs) {
    let hp = 0, mx = 0, n = 0, one = null; for (const f of w.f) if (f.team === r.t) { hp += f.hp; mx += f.maxhp; n += f.state !== "dead"; one = f; }
    const s = `scaleX(${clamp(hp / mx, 0, 1).toFixed(3)})`; if (r.was !== s) { r.was = s; r.hp.style.transform = r.lag.style.transform = s; }
    if (r.st) { r.st.style.transform = `scaleX(${clamp(one.st / one.maxst, 0, 1).toFixed(3)})`; r.sp.style.transform = `scaleX(${clamp(1 - one.cd / one.cdMax, 0, 1).toFixed(3)})`; r.sp.parentNode.classList.toggle("rdy", one.cd <= 0); r.cr.style.transform = `scaleX(${clamp(one.fav / 100, 0, 1).toFixed(3)})`; }
    if (!V && r.n !== n) { r.n = n; r.cnt.textContent = G.mode === "bet" || w.f.length > 2 ? n + " standing" : ""; }
  }
  const c = $("clock"); if (c) { const t = Math.floor(w.t); if (c.dataset.t !== String(t)) { c.dataset.t = t; c.textContent = t; } }
}

// ---------- Effects ----------
function burst(x, y, z, n, col, sp, g = 500, life = .5, size = 3) { for (let i = 0; i < n && FX.length < 260; i++) { const a = rnd(0, 6.28), s = rnd(.3, 1) * sp; FX.push({ k: "p", x, y, z, vx: Math.cos(a) * s, vz: Math.abs(Math.sin(a)) * s, g, t: 0, life: life * rnd(.6, 1.2), col, size: size * rnd(.6, 1.3) }); } }
function dust(x, y, n, s = 1) { for (let i = 0; i < n && FX.length < 260; i++) FX.push({ k: "d", x: x + rnd(-14, 14), y: y + rnd(-4, 6), z: 2, vx: rnd(-50, 50) * s, vz: rnd(8, 40), t: 0, life: rnd(.35, .8), size: rnd(6, 13) * s }); }
function events(w) {
  const quiet = G.mode === "menu", mine = id => { const f = w.f.find(q => q.id === id); return f && (f.ctl !== "ai"); };
  for (const e of w.ev) {
    const s = k => { if (!quiet) Snd.play(k); };
    if (e.k === "swing") s(e.h ? "heavy" : "swing");
    else if (e.k === "hit") {
      s(e.h ? "smash" : "hit"); burst(e.x, e.y, e.z, e.h ? 12 : 6, "#ffe08a", 260); burst(e.x, e.y, e.z, e.h ? 7 : 4, "#c33a22", 170, 600); FX.push({ k: "ring", x: e.x, y: e.y, z: e.z, t: 0, life: .16, size: e.h ? 34 : 20 });
      if (w.f.length <= 6 || e.h) FX.push({ k: "n", x: e.x + rnd(-8, 8), y: e.y, z: e.z + 46, t: 0, life: .75, txt: e.n, big: e.h });
      if (e.h && (mine(e.id) || w.f.length <= 4)) { G.stop = .06; G.shake = Math.max(G.shake, 7); } G.hype = Math.min(1, G.hype + (e.h ? .25 : .07));
      const f = w.f.find(q => q.id === e.id); if (f) f.flash = .1;
    } else if (e.k === "clang") { s("clang"); burst(e.x, e.y, e.z, 8, "#fff6cf", 300, 400, .3, 2.4); }
    else if (e.k === "parry") { s("parry"); burst(e.x, e.y, 66, 18, "#fff", 380, 300, .4); FX.push({ k: "ring", x: e.x, y: e.y, z: 66, t: 0, life: .3, size: 64 }); if (w.f.length <= 6) word(e, "Perfect block!"); G.stop = .09; G.hype = 1; Snd.cheer(quiet ? 0 : .7); }
    else if (e.k === "break") { s("smash"); word(e, "Guard broken!"); }
    else if (e.k === "dodge") { s("dodge"); dust(e.x, e.y, 5); }
    else if (e.k === "special") { s("special"); if (w.f.length <= 6 && e.n) word(e, e.n + "!"); }
    else if (e.k === "throw") s("throw"); else if (e.k === "net") s("net");
    else if (e.k === "slam") { s("slam"); dust(e.x, e.y, 14, 1.5); G.shake = Math.max(G.shake, 9); }
    else if (e.k === "death") { s("death"); dust(e.x, e.y, 9, 1.2); G.hype = 1; if (!quiet) Snd.cheer(.8, .9); }
    else if (e.k === "gift") { if (!quiet) { Snd.play("throw"); Snd.cheer(.9, 1.1); } G.hype = 1; if (w.f.length <= 6) FX.push({ k: "w", x: e.x, y: e.y, z: 70, t: 0, life: 1.3, txt: "The crowd throws a gift!" }); }
    else if (e.k === "grab") { s("buy"); burst(e.x, e.y, 60, 14, GIFT_GLOW[e.kind], 260, 300, .6, 4); word(e, { bread: "Healed!", laurel: "Stronger!", sandals: "Faster!" }[e.kind]); }
    else if (e.k === "end" && !quiet) { G.slow = .7; Snd.cheer(1, 2.2); }
  }
  w.ev.length = 0;
}
function word(e, txt) { FX.push({ k: "w", x: e.x, y: e.y, z: 128, t: 0, life: 1, txt }); }
function drawFx(c, dt) {
  for (const p of FX) {
    p.t += dt; const q = p.t / p.life; if (q >= 1) continue; const d = depth(p.y);
    if (p.k === "p") { p.x += p.vx * dt; p.z += p.vz * dt; p.vz -= p.g * dt; if (p.z < 0) { p.z = 0; p.vx *= .8; } c.globalAlpha = 1 - q * q; c.fillStyle = p.col; c.fillRect(p.x - p.size / 2, p.y - p.z * d - p.size / 2, p.size, p.size); }
    else if (p.k === "d") { p.x += p.vx * dt; p.z += p.vz * dt; c.globalAlpha = (1 - q) * .5; c.fillStyle = "#fff3d0"; c.beginPath(); c.arc(p.x, p.y - p.z, p.size * (.6 + q), 0, 7); c.fill(); }
    else if (p.k === "ring") { c.globalAlpha = 1 - q; c.strokeStyle = "#fff"; c.lineWidth = 5 * (1 - q) + 1; c.beginPath(); c.arc(p.x, p.y - p.z * d, p.size * (.3 + q), 0, 7); c.stroke(); }
    else { c.globalAlpha = q > .7 ? (1 - q) / .3 : 1; const w = p.k === "w"; c.font = w ? '400 25px "Caesar Dressing",Georgia,serif' : `800 ${p.big ? 30 : 20}px "Alegreya Sans",Verdana,sans-serif`; c.textAlign = "center"; c.lineWidth = 5; c.lineJoin = "round"; c.strokeStyle = INK; const y = p.y - p.z * d - ease(q) * 34; c.strokeText(p.txt, p.x, y); c.fillStyle = w ? "#ffd84a" : p.big ? "#ffb347" : "#fff"; c.fillText(p.txt, p.x, y); }
  }
  c.globalAlpha = 1; for (let i = FX.length - 1; i >= 0; i--) if (FX[i].t >= FX[i].life) FX.splice(i, 1);
}

// ---------- Drawing a frame ----------
let W = 0, H = 0, DPR = 1;
function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); }
addEventListener("resize", resize);
function render(dt) {
  const w = G.world, live = w.f.filter(f => f.state !== "dead"), L = live.length ? live : w.f;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const f of L) { x0 = Math.min(x0, f.x); x1 = Math.max(x1, f.x); y0 = Math.min(y0, f.y - 130 * f.scale); y1 = Math.max(y1, f.y); }
  let z = 1, tx = 640, ty = 360;
  if (G.phase !== "pick" && G.phase !== "demo") { z = clamp(Math.min(1280 / (x1 - x0 + 420), 720 / (y1 - y0 + 230)), 1, G.mode === "bet" ? 1.4 : 1.65); tx = clamp((x0 + x1) / 2, 640 / z, 1280 - 640 / z); ty = clamp((y0 + y1) / 2 - 24 / z, 360 / z, 740 - 360 / z); }
  if (G.phase === "pick") { z = .9; ty = 440; } // keep the line-up clear of the betting bar
  const k = 1 - Math.exp(-dt * 3.2); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (z - cam.z) * k;
  G.shake = Math.max(0, G.shake - dt * 34); G.hype = Math.max(G.phase === "over" ? .8 : .08, G.hype - dt * .5);
  const s = Math.min(W / VW, H / VH) * cam.z * DPR, sx = rnd(-1, 1) * G.shake * .6, sy = rnd(-1, 1) * G.shake * .6;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = "#4fb4ea"; cx.fillRect(0, 0, cv.width, cv.height / 2); cx.fillStyle = "#ecd49a"; cx.fillRect(0, cv.height / 2, cv.width, cv.height / 2);
  cx.setTransform(s, 0, 0, s, cv.width / 2 - (cam.x + sx) * s, cv.height / 2 - (cam.y + sy) * s);
  drawArena(cx, G.now, G.hype);
  for (const f of w.f) {
    const sp = Math.hypot(f.mvx, f.mvy); f.walk = (f.walk || 0) + sp * dt * .062; f.cheer = (G.phase === "over" || w.done) && f.state === "idle" && !TYPES[f.type].beast; if (w.done && f.ctl === "ai") f.mvx = f.mvy = 0;
    if (f.state === "dead" && w.f.length > 8) f.fade = clamp(1 - (f.t - 5) / 2, .35, 1);
  }
  for (const f of w.f.filter(f => f.state === "dead")) drawFighter(cx, f, G.now);
  for (const o of live.concat(w.p, w.gifts).sort((a, b) => a.y - b.y)) {
    if (o.kind) { (o.life !== undefined && o.vx === undefined ? drawGift : drawProjectile)(cx, o, G.now); continue; }
    if (o.flash > 0) cx.filter = "brightness(1.7)"; drawFighter(cx, o, G.now); if (o.flash > 0) cx.filter = "none";
  }
  drawFx(cx, dt);
  if (w.f.length > 2 || G.mode === "versus") for (const f of live) {
    const d = depth(f.y) * f.scale, x = f.x, y = f.y - (TYPES[f.type].beast ? 92 : 134) * d - f.z;
    if (G.phase === "pick") { cx.font = '800 15px "Alegreya Sans",Verdana,sans-serif'; cx.textAlign = "center"; cx.lineWidth = 4; cx.strokeStyle = INK; cx.strokeText("lv " + f.level, x, y); cx.fillStyle = "#fff"; cx.fillText("lv " + f.level, x, y); continue; }
    if (G.mode === "versus") { cx.font = '800 17px "Alegreya Sans",Verdana,sans-serif'; cx.textAlign = "center"; cx.lineWidth = 4; cx.strokeStyle = INK; const t = V && V.net ? (f.me ? "You" : "Rival") : f.team ? "P2" : "P1"; cx.strokeText(t, x, y); cx.fillStyle = TEAMS[f.team].l; cx.fillText(t, x, y); continue; }
    if (G.mode === "menu") continue;
    cx.fillStyle = INK; cx.fillRect(x - 21, y - 1, 42, 7); cx.fillStyle = TEAMS[f.team].l; cx.fillRect(x - 19.5, y + .5, 39 * f.hp / f.maxhp, 4);
  }
}

// ---------- Main loop ----------
const STEP = 1 / 60; let lastT = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - lastT) / 1000 || 0); lastT = t; const w = G.world; if (!w) return;
  if (G.paused) { render(0); return; }
  G.now += dt; pads(); bookies();
  if (V && V.net === "guest") {
    if (G.phase === "fight" || G.phase === "over") sendInput();
    const k = 1 - Math.exp(-dt * 22);
    for (const f of w.f) { f.t += dt; if (f.flash > 0) f.flash -= dt; if (f.tx !== undefined) { const far = Math.abs(f.tx - f.x) > 160; f.x += (f.tx - f.x) * (far ? 1 : k); f.y += (f.ty - f.y) * (far ? 1 : k); f.z += (f.tz - f.z) * k; } }
    for (const p of w.p) { p.x += p.vx * dt; p.y += p.vy * dt; p.t += dt; } for (const g of w.gifts) if (g.z > 0) g.z = Math.max(0, g.z - 460 * dt);
    if (G.wasPhase === "intro" && G.phase === "fight") banner("Fight!", "", 700); G.wasPhase = G.phase;
    events(w); render(dt); drawHud(); return;
  }
  let sim = dt;
  if (G.phase === "intro") { G.pt -= dt; sim = 0; if (G.pt <= 0) { G.phase = "fight"; if (G.mode !== "bet") banner("Fight!", "", 700); } }
  if (G.phase === "pick") sim = 0;
  if (G.stop > 0) { G.stop -= dt; sim = 0; }
  if (G.slow > 0) { G.slow -= dt; sim *= .3; }
  if (sim) {
    if (G.mode === "career" || G.mode === "versus") { apply(w.f[0], INP[0]); if (V && !V.net) apply(w.f[1], INP[1]); }
    G.acc += sim * (G.slow > 0 ? 1 : G.speed); let n = 0; while (G.acc >= STEP && n++ < 14) { G.acc -= STEP; w.step(STEP); }
    if (n >= 14) G.acc = 0;
  }
  if (V && V.net === "host") { NET.ev = (NET.ev || []).concat(w.ev); NET.tick += dt; if (NET.tick > .03) { NET.tick = 0; snapshot(); } }
  events(w);
  if (w.done) {
    if (G.phase === "demo") { G.pt = (G.pt > 0 && G.pt < 3 ? G.pt : 2.5) - dt; if (G.pt <= .05) { G.pt = 0; const on = ui.classList.contains("on"); if (on) { const m = G.mode; demo(); G.mode = m; } } }
    else if (G.phase === "fight") { G.phase = "over"; G.pt = 1.7; if (G.mode === "versus") G.pt = 1.1; }
    else if (G.phase === "over" && G.pt > 0) { G.pt -= dt; if (G.pt <= 0) { if (G.mode === "bet") betEnd(w.winner); else if (G.mode === "career") careerEnd(w.winner); else roundEnd(w.winner); } }
    else if (V && V.next > 0) { V.next -= dt; if (V.next <= 0) round(); }
  }
  render(dt); drawHud();
}

// ---------- Controls ----------
const INP = [0, 1].map(() => ({ k: {}, pad: { x: 0, y: 0, b: false }, tch: { x: 0, y: 0, b: false }, want: null }));
const LEFT = { KeyW: "u", KeyS: "d", KeyA: "l", KeyD: "r", KeyF: "L", KeyG: "H", KeyH: "S", KeyV: "B", KeyB: "D" };
const RIGHT = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r", KeyK: "L", KeyL: "H", Semicolon: "S", Comma: "B", Period: "D", Numpad1: "L", Numpad2: "H", Numpad3: "S", Numpad0: "B", NumpadDecimal: "D" };
const SOLO = Object.assign({}, LEFT, { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r", KeyJ: "L", KeyK: "H", KeyL: "S", ShiftLeft: "B", ShiftRight: "B", Space: "D" });
const fighting = () => !ui.classList.contains("on") && !G.paused && (G.mode === "career" || G.mode === "versus");
function press(i, a) { const k = { L: "l", H: "h", S: "s", D: "d" }[a]; if (!k) return; if (V && V.net === "guest") send({ t: "a", k }); else INP[i].want = k; }
function lookUp(code) { if (V && !V.net) return LEFT[code] ? [0, LEFT[code]] : RIGHT[code] ? [1, RIGHT[code]] : null; return SOLO[code] ? [0, SOLO[code]] : null; }
addEventListener("keydown", e => {
  Snd.init(); if (e.target.tagName === "INPUT") return;
  if (e.code === "KeyM" && !e.repeat) { Snd.toggle("music"); tools(); }
  if (e.code === "Escape") { pause(); return; }
  if (!fighting()) return; const h = lookUp(e.code); if (!h) return; e.preventDefault(); if (e.repeat) return;
  INP[h[0]].k[e.code] = h[1]; press(h[0], h[1]);
});
addEventListener("keyup", e => { for (const i of INP) delete i.k[e.code]; });
function clearKeys() { for (const i of INP) { i.k = {}; i.tch = { x: 0, y: 0, b: false }; i.want = null; } }
addEventListener("blur", clearKeys);
addEventListener("pointerdown", () => Snd.init());
function dir(I) {
  const v = Object.values(I.k), has = a => v.includes(a) ? 1 : 0; let x = has("r") - has("l") + I.pad.x + I.tch.x, y = has("d") - has("u") + I.pad.y + I.tch.y;
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), b: !!has("B") || I.pad.b || I.tch.b };
}
function apply(f, I) { const d = dir(I); f.in.mx = d.x; f.in.my = d.y; f.in.b = d.b; if (I.want) { f.want = I.want; f.wantT = .2; I.want = null; } }
let lastIn = "", lastInT = 0;
function sendInput() { const d = dir(INP[0]), s = [r1(d.x), r1(d.y), d.b ? 1 : 0].join(), n = performance.now(); if (s !== lastIn || n - lastInT > 250) { lastIn = s; lastInT = n; send({ t: "i", x: r1(d.x), y: r1(d.y), b: d.b }); } }
const padWas = [{}, {}];
function pads() { // Xbox-style controllers: X attack, Y heavy, B special, RB/RT block, A dodge
  if (!navigator.getGamepads) return; let list; try { list = navigator.getGamepads(); } catch (e) { return; }
  let i = 0; for (const g of list) { if (!g || i > 1) continue; const P = INP[i].pad, dz = v => Math.abs(v) > .25 ? v : 0, b = n => !!(g.buttons[n] && g.buttons[n].pressed);
    P.x = dz(g.axes[0] || 0) + b(15) - b(14); P.y = dz(g.axes[1] || 0) + b(13) - b(12); P.b = b(5) || b(7);
    for (const [n, a] of [[2, "L"], [3, "H"], [1, "S"], [0, "D"]]) { if (b(n) && !padWas[i][n] && fighting()) press(i, a); padWas[i][n] = b(n); } i++; }
}
// Touch screens
const touchOn = matchMedia("(pointer:coarse)").matches || qs.has("touch");
(() => {
  const st = $("stick"), nub = st.firstElementChild, T = INP[0]; let id = null;
  const mv = e => { const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } T.tch.x = Math.abs(x) > .2 ? x : 0; T.tch.y = Math.abs(y) > .2 ? y : 0; nub.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; };
  const up = e => { if (e.pointerId !== id) return; id = null; T.tch.x = T.tch.y = 0; nub.style.transform = ""; };
  st.onpointerdown = e => { id = e.pointerId; st.setPointerCapture(id); mv(e); }; st.onpointermove = e => { if (e.pointerId === id) mv(e); }; st.onpointerup = st.onpointercancel = up;
  for (const [n, a, r, b] of [["Attack", "L", 5, 6], ["Heavy", "H", 25, 5], ["Special", "S", 7, 26], ["Block", "B", 45, 5], ["Dodge", "D", 27, 25]]) {
    const k = document.createElement("button"); k.type = "button"; k.textContent = n; k.style.right = r + "vmin"; k.style.bottom = b + 8 + "vmin"; $("pads").append(k);
    k.onpointerdown = e => { e.preventDefault(); Snd.init(); if (a === "B") T.tch.b = true; else press(0, a); }; if (a === "B") k.onpointerup = k.onpointercancel = k.onpointerleave = () => T.tch.b = false;
  }
})();
function pause() {
  if (G.mode === "menu" || G.mode === "bet" && G.phase === "pick") { if (G.mode === "bet") menu(); return; }
  if (ui.classList.contains("on")) { if ($("resume")) $("resume").click(); return; }
  const net = V && V.net; G.paused = !net; clearKeys();
  show(`<div class="panel" style="text-align:center"><h2 style="font-size:2.4rem;margin-bottom:1rem">${net ? "Leave the match?" : "Paused"}</h2>${G.mode === "bet" ? `<p>If you leave now you lose your bet.</p>` : net ? "" : keyTable(G.mode === "versus") + "<br>"}<div class="row"><button class="big" id="resume">Keep fighting</button><button class="alt" id="quit">Main menu</button></div></div>`);
  on("resume", () => { hide(); G.paused = false; tools(); }); on("quit", menu); tools();
}
$("bmenu").onclick = e => { e.target.blur(); pause(); };
$("bspeed").onclick = e => { G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 4 : 1; e.target.blur(); tools(); };
$("bsfx").onclick = e => { Snd.init(); Snd.toggle("sfx"); e.target.blur(); tools(); };
$("bmus").onclick = e => { Snd.init(); Snd.toggle("music"); e.target.blur(); tools(); };
document.addEventListener("visibilitychange", () => { if (document.hidden && fighting() && !(V && V.net)) pause(); });

resize(); buildArena(Math.min(2, Math.max(1, Math.min(innerWidth / VW, innerHeight / VH) * DPR * 1.3))); menu(); requestAnimationFrame(frame);
if (document.fonts) document.fonts.load('400 25px "Caesar Dressing"');
if (qs.has("debug")) window.__G = { G, NET, SAVE, INP, encounter, foe, reward, upCost, get B() { return B; }, get V() { return V; } };

// Last Goat Standing: menus, controls, rounds and online play. The fight itself is in sim.js and the drawing in view.js.
"use strict";
const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search), { clamp, pick, POWERS, POWER_IDS } = Sim;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const touchable = matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 1 && /Mac|iP/.test(navigator.platform) || qs.has("touch");
const sample = (a, n) => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).slice(0, n).map(v => v[1]);

// ---------- What is saved on this device ----------
const cleanPowers = p => { const a = Array.isArray(p) ? [...new Set(p.filter(k => POWERS[k]))].slice(0, 2) : []; for (const k of ["can", "rocket"]) if (a.length < 2 && !a.includes(k)) a.push(k); return a; };
const cleanSkin = s => Number.isInteger(s) && Art.SKINS[s] ? s : 0;
const save = Object.assign({ wins: 0, me: [{ skin: 0, powers: ["can", "rocket"] }, { skin: 1, powers: ["hive", "lasso"] }], cpus: 2, level: 0, target: 3, tips: {} }, store.get("goats-save", {}));
for (const m of save.me) { m.skin = cleanSkin(m.skin); m.powers = cleanPowers(m.powers); } const keep = () => store.set("goats-save", save);
const LEVELS = ["Easy", "Normal", "Hard"], CPU_NAMES = ["Gruff", "Nanny", "Butters", "Clover", "Hoofy", "Biscuit", "Dolly", "Chewy"];
const unlocked = i => save.wins >= Art.SKINS[i].win;

// ---------- Fight state ----------
// M is the match: { pl: [{ name, skin, powers, ctl, bot, score }], target, round, phase }. ctl: "a"/"b" (people here), "net", "cpu"
let world = null, M = null, paused = false, acc = 0, hold = 0, lastT = performance.now(), humans = [], maps = [];
const local = () => M && !M.net, hosting = () => M && M.net === "host", guest = () => M && M.net === "guest";

function demo() { M = null; humans = []; View.clear(); const p = sample(Art.SKINS.map((_, i) => i), 4); world = Sim.makeWorld(Math.floor(Math.random() * Sim.MAPS.length), p.map((s, i) => ({ name: "", skin: s, bot: 1, powers: sample(POWER_IDS, 2) }))); world.demo = true; world.t = -.2; paused = false; $("hud").className = ""; $("keys").innerHTML = ""; touchUi(); tools(); }
function startMatch(players, o) { M = { pl: players.map(p => ({ score: 0, ...p })), target: o.target, net: o.net || null, round: 0, me: 0 }; maps = []; nextRound(); }
function nextRound() {
  if (!maps.length) maps = sample(Sim.MAPS.map((_, i) => i), Sim.MAPS.length); M.round++; M.phase = "fight"; const map = qs.has("map") ? +qs.get("map") : maps.pop();
  View.clear(); world = Sim.makeWorld(map, M.pl.map(p => ({ name: p.name, skin: p.skin, bot: p.ctl === "cpu" ? p.bot : null, powers: p.powers })));
  humans = M.pl.flatMap((p, i) => p.ctl === "a" || p.ctl === "b" ? [makeCtl(i, p.ctl)] : []);
  if (hosting()) { const isl = world.isl.map(Sim.packIsland); M.pl.forEach((p, i) => { if (p.conn) sendTo(p.conn, { t: "round", map, isl, you: i, round: M.round, target: M.target, pl: M.pl.map(q => ({ name: q.name, skin: q.skin, powers: q.powers, score: q.score, cpu: q.ctl === "cpu" })), g: world.g.map(g => [g.x, g.y, g.face]) }); }); }
  begin();
}
function begin() { hide(); paused = false; acc = 0; hold = 0; world.first = true; world.said = 3; buildHud(); keysHint(); touchUi(); tools(); banner("Round " + M.round, Sim.MAPS[world.map].name, 1100); }
function roundOver() {
  const w = world.winner; if (w >= 0) M.pl[w].score++; const champ = w >= 0 && M.pl[w].score >= M.target ? w : -1; M.phase = champ >= 0 ? "done" : "between"; M.winner = w; M.offers = {}; M.waiting = new Set();
  if (champ < 0) M.pl.forEach((p, i) => { if (p.ctl === "cpu") { if (i !== w && Math.random() < .5) p.powers[Math.floor(Math.random() * 2)] = pick(POWER_IDS.filter(k => !p.powers.includes(k))); } else if (i !== w) { M.offers[i] = sample(POWER_IDS.filter(k => !p.powers.includes(k)), 3); M.waiting.add(i); } });
  if (hosting()) { M.pl.forEach((p, i) => { if (p.conn) sendTo(p.conn, { t: "end", w, champ, sc: M.pl.map(q => q.score), offer: M.offers[i] || null }); }); clearTimeout(M.timer); if (champ < 0) M.timer = setTimeout(() => { if (hosting() && M.phase === "between") { M.waiting.clear(); proceed(); } }, 14000); }
  const mine = champ >= 0 && humans.find(h => h.g === champ); if (mine && (mine.id === "a" || M.net)) won();
  between();
}
function won() { const before = save.wins; save.wins++; keep(); M.unlock = Art.SKINS.find(s => s.win > before && s.win <= save.wins); }
function proceed() { if (M && M.phase === "between" && !guest() && !M.waiting.size) { clearTimeout(M.timer); nextRound(); } }
function swapPower(i, k, slot) { const p = M.pl[i]; if (!M.offers[i]) return; if (k && M.offers[i].includes(k) && (slot === 0 || slot === 1)) p.powers[slot] = k; M.waiting.delete(i); }

// ---------- Controls: everything a person does becomes a small message, so online works the same way ----------
function makeCtl(g, id) { return { g, id, sx: 0, sy: 0, jump: false, held: [0, 0], tx: 0, ty: 0, was: "" }; }
const act = (h, m) => { if (guest()) toHost({ t: "in", m }); else applyInput(h.g, m); };
function applyInput(i, m) {
  const g = world && world.g[i]; if (!g || !Array.isArray(m)) return; const I = g.in, n = v => clamp(+v || 0, -1, 1);
  if (m[0] === "p" && ["jump", "butt", "munch"].includes(m[1])) Sim.press(g, m[1]);
  else if (m[0] === "s") { I.x = n(m[1]); I.y = n(m[2]); I.jump = !!m[3]; }
  else if (m[0] === "w" && (m[1] === 0 || m[1] === 1)) { I.pw[m[1]] = !!m[2]; if (m[2]) I.tap[m[1]] = 1; I.ax = n(m[3]); I.ay = n(m[4]); }
}
function stick(h, x, y, jump) { const k = [Math.round(x * 20) / 20, Math.round(y * 20) / 20, jump ? 1 : 0]; if (k.join() === h.was) return; h.was = k.join(); h.sx = x; h.sy = y; act(h, ["s", ...k]); }
function powerDown(h, s) { h.held[s] = performance.now(); act(h, ["w", s, 1, 0, 0]); }
function powerAim(h, s, x, y) { if (h.held[s]) act(h, ["w", s, 1, x, y]); }
function powerUp(h, s, x = 0, y = 0) {
  if (!h.held[s]) return; const quick = performance.now() - h.held[s] < 220; h.held[s] = 0;
  if (!x && !y && quick && Math.hypot(h.sx, h.sy) < .3) { // a quick tap aims at the nearest rival for you
    const g = world.g[h.g], k = g && g.powers[s]; let b = null, bd = 700; if (g) for (const o of world.g) if (o !== g && !o.ko) { const d = Math.hypot(o.x - g.x, o.y - g.y); if (d < bd) { bd = d; b = o; } }
    if (k === "shroom") { x = g.face * .5; y = .85; } else if (b && k !== "sprout") { x = (b.x - g.x) / bd; y = (b.y - g.y) / bd - (["can", "hive", "boulder"].includes(k) ? bd * .00085 : 0); const l = Math.hypot(x, y); x /= l; y /= l; }
  }
  act(h, ["w", s, 0, x, y]);
}
// Keyboard. With one person at the keyboard both sets of keys work.
const KEYS = {
  a: { l: ["KeyA"], r: ["KeyD"], u: ["KeyW"], d: ["KeyS"], butt: ["KeyF"], munch: ["KeyG"], p0: ["KeyR"], p1: ["KeyT"], jump: ["Space"] },
  b: { l: ["ArrowLeft"], r: ["ArrowRight"], u: ["ArrowUp"], d: ["ArrowDown"], butt: ["KeyK"], munch: ["KeyL"], p0: ["KeyI"], p1: ["KeyO"], jump: ["Enter"] },
  solo: { l: ["KeyA", "ArrowLeft"], r: ["KeyD", "ArrowRight"], u: ["KeyW", "ArrowUp"], d: ["KeyS", "ArrowDown"], butt: ["KeyJ", "KeyF"], munch: ["KeyK", "KeyG"], p0: ["KeyU", "KeyR"], p1: ["KeyI", "KeyT"], jump: ["Space"] }
};
const down = new Set(), keysFor = h => humans.length > 1 ? KEYS[h.id] : KEYS.solo, isDown = l => l.some(k => down.has(k));
const playing = () => world && M && M.phase === "fight" && !paused && !$("ui").classList.contains("on");
addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") return; if (e.code === "Escape" || e.code === "KeyP") { if (M && M.phase === "fight") paused ? resume() : pause(); return; } if (e.code === "KeyM" && !e.repeat) { toggle("music"); return; }
  if (!playing()) return; if (/^(Arrow|Space|Enter|Key[A-Z])/.test(e.code) && !e.metaKey && !e.ctrlKey) e.preventDefault(); if (e.repeat || e.metaKey || e.ctrlKey) return; down.add(e.code); usingTouch(false);
  for (const h of humans) { const K = keysFor(h); if (K.jump.includes(e.code) || K.u.includes(e.code) && !h.held[0] && !h.held[1]) act(h, ["p", "jump"]); if (K.butt.includes(e.code)) { moveKeys(h); act(h, ["p", "butt"]); } if (K.munch.includes(e.code)) { moveKeys(h); act(h, ["p", "munch"]); } if (K.p0.includes(e.code)) powerDown(h, 0); if (K.p1.includes(e.code)) powerDown(h, 1); }
});
addEventListener("keyup", e => { down.delete(e.code); if (world && M) for (const h of humans) { const K = keysFor(h); if (K.p0.includes(e.code)) { moveKeys(h); powerUp(h, 0); } if (K.p1.includes(e.code)) { moveKeys(h); powerUp(h, 1); } } });
addEventListener("blur", () => { down.clear(); for (const h of humans) for (const s of [0, 1]) if (h.held[s]) powerUp(h, s); });
document.addEventListener("visibilitychange", () => { if (document.hidden && local() && M.phase === "fight" && !paused) pause(); });
let padWas = {};
function moveKeys(h) {
  const K = keysFor(h); let x = (isDown(K.r) ? 1 : 0) - (isDown(K.l) ? 1 : 0), y = (isDown(K.d) ? 1 : 0) - (isDown(K.u) ? 1 : 0), jump = isDown(K.jump) || isDown(K.u) || h.tj;
  if (h.tx || h.ty) { x = h.tx; y = h.ty; }
  const pads = padList(), n = humans.indexOf(h), pad = humans.length === 1 ? pads[0] : pads.length >= humans.length ? pads[n] : n === humans.length - 1 ? pads[0] : null;
  if (pad) { const b = i => pad.buttons[i] && pad.buttons[i].pressed, px = b(15) ? 1 : b(14) ? -1 : pad.axes[0] || 0, py = b(13) ? 1 : b(12) ? -1 : pad.axes[1] || 0; if (Math.hypot(px, py) > .3) { x = px; y = py; } if (b(0)) jump = true; const W = padWas[n] = padWas[n] || {}, edge = (k, v, on, off) => { if (v && !W[k]) on(); else if (!v && W[k] && off) off(); W[k] = v; }; h.sx = x; h.sy = y;
    edge("j", b(0), () => act(h, ["p", "jump"])); edge("b", b(2), () => { stick(h, x, y, jump); act(h, ["p", "butt"]); }); edge("m", b(1) || b(3), () => act(h, ["p", "munch"])); edge("0", b(4) || b(6), () => powerDown(h, 0), () => powerUp(h, 0)); edge("1", b(5) || b(7), () => powerDown(h, 1), () => powerUp(h, 1)); edge("s", b(9), pause); }
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick(h, x, y, jump);
}
const padList = () => { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean); } catch (e) { return []; } };

// ---------- Touch controls: a stick that appears under your thumb, and buttons. Two people can share an iPad. ----------
let touchMode = touchable; function usingTouch(v) { if (touchMode !== v) { touchMode = v; touchUi(); keysHint(); } }
addEventListener("pointerdown", e => { Snd.init(); if (e.pointerType === "touch") usingTouch(true); }, true); addEventListener("touchend", () => Snd.init(), true); addEventListener("keydown", () => Snd.init(), true);
let touchCds = [];
function touchUi() {
  const box = $("touch"), on = touchMode && M && M.phase === "fight" && humans.length > 0; box.className = on ? "on" : ""; document.body.classList.toggle("touching", !!on); box.innerHTML = ""; touchCds = []; for (const h of humans) { h.tx = h.ty = 0; h.tj = false; } if (!on) return;
  const [vw, vh] = View.size, duo = humans.length > 1, u = Math.min(duo ? vw / 2 / 5.6 : vw / 9, vh / (duo ? 5.4 : 4.6), 122), sb = "env(safe-area-inset-bottom)", sl = "env(safe-area-inset-left)", sr = "env(safe-area-inset-right)";
  humans.forEach((h, n) => {
    const right = duo && n === 1, el = (tag, cls, css, html = "") => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; e.innerHTML = html; box.append(e); return e; };
    // the stick
    const zw = duo ? u * 2.15 : vw * .42, zone = el("div", "zone", right ? `right:0;width:${zw}px` : `left:0;width:${zw}px`), sz = u * (duo ? 1.55 : 1.6), hx = right ? vw - sz / 2 - 16 : sz / 2 + (duo ? 16 : 34), hy = vh - sz / 2 - (duo ? 18 : 30), ring = el("div", "ring", `--sz:${sz}px;left:${hx}px;top:${hy}px`, "<i></i>"), nub = ring.firstChild; let id = null, cx = hx, cy = hy;
    const mv = e => { let x = (e.clientX - cx) / (sz * .42), y = (e.clientY - cy) / (sz * .42); const l = Math.hypot(x, y); if (l > 1.35) { cx += (x - x / l * 1.35) * sz * .42; cy += (y - y / l * 1.35) * sz * .42; ring.style.left = cx + "px"; ring.style.top = cy + "px"; } if (l > 1) { x /= l; y /= l; } h.tx = Math.abs(x) < .22 ? 0 : x; h.ty = Math.abs(y) < .3 ? 0 : y; if (!h.tx && !h.ty) h.tx = .0001; nub.style.transform = `translate(${x * sz * .3}px,${y * sz * .3}px)`; };
    const end = e => { if (e.pointerId !== id) return; id = null; h.tx = h.ty = 0; nub.style.transform = ""; ring.style.left = hx + "px"; ring.style.top = hy + "px"; };
    zone.onpointerdown = e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { zone.setPointerCapture(id); } catch (x) {} cx = clamp(e.clientX, sz / 2, vw - sz / 2); cy = Math.min(e.clientY, vh - sz / 2 + 10); ring.style.left = cx + "px"; ring.style.top = cy + "px"; mv(e); }; zone.onpointermove = e => { if (e.pointerId === id) mv(e); }; zone.onpointerup = zone.onpointercancel = end;
    // the buttons, as [name, x, y, size] counted from the corner nearest the thumb
    const L = duo ? [["j", 2.35, .15, 1.12], ["b", 3.6, .15, 1.05], ["m", 4.72, .15, .82], ["p0", 2.75, 1.42, .98], ["p1", 3.9, 1.35, .98]] : [["j", .22, .25, 1.3], ["b", 1.68, .2, 1.2], ["m", 2.98, .16, .98], ["p0", 1.55, 1.52, 1.1], ["p1", .2, 1.72, 1.1]];
    for (const [k, x, y, s] of L) {
      const side = duo ? (right ? "right" : "left") : "right", b = el("button", "tb " + (k[0] === "p" ? "p" : k), `${side}:calc(${x * u}px + ${side === "right" ? sr : sl});bottom:calc(${y * u}px + ${sb});width:${s * u}px;height:${s * u}px;font-size:${u * .21}px`); b.type = "button"; let pid = null, ox = 0, oy = 0, ax = 0, ay = 0;
      if (k[0] === "p") { const sl2 = +k[1], g = M.pl[h.g]; b.innerHTML = `<img src="${iconUrl(g.powers[sl2])}" alt="${POWERS[g.powers[sl2]].name}"><i class="cd"></i>`; b.setAttribute("aria-label", POWERS[g.powers[sl2]].name); touchCds.push([b.lastChild, h.g, sl2]);
        b.onpointerdown = e => { e.preventDefault(); if (pid !== null || !playing()) return; pid = e.pointerId; try { b.setPointerCapture(pid); } catch (x) {} ox = e.clientX; oy = e.clientY; ax = ay = 0; b.classList.add("dn"); powerDown(h, sl2); };
        b.onpointermove = e => { if (e.pointerId !== pid) return; const dx = e.clientX - ox, dy = e.clientY - oy, l = Math.hypot(dx, dy); if (l > 16) { ax = dx / l; ay = dy / l; powerAim(h, sl2, ax, ay); } else ax = ay = 0; };
        b.onpointerup = b.onpointercancel = e => { if (e.pointerId !== pid) return; pid = null; b.classList.remove("dn"); powerUp(h, sl2, ax, ay); };
      } else { b.textContent = { j: "JUMP", b: "BUTT", m: "EAT" }[k]; b.onpointerdown = e => { e.preventDefault(); if (!playing()) return; moveKeys(h); if (k === "j") h.tj = true; act(h, ["p", { j: "jump", b: "butt", m: "munch" }[k]]); }; b.onpointerup = b.onpointercancel = b.onpointerleave = () => { if (k === "j") h.tj = false; }; }
    }
  });
}
addEventListener("resize", () => { if (M) touchUi(); }); for (const t of ["gesturestart", "dblclick", "contextmenu"]) document.addEventListener(t, e => e.preventDefault()); document.addEventListener("touchmove", e => { if (!e.target.closest || !e.target.closest("#ui")) e.preventDefault(); }, { passive: false });

// ---------- On-screen info during a fight ----------
const urls = {}; const iconUrl = k => urls[k] = urls[k] || Art.icon(k, 128).toDataURL();
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), pips = (n, of, col) => `<span class="pips" style="--c:${col}">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>`;
let chips = [], bannerT;
function buildHud() { $("hud").className = "on"; $("hud").innerHTML = M.pl.map((p, i) => `<div class="chip" style="--c:${Art.TEAM[i]}"><canvas width="120" height="105"></canvas><div>${esc(p.name)}<br>${pips(p.score, M.target, Art.TEAM[i])}</div>${p.powers.map(k => `<div class="ab"><img src="${iconUrl(k)}" alt="${POWERS[k].name}"><i class="cd"></i></div>`).join("")}</div>`).join(""); chips = [...$("hud").children].map((e, i) => { View.portrait(e.querySelector("canvas"), M.pl[i].skin); return { e, cd: [...e.querySelectorAll(".cd")], coat: true }; }); }
function hud() { chips.forEach((c, i) => { const g = world.g[i]; if (!g) return; c.e.classList.toggle("out", g.ko); g.cds.forEach((v, s) => setCd(c.cd[s], v / POWERS[g.powers[s]].cd)); if (c.coat !== g.coat) { c.coat = g.coat; View.portrait(c.e.querySelector("canvas"), g.skin, { coat: g.coat }); } }); for (const [e, i, s] of touchCds) { const g = world.g[i]; setCd(e, g.cds[s] / POWERS[g.powers[s]].cd); } }
function setCd(e, v) { const p = Math.ceil(v * 50) * 2 + "%"; if (e._p !== p) { e._p = p; e.style.setProperty("--p", p); } }
function banner(t, sub, ms) { const b = $("banner"); b.innerHTML = esc(t) + (sub ? `<small>${esc(sub)}</small>` : ""); b.className = "on"; clearTimeout(bannerT); bannerT = setTimeout(() => b.className = "", ms); }
let tipT; function tip(k, t) { if ((save.tips[k] || 0) >= 2) return; save.tips[k] = (save.tips[k] || 0) + 1; keep(); $("tip").textContent = t; $("tip").className = "on"; clearTimeout(tipT); tipT = setTimeout(() => $("tip").className = "", 3600); }
function keysHint() {
  if (!M || touchMode || M.phase !== "fight") { $("keys").innerHTML = ""; return; } const k = (a, b) => `<span><kbd>${a}</kbd> ${b}</span>`;
  $("keys").innerHTML = humans.length > 1 ? `<span>P1: <kbd>WASD</kbd> <kbd>F</kbd> butt <kbd>G</kbd> eat <kbd>R</kbd> <kbd>T</kbd> powers</span><span>P2: <kbd>Arrows</kbd> <kbd>K</kbd> butt <kbd>L</kbd> eat <kbd>I</kbd> <kbd>O</kbd> powers</span>` : k("WASD / Arrows", "move and aim") + k("Space", "jump") + k("J", "headbutt") + k("K", "eat") + k("U", POWERS[M.pl[humans[0].g].powers[0]].name) + k("I", POWERS[M.pl[humans[0].g].powers[1]].name);
}
function tools() { $("bmenu").hidden = !M || M.phase !== "fight"; $("bsfx").className = Snd.sfx ? "" : "off"; $("bmus").className = Snd.music ? "" : "off"; }
const toggle = w => { Snd.init(); Snd.toggle(w); tools(); }; $("bsfx").onclick = e => { toggle("sfx"); e.target.blur(); }; $("bmus").onclick = e => { toggle("music"); e.target.blur(); }; $("bmenu").onclick = e => { e.target.blur(); pause(); };

// ---------- Screens ----------
const ui = $("ui"); function show(html, dim = true, cls = "") { ui.innerHTML = `<div class="wrap ${cls}">${html}</div>`; ui.className = "on" + (dim ? " dim" : ""); ui.scrollTop = 0; $("banner").className = ""; $("keys").style.visibility = "hidden"; $("tip").className = ""; document.body.classList.add("menuup"); }
function hide() { ui.className = ""; ui.innerHTML = ""; $("keys").style.visibility = ""; document.body.classList.remove("menuup"); if (document.activeElement) document.activeElement.blur(); }
const on = (id, f) => { const e = $(id); if (e) e.onclick = () => { Snd.play("click"); f(); }; }, each = (sel, f) => ui.querySelectorAll(sel).forEach(e => e.onclick = () => { Snd.play("click"); f(e.dataset.v, e); });
const seg = (id, l, v) => `<div class="seg" id="${id}">${l.map(([a, t]) => `<button type="button" data-v="${a}" class="${a === v ? "on" : ""}">${t}</button>`).join("")}</div>`;

function menu() {
  if (!world || !world.demo) demo();
  show(`<h1>Last Goat<br><span>Standing</span></h1><div><div class="modes"><button class="mode m1" id="m1"><b>Play</b>against the computer</button><button class="mode" id="m2"><b>2 Players</b>on this screen</button><button class="mode m3" id="m3"><b>Online</b>with a room code</button></div><div class="row" style="margin-top:1.3rem"><button class="alt" id="how">How to play</button></div></div>`, false, "menu");
  on("m1", () => setup("solo")); on("m2", () => setup("two")); on("m3", () => setup("online")); on("how", help);
}
function help() {
  const t = touchMode; show(`<div class="panel"><h2 style="margin-bottom:1rem">How to play</h2><div class="help"><b>Goal</b><span>Be the last goat left. First to win enough rounds wins the match.</span><b>Wool</b><span>The first hit knocks your wool off. A hit with no wool knocks you out. So does falling into the clouds.</span><b>Headbutt</b><span>${t ? "BUTT" : "<kbd>J</kbd>"} with a direction. Up works too, and it can save you from a fall. It also sends bombs and boulders back.</span><b>Eat</b><span>${t ? "EAT" : "<kbd>K</kbd>"} bites holes in islands and recharges your powers. With no wool, eat grass 3 times to grow it back. You can even swallow a bomb and spit it out again.</span><b>Powers</b><span>${t ? "Tap to use on the nearest rival, or hold and drag to aim." : "<kbd>U</kbd> and <kbd>I</kbd>. Tap to use on the nearest rival, or hold, aim with the move keys and let go."}</span><b>Climb</b><span>Goats can jump twice, and jump off walls.</span><b>Hurry</b><span>After 40 seconds the clouds start to rise.</span></div></div><button id="ok">Got it</button>`);
  on("ok", menu);
}
let tab = 0, sel = null, lobby = null;
function setup(mode, msg) {
  if (mode !== "two") tab = 0; const me = save.me[tab], sk = Art.SKINS[me.skin], open = unlocked(me.skin), info = sel || me.powers[1];
  const right = mode === "online" ? `<div class="lab">Start a room</div><button class="go" id="host" ${open ? "" : "disabled"}>Make room</button><div class="lab" style="margin-top:1rem">Join a friend</div><input id="code" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"><button id="join" ${open ? "" : "disabled"}>Join</button><p class="desc" id="nmsg" role="status">${esc(msg || "")}</p>`
    : `<div class="lab">Computer goats</div>${seg("cpus", (mode === "two" ? [0, 1, 2] : [1, 2, 3]).map(n => [n, n]), clamp(save.cpus, mode === "two" ? 0 : 1, mode === "two" ? 2 : 3))}<div class="lab">How good they are</div>${seg("level", LEVELS.map((l, i) => [i, l]), save.level)}<div class="lab">Rounds to win</div>${seg("target", [3, 5, 7].map(n => [n, n]), save.target)}<div style="flex:1"></div><button class="go" id="go" ${unlocked(save.me[0].skin) && (mode !== "two" || unlocked(save.me[1].skin)) ? "" : "disabled"}>Fight!</button>`;
  show(`${mode === "two" ? seg("tab", [[0, "Player 1"], [1, "Player 2"]], tab) : ""}<div class="set"><div class="panel"><div class="lab">${mode === "two" ? "Player " + (tab + 1) + "'s goat" : "Your goat"}</div><canvas class="big" width="420" height="360" id="pic"></canvas><div class="t" style="font-size:1.6rem">${sk.name}</div><div class="row"><button class="arrow alt" id="pv" aria-label="Previous goat">◀</button><button class="arrow alt" id="nx" aria-label="Next goat">▶</button></div><div class="desc">${open ? me.skin + 1 + " of " + Art.SKINS.length : `Win ${sk.win} matches to unlock (${save.wins} so far)`}</div></div>
  <div class="panel"><div class="lab">Pick 2 powers</div><div class="pgrid">${POWER_IDS.map(k => `<button type="button" class="pw ${me.powers.includes(k) ? "on" : ""}" data-v="${k}" aria-pressed="${me.powers.includes(k)}"><img src="${iconUrl(k)}" alt="">${POWERS[k].name}</button>`).join("")}<button type="button" class="pw" data-v="?"><span class="t" style="font-size:3rem;line-height:4.3rem">?</span>Random</button></div><div class="desc"><b>${POWERS[info].name}:</b> ${POWERS[info].text}</div></div><div class="panel">${right}</div></div><div class="row"><button class="alt" id="back">Back</button></div>`);
  View.portrait($("pic"), me.skin, { up: 14 }); if (!open) $("pic").style.filter = "brightness(.25)";
  const spin = d => { me.skin = (me.skin + d + Art.SKINS.length) % Art.SKINS.length; keep(); setup(mode); }; on("pv", () => spin(-1)); on("nx", () => spin(1));
  each(".pw", k => { if (k === "?") { me.powers = sample(POWER_IDS, 2); sel = me.powers[1]; } else { if (!me.powers.includes(k)) me.powers = [me.powers[1], k]; sel = k; } keep(); const c = $("code") && $("code").value; setup(mode); if (c) $("code").value = c; });
  each("#tab button", v => { tab = +v; sel = null; setup(mode); }); each("#cpus button", v => { save.cpus = +v; keep(); setup(mode); }); each("#level button", v => { save.level = +v; keep(); setup(mode); }); each("#target button", v => { save.target = +v; keep(); setup(mode); });
  on("back", () => { sel = null; netStop(); menu(); }); on("go", () => begin2(mode)); on("host", () => netHost()); on("join", () => netJoin($("code").value)); if ($("code")) $("code").onkeydown = e => { if (e.key === "Enter") netJoin(e.target.value); };
}
function cpuGoats(n, taken) { const free = sample(Art.SKINS.map((_, i) => i).filter(i => !taken.includes(i)), n), names = sample(CPU_NAMES, n); return free.map((s, i) => ({ name: names[i], skin: s, powers: sample(POWER_IDS, 2), ctl: "cpu", bot: save.level })); }
function begin2(mode) {
  const two = mode === "two", pl = [{ name: two ? "Player 1" : "You", skin: save.me[0].skin, powers: save.me[0].powers.slice(), ctl: "a" }]; if (two) pl.push({ name: "Player 2", skin: save.me[1].skin, powers: save.me[1].powers.slice(), ctl: "b" });
  pl.push(...cpuGoats(clamp(save.cpus, two ? 0 : 1, two ? 2 : 3), pl.map(p => p.skin))); startMatch(pl, { target: save.target }); M.mode = mode;
}
function pause() { if (!M || M.phase !== "fight") return; if (!M.net) paused = true; for (const h of humans) for (const s of [0, 1]) if (h.held[s]) powerUp(h, s); down.clear(); show(`<div class="panel" style="display:flex;flex-direction:column;gap:1rem;min-width:24rem"><h2>${M.net ? "Menu" : "Paused"}</h2><button id="res">Keep playing</button><button class="alt" id="s1">Sound: ${Snd.sfx ? "on" : "off"}</button><button class="alt" id="s2">Music: ${Snd.music ? "on" : "off"}</button><button class="alt" id="quit">Leave match</button></div>`); on("res", resume); on("s1", () => { toggle("sfx"); pause(); }); on("s2", () => { toggle("music"); pause(); }); on("quit", quit); }
function resume() { paused = false; lastT = performance.now(); hide(); }
function quit() { netStop(); demo(); menu(); }
const scoreboard = () => `<div class="score">${M.pl.map((p, i) => [p, i]).sort((a, b) => b[0].score - a[0].score).map(([p, i]) => `<div><canvas width="132" height="117" data-s="${p.skin}"></canvas><span style="color:${Art.TEAM[i]}">${esc(p.name)}</span>${pips(p.score, M.target, Art.TEAM[i])}</div>`).join("")}</div>`;
const portraits = () => ui.querySelectorAll("canvas[data-s]").forEach(c => View.portrait(c, +c.dataset.s));
// After each round everyone who didn't win may swap one power
function between(chosen) {
  touchUi(); keysHint(); tools(); const w = M.winner, nm = w >= 0 ? M.pl[w].name : "";
  if (M.phase === "done") {
    const mine = humans.some(h => h.g === w); Snd.play(mine || humans.length > 1 ? "win" : "lose"); const u = M.unlock;
    show(`<h1 class="t" style="font-size:4rem;color:var(--yel);-webkit-text-stroke:.7rem var(--ink);paint-order:stroke fill">${nm === "You" ? "You win!" : esc(nm) + " wins!"}</h1><canvas width="480" height="400" style="width:16rem;height:13.4rem" data-s="${M.pl[w].skin}"></canvas><div class="panel">${scoreboard()}</div>${u ? `<div class="panel row"><canvas width="132" height="117" style="width:6rem;height:5.3rem" data-s="${Art.SKINS.indexOf(u)}"></canvas><span>New goat unlocked: <b style="color:var(--yel)">${u.name}</b></span></div>` : ""}<div class="row">${guest() ? `<p>Waiting for the host to start again...</p>` : `<button class="go" id="again">Play again</button>`}<button class="alt" id="quit">Menu</button></div>`);
    portraits(); on("again", () => { if (hosting()) { const l = M; startMatch(M.pl.map(p => ({ name: p.name, skin: p.skin, powers: p.powers, ctl: p.ctl, bot: p.bot, conn: p.conn })), { target: l.target, net: "host" }); } else { const m = M.mode; begin2(m); } }); on("quit", quit); return;
  }
  const i = humans.map(h => h.g).find(g => M.offers[g] && (guest() ? !M.sent : M.waiting.has(g))), head = `<h2>${w < 0 ? "Nobody won that one" : nm === "You" ? "You won the round!" : esc(nm) + " won the round"}</h2><div class="panel">${scoreboard()}</div>`;
  if (i === undefined) { show(head + (M.net && (guest() || M.waiting.size) ? `<p>Waiting for the others to pick powers...</p>` : `<button class="go" id="next">Next round</button>`)); portraits(); on("next", proceed); if (hosting() && !M.waiting.size) proceed(); return; }
  const done = (k, s) => { if (guest()) { M.sent = true; toHost({ t: "swap", k: k || null, s }); } else swapPower(i, k, s); Snd.play("pick"); if (humans.length > 1 && M.waiting.size || M.net) between(); else proceed(); };
  show(head + `<div>${humans.length > 1 ? `<b style="color:${Art.TEAM[i]}">${esc(M.pl[i].name)}</b>: want` : "Want"} a new power? ${chosen ? "Now tap the one to swap it for." : "Pick one, or keep yours."}</div><div class="cards">${M.offers[i].map(k => `<button type="button" class="card ${k === chosen ? "on" : ""}" data-v="${k}"><img src="${iconUrl(k)}" alt=""><b>${POWERS[k].name}</b>${POWERS[k].text}</button>`).join("")}</div><div class="row mine">${chosen ? M.pl[i].powers.map((k, s) => `<button type="button" class="old" data-v="${s}"><img src="${iconUrl(k)}" alt="">Swap out ${POWERS[k].name}</button>`).join("") : `<button class="alt" id="keep" style="padding:.7rem 1.4rem">Keep my powers</button>`}</div>`);
  portraits(); each(".card", k => between(k)); each(".old", s => done(chosen, +s)); on("keep", () => done(null, 0));
}

// ---------- Online (PeerJS). The host runs the fight, friends send what they press. Up to 4 goats in a room. ----------
const NET = { peer: null, conn: null, role: null, friends: [], tick: 0, ev: [] };
const peerOptions = () => { const h = qs.get("peerhost"); return h ? { host: h.split(":")[0], port: +h.split(":")[1] || 9000, path: "/", secure: false } : {}; }; // peerhost is only for local testing
const loadPeer = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "../treesimulator/peerjs.min.js"; s.onload = ok; s.onerror = no; document.head.append(s); });
const sendTo = (c, m) => { if (c && c.open) try { c.send(m); } catch (e) {} }, toHost = m => sendTo(NET.conn, m), nmsg = t => { const e = $("nmsg"); if (e) e.textContent = t; }, roomId = c => "lastgoatstanding-" + c.toLowerCase();
function netStop() { const { peer, conn, friends } = NET; if (M) clearTimeout(M.timer); Object.assign(NET, { peer: null, conn: null, role: null, friends: [], ev: [] }); lobby = null; for (const c of [conn, ...friends.map(f => f.conn)]) if (c) try { c.close(); } catch (e) {} if (peer) try { peer.destroy(); } catch (e) {} }
const BLOCKED = "Your network may block online play.";
async function netHost(tries = 0) {
  nmsg("Opening a room..."); try { await loadPeer(); } catch (e) { nmsg("Couldn't load online play. Check your internet and try again."); return; }
  netStop(); const code = Array.from({ length: 4 }, () => pick([..."ABCDEFGHJKLMNPQRSTUVWXYZ"])).join(""), peer = new Peer(roomId(code), peerOptions()); NET.peer = peer;
  peer.on("open", () => { if (NET.peer !== peer) return; NET.role = "host"; lobby = { code, cpus: 0 }; lobbyScreen(); });
  peer.on("error", e => { if (NET.peer !== peer || NET.role) return; if (e.type === "unavailable-id" && tries < 5) { netHost(tries + 1); return; } netStop(); setup("online", "Couldn't open a room. " + BLOCKED); });
  peer.on("connection", c => { c.on("data", m => hostGot(c, m)); c.on("close", () => friendLeft(c)); c.on("error", () => friendLeft(c)); });
}
function hostGot(c, m) {
  if (NET.role !== "host" || !m || typeof m !== "object") return; const f = NET.friends.find(f => f.conn === c); if (f) f.heard = performance.now();
  if (m.t === "hi" && !f) { if (NET.friends.length >= 3 || M) { sendTo(c, { t: "no", why: M ? "That match already started." : "That room is full." }); setTimeout(() => c.close(), 500); return; } NET.friends.push({ conn: c, skin: cleanSkin(m.skin), powers: cleanPowers(m.powers), heard: performance.now() }); Snd.play("pick"); lobbyScreen(); return; }
  if (!f || !hosting()) return; const i = M.pl.findIndex(p => p.conn === c); if (i < 0) return;
  if (m.t === "in" && M.phase === "fight") applyInput(i, m.m); else if (m.t === "swap" && M.phase === "between" && M.waiting.has(i)) { swapPower(i, m.k, m.s); if (!M.waiting.size) proceed(); }
}
function friendLeft(c) {
  const f = NET.friends.find(f => f.conn === c); if (!f) return; NET.friends = NET.friends.filter(q => q !== f); if (lobby && !M) { lobbyScreen(); return; } if (!hosting()) return;
  const i = M.pl.findIndex(p => p.conn === c); if (i < 0) return; const p = M.pl[i]; p.conn = null; p.ctl = "cpu"; p.bot = 1; if (world.g[i]) { world.g[i].bot = 1; world.g[i].in = Sim.newInput(); } banner("", p.name + " left. A computer goat takes over.", 2200); if (M.waiting && M.waiting.delete(i)) proceed();
}
function lobbyList() { return [{ name: "Player 1", skin: save.me[0].skin }, ...NET.friends.map((f, i) => ({ name: "Player " + (i + 2), skin: f.skin }))]; }
function lobbyScreen() {
  if (NET.role !== "host" || !lobby || M) return; const l = lobbyList(); lobby.cpus = Math.min(lobby.cpus, 4 - l.length); NET.friends.forEach((f, i) => sendTo(f.conn, { t: "lobby", l, you: i + 1 }));
  show(`<div class="panel" style="display:flex;flex-direction:column;gap:1rem;align-items:center"><div class="lab">Room code</div><div class="code" id="room">${lobby.code}</div><p>Friends tap Online, type this code and press Join.</p><div class="who">${l.map((p, i) => `<div><canvas width="240" height="210" data-s="${p.skin}"></canvas><span style="color:${Art.TEAM[i]}">${p.name}${i ? "" : " (you)"}</span></div>`).join("")}</div><div class="row"><span class="lab" style="margin:0">Add computer goats</span>${seg("cpus", Array.from({ length: 5 - l.length }, (_, n) => [n, n]), lobby.cpus)}${seg("target", [3, 5, 7].map(n => [n, n]), save.target)}<span class="lab" style="margin:0">rounds to win</span></div><button class="go" id="go" ${l.length + lobby.cpus > 1 ? "" : "disabled"}>Start</button></div><button class="alt" id="back">Close room</button>`);
  portraits(); each("#cpus button", v => { lobby.cpus = +v; lobbyScreen(); }); each("#target button", v => { save.target = +v; keep(); lobbyScreen(); }); on("back", () => { netStop(); setup("online"); });
  on("go", () => { const pl = [{ name: "Player 1", skin: save.me[0].skin, powers: save.me[0].powers.slice(), ctl: "a" }, ...NET.friends.map((f, i) => ({ name: "Player " + (i + 2), skin: f.skin, powers: f.powers, ctl: "net", conn: f.conn }))]; pl.push(...cpuGoats(lobby.cpus, pl.map(p => p.skin))); startMatch(pl, { target: save.target, net: "host" }); });
}
async function netJoin(raw) {
  const code = (raw || "").trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(code)) { nmsg("Room codes are 4 letters."); return; } nmsg("Looking for the room..."); try { await loadPeer(); } catch (e) { nmsg("Couldn't load online play. Check your internet and try again."); return; }
  netStop(); const peer = new Peer(undefined, peerOptions()); NET.peer = peer; const nope = t => { if (NET.peer === peer && !NET.role) { netStop(); nmsg(t); } }; setTimeout(() => nope("Couldn't connect. " + BLOCKED), 12000);
  peer.on("error", e => nope(e.type === "peer-unavailable" ? "No room with that code. Check the letters." : "Couldn't connect. " + BLOCKED));
  peer.on("open", () => { if (NET.peer !== peer) return; const c = peer.connect(roomId(code), { reliable: true }); NET.conn = c; c.on("open", () => c.send({ t: "hi", skin: save.me[0].skin, powers: save.me[0].powers })); c.on("data", m => { if (NET.conn === c) guestGot(m); }); c.on("close", () => { if (NET.conn === c) hostLost(); }); });
}
function hostLost() { const was = NET.role; netStop(); if (!was) { nmsg("Couldn't connect. " + BLOCKED); return; } demo(); setup("online", "The room was closed."); }
const GN = ["x", "y", "vx", "vy", "face", "coat", "inv", "ko", "grass", "munch", "stun", "stiff", "butt", "rocket", "fire", "aimSlot", "adx", "ady", "belly", "last"], PN = ["id", "k", "x", "y", "vx", "vy", "r", "own", "t", "a", "c", "nx", "ny", "b"], r2 = v => typeof v === "number" ? Math.round(v * 100) / 100 : v === undefined ? null : v;
function snapshot() {
  const w = world, s = { t: "s", c: r2(w.t), f: r2(w.fog), o: w.over, w: w.winner, g: w.g.map(g => [GN.map(k => r2(g[k])), g.cds.map(r2), g.ground ? g.ground.id : 0, g.gn ? g.gn.map(r2) : null, g.lasso ? { goat: g.lasso.goat, x: r2(g.lasso.x), y: r2(g.lasso.y) } : null]), p: w.p.map(p => PN.map(k => r2(p[k]))), i: w.isl.map(s => [s.id, r2(s.x), r2(s.y), r2(s.life)]), e: NET.ev }; NET.ev = []; for (const f of NET.friends) sendTo(f.conn, s);
}
function guestGot(m) {
  if (!m || typeof m !== "object") return; NET.heard = performance.now();
  if (m.t === "no") { netStop(); nmsg(m.why); return; }
  if (m.t === "lobby") { NET.role = "guest"; show(`<div class="panel" style="display:flex;flex-direction:column;gap:1rem;align-items:center"><h2>You're in!</h2><div class="who">${m.l.map((p, i) => `<div><canvas width="240" height="210" data-s="${cleanSkin(p.skin)}"></canvas><span style="color:${Art.TEAM[i]}">${esc(p.name)}${i === m.you ? " (you)" : ""}</span></div>`).join("")}</div><p>Waiting for the host to start...</p></div><button class="alt" id="back">Leave</button>`); portraits(); on("back", () => { netStop(); setup("online"); }); return; }
  if (m.t === "round") {
    NET.role = "guest"; M = { net: "guest", pl: m.pl.map((p, i) => ({ name: p.name, skin: cleanSkin(p.skin), powers: cleanPowers(p.powers), score: p.score, ctl: i === m.you ? "a" : "net" })), target: m.target, round: m.round, phase: "fight" }; View.clear(); world = Sim.makeWorld(m.map, M.pl, m.isl); world.remote = true; m.g.forEach((a, i) => { const g = world.g[i]; [g.x, g.y, g.face] = a; g.nx = g.x; g.ny = g.y; }); humans = [makeCtl(m.you, "a")]; begin(); return;
  }
  if (!guest() || !world) return;
  if (m.t === "s") {
    if (M.phase !== "fight") return; const w = world; w.t = m.c; w.fog = m.f; w.over = m.o; w.winner = m.w; for (const e of m.e) hear(e);
    m.i.forEach(a => { const s = w.isl.find(s => s.id === a[0]); if (s) { s.nx = a[1]; s.ny = a[2]; s.life = a[3]; } }); w.isl = w.isl.filter(s => m.i.some(a => a[0] === s.id));
    m.g.forEach((a, i) => { const g = w.g[i], x = g.x, y = g.y; GN.forEach((k, j) => g[k] = a[0][j]); g.nx = g.x; g.ny = g.y; if (Math.hypot(g.x - x, g.y - y) < 120) { g.x = x; g.y = y; } g.cds = a[1]; g.ground = w.isl.find(s => s.id === a[2]) || null; g.gn = a[3]; g.lasso = a[4]; });
    w.p = m.p.map(a => { const p = {}; PN.forEach((k, j) => p[k] = a[j]); const o = w.p.find(q => q.id === p.id); p.tx = p.x; p.ty = p.y; if (o && Math.hypot(o.x - p.x, o.y - p.y) < 120) { p.x = o.x; p.y = o.y; } return p; });
  } else if (m.t === "end") { m.sc.forEach((s, i) => M.pl[i].score = s); M.phase = m.champ >= 0 ? "done" : "between"; M.winner = m.w; M.offers = {}; M.sent = !m.offer; if (m.offer) M.offers[humans[0].g] = m.offer.filter(k => POWERS[k]); if (m.champ === humans[0].g) won(); between(); }
}
function guestMove(dt) { // between updates, keep everything moving and glide towards where the host says it is
  const w = world, k = 1 - Math.exp(-dt * 16); for (const g of w.g) if (!g.ko) { g.nx += g.vx * dt; g.ny += g.vy * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.x += (g.nx - g.x) * k; g.y += (g.ny - g.y) * k; }
  for (const p of w.p) { const mv = p.k !== "shroom"; if (mv) { p.tx += p.vx * dt; p.ty += p.vy * dt; p.x += p.vx * dt; p.y += p.vy * dt; } p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.t += dt; if (p.c !== null) p.c -= dt; if (p.r) p.a += p.vx * dt / p.r; }
  for (const s of w.isl) { if (s.nx !== undefined) { s.x += (s.nx - s.x) * k; s.y += (s.ny - s.y) * k; } for (const t of s.tufts) if (t.t > 0) t.t -= dt; }
}
setInterval(() => { // both sides notice when the other goes quiet
  const now = performance.now(); if (NET.role === "host") for (const f of NET.friends.slice()) { sendTo(f.conn, { t: "ping" }); if (now - f.heard > 9000) { const c = f.conn; friendLeft(c); try { c.close(); } catch (e) {} } } else if (NET.role === "guest") { toHost({ t: "ping" }); if (now - NET.heard > 9000) hostLost(); }
}, 1000);
addEventListener("pagehide", netStop);

// ---------- The loop ----------
function hear(e) { // something happened in the fight
  View.event(world, e, world.demo); if (world.demo || !M) return; const me = humans.some(h => h.g === e.i);
  if (e.k === "shear" && me) tip("wool", "Your wool is gone! Stand on grass and press " + (touchMode ? "EAT" : humans.length > 1 ? "eat" : "K") + " 3 times to grow it back.");
  if (e.k === "ko" && me && e.how === "fall") tip("fall", "Headbutt upwards to save yourself from a fall.");
  if (e.k === "over") { const w = e.i; hold = 1.7; banner(w < 0 ? "DRAW!" : M.pl[w].name === "You" ? "YOU GOT IT!" : M.pl[w].name.toUpperCase() + "!", w < 0 ? "Everybody fell" : "takes the round", 1500); }
}
function tick(now) {
  const dt = Math.min(.1, (now - lastT) / 1000); lastT = now; if (!world) { requestAnimationFrame(tick); return; }
  if (!paused && (!M || M.phase === "fight")) {
    if (playing()) for (const h of humans) moveKeys(h);
    if (guest()) { guestMove(dt); if (world.t < 0) world.t += dt; }
    else {
      acc += dt * (world.over && hold > 1.2 && !M?.net ? .35 : 1); let n = 0; while (acc >= Sim.DT && n++ < 7) { acc -= Sim.DT; for (const l of [world.g, world.p, world.isl]) for (const o of l) { o.px = o.x; o.py = o.y; } Sim.step(world); const ev = world.ev; world.ev = []; for (const e of ev) hear(e); if (hosting()) { NET.ev.push(...ev); if (++NET.tick % 2 === 0) snapshot(); } } if (n >= 7) acc = 0;
      if (world.over) { if (world.demo) { world.end = (world.end || 0) + dt; if (world.end > 2.5) demo(); } else if ((hold -= dt) <= 0) { if (hosting()) snapshot(); roundOver(); } }
    }
    if (M && M.phase === "fight") { if (world.t < 0 && world.said > 1 && world.t > -.55) { world.said = 1; banner("Ready...", "", 500); Snd.play("tick"); } if (world.t >= 0 && world.said > 0) { world.said = 0; banner("GO!", "", 550); Snd.play("go"); } if (world.t > world.fogAt && !world.warned && !world.over) { world.warned = 1; banner("", "The clouds are rising! Get up high!", 2000); } hud(); }
  }
  if (!document.hidden) { const names = {}; if (M && M.phase === "fight") for (const h of humans) names[h.g] = humans.length > 1 ? "P" + (h.id === "a" ? 1 : 2) : "YOU"; if (M && M.net) M.pl.forEach((p, i) => { if (!names[i] && p.name.startsWith("Player")) names[i] = "P" + p.name.slice(7); }); View.draw(world, guest() || paused ? 1 : clamp(acc / Sim.DT, 0, 1), paused ? 0 : dt, { names, wide: !M, pad: document.body.classList.contains("touching") ? .14 : 0, cut: world.first }); world.first = false; }
  requestAnimationFrame(tick);
}
if (qs.has("debug")) window.__G = { get w() { return world; }, get M() { return M; }, NET, save, View, startMatch, humans: () => humans };
demo(); world.first = true; menu(); requestAnimationFrame(tick);

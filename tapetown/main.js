// Tape Town: menus, drawing roads with mouse or finger, and the game loop.
"use strict";
(() => {
  const $ = id => document.getElementById(id), { X, Y, I, W, H, DIRS, MAPS } = Sim, cv = $("game"), ctx = cv.getContext("2d");
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem("tapetown-" + k)) ?? d; } catch (e) { return d; } }, save = (k, v) => { try { localStorage.setItem("tapetown-" + k, JSON.stringify(v)); } catch (e) {} };
  let G, mode = "menu", paused = false, fast = false, chill = load("chill", false), tool = "road", acc = 0, stroke = null, tipT = 0, tipKey = "", told = load("told", {}), overT = 0, lastTick = 0;
  let best = load("best", {}), total = load("total", 0), demoT = 0;
  const cam = { s: 0, x: 0, y: 0, r: null };
  let wall = 0;

  const svg = b => `<svg viewBox="0 0 32 32" fill="none" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
  const IC = {
    road: svg('<circle cx="15" cy="15" r="11" fill="#474a57"/><circle cx="15" cy="15" r="8.6" stroke="#ffd45e" stroke-dasharray="3 2.6" stroke-width="1.4"/><circle cx="15" cy="15" r="5" fill="#fffaf0"/><path d="M15 26h14v-5h-6" fill="#474a57"/>'),
    erase: svg('<path d="M4 20 17 6l10 8-12 13H9z" fill="#ef7bb5"/><path d="m4 20 5-5.5L20 23l-5 4H9z" fill="#fff" stroke="#c4528b"/><path d="M6 28h21" stroke="#3b3345" stroke-width="2"/>'),
    light: svg('<rect x="10" y="2" width="12" height="25" rx="4" fill="#2b2c36"/><circle cx="16" cy="8" r="3" fill="#ff4b3e"/><circle cx="16" cy="14.5" r="3" fill="#ffd45e"/><circle cx="16" cy="21" r="3" fill="#43e07a"/><path d="M16 27v3" stroke="#2b2c36" stroke-width="3"/>'),
    round: svg('<circle cx="16" cy="16" r="13" fill="#474a57"/><circle cx="16" cy="16" r="9.4" stroke="#ffd45e" stroke-width="1.3" stroke-dasharray="3 3"/><circle cx="16" cy="16" r="5.4" fill="#3fb3a9"/><g fill="#1f5f5b"><circle cx="14" cy="14" r="1"/><circle cx="18" cy="14" r="1"/><circle cx="14" cy="18" r="1"/><circle cx="18" cy="18" r="1"/></g>'),
    track: svg('<path d="M4 26C8 8 24 8 28 26" stroke="#c94f05" stroke-width="8.5"/><path d="M4 26C8 8 24 8 28 26" stroke="#ff8a2b" stroke-width="6"/><path d="M4 26C8 8 24 8 28 26" stroke="#ffe0bd" stroke-width="1.2" stroke-dasharray="3 3"/>'),
    bridge: svg('<path d="M2 24c4-3 6 3 10 0s6 3 10 0 5 1 8 0" stroke="#4c9dc0" stroke-width="2.4"/><path d="M3 15h26" stroke="#d9ab6c" stroke-width="10" stroke-linecap="butt"/><path d="M7 10v10M12 10v10M17 10v10M22 10v10M27 10v10" stroke="#a87437" stroke-width="1.4"/><path d="M3 15h26" stroke="#474a57" stroke-width="4" stroke-linecap="butt"/>'),
    pause: svg('<path d="M11 6v20M21 6v20" stroke="#3b3345" stroke-width="5"/>'), play: svg('<path d="M9 5v22l18-11z" fill="#3b3345"/>'), fast: svg('<path d="M4 6v20l12-10zM16 6v20l12-10z" fill="#3b3345"/>'),
    music: svg('<path d="M12 24V7l14-3v17" stroke="#3b3345" stroke-width="3"/><circle cx="8.5" cy="24" r="4" fill="#3b3345"/><circle cx="22.5" cy="21" r="4" fill="#3b3345"/>'), nomusic: svg('<g opacity=".45"><path d="M12 24V7l14-3v17" stroke="#3b3345" stroke-width="3"/><circle cx="8.5" cy="24" r="4" fill="#3b3345"/><circle cx="22.5" cy="21" r="4" fill="#3b3345"/></g><path d="M4 4l24 24" stroke="#e0413a" stroke-width="3.4"/>'),
    menu: svg('<path d="M6 8h20M6 16h20M6 24h20" stroke="#3b3345" stroke-width="4"/>')
  };
  const NAME = { road: "Tape", erase: "Erase", light: "Lights", round: "Roundabout", track: "Ramp", bridge: "Bridge" };
  const TOOLS = ["road", "erase", "light", "round", "track", "bridge"], KEYS = { 1: "road", 2: "erase", 3: "light", 4: "round", 5: "track" };

  // ---------- top bar and tools ----------
  for (let i = 0; i < 7; i++) $("days").append(document.createElement("i"));
  for (const k of TOOLS) { const b = document.createElement("button"); b.className = "tool" + (k === "bridge" ? " info" : ""); b.id = "t-" + k; b.innerHTML = IC[k] + `<span>${NAME[k]}</span>` + (k === "erase" ? "" : "<b>0</b>"); b.onclick = () => k === "bridge" ? tip(`Drag a road over the ${G.map.spill} and a bridge is used by itself.`, 4) : setTool(k); $("tools").append(b); }
  function setTool(k) {
    if (!["road", "erase"].includes(k) && G.inv[k] < 1) return tip(`No ${{ light: "traffic lights", round: "roundabouts", track: "ramps" }[k]} yet. You can pick one at the end of a week.`, 3, true);
    tool = k; Snd.play("click"); hud(); const m = { light: "Tap a crossing to add traffic lights. Tap again to take them back.", round: "Tap a crossing to turn it into a button roundabout. Tap again to take it back.", track: "Drag from one spot to another. The ramp jumps over everything between. Tap an end to take it back.", erase: "Drag over roads to peel them off. You get the tape back." }[k]; if (m) tip(m, 5); else if (tipKey === "tool") tipT = 0; tipKey = "tool";
  }
  const cache = {}; function put(el, v) { if (cache[el] !== v) { cache[el] = v; $(el).innerHTML = v; } }
  function hud() {
    put("score", "★ " + G.score); put("week", "Week " + (G.week + 1)); put("bpause", paused ? IC.play : IC.pause); put("bfast", IC.fast); put("bmute", Snd.music ? IC.music : IC.nomusic); put("bmenu", IC.menu); $("bfast").classList.toggle("on", fast); $("bpause").classList.toggle("on", paused);
    [...$("days").children].forEach((e, i) => e.classList.toggle("on", i <= G.day));
    for (const k of TOOLS) { const b = $("t-" + k); b.classList.toggle("on", tool === k); if (k === "erase") continue; const inv = k === "road" ? "tape" : k, n = G.left(inv), q = b.querySelector("b"); if (q.textContent !== "" + n) q.textContent = n; q.classList.toggle("low", k === "road" ? n < 6 : k === "bridge" && n < 1); b.classList.toggle("none", G.inv[inv] < 1); if (k === "bridge") b.style.display = G.map.bridges ? "" : "none"; }
  }
  function tip(s, secs = 3, bad = false, key = "") { const e = $("tip"); e.textContent = s; e.classList.add("on"); e.classList.toggle("bad", bad); tipT = secs; tipKey = key; if (bad) Snd.play("no"); }
  function once(k, s, secs = 6) { if (told[k]) return; told[k] = 1; save("told", told); tip(s, secs, false, k); }

  // ---------- screens ----------
  function ui(html, cls = "") { const e = $("ui"); e.innerHTML = html ? `<div class="wrap">${html}</div>` : ""; e.className = html ? "on " + cls : ""; e.scrollTop = 0; if (html) { const g = e.querySelector(".go"); if (g) g.focus({ preventScroll: true }); } }
  const on = (id, f) => { $(id).onclick = () => { Snd.init(); Snd.play("click"); f(); }; };
  function menu() {
    mode = "menu"; paused = false; stroke = null; document.body.classList.remove("play"); $("tip").classList.remove("on"); demo();
    ui(`<h1 class="logo"><span>TAPE</span><span>TOWN</span></h1><div class="maps"></div><div class="row"><button id="mchill"></button><button id="mhelp">How to play</button><button id="msound"></button></div>`, "menu");
    const box = document.querySelector(".maps"); for (const m of MAPS) { const open = total >= m.unlock, b = document.createElement("button"); b.className = "mapc"; b.disabled = !open; b.append(View.thumb(m, 280, 150)); const d = document.createElement("div"); d.style.display = "contents"; d.innerHTML = `<b>${m.name}</b><small>${open ? m.note : "Locked"}</small><span class="best">${open ? (best[m.id] ? "Best ★ " + best[m.id] : "New!") : `${total} / ${m.unlock} deliveries`}</span>`; b.append(d); b.onclick = () => { Snd.init(); Snd.play("click"); play(m.id); }; box.append(b); }
    const lab = () => { $("mchill").textContent = chill ? "Mode: Chill (you can't lose)" : "Mode: Normal"; $("msound").textContent = Snd.sfx ? "Sounds: On" : "Sounds: Off"; }; lab(); on("mchill", () => { chill = !chill; save("chill", chill); lab(); }); on("msound", () => { Snd.setSfx(!Snd.sfx); lab(); }); on("mhelp", () => help(menu));
  }
  function help(back) {
    ui(`<div class="panel"><h2>How to play</h2><div class="help">${IC.road}<span>Drag to stick down road tape. Join every house to the shops with the <b>same color and shape</b>. Little cars pick up the orders.</span>${IC.erase}<span>Peel tape off to use it again. Right-click erases too.</span>${IC.light}<span>Traffic lights let cars cross in turns. Good for busy four-way crossings.</span>${IC.round}<span>A button roundabout keeps cars moving without stopping.</span>${IC.track}<span>A ramp flies over roads, buildings and spills, and cars go twice as fast on it.</span>${IC.bridge}<span>Bridges are used by themselves when you drag over a spill.</span></div><p>If a shop has too many orders, a red timer fills up. When it is full, the game is over. And if the cat falls asleep on your road, tap it!</p><button class="go" id="hback">Got it</button></div>`); on("hback", back);
  }
  function play(id) {
    G = new Sim.Game(id, { chill }); mode = "play"; paused = false; fast = false; tool = "road"; stroke = null; acc = 0; overT = 0; tipKey = ""; tipT = 0; $("tip").classList.remove("on"); View.clear(); cam.r = null; ui(""); document.body.classList.add("play"); G.events.length = 0; for (const h of G.houses) h.born = -1; for (const d of G.dests) d.born = -1; hud(); fit(1);
  }
  function week() {
    stroke = null; Snd.play("week"); const card = (o, i) => { const k = Object.keys(o).find(x => x !== "tape"), d = { light: "Cars cross in turns", round: "Keeps a crossing flowing", track: "Flies over everything, twice as fast", bridge: `Crosses the ${G.map.spill}` }; return `<button class="offer" id="o${i}"><div class="ic">${IC.road}${k ? IC[k] : ""}</div><b>${o.tape} tape${k ? ` + ${o[k]} ${{ light: "traffic lights", round: "button roundabout", track: "ramp", bridge: "bridge" }[k]}` : ""}</b><span>${k ? d[k] : "Lots of extra road"}</span></button>`; };
    ui(`<div class="panel"><h2>Week ${G.week} is done!</h2><p>Pick one for your town:</p><div class="cards">${G.offer.map(card).join("")}</div></div>`); G.offer.forEach((o, i) => on("o" + i, () => take(i)));
  }
  function take(i) { const o = G.offer[i], k = Object.keys(o).find(x => x !== "tape"); G.choose(i); ui(""); hud(); if (k === "light") once("light", "Pick Lights, then tap a busy crossing where 3 or more roads meet."); if (k === "round") once("round", "Pick Roundabout, then tap a busy crossing to make a roundabout."); if (k === "track") once("track", "Pick Ramp, then drag from one spot to a faraway one."); }
  function bank() { if (G.saved) return; G.saved = true; if (!G.chill) { total += G.score; save("total", total); if (G.score > (best[G.map.id] || 0)) { G.record = true; best[G.map.id] = G.score; save("best", best); } } }
  function over() {
    const had = total; bank(); const fresh = MAPS.filter(m => m.unlock > had && m.unlock <= total); mode = "over"; document.body.classList.remove("play");
    ui(`<div class="panel"><h2>Too many orders!</h2><p>A shop ran out of patience in week ${G.week + 1}.</p><div class="big">★ ${G.score}</div><p>${G.record ? "New best on this map!" : "Best on this map: ★ " + (best[G.map.id] || G.score)}${fresh.length ? `<br>New map unlocked: <b>${fresh.map(m => m.name).join(", ")}</b>` : ""}</p><div class="row"><button class="go" id="again">Play again</button><button id="tomenu">Menu</button></div></div>`); on("again", () => play(G.map.id)); on("tomenu", menu);
  }
  function pauseMenu() { if (mode !== "play" || G.offer) return; stroke = null; mode = "pmenu"; ui(`<div class="panel"><h2>Paused</h2><div class="row"><button class="go" id="res">Keep playing</button><button id="ph">How to play</button><button id="ps">${Snd.sfx ? "Sounds: On" : "Sounds: Off"}</button><button id="pr">Start over</button><button id="pm">Menu</button></div><p>Leaving ends this town. Your score still counts.</p></div>`); on("res", resume); on("ph", () => help(() => { mode = "play"; pauseMenu(); })); on("ps", () => { Snd.setSfx(!Snd.sfx); mode = "play"; pauseMenu(); }); on("pr", () => { bank(); play(G.map.id); }); on("pm", () => { bank(); menu(); }); }
  function resume() { mode = "play"; ui(""); }

  // ---------- a little town that builds itself behind the menu ----------
  function demo() { G = new Sim.Game("rug", { chill: true, seed: 1 + Math.floor(Math.random() * 1e6) }); G.week = 4; G.setRegion(); G.inv.tape = 400; G.colors = 1; cam.r = null; View.clear(); for (const k of [1, 2, 3]) { if (G.spawnDest(k)) { G.colors = k + 1; G.spawnHouse(k); G.spawnHouse(k); G.spawnHouse(k); } } G.spawnHouse(0); fit(1); auto(); for (let i = 0; i < 600; i++) { G.step(1 / 30); if (i % 60 === 0) auto(); } G.events.length = 0; }
  // Cheapest way to join two squares. Roads that are already there count half, so new roads join old ones.
  function path(from, goal) {
    const D = new Float64Array(Sim.N).fill(1e9), P = new Int32Array(Sim.N).fill(-1), done = new Uint8Array(Sim.N), wet = c => G.water[c] ? G.adj[c].length : 0; D[from] = 0;
    for (;;) {
      let b = -1; for (let i = 0; i < Sim.N; i++) if (!done[i] && D[i] < 1e9 && (b < 0 || D[i] < D[b])) b = i; if (b < 0) return null; if (b === goal) break; done[b] = 1; if (b !== from && G.occ[b] >= 3) continue;
      for (const [dx, dy] of DIRS) {
        const x = X(b) + dx, y = Y(b) + dy, i = I(x, y); if (x < 0 || y < 0 || x >= W || y >= H || !G.canRoad(i) || (G.occ[i] >= 3 && i !== goal)) continue; const l = G.links.has(G.key(b, i));
        if (!l && (wet(i) > 1 || wet(b) + (G.water[b] && P[b] >= 0 && !G.links.has(G.key(P[b], b)) ? 1 : 0) > 1)) continue; // bridges have no crossings
        if (!l && dx && dy && (G.links.has(G.key(I(X(b), y), I(x, Y(b)))) || G.occ[I(X(b), y)] === 2 || G.occ[I(x, Y(b))] === 2)) continue; const n = D[b] + Math.hypot(dx, dy) * (l ? .5 : 1) + (G.water[i] && !l ? 4 : 0); if (n < D[i]) { D[i] = n; P[i] = b; }
      }
    }
    const p = []; for (let i = goal; i >= 0; i = P[i]) p.unshift(i); return { p, cost: D[goal] };
  }
  function lay(from, goal, max = 1e9) { if (from === goal) return { ok: true }; const w = path(from, goal); if (!w || w.cost > max) return { ok: false, why: "blocked" }; let r = { ok: true }, any = false; for (let i = 1; i < w.p.length && r.ok; i++) { r = G.addRoad(w.p[i - 1], w.p[i]); if (r.ok && !r.old) any = true; } if (any && mode === "play") Snd.play("road"); return r; }
  const joined = h => G.dests.some(d => d.color === h.color && G.dist(d.gate, h.cell) < Infinity);
  function auto() { for (const d of G.dests) for (const h of G.houses) if (h.color === d.color && G.dist(d.gate, h.cell) === Infinity) lay(h.cell, d.gate); }

  // ---------- drawing roads ----------
  const world = e => { const r = cv.getBoundingClientRect(), k = cv.width / r.width; return [((e.clientX - r.left) * k - cam.x) / cam.s, ((e.clientY - r.top) * k - cam.y) / cam.s]; };
  const cellAt = p => { const x = Math.floor(p[0]), y = Math.floor(p[1]); return x < 0 || y < 0 || x >= W || y >= H ? -1 : I(x, y); };
  const WHY = { tape: "Out of tape! Erase a road you don't need, or wait for the end of the week.", bridge: "No bridges left. You can pick one at the end of a week.", bridge2: "Bridges can't have crossings.", short: "Ramps need to be at least 3 squares long.", track: "No ramps left. Tap the end of a ramp to take it back.", light: "No traffic lights left.", round: "No roundabouts left.", junction: "That goes on a crossing, where 3 or more roads meet." };
  function grumble(why) { if (WHY[why] && stroke.said !== why) { tip(WHY[why], 3.5, true); stroke.said = why; } }
  // The road follows the pointer square by square. Buildings are only joined when you let go on them,
  // so dragging past a house never messes up its driveway. Anything in the way: go around it.
  function draw(p) {
    for (let n = 0; n < 60; n++) {
      const at = cellAt(p);
      if (stroke.cur < 0) { if (at >= 0 && !G.occ[at] && G.canRoad(at)) stroke.cur = at; return; }
      const c = stroke.cur, dx = p[0] - X(c) - .5, dy = p[1] - Y(c) - .5, q = Math.hypot(dx, dy); if (q < .64) return;
      const [ex, ey] = DIRS[Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) & 7], x = X(c) + ex, y = Y(c) + ey, to = I(x, y); let r = { ok: false, why: "blocked" };
      if (x >= 0 && y >= 0 && x < W && y < H && G.occ[to] < 2) r = G.addRoad(c, to);
      if (r.ok) { if (!r.old) Snd.play("road"); stroke.cur = to; continue; }
      if (r.why !== "blocked" && r.why !== "cross") return grumble(r.why);
      if (q > 1.3 && at >= 0 && !G.occ[at] && G.canRoad(at)) { r = lay(c, at, q * 2 + 4); if (r.ok || r.why === "blocked") stroke.cur = at; else grumble(r.why); }
      return;
    }
  }
  function drop(p) { const at = cellAt(p); if (at < 0 || stroke.cur < 0 || G.occ[at] < 2) return; const o = G.who[at], goal = o.gate ?? o.cell; if (goal === stroke.cur || (G.occ[stroke.cur] >= 3 && G.occ[stroke.cur] === G.occ[goal])) return; const r = lay(stroke.cur, goal, Math.hypot(X(goal) - X(stroke.cur), Y(goal) - Y(stroke.cur)) * 2 + 9); if (!r.ok) grumble(r.why); }
  function wipe(p) { const o = stroke.last || p, n = Math.ceil(Math.hypot(p[0] - o[0], p[1] - o[1]) / .4) + 1; for (let i = 1; i <= n; i++) { const c = cellAt([o[0] + (p[0] - o[0]) * i / n, o[1] + (p[1] - o[1]) * i / n]); if (c >= 0 && G.tiles.has(c) && G.erase(c)) Snd.play("erase"); } stroke.last = p; }
  cv.addEventListener("pointerdown", e => {
    Snd.init(); if (mode !== "play" || G.offer || stroke) return; const p = world(e), c = cellAt(p); e.preventDefault(); if (document.activeElement) document.activeElement.blur();
    if (G.cat && G.cat.st === "nap" && Math.hypot(p[0] - X(G.cat.cell) - .5, p[1] - Y(G.cat.cell) - .5) < .85) { G.shoo(); return; }
    const kind = e.button === 2 || tool === "erase" ? "erase" : tool; if (e.button === 1) return;
    if (kind === "light" || kind === "round") { if (c < 0) return; let t = c; if (!G.canItem(c) && !G.items.has(c)) { let bd = 1.2; for (const i of G.tiles) if (G.canItem(i)) { const d = Math.hypot(X(i) + .5 - p[0], Y(i) + .5 - p[1]); if (d < bd) { bd = d; t = i; } } } const r = G.setItem(t, kind); if (r.ok) { Snd.play(r.gone ? "erase" : "item"); if (G.left(kind) < 1) tool = "road"; } else tip(WHY[r.why], 3, true); hud(); return; }
    stroke = { id: e.pointerId, kind, cur: -1, from: c, p }; try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    if (kind === "erase") wipe(p); else if (kind === "road" && c >= 0 && G.inRegion(c) && G.occ[c] !== 1) stroke.cur = G.occ[c] >= 2 ? G.who[c].gate ?? c : c;
  });
  cv.addEventListener("pointermove", e => {
    if (!stroke || e.pointerId !== stroke.id || mode !== "play" || G.offer) return;
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = world(q); if (stroke.kind === "road") draw(p); else if (stroke.kind === "erase") wipe(p); else stroke.p = p; }
  });
  function end(e) {
    if (!stroke || e.pointerId !== stroke.id) return; const s = stroke; if (s.kind === "road" && e.type === "pointerup" && mode === "play" && !G.offer) { draw(world(e)); drop(world(e)); } stroke = null; if (s.kind !== "track" || e.type === "pointercancel" || mode !== "play") return; const c = cellAt(world(e)); if (c < 0 || s.from < 0) return;
    if (c === s.from) { if (G.removeTrack(c)) Snd.play("erase"); else tip("Drag from one spot to another to build a ramp.", 3); } else { const r = G.addTrack(s.from, c); if (r.ok) { Snd.play("item"); if (G.left("track") < 1) tool = "road"; } else tip(WHY[r.why] || "A ramp has to start and end on free floor or on a road.", 3, true); } hud();
  }
  addEventListener("pointerup", end); addEventListener("pointercancel", end); cv.addEventListener("contextmenu", e => e.preventDefault()); document.addEventListener("gesturestart", e => e.preventDefault());

  $("bpause").onclick = () => { paused = !paused; Snd.play("click"); if (paused) once("pause", "Paused. You can still build roads while time stands still."); hud(); }; $("bfast").onclick = () => { fast = !fast; Snd.play("click"); hud(); }; $("bmute").onclick = () => { Snd.init(); Snd.setMusic(!Snd.music); hud(); }; $("bmenu").onclick = pauseMenu;
  addEventListener("keydown", e => {
    if (e.repeat || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); Snd.init();
    if (k === "m") { Snd.setMusic(!Snd.music); hud(); return; } if (k === "escape") { if (mode === "pmenu") resume(); else pauseMenu(); return; } if (mode !== "play") return;
    if (G.offer) { if (k === "1" || k === "2") take(+k - 1); return; } if (k === " ") { e.preventDefault(); $("bpause").click(); } else if (k === "f") $("bfast").click(); else if (KEYS[k]) setTool(KEYS[k]);
  });
  addEventListener("visibilitychange", () => { if (document.hidden && mode === "play" && !G.offer) pauseMenu(); });

  // ---------- camera ----------
  function fit(k) {
    const r = G.region, t = { x0: r.x0, y0: r.y0, x1: r.x1 + 1, y1: r.y1 + 1 }; if (!cam.r) cam.r = { ...t }; for (const i in t) cam.r[i] += (t[i] - cam.r[i]) * k;
    const d = cv.width / innerWidth || 1, rem = parseFloat(getComputedStyle(document.documentElement).fontSize) * d, a = cam.r, w = cv.width, h = cv.height, tall = w <= h, dm = mode === "menu", L = dm ? 0 : rem * .8, R = dm ? 0 : tall ? rem * .8 : rem * 7.2, T = dm ? 0 : rem * 4.4, B = dm ? 0 : tall ? rem * 8 : rem * .8;
    const gw = a.x1 - a.x0, gh = a.y1 - a.y0, f = dm ? Math.max : Math.min; cam.s = f((w - L - R) / (gw + .3), (h - T - B) / (gh + .5)); cam.x = L + (w - L - R) / 2 - (a.x0 + gw / 2) * cam.s; cam.y = T + (h - T - B) / 2 - (a.y0 + gh / 2 - .1) * cam.s;
  }
  function size() { const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d); }
  addEventListener("resize", size);

  // ---------- loop ----------
  function teach() {
    if (tipT > 0 || G.offer) return; const lone = G.houses.find(h => !joined(h));
    if (G.score < 1 && G.t < 60 && G.houses.length < 4 && lone) { tip(G.houses[0] === lone ? "Drag from the house to the shop's parking lot to stick down a road" : "Now join the other house to the road too", 1.2, false, "teach"); return; }
    if (G.colors > 1) once("color", "New color! Cars only go to shops with their own color and shape.", 6); else if (G.map.bridges && G.t > 14) once("bridge-" + G.map.id, `Drag a road over the ${G.map.spill} to build a bridge.`, 5);
  }
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; const run = mode === "menu" || (mode === "play" && !paused && !G.offer);
    if (run) { acc += dt * (fast && mode === "play" ? 2.5 : 1); while (acc >= 1 / 60) { acc -= 1 / 60; G.step(1 / 60); if (G.over || G.offer) { acc = 0; break; } } }
    if (mode === "menu") { if (G.offer) G.choose(0); demoT += dt; if (demoT > 1.5) { demoT = 0; auto(); if (G.t > 500) demo(); } }
    for (const e of G.events.splice(0)) { View.effect(e); if (mode === "menu") continue; if (e.type === "week") week(); else if (e.type === "over") { Snd.play("over"); overT = 1.6; } else if (e.type !== "pin") Snd.play(e.type, e.color); if (e.type === "warn") once("warn", "This shop has too many orders! Get more cars there before the red timer fills up.", 7); if (e.type === "cat") { once("cat", "The cat is looking for a nap spot. If it sleeps on your road, tap it!", 6); } }
    if (G.over && mode === "play" && (overT -= dt) <= 0) over();
    if (mode === "play") { teach(); const w = Math.max(0, ...G.dests.map(d => d.over)); if (run && w > .6 && now - lastTick > 600) { lastTick = now; Snd.play("tick"); } hud(); }
    if (tipT > 0 && (tipT -= dt) <= 0) $("tip").classList.remove("on");
    fit(1 - Math.exp(-dt * 2.2)); wall += dt; const o = { demo: mode === "menu", grid: mode === "play" && (stroke || paused || tool === "track"), lonely: mode === "play" && joined };
    if (mode === "play") {
      if (tool === "light" || tool === "round") o.marks = [...G.tiles].filter(i => G.canItem(i) && !G.items.has(i)); if (stroke && stroke.kind === "track" && stroke.from >= 0) { const c = cellAt(stroke.p); if (c >= 0 && c !== stroke.from) o.ghost = { a: stroke.from, b: c }; }
      if (tipKey === "teach" && !stroke && G.score < 1) { const h = G.houses.find(h => !joined(h)); if (h) { const d = G.dests[0]; o.hint = [[h.x + .5, h.y + .5], [X(d.gate) + .5, Y(d.gate) + .5]]; } }
      if (G.over) cam.x += Math.sin(now / 30) * 2;
    }
    o.time = wall; o.clock = G.t; View.draw(ctx, G, cam, dt, o);
  }
  size(); menu(); requestAnimationFrame(frame);
  if (/[?&]debug/.test(location.search)) window.__T = { get G() { return G; }, cam, play, auto: () => auto(), step(s) { for (let i = 0; i < s * 60; i++) { G.step(1 / 60); if (i % 60 === 0) auto(); if (G.offer) G.choose(0); } G.events.length = 0; }, set total(v) { total = v; save("total", v); } };
})();

// Friends, chat, teams, gifts and admin tools for the Greek Olives site.
// Everything here is only the screen: firestore.rules decides what is really allowed.
(function () {
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  const EMU = local && new URLSearchParams(location.search).get("social") === "emu"; // test mode, see SETUP.md
  const CFG = EMU ? { apiKey: "test", projectId: "demo-greek", authDomain: "x", appId: "x" } : window.GO_FIREBASE;
  if (!CFG || !CFG.apiKey) return;

  const HERE = new URL(".", document.currentScript.src).href;
  const MAIL = "@players.greekolives.example"; // accounts have no real email
  const GAME = location.pathname.endsWith("play.html") ? new URLSearchParams(location.search).get("game") || "" : "";
  const ITEMS = [["flower", "Flower", 10], ["party", "Party hat", 20], ["shades", "Shades", 30], ["phones", "Headphones", 40],
    ["cap", "Cap", 60], ["wizard", "Wizard hat", 90], ["crown", "Crown", 150], ["halo", "Halo", 300]];
  const itemName = id => (ITEMS.find(i => i[0] === id) || [0, "Gift"])[1];
  const WHY = ["mean", "rude words", "private info", "spam", "bad name", "other"];
  const DAY = 864e5, FOREVER = 100 * 365 * DAY;

  let F, auth, db, stops = [], viewStops = [], viewKey = "", booted = false;
  const fresh = () => ({ user: undefined, me: undefined, mod: null, staff: null, wallet: null, friends: [], teams: [], invites: [], gifts: [], notices: [], ready: {} });
  let S = fresh();
  const site = { settings: { chat: true, signups: true }, news: null };
  const ui = { open: false, tab: "friends", chat: null, card: null, team: null, giftTo: null, form: "in", busy: false, msgs: [], presence: {}, draft: {}, reports: [], players: [], note: "", mods: {}, staffOf: {}, sure: "" };
  const people = new Map();

  // ---------- little helpers ----------
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c);
    return el;
  }
  const btn = (label, onclick, cls = "", props = {}) => h("button", { type: "button", class: "go-btn " + cls, onclick, ...props }, label);
  // A button that asks "Sure?" before it does something big.
  function sureBtn(label, key, action, cls = "red") {
    return btn(ui.sure === key ? "Sure? Tap again" : label, () => {
      if (ui.sure === key) { ui.sure = ""; action(); } else { ui.sure = key; render(); }
    }, cls);
  }
  function field(key, props = {}) {
    return h("input", { "data-k": key, class: "go-in", autocomplete: "off", oninput: e => { ui.draft[key] = e.target.value; }, ...props, value: ui.draft[key] || "" });
  }
  const val = key => (ui.draft[key] || "").trim();
  function avatar(u, size = 34) {
    const s = h("span", { class: "go-av", style: `width:${size}px;height:${Math.round(size * 23 / 16)}px` });
    s.innerHTML = window.OliveAvatar.svg(u ? u.colour : 0, u ? u.hat : "");
    return s;
  }
  function itemPic(id) { const s = h("span", { class: "go-av go-item" }); s.innerHTML = window.OliveAvatar.svg(0, id, true); return s; }
  const ms = t => t && t.toMillis ? t.toMillis() : 0;
  const store = {
    get(k) { try { return localStorage.getItem("go-social-" + k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem("go-social-" + k, v); } catch (e) {} }
  };
  const D = (...p) => F.doc(db, ...p), C = (...p) => F.collection(db, ...p);
  const now = () => F.serverTimestamp();
  const newId = () => F.doc(C("gifts")).id;
  const uid = () => S.user.uid;
  const pair = other => [uid(), other].sort().join("_");
  const otherOf = f => f.users[0] === uid() ? f.users[1] : f.users[0];
  const friendDoc = other => S.friends.find(f => otherOf(f) === other);
  const isFriend = other => { const f = friendDoc(other); return !!f && f.status === "accepted"; };
  const blocked = other => { const f = friendDoc(other); return !!f && f.status === "blocked"; };
  const isStaff = () => !!S.staff;
  const isOwner = () => !!S.staff && S.staff.role === "owner";
  const bannedUntil = () => S.mod && ms(S.mod.bannedUntil) > Date.now() ? ms(S.mod.bannedUntil) : 0;
  const mutedUntil = () => S.mod && ms(S.mod.mutedUntil) > Date.now() ? ms(S.mod.mutedUntil) : 0;
  const untilText = t => t - Date.now() > 10 * 365 * DAY ? "for good" : "until " + new Date(t).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  function person(id) { // from memory, or fetched and then drawn again
    if (id === uid() && S.me) return S.me;
    if (!people.has(id)) {
      people.set(id, null);
      F.getDoc(D("users", id)).then(d => { people.set(id, d.exists() ? d.data() : { name: "(left)", colour: 7, hat: "", gone: true }); render(); }, () => people.delete(id));
    }
    return people.get(id);
  }
  const nameOf = id => (person(id) || { name: "..." }).name;

  function say(text) { ui.note = text; render(); clearTimeout(say.t); say.t = setTimeout(() => { ui.note = ""; render(); }, 6000); }
  async function run(work, done, denied) {
    try { await work(); if (done) say(done); return true; } catch (e) {
      console.warn("Greek Olives:", e.code || e);
      say(e.code === "permission-denied" ? denied || "That isn't allowed right now." : e.code === "resource-exhausted" ? "Friends and chat hit today's limit. They come back tomorrow." : e.code === "unavailable" ? "Can't reach the server. Check your internet." : e.friendly || "That didn't work. Try again.");
      return false;
    }
  }
  // The server allows one new thing per second, so wait for the next slot.
  let slot = 0;
  async function paced(key, add) {
    const wait = slot - Date.now();
    slot = Math.max(Date.now(), slot) + 1300;
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    const b = F.writeBatch(db);
    b.set(D("rate", uid()), { at: now(), key });
    add(b);
    await b.commit();
  }

  function pop(title, text, onclick, big) {
    if (ui.open && !big) return; // the open panel already shows a red number
    let box = document.getElementById("go-pops");
    if (!box) box = h("div", { id: "go-pops", "aria-live": "polite" });
    (document.fullscreenElement || document.body).append(box);
    const p = h("div", { class: "go-pop" + (big ? " big" : "") }, h("button", { type: "button", class: "go-pop-main", onclick: () => { p.remove(); if (onclick) onclick(); } }, h("b", {}, title), h("span", {}, text)),
      h("button", { type: "button", class: "go-x", "aria-label": "Close", onclick: () => p.remove() }, "×"));
    box.append(p);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => p.remove(), big ? 20000 : 6000);
  }

  // ---------- accounts ----------
  const AUTH_ERR = {
    "auth/email-already-in-use": "That name is taken. Try another one.",
    "auth/invalid-credential": "Wrong name or password.", "auth/user-not-found": "Wrong name or password.", "auth/wrong-password": "Wrong name or password.",
    "auth/weak-password": "Pick a longer password.", "auth/too-many-requests": "Too many tries. Wait a few minutes.",
    "auth/network-request-failed": "Can't reach the server. Check your internet."
  };
  async function makeProfile(name) {
    const b = F.writeBatch(db), id = auth.currentUser.uid;
    b.set(D("users", id), { name, colour: Math.floor(Math.random() * 8), hat: "", hatGift: "", created: now() });
    b.set(D("names", name.toLowerCase()), { uid: id });
    b.set(D("wallets", id), { olives: 50, daily: now(), gift: "" });
    await b.commit();
  }
  async function enter(e) {
    e.preventDefault();
    const name = val("name"), pass = ui.draft.pass || "";
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) return say("Names are 3 to 16 letters, numbers or _");
    const up = ui.form === "up";
    if (up && pass.length < 8) return say("Use 8 or more characters for your password.");
    ui.busy = true; render();
    try {
      if (up) {
        await F.createUserWithEmailAndPassword(auth, name.toLowerCase() + MAIL, pass);
        try { await makeProfile(name); } catch (err) { await F.deleteUser(auth.currentUser); err.signup = true; throw err; }
      } else await F.signInWithEmailAndPassword(auth, name.toLowerCase() + MAIL, pass);
      ui.draft = {}; ui.note = ""; ui.form = "in";
    } catch (err) {
      say(err.signup && err.code === "permission-denied" ? (site.settings.signups ? "You can't use that name. Try another one." : "New sign-ups are closed right now.") : AUTH_ERR[err.code] || "That didn't work. Try again.");
    }
    ui.busy = false; render();
  }
  async function removeAccount() {
    await run(async () => {
      const id = uid(), name = S.user.email.split("@")[0];
      try { await F.reauthenticateWithCredential(S.user, F.EmailAuthProvider.credential(S.user.email, ui.draft.delpass || "")); }
      catch (e) { e.friendly = AUTH_ERR[e.code]; throw e; }
      for (const t of S.teams) await (t.owner === id ? F.deleteDoc(D("teams", t.id)) : F.updateDoc(D("teams", t.id), { members: F.arrayRemove(id) }));
      for (const f of S.friends) if (f.status !== "blocked" || f.from === id) await F.deleteDoc(D("friendships", f.id));
      const b = F.writeBatch(db);
      for (const p of [["users", id], ["names", name], ["wallets", id], ["presence", id], ["rate", id]]) b.delete(D(...p));
      stop(); await b.commit(); await F.deleteUser(S.user);
      pop("Account deleted", "Bye! Thanks for playing.", null, true);
    });
  }

  // ---------- live data ----------
  const rows = s => s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));
  function stop() { stops.forEach(f => f()); stops = []; closeView(); }
  function listen(ref, fn) { stops.push(F.onSnapshot(ref, s => { fn(s); render(); }, e => console.warn("Greek Olives:", e.code))); }
  function start(user) {
    const id = user.uid;
    listen(D("users", id), d => { if (!d.metadata.hasPendingWrites || d.exists()) { S.me = d.exists() ? d.data() : null; if (S.me && !S.beat) { S.beat = true; beat(); } } });
    listen(D("mod", id), d => { const was = bannedUntil(); S.mod = d.exists() ? d.data() : null; if (bannedUntil() && !was) { closeView(); ui.chat = null; } });
    listen(D("staff", id), d => { S.staff = d.exists() ? d.data() : null; });
    listen(D("wallets", id), d => { S.wallet = d.exists() ? d.data({ serverTimestamps: "estimate" }) : null; });
    const mine = (key, name, field, op, onNew) => listen(F.query(C(name), F.where(field, op, id)), s => {
      if (S.ready[key]) s.docChanges().forEach(c => onNew && onNew({ id: c.doc.id, ...c.doc.data({ serverTimestamps: "estimate" }) }, c.type));
      S[key] = rows(s); S.ready[key] = true;
    });
    const talk = (chat, d, type, title) => {
      if (type !== "modified" || !d.last || d.last.by === id || ms(d.last.at) <= seen(chat) || watching(chat)) return;
      if ((S.pinged || (S.pinged = {}))[chat] === ms(d.last.at)) return;
      S.pinged[chat] = ms(d.last.at);
      pop(title, "sent a message", () => openChat(chat));
    };
    mine("friends", "friendships", "users", "array-contains", (f, type) => {
      const o = otherOf(f);
      if (type === "removed" || f.status === "blocked") return;
      F.getDoc(D("users", o)).then(d => {
        const n = d.exists() ? d.data().name : "Someone";
        if (type === "added" && f.status === "pending" && f.from !== id) pop(n, "wants to be friends", () => go("friends"));
        else if (f.status === "accepted") talk("f_" + f.id, f, type, n);
      }, () => {});
    });
    mine("teams", "teams", "members", "array-contains", (t, type) => talk("t_" + t.id, t, type, t.name));
    mine("invites", "invites", "to", "==", (i, type) => { if (type === "added") pop(i.teamName, "invited you to the team", () => go("teams")); });
    mine("gifts", "gifts", "to", "==", (g, type) => { if (type === "added" && g.from !== id) pop("You got a gift!", "Tap to open it", () => go("gifts")); });
    mine("notices", "notices", "to", "==", (n, type) => { if (type === "added") pop("Message from the admins", n.text, () => go("friends"), true); });
  }
  function beat() {
    if (S.user && S.me && !bannedUntil() && !document.hidden) F.setDoc(D("presence", uid()), { at: now(), game: GAME.slice(0, 32) }).catch(() => {});
  }
  const seen = chat => +store.get("seen-" + uid() + chat) || 0;
  const watching = chat => ui.open && ui.chat === chat && !document.hidden;
  const unread = (chat, d) => !!d.last && d.last.by !== uid() && ms(d.last.at) > seen(chat);
  function chats() {
    return [...S.friends.filter(f => f.status === "accepted").map(f => ({ chat: "f_" + f.id, d: f, other: otherOf(f) })), ...S.teams.map(t => ({ chat: "t_" + t.id, d: t, team: t }))]
      .sort((a, b) => ms((b.d.last || {}).at) - ms((a.d.last || {}).at));
  }
  const asks = () => S.friends.filter(f => f.status === "pending" && f.from !== uid());
  const presents = () => S.gifts.filter(g => !g.opened);

  // Some things are only watched while you look at them (this keeps the free plan enough).
  function closeView() { viewStops.forEach(f => f()); viewStops = []; viewKey = ""; }
  function syncView() {
    const on = ui.open && S.me && !bannedUntil();
    const key = !on ? "" : ui.chat ? "chat:" + ui.chat : ui.card || ui.team || ui.giftTo ? "card" : ui.tab === "friends" ? "friends:" + S.friends.filter(f => f.status === "accepted").map(f => f.id).join() : ui.tab === "admin" && isStaff() ? "admin" : "";
    if (key === viewKey) return;
    closeView(); viewKey = key;
    const live = (ref, fn) => viewStops.push(F.onSnapshot(ref, s => { fn(s); render(); }, () => {}));
    if (key.startsWith("chat:")) {
      ui.msgs = null;
      const chat = ui.chat;
      viewStops.push(F.onSnapshot(F.query(C("chats", chat, "messages"), F.orderBy("at", "desc"), F.limit(40)), s => { ui.msgs = rows(s).reverse(); render(); },
        () => { if (ui.chat === chat) { ui.chat = null; say("That chat is closed."); } }));
    } else if (key.startsWith("friends:")) {
      for (const f of S.friends.filter(f => f.status === "accepted").slice(0, 50)) live(D("presence", otherOf(f)), d => { ui.presence[otherOf(f)] = d.exists() ? d.data() : null; });
    } else if (key === "admin") {
      live(F.query(C("reports"), F.limit(30)), s => { ui.reports = rows(s); });
      F.getDocs(F.query(C("users"), F.orderBy("created", "desc"), F.limit(15))).then(s => { ui.players = rows(s); ui.players.forEach(p => people.set(p.id, p)); render(); }, () => {});
    }
  }

  // ---------- actions ----------
  function go(tab) { Object.assign(ui, { open: true, tab, chat: null, card: null, team: null, giftTo: null, sure: "" }); render(); }
  function openChat(chat) { Object.assign(ui, { open: true, tab: "chat", chat, card: null, team: null, giftTo: null, sure: "" }); render(); setTimeout(() => { const i = root.querySelector("[data-k^=msg]"); if (i && matchMedia("(hover:hover)").matches) i.focus(); }, 0); }
  function openCard(id) {
    Object.assign(ui, { card: id, giftTo: null, sure: "", reporting: null });
    if (isStaff()) {
      delete ui.mods[id]; delete ui.staffOf[id];
      Promise.all([F.getDoc(D("mod", id)), F.getDoc(D("staff", id))]).then(([m, s]) => { ui.mods[id] = m.exists() ? m.data() : {}; ui.staffOf[id] = s.exists() ? s.data().role : ""; render(); }, () => {});
    }
    render();
  }
  async function find(key, then) {
    const n = val(key).toLowerCase();
    if (!/^[a-z0-9_]{3,16}$/.test(n)) return say("Type the player's whole name.");
    await run(async () => {
      const d = await F.getDoc(D("names", n));
      if (!d.exists()) { say("Nobody has that name."); return; }
      ui.draft[key] = ""; then(d.data().uid);
    });
  }
  const askFriend = id => run(() => paced(pair(id), b => b.set(D("friendships", pair(id)), { users: [uid(), id].sort(), from: uid(), status: "pending", at: now(), last: null })), "Friend request sent!", "You can't send that request.");
  const accept = f => run(() => F.updateDoc(D("friendships", f.id), { status: "accepted" }), "You're friends now!");
  const unfriend = f => run(() => F.deleteDoc(D("friendships", f.id)));
  function block(id) {
    const f = friendDoc(id);
    return run(() => f ? F.updateDoc(D("friendships", f.id), { status: "blocked", from: uid() })
      : paced(pair(id), b => b.set(D("friendships", pair(id)), { users: [uid(), id].sort(), from: uid(), status: "blocked", at: now(), last: null })), "Blocked. They can't message you.");
  }
  async function send(e) {
    e.preventDefault();
    const chat = ui.chat, key = "msg" + chat, text = val(key);
    if (!text) return;
    ui.draft[key] = ""; render(true);
    const id = newId();
    const ok = await run(() => paced(id, b => {
      b.set(D("chats", chat, "messages", id), { uid: uid(), text, at: now() });
      b.update(chat[0] === "f" ? D("friendships", chat.slice(2)) : D("teams", chat.slice(2)), { last: { by: uid(), at: now() } });
    }), "", "That can't be sent. No bad words, links, emails or phone numbers.");
    if (!ok && !ui.draft[key]) { ui.draft[key] = text; render(); }
  }
  function report(about, why, m) {
    const id = uid() + "_" + about + "_" + (m ? m.id : "");
    ui.reporting = null;
    return run(() => paced(id, b => b.set(D("reports", id), { from: uid(), about, chat: m ? m.chat : "", msg: m ? m.id : "", text: m ? m.text : "", why, at: now() })), "Thanks. The admins will look at it.", "You already reported that.");
  }
  function makeTeam(e) {
    e.preventDefault();
    const name = val("team"), id = newId();
    if (name.length < 3) return say("Team names are 3 to 20 letters.");
    run(() => paced(id, b => b.set(D("teams", id), { name, colour: Math.floor(Math.random() * 8), owner: uid(), members: [uid()], at: now(), last: null })), "Team made! Now invite your friends.", "You can't use that team name.").then(ok => { if (ok) { ui.draft.team = ""; ui.team = id; render(); } });
  }
  const invite = (t, id) => run(() => paced(t.id + "_" + id, b => b.set(D("invites", t.id + "_" + id), { team: t.id, teamName: t.name, to: id, from: uid(), at: now() })), "Invited " + nameOf(id) + "!", "They already have an invite.");
  const joinTeam = i => run(() => { const b = F.writeBatch(db); b.update(D("teams", i.team), { members: F.arrayUnion(uid()) }); b.delete(D("invites", i.id)); return b.commit(); }, "You joined " + i.teamName + "!", "That team is full or gone.");
  function giveItem(to, item, price) {
    const id = newId();
    return run(async () => {
      const b = F.writeBatch(db);
      b.set(D("gifts", id), { from: uid(), to, item, olives: 0, at: now(), opened: false, staff: false });
      b.update(D("wallets", uid()), { olives: S.wallet.olives - price, gift: id });
      await b.commit();
    }, to === uid() ? "Got it! Open it in Gifts." : "Gift sent to " + nameOf(to) + "!");
  }
  const staffGift = (to, item, olives) => run(() => F.setDoc(D("gifts", newId()), { from: uid(), to, item, olives, at: now(), opened: false, staff: true }), "Sent!");
  function openGift(g) {
    return run(async () => {
      const b = F.writeBatch(db);
      b.update(D("gifts", g.id), { opened: true });
      if (g.olives) b.update(D("wallets", uid()), { olives: S.wallet.olives + g.olives, gift: g.id });
      await b.commit();
      if (g.item) await wear(g.item, g.id);
    }, g.item ? "You got: " + itemName(g.item) + "!" : "You got " + g.olives + " olives!");
  }
  const wear = (hat, hatGift) => F.updateDoc(D("users", uid()), { hat, hatGift });
  const daily = () => run(() => F.updateDoc(D("wallets", uid()), { olives: S.wallet.olives + 20, daily: now() }), "+20 olives! Come back tomorrow.");
  function moderate(id, change, text) {
    const m = ui.mods[id] || {}, T = F.Timestamp;
    const data = { mutedUntil: m.mutedUntil || T.fromMillis(0), bannedUntil: m.bannedUntil || T.fromMillis(0), ...change, by: uid(), at: now() };
    return run(() => F.setDoc(D("mod", id), data), text).then(ok => { if (ok) { ui.mods[id] = data; render(); } });
  }
  const later = t => F.Timestamp.fromMillis(t ? Date.now() + t : 0);

  // ---------- screens ----------
  const row = (pic, main, sub, onclick, ...side) => h("div", { class: "go-row" }, h(onclick ? "button" : "div", { class: "go-row-main", type: onclick && "button", onclick }, pic, h("span", { class: "go-txt" }, h("b", {}, main), sub && h("small", {}, sub))), side);
  const head = (...t) => h("h3", {}, ...t);
  const tip = (...t) => h("p", { class: "go-tip" }, ...t);
  const back = (label, fn) => h("div", { class: "go-back" }, btn("Back", fn, "small"), h("b", {}, label));

  function signedOut() {
    const up = ui.form === "up";
    return [h("div", { class: "go-two" }, btn("Sign in", () => { ui.form = "in"; render(); }, up ? "dim" : ""), btn("New account", () => { ui.form = "up"; render(); }, up ? "" : "dim")),
      h("form", { onsubmit: enter, class: "go-form" },
        h("label", {}, "Player name", field("name", { maxlength: 16, autocapitalize: "off", spellcheck: "false", autocomplete: "username" })),
        h("label", {}, "Password", field("pass", { type: "password", maxlength: 60, autocomplete: up ? "new-password" : "current-password" })),
        h("button", { class: "go-btn", disabled: ui.busy }, ui.busy ? "..." : up ? "Make my account" : "Sign in")),
      up ? tip("Don't use your real name. There is no email, so nobody can reset a lost password: remember it!")
        : tip("Sign in to add friends, chat, make teams and send gifts. You can play every game without an account.")];
  }
  function friendsTab() {
    const ok = S.friends.filter(f => f.status === "accepted"), sent = S.friends.filter(f => f.status === "pending" && f.from === uid()), bl = S.friends.filter(f => f.status === "blocked" && f.from === uid());
    const on = f => { const p = ui.presence[otherOf(f)]; return p && Date.now() - ms(p.at) < 5 * 6e4 ? p : null; };
    ok.sort((a, b) => !!on(b) - !!on(a) || nameOf(otherOf(a)).localeCompare(nameOf(otherOf(b))));
    return [
      h("form", { class: "go-line", onsubmit: e => { e.preventDefault(); find("find", openCard); } }, field("find", { placeholder: "Player name", maxlength: 16, "aria-label": "Find a player" }), h("button", { class: "go-btn" }, "Find")),
      asks().length > 0 && [head("Friend requests"), asks().map(f => row(avatar(person(otherOf(f))), nameOf(otherOf(f)), "wants to be friends", () => openCard(otherOf(f)), btn("Yes", () => accept(f), "small green"), btn("No", () => unfriend(f), "small dim")))],
      head("Friends ", h("i", {}, String(ok.length))),
      ok.length ? ok.map(f => { const o = otherOf(f), p = on(f), g = p && (window.GAMES || []).find(g => g.id === p.game);
        return row(h("span", { class: "go-dot" + (p ? " on" : "") }, avatar(person(o))), nameOf(o), p ? (g ? "Playing " + g.title : "Online") : "Offline", () => openCard(o),
          g && g.id !== GAME && h("a", { class: "go-btn small green", href: "play.html?game=" + encodeURIComponent(g.id) }, "Play"), btn("Chat", () => openChat("f_" + f.id), "small")); })
        : tip("No friends yet. Ask them for their player name and find them above."),
      sent.length > 0 && [head("Waiting for an answer"), sent.map(f => row(avatar(person(otherOf(f))), nameOf(otherOf(f)), null, () => openCard(otherOf(f)), btn("Cancel", () => unfriend(f), "small dim")))],
      bl.length > 0 && [head("Blocked"), bl.map(f => row(avatar(person(otherOf(f))), nameOf(otherOf(f)), null, () => openCard(otherOf(f)), btn("Unblock", () => unfriend(f), "small dim")))]];
  }
  const teamPic = t => h("span", { class: "go-teampic", style: "background:" + window.OliveAvatar.colours[t.colour] }, t.name.slice(0, 1).toUpperCase());
  function chatTab() {
    const list = chats();
    return list.length ? list.map(c => row(c.team ? teamPic(c.team) : avatar(person(c.other)), c.team ? c.team.name : nameOf(c.other), c.team ? "Team chat" : "", () => openChat(c.chat), unread(c.chat, c.d) && h("span", { class: "go-new" }, "NEW"))) : tip("You can chat with your friends and your teams. Add a friend first!");
  }
  function chatView() {
    const c = chats().find(c => c.chat === ui.chat);
    if (!c) return [back("Chat", () => go("chat")), tip("This chat is closed.")];
    if (watching(ui.chat) && unread(ui.chat, c.d)) store.set("seen-" + uid() + ui.chat, ms(c.d.last.at));
    const closed = mutedUntil() ? "You are muted " + untilText(mutedUntil()) + "." : !site.settings.chat && !isStaff() ? "The admins turned chat off for now." : "";
    const list = h("div", { class: "go-msgs" }, ui.msgs === null ? tip("Loading...") : ui.msgs.length ? ui.msgs.filter(m => !blocked(m.uid)).map(m => {
      const mine = m.uid === uid();
      return h("div", { class: "go-msg" + (mine ? " mine" : "") }, !mine && h("button", { type: "button", class: "go-who", onclick: () => openCard(m.uid) }, avatar(person(m.uid), 22), nameOf(m.uid)),
        h("span", { class: "go-bubble" }, m.text),
        ui.reporting === m.id ? h("span", { class: "go-why" }, WHY.map(w => btn(w, () => report(m.uid, w, { ...m, chat: c.chat }), "small dim")), btn("cancel", () => { ui.reporting = null; render(); }, "small"))
          : mine ? h("button", { type: "button", class: "go-mini", onclick: () => run(() => F.deleteDoc(D("chats", c.chat, "messages", m.id))) }, "delete") : h("button", { type: "button", class: "go-mini", onclick: () => { ui.reporting = m.id; render(); } }, "report"));
    }) : tip("Say hi! Never share your real name, school, address or phone number."));
    return [h("div", { class: "go-back" }, btn("Back", () => go("chat"), "small"), h("button", { type: "button", class: "go-who big", onclick: () => { if (c.team) { ui.chat = null; ui.tab = "teams"; ui.team = c.team.id; render(); } else openCard(c.other); } }, c.team ? c.team.name : nameOf(c.other))),
      list, closed ? tip(closed) : h("form", { class: "go-line", onsubmit: send }, field("msg" + c.chat, { placeholder: "Message", maxlength: 200, "aria-label": "Message" }), h("button", { class: "go-btn" }, "Send"))];
  }
  function teamsTab() {
    const t = ui.team && S.teams.find(t => t.id === ui.team);
    if (t) {
      const own = t.owner === uid(), can = S.friends.filter(f => f.status === "accepted" && !t.members.includes(otherOf(f)));
      return [back(t.name, () => { ui.team = null; render(); }), btn("Team chat", () => openChat("t_" + t.id)),
        head("Members ", h("i", {}, t.members.length + "/20")),
        t.members.map(m => row(avatar(person(m)), nameOf(m), m === t.owner ? "Captain" : "", m === uid() ? null : () => openCard(m), own && m !== uid() && sureBtn("Remove", "kick" + m, () => run(() => F.updateDoc(D("teams", t.id), { members: F.arrayRemove(m) })), "small dim"))),
        own && [head("Invite friends"), can.length ? can.map(f => row(avatar(person(otherOf(f))), nameOf(otherOf(f)), "", null, btn("Invite", () => invite(t, otherOf(f)), "small green"))) : tip("Every friend you have is already in.")],
        own ? sureBtn("Delete team", "delteam", () => { ui.team = null; run(() => F.deleteDoc(D("teams", t.id)), "Team deleted."); }) : sureBtn("Leave team", "leave", () => { ui.team = null; run(() => F.updateDoc(D("teams", t.id), { members: F.arrayRemove(uid()) }), "You left the team."); })];
    }
    return [S.invites.length > 0 && [head("Invites"), S.invites.map(i => row(h("span", { class: "go-teampic" }, i.teamName[0].toUpperCase()), i.teamName, "from " + nameOf(i.from), null, btn("Join", () => joinTeam(i), "small green"), btn("No", () => run(() => F.deleteDoc(D("invites", i.id))), "small dim")))],
      head("Your teams"), S.teams.length ? S.teams.map(t => row(teamPic(t), t.name, t.members.length + (t.members.length === 1 ? " member" : " members"), () => { ui.team = t.id; ui.sure = ""; render(); }, unread("t_" + t.id, t) && h("span", { class: "go-new" }, "NEW"))) : tip("You aren't in a team yet."),
      head("Make a team"), h("form", { class: "go-line", onsubmit: makeTeam }, field("team", { placeholder: "Team name", maxlength: 20, "aria-label": "Team name" }), h("button", { class: "go-btn" }, "Make"))];
  }
  function shop(to) {
    const have = S.wallet ? S.wallet.olives : 0;
    return h("div", { class: "go-shop" }, ITEMS.map(([id, name, price]) => h("div", { class: "go-good" }, itemPic(id), h("b", {}, name),
      ui.sure === "buy" + id + to ? btn("Sure?", () => { ui.sure = ""; giveItem(to, id, price); }, "small green") : btn(price + " olives", () => { ui.sure = "buy" + id + to; render(); }, "small", { disabled: have < price }))));
  }
  function giftsTab() {
    const w = S.wallet, got = new Map(); S.gifts.filter(g => g.opened && g.item).forEach(g => got.set(g.item, g));
    const wait = w ? ms(w.daily) + 20 * 36e5 - Date.now() : 1;
    return [h("div", { class: "go-purse" }, h("b", {}, (w ? w.olives : 0) + " olives"), btn(wait > 0 ? "Next in " + Math.ceil(wait / 36e5) + " h" : "Get 20 free", daily, "small green", { disabled: wait > 0 })),
      presents().length > 0 && [head("New gifts"), presents().map(g => row(h("span", { class: "go-present" }), "From " + (g.staff ? "the admins" : g.from === uid() ? "you" : nameOf(g.from)), "", null, btn("Open", () => openGift(g), "small green")))],
      head("Your things"), got.size ? h("div", { class: "go-shop" }, [...got.values()].map(g => h("div", { class: "go-good" }, itemPic(g.item), h("b", {}, itemName(g.item)), S.me.hat === g.item ? btn("Take off", () => run(() => wear("", "")), "small dim") : btn("Wear", () => run(() => wear(g.item, g.id)), "small")))) : tip("Gifts you open show up here, and your olive can wear them."),
      head(ui.giftTo ? "Gift for " + (ui.giftTo === uid() ? "yourself" : nameOf(ui.giftTo)) : "Send a gift to..."),
      ui.giftTo ? [shop(ui.giftTo), btn("Pick someone else", () => { ui.giftTo = null; render(); }, "small dim")]
        : [...S.friends.filter(f => f.status === "accepted").map(otherOf), uid()].map(o => row(avatar(person(o)), o === uid() ? "Myself" : nameOf(o), "", null, btn("Pick", () => { ui.giftTo = o; render(); }, "small")))];
  }
  function meTab() {
    return [h("div", { class: "go-card" }, avatar(S.me, 80), h("b", {}, S.me.name), isStaff() && h("small", {}, isOwner() ? "Owner" : "Admin")),
      head("Olive color"), h("div", { class: "go-colours" }, window.OliveAvatar.colours.map((c, i) => h("button", { type: "button", class: S.me.colour === i ? "on" : "", style: "background:" + c, "aria-label": "Color " + (i + 1), onclick: () => run(() => F.updateDoc(D("users", uid()), { colour: i })) }))),
      btn("Sign out", () => { stop(); F.signOut(auth); }, "dim"),
      !isStaff() && [head("Delete account"), tip("This removes your account, friends and olives for good."), h("div", { class: "go-line" }, field("delpass", { type: "password", placeholder: "Password", "aria-label": "Password", autocomplete: "current-password" }), sureBtn("Delete", "delme", removeAccount))],
      !isStaff() && location.hash === "#owner" && [head("Owner code"), h("form", { class: "go-line", onsubmit: e => { e.preventDefault(); run(() => { const b = F.writeBatch(db); b.set(D("private", "owner"), { uid: uid(), code: val("code").toUpperCase() }); b.set(D("staff", uid()), { role: "owner" }); return b.commit(); }, "You own Greek Olives now!", "That code is wrong or already used."); } }, field("code", { placeholder: "XXXX-XXXX-XXXX-XXXX-XXXX", "aria-label": "Owner code" }), h("button", { class: "go-btn" }, "Use"))]];
  }
  function cardView() {
    const id = ui.card, u = person(id), f = friendDoc(id), me = id === uid();
    const close = () => { ui.card = null; ui.sure = ""; render(); };
    if (!u) return [back("Player", close), tip("Loading...")];
    return [back("Player", close), h("div", { class: "go-card" }, avatar(u, 80), h("b", {}, u.name), ui.staffOf[id] && h("small", {}, ui.staffOf[id])),
      me ? tip("That's you!") : u.gone ? tip("This player deleted their account.") : [
        h("div", { class: "go-acts" },
          !f && btn("Add friend", () => askFriend(id), "green"),
          f && f.status === "pending" && (f.from === uid() ? btn("Request sent", null, "dim", { disabled: true }) : btn("Accept friend", () => accept(f), "green")),
          f && f.status === "accepted" && [btn("Chat", () => openChat("f_" + f.id)), btn("Send gift", () => { go("gifts"); ui.giftTo = id; render(); }), sureBtn("Unfriend", "unf", () => unfriend(f), "dim")],
          f && f.status === "blocked" ? f.from === uid() && btn("Unblock", () => unfriend(f), "dim") : sureBtn("Block", "blk", () => block(id), "dim"),
          btn("Report", () => { ui.reporting = ui.reporting === "player" ? null : "player"; render(); }, "dim")),
        ui.reporting === "player" && h("div", { class: "go-acts" }, WHY.map(w => btn(w, () => report(id, w), "small dim"))),
        isStaff() && staffTools(id, u)]];
  }
  function staffTools(id, u) {
    const m = ui.mods[id], role = ui.staffOf[id];
    if (!m) return tip("Loading...");
    if (role === "owner" || role && !isOwner()) return tip("Only the owner can manage admins.");
    const mu = ms(m.mutedUntil) > Date.now(), ba = ms(m.bannedUntil) > Date.now();
    return [head("Admin tools"),
      (mu || ba) && tip(ba ? "Banned " + untilText(ms(m.bannedUntil)) : "Muted " + untilText(ms(m.mutedUntil))),
      h("div", { class: "go-acts" },
        mu ? btn("Unmute", () => moderate(id, { mutedUntil: later(0) }, "Unmuted."), "green") : [btn("Mute 10 min", () => moderate(id, { mutedUntil: later(6e5) }, "Muted."), "dim"), btn("Mute 1 day", () => moderate(id, { mutedUntil: later(DAY) }, "Muted."), "dim")],
        ba ? btn("Unban", () => moderate(id, { bannedUntil: later(0) }, "Unbanned."), "green") : [sureBtn("Ban 1 day", "ban1", () => moderate(id, { bannedUntil: later(DAY) }, "Banned for a day.")), sureBtn("Ban for good", "ban", () => moderate(id, { bannedUntil: later(FOREVER) }, "Banned."))],
        sureBtn("Hide name", "hide", () => run(async () => { const name = "Olive" + String(1000 + Math.floor(Math.random() * 9000)); await F.updateDoc(D("users", id), { name }); people.set(id, { ...u, name }); }, "Name changed."), "dim"),
        isOwner() && (role ? sureBtn("Remove admin", "unstaff", () => run(() => F.deleteDoc(D("staff", id)), "Not an admin any more.").then(ok => ok && ui.card === id && openCard(id))) : sureBtn("Make admin", "staff", () => run(() => F.setDoc(D("staff", id), { role: "admin" }), u.name + " is an admin now.").then(ok => ok && ui.card === id && openCard(id)), ""))),
      h("form", { class: "go-line", onsubmit: e => { e.preventDefault(); const text = val("notice"); if (text) run(() => F.setDoc(D("notices", newId()), { to: id, text, at: now() }), "Message sent.").then(ok => { if (ok) { ui.draft.notice = ""; render(); } }); } }, field("notice", { placeholder: "Admin message to " + u.name, maxlength: 300, "aria-label": "Admin message" }), h("button", { class: "go-btn" }, "Send")),
      h("form", { class: "go-line", onsubmit: e => { e.preventDefault(); const n = Math.floor(+val("olives")); if (n >= 1 && n <= 1000) { ui.draft.olives = ""; staffGift(id, "", n); } else say("Pick 1 to 1000 olives."); } }, field("olives", { placeholder: "Give olives (1-1000)", inputmode: "numeric", "aria-label": "Olives" }), h("button", { class: "go-btn" }, "Give")),
      h("div", { class: "go-acts" }, ITEMS.map(i => btn("Give " + i[1].toLowerCase(), () => staffGift(id, i[0], 0), "small dim")))];
  }
  function adminTab() {
    const set = (k, v) => run(() => F.setDoc(D("site", "settings"), { ...site.settings, [k]: v }));
    const sw = (label, k) => h("div", { class: "go-row" }, h("span", { class: "go-txt" }, h("b", {}, label)), btn(site.settings[k] ? "ON" : "OFF", () => set(k, !site.settings[k]), "small " + (site.settings[k] ? "green" : "red"), { "aria-label": label }));
    return [head("Message everyone"), h("form", { class: "go-line", onsubmit: e => { e.preventDefault(); const text = val("news"); if (text) run(() => F.setDoc(D("announcements", newId()), { text, by: uid(), at: now() }), "Everyone can see it now.").then(ok => { if (ok) { ui.draft.news = ""; render(); } }); } }, field("news", { placeholder: "Shows on the whole site", maxlength: 300, "aria-label": "Message to everyone" }), h("button", { class: "go-btn" }, "Post")),
      site.news && row(h("span"), site.news.text, "showing now", null, btn("Remove", () => run(() => F.deleteDoc(D("announcements", site.news.id))), "small dim")),
      head("Reports ", h("i", {}, String(ui.reports.length))), ui.reports.length ? ui.reports.map(r => h("div", { class: "go-report" }, h("div", {}, h("b", {}, nameOf(r.about)), " for ", r.why, h("small", {}, " by " + nameOf(r.from))), r.text && h("q", {}, r.text),
        h("div", { class: "go-acts" }, btn("Player", () => openCard(r.about), "small"), r.msg && btn("Delete message", () => run(async () => { await F.deleteDoc(D("chats", r.chat, "messages", r.msg)); await F.deleteDoc(D("reports", r.id)); }, "Message deleted."), "small red"), btn("Done", () => run(() => F.deleteDoc(D("reports", r.id))), "small dim")))) : tip("No reports. Nice!"),
      head("Find a player"), h("form", { class: "go-line", onsubmit: e => { e.preventDefault(); find("afind", openCard); } }, field("afind", { placeholder: "Player name", maxlength: 16, "aria-label": "Player name" }), h("button", { class: "go-btn" }, "Find")),
      head("Site switches"), sw("Chat", "chat"), sw("New sign-ups", "signups"),
      head("Newest players"), ui.players.map(p => row(avatar(p), p.name, ms(p.created) ? new Date(ms(p.created)).toLocaleDateString() : "", () => openCard(p.id)))];
  }

  // ---------- drawing ----------
  const root = h("aside", { id: "go-social", "aria-label": "Friends and chat", hidden: true });
  const openBtn = h("button", { type: "button", class: "btn go-open", onclick: () => { ui.open = !ui.open; ui.sure = ""; render(); } }, "FRIENDS");
  function banner() {
    const old = document.getElementById("go-news"), n = site.news;
    const show = n && Date.now() - ms(n.at) < 7 * DAY && store.get("news") !== n.id;
    if (old && (!show || old.dataset.id !== n.id)) old.remove();
    if (!show || document.getElementById("go-news")) return;
    document.querySelector("header").after(h("div", { id: "go-news", "data-id": n.id, role: "status" }, h("b", {}, "ADMIN"), h("span", {}, n.text), h("button", { type: "button", class: "go-x", "aria-label": "Close", onclick: () => { store.set("news", n.id); banner(); } }, "×")));
  }
  function body() {
    if (S.user === undefined || S.user && S.me === undefined) return tip("Loading...");
    if (!S.user || ui.busy) return signedOut();
    if (bannedUntil()) return [tip("You are banned from friends and chat " + untilText(bannedUntil()) + "."), btn("Sign out", () => { stop(); F.signOut(auth); }, "dim")];
    if (!S.me) return [tip("Your account isn't finished yet."), btn("Finish it", () => run(() => makeProfile(S.user.email.split("@")[0]), "", "You can't finish this account right now.")), btn("Sign out", () => { stop(); F.signOut(auth); }, "dim")];
    const notes = S.notices.map(n => h("div", { class: "go-notice" }, h("b", {}, "From the admins"), h("span", {}, n.text), btn("OK", () => run(() => F.deleteDoc(D("notices", n.id))), "small")));
    return [notes, ui.card ? cardView() : ui.chat ? chatView() : { friends: friendsTab, chat: chatTab, teams: teamsTab, gifts: giftsTab, me: meTab, admin: isStaff() ? adminTab : meTab }[ui.tab]()];
  }
  let queued = false;
  function render(nowPlease) { if (nowPlease === true) return draw(); if (!queued) { queued = true; setTimeout(() => { queued = false; draw(); }, 0); } }
  function draw() {
    if (!booted) return;
    banner();
    const inn = S.user && S.me && !bannedUntil();
    const n = inn ? { friends: asks().length + S.notices.length, chat: chats().filter(c => unread(c.chat, c.d)).length, teams: S.invites.length, gifts: presents().length, admin: 0 } : {};
    const total = Object.values(n).reduce((a, b) => a + b, 0);
    openBtn.replaceChildren(...(S.user === null ? ["SIGN IN"] : ["FRIENDS", ...(total ? [h("span", { class: "go-badge" }, String(total))] : [])]));
    openBtn.setAttribute("aria-expanded", ui.open);
    root.hidden = !ui.open;
    document.body.classList.toggle("go-opened", ui.open);
    syncView();
    if (!ui.open) { root.replaceChildren(); return; }
    // keep the keyboard, the cursor and the scroll where they were
    const a = document.activeElement, k = root.contains(a) && a.dataset.k, sel = k && [a.selectionStart, a.selectionEnd];
    const oldMsgs = root.querySelector(".go-msgs"), atEnd = !oldMsgs || oldMsgs.scrollHeight - oldMsgs.scrollTop - oldMsgs.clientHeight < 60;
    const msgTop = oldMsgs ? oldMsgs.scrollTop : 0, oldBody = root.querySelector(".go-body");
    const where = [ui.tab, ui.chat, ui.card, ui.team, ui.giftTo].join(), top = oldBody && draw.where === where ? oldBody.scrollTop : 0, sameChat = draw.where === where;
    draw.where = where;
    const tabs = ["friends", "chat", "teams", "gifts", "me", ...(isStaff() ? ["admin"] : [])];
    root.replaceChildren(
      h("div", { class: "go-top" }, inn ? h("span", { class: "go-me" }, avatar(S.me, 24), S.me.name) : h("span", { class: "go-me" }, "GREEK OLIVES"), h("button", { type: "button", class: "go-x", "aria-label": "Close", onclick: () => { ui.open = false; render(); openBtn.focus(); } }, "×")),
      ...(inn ? [h("nav", { class: "go-tabs" }, tabs.map(t => h("button", { type: "button", class: ui.tab === t ? "on" : "", "aria-current": ui.tab === t ? "page" : null, onclick: () => go(t) }, t, n[t] ? h("span", { class: "go-badge" }, String(n[t])) : null)))] : []),
      h("div", { class: "go-body" + (ui.chat && !ui.card && inn ? " chatting" : "") }, body()),
      ...(ui.note ? [h("div", { class: "go-note", role: "status" }, ui.note)] : []));
    root.querySelector(".go-body").scrollTop = top;
    const msgs = root.querySelector(".go-msgs"); if (msgs) msgs.scrollTop = atEnd || !sameChat ? 1e9 : msgTop;
    if (k) { const el = root.querySelector(`[data-k="${CSS.escape(k)}"]`); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(...sel); } catch (e) {} } }
  }
  // The music and game keys must not fire while you type.
  root.addEventListener("keydown", e => { if (e.key === "Escape") { ui.open = false; render(); openBtn.focus(); } e.stopPropagation(); });

  function boot() {
    F = window.FB;
    const app = F.initializeApp(CFG);
    auth = F.getAuth(app);
    let cache; try { cache = F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }); } catch (e) {}
    db = F.initializeFirestore(app, cache ? { localCache: cache } : {});
    if (EMU) { F.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }); F.connectFirestoreEmulator(db, "127.0.0.1", 8080); }
    document.querySelector("header nav").append(openBtn);
    document.body.append(root);
    booted = true;
    F.onSnapshot(D("site", "settings"), d => { site.settings = d.exists() ? d.data() : { chat: true, signups: true }; render(); }, () => {});
    let first = true;
    F.onSnapshot(F.query(C("announcements"), F.orderBy("at", "desc"), F.limit(1)), s => {
      const n = s.empty ? null : rows(s)[0];
      if (n && !first && !(S.user && n.by === uid()) && (!site.news || site.news.id !== n.id) && Date.now() - ms(n.at) < 6e4) pop("ADMIN", n.text, null, true);
      if (!s.metadata.fromCache) first = false;
      site.news = n; render();
    }, () => {});
    F.onAuthStateChanged(auth, u => { stop(); people.clear(); S = fresh(); S.user = u; Object.assign(ui, { tab: "friends", chat: null, card: null, team: null, giftTo: null, presence: {}, mods: {}, staffOf: {}, reports: [], players: [] }); if (u) start(u); render(); });
    setInterval(beat, 3 * 6e4);
    setInterval(() => { if (ui.open && !ui.chat) render(); }, 6e4);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
    if (location.hash === "#owner") { ui.open = true; render(); }
  }
  const load = () => { const s = h("script", { src: HERE + "firebase-13.5.1.min.js" }); s.onload = boot; document.head.append(s); };
  if (document.readyState === "complete") load(); else addEventListener("load", load);
})();

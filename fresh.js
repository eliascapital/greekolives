// Keeps Greek Olives and the games on it up to date.
// - The site itself: if this page is an old saved copy, load the new one.
// - Games: before a game opens, ask its site for the newest files, and while you
//   play, check every minute and offer a refresh when the game gets updated.
(function () {
  const CHECK_EVERY = 60 * 1000;

  async function text(url, cache) {
    const r = await fetch(url, { cache });
    if (!r.ok) throw new Error(r.status);
    return { text: await r.text(), url: r.url };
  }
  function withTimeout(p, ms) {
    return Promise.race([p, new Promise(res => setTimeout(res, ms))]);
  }

  // 1. Is this page an old saved copy? Compare the saved copy with the server's.
  async function checkPage() {
    try {
      const saved = await text(location.href, "force-cache");
      const live = await text(location.href, "reload"); // also refreshes the saved copy
      if (saved.text !== live.text && !sessionStorage.getItem("go-reloaded")) {
        sessionStorage.setItem("go-reloaded", "1");
        location.reload();
        return;
      }
      sessionStorage.removeItem("go-reloaded");
    } catch (e) {}
  }

  // 2. Fetch a game's page and its scripts and styles fresh, so the browser's
  //    saved copies are replaced by the newest ones before the game loads.
  async function freshen(url) {
    try {
      const page = await text(url, "reload");
      const base = new URL(page.url);
      const refs = [...page.text.matchAll(/<(?:script[^>]*?\ssrc|link[^>]*?\shref)\s*=\s*["']?([^"' >]+)/gi)]
        .map(m => m[1])
        .filter(u => /\.(m?js|css|json)(\?|#|$)/i.test(u));
      await Promise.all(refs.slice(0, 30).map(u => fetch(new URL(u, base), { cache: "reload" }).catch(() => {})));
      return page.text;
    } catch (e) {
      return null;
    }
  }

  // 3. Watch some files; call onChange once when any of them changes.
  function watch(urls, onChange) {
    const first = {};
    let done = false;
    async function look() {
      if (done || document.hidden) return;
      for (const u of urls) {
        try {
          const t = (await text(u, "no-store")).text;
          if (!(u in first)) first[u] = t;
          else if (first[u] !== t) { done = true; onChange(); return; }
        } catch (e) {}
      }
    }
    look();
    setInterval(look, CHECK_EVERY);
  }

  function toast(message, button, action) {
    if (document.getElementById("go-toast")) return;
    const t = document.createElement("div");
    t.id = "go-toast";
    t.innerHTML = '<span></span><button class="btn" type="button"></button>';
    t.querySelector("span").textContent = message;
    const b = t.querySelector("button");
    b.textContent = button;
    b.addEventListener("click", () => { t.remove(); action(); });
    document.body.appendChild(t);
  }

  window.Fresh = { freshen, watch, toast, withTimeout };
  checkPage();
})();

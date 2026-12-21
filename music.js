// Upbeat retro videogame tune for the main menu, made live with Web Audio (no files).
// Pulse-wave lead and arpeggios, triangle bass and noise drums, like an old game console.
// The ♪ button (or the M key) turns it on and off; the choice is saved in this browser.
(function () {
  const KEY = "greekolives-music-v2"; // new name, so a mute saved by the old button bug is forgotten
  const BPM = 144, STEP = 60 / BPM / 4; // one 16th note
  const hz = m => 440 * 2 ** ((m - 69) / 12);

  const C = [48, 52, 55], G = [43, 47, 50], Am = [45, 48, 52], F = [41, 45, 48], Em = [40, 43, 47];
  const CHORDS = [C, G, Am, F, C, G, F, G, F, G, Em, Am, F, G, C, G];
  // Lead melody in 8th notes: a note number, 0 = rest, -1 = keep holding the last note.
  const _ = -1;
  const MELODY = [
    72, _, 76, 79, 84, _, 79, 76,   74, _, 79, 83, 86, _, 83, 79,
    81, _, 79, 76, 72, _, 76, 79,   77, _, _, 76, 74, _, 72, 74,
    76, 76, 79, _, 84, _, 83, 84,   86, _, 83, _, 79, _, 74, 79,
    81, _, 77, 81, 84, _, 81, 77,   79, _, _, _, 74, 76, 77, 79,
    81, _, 84, _, 81, 79, 77, _,    79, _, 83, _, 86, _, 83, 79,
    76, _, 79, _, 83, _, 79, 76,    81, _, _, _, 84, 83, 81, 79,
    77, _, 81, 84, 89, _, 88, 86,   84, _, 83, _, 86, _, 83, 79,
    84, _, _, 79, 76, 79, 84, 0,    86, _, 83, _, 79, _, 74, 0,
  ];

  let ac = null, out, lead, arp, noise, timer = 0, next = 0, step = 0;
  let on = true;
  try { on = localStorage.getItem(KEY) !== "off"; } catch (e) {}

  function pulse(duty) {
    const n = 64, re = new Float32Array(n), im = new Float32Array(n);
    for (let i = 1; i < n; i++) re[i] = 2 * Math.sin(i * Math.PI * duty) / (i * Math.PI);
    return ac.createPeriodicWave(re, im);
  }
  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    out = ac.createGain(); out.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 7000;
    // a short echo makes it feel bigger without losing the crunch
    const echo = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
    echo.delayTime.value = STEP * 3; fb.gain.value = .25; wet.gain.value = .18;
    out.connect(lp); lp.connect(ac.destination);
    lp.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(ac.destination);
    lead = pulse(.25); arp = pulse(.125);
    const len = ac.sampleRate * .5; noise = ac.createBuffer(1, len, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  function note(f, t, dur, vol, wave, slide) {
    const o = ac.createOscillator(), g = ac.createGain();
    if (typeof wave === "string") o.type = wave; else o.setPeriodicWave(wave);
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.setValueAtTime(vol, t + dur * .7);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
    return o;
  }
  function hit(t, dur, vol, type, freq) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur);
  }

  function play16(i, t) {
    const bar = Math.floor(i / 16) % CHORDS.length, s = i % 16, ch = CHORDS[bar];
    // lead: one entry per 8th note, held notes run on
    if (s % 2 === 0) {
      const k = (bar * 8 + s / 2) % MELODY.length, m = MELODY[k];
      if (m > 0) {
        let len = 1;
        while (len < 8 && MELODY[(k + len) % MELODY.length] === _) len++;
        const o = note(hz(m), t, len * 2 * STEP * .95, .075, lead);
        if (len > 2) { // a little vibrato on long notes
          const lfo = ac.createOscillator(), depth = ac.createGain();
          lfo.frequency.value = 6; depth.gain.value = hz(m) * .012;
          lfo.connect(depth); depth.connect(o.frequency);
          lfo.start(t + STEP * 2); lfo.stop(t + len * 2 * STEP);
        }
      }
    }
    // arpeggio: fast chord tones an octave up
    const a = ch[[0, 1, 2, 1][s % 4]] + 24;
    note(hz(a), t, STEP * .8, .028, arp);
    // bass: bouncing octaves on 8th notes
    if (s % 2 === 0) note(hz(ch[0] - 12 + (s % 4 ? 12 : 0)), t, STEP * 1.7, .16, "triangle");
    // drums: kick on 1 and 3, snare on 2 and 4, hi-hats on the 8ths
    if (s === 0 || s === 8 || (s === 10 && bar % 2)) note(150, t, .12, .35, "sine", 45);
    if (s === 4 || s === 12) hit(t, .14, .22, "bandpass", 2200);
    if (s % 2 === 0) hit(t, .04, .06, "highpass", 8000);
    if (bar % 4 === 3 && s >= 13) hit(t, .08, .14, "bandpass", 1600 + s * 120); // fill
  }

  function tick() {
    while (next < ac.currentTime + .25) { play16(step++, next); next += STEP; }
  }
  function play() {
    if (!ac && !init()) return;
    ac.resume();
    if (!timer) { next = Math.max(next, ac.currentTime + .05); tick(); timer = setInterval(tick, 50); }
    out.gain.cancelScheduledValues(ac.currentTime); out.gain.setTargetAtTime(.7, ac.currentTime, .15);
  }
  function stop() {
    if (!ac) return;
    clearInterval(timer); timer = 0;
    out.gain.cancelScheduledValues(ac.currentTime); out.gain.setTargetAtTime(0, ac.currentTime, .1);
    setTimeout(() => { if (!timer) ac.suspend(); }, 800);
  }

  let btn;
  function ui() {
    if (!btn) return;
    // pixel speaker: sound waves when playing, a red X when muted
    btn.innerHTML = '<svg viewBox="0 0 16 16" width="24" height="24" shape-rendering="crispEdges" aria-hidden="true">' +
      '<path fill="currentColor" d="M0 5h3l4-4h2v14H7l-4-4H0z"/>' +
      (on ? '<path fill="currentColor" d="M11 6h2v4h-2zM14 3h2v10h-2z"/>'
          : '<path stroke="#ff5a5a" stroke-width="2" d="M10 5l6 6M16 5l-6 6"/>') +
      '</svg><span>' + (on ? "MUSIC" : "MUTED") + '</span>';
    btn.title = (on ? "Mute music" : "Unmute music") + " (M)";
    btn.setAttribute("aria-label", on ? "Mute music" : "Unmute music");
    btn.setAttribute("aria-pressed", !on);
    btn.classList.toggle("off", !on);
  }
  function toggle() {
    if (on && !timer && !document.hidden) { play(); return; } // on, but not started yet
    on = !on;
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) {}
    ui(); on ? play() : stop();
  }
  // Browsers only allow sound after a tap or key press, so start on the first one.
  function first(e) {
    if ((btn && btn.contains(e.target)) || (e.key && e.key.toLowerCase() === "m")) return;
    removeEventListener("pointerdown", first, true); removeEventListener("keydown", first, true);
    if (on && !document.hidden) play();
  }
  addEventListener("pointerdown", first, true); addEventListener("keydown", first, true);
  addEventListener("keydown", e => {
    if (e.key && e.key.toLowerCase() === "m" && !e.ctrlKey && !e.metaKey && !e.altKey) toggle();
  });
  document.addEventListener("visibilitychange", () => { if (ac && on) document.hidden ? stop() : play(); });
  addEventListener("pagehide", () => { if (ac) stop(); });
  addEventListener("pageshow", e => { if (e.persisted && ac && on) play(); });

  document.addEventListener("DOMContentLoaded", () => {
    btn = document.getElementById("music");
    if (!btn) return;
    btn.addEventListener("click", toggle);
    ui();
  });
})();

// Last Goat Standing: all sounds and music are made on the spot, there are no audio files.
"use strict";
const Snd = (() => {
  let ac = null, out, mus, noise, next = 0, step = 0; const last = {}, get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let sfx = get("goats-sfx") !== "off", music = get("goats-music") !== "off";
  function init() {
    if (ac) { if (ac.state !== "running") ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); if (ac.state !== "running") ac.resume();
    const lim = ac.createDynamicsCompressor(); lim.connect(ac.destination); out = ac.createGain(); out.gain.value = sfx ? .5 : 0; out.connect(lim); mus = ac.createGain(); mus.gain.value = music ? .2 : 0; mus.connect(lim);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = ac.currentTime + .15; setInterval(sequence, 60);
  }
  function hiss(t, dur, f0, f1, vol, q = 1, type = "bandpass", to = out) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random() * .5); s.stop(t + dur); }
  function tone(t, dur, f0, f1, vol, type = "sine", to = out, at = .006) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + .02); }
  // "Baa": a buzzy note that wobbles, through two mouth-shaped filters
  function bleat(t, dur, pitch, vol) {
    const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), am = ac.createGain(), g = ac.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(pitch * 1.12, t); o.frequency.linearRampToValueAtTime(pitch, t + dur * .4); o.frequency.linearRampToValueAtTime(pitch * .84, t + dur);
    l.frequency.value = 17; lg.gain.value = .45; am.gain.value = .55; l.connect(lg); lg.connect(am.gain); o.connect(am); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .04); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    for (const [f, q, v] of [[820, 5, 1.6], [1750, 7, 1]]) { const b = ac.createBiquadFilter(), k = ac.createGain(); b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; k.gain.value = v; am.connect(b); b.connect(k); k.connect(g); } g.connect(out); o.start(t); l.start(t); o.stop(t + dur + .05); l.stop(t + dur + .05);
  }
  const R = (a, b) => a + Math.random() * (b - a);
  const S = {
    jump: t => tone(t, .13, 260, 520, .16, "triangle"), flap: t => { hiss(t, .1, 700, 1500, .22, 2); hiss(t + .08, .1, 700, 1300, .16, 2); }, land: t => { tone(t, .09, 130, 60, .3); hiss(t, .06, 400, 200, .2); },
    butt: t => hiss(t, .17, 500, 1700, .28, 1.6), bonk: t => { tone(t, .16, 240, 70, .7); tone(t, .07, 900, 400, .3, "square"); hiss(t, .07, 1800, 700, .4); }, clash: t => { tone(t, .22, 190, 60, .7); for (const f of [900, 1370]) tone(t, .25, f, f * .97, .16, "triangle"); },
    clank: t => { for (const f of [640, 980, 1510]) tone(t, .16, f, f, .13, "square"); }, shear: t => { bleat(t, .42, R(300, 420), .5); hiss(t, .25, 2600, 700, .3, 1); }, ko: t => { bleat(t, .95, R(250, 330), .75); tone(t, .5, 500, 90, .25, "triangle"); },
    boom: t => { hiss(t, .5, 900, 90, 1, .5, "lowpass"); tone(t, .45, 130, 30, .95); }, crash: t => { hiss(t, .22, 700, 200, .6, .7); tone(t, .16, 120, 50, .5); }, thud: t => { tone(t, .2, 95, 40, .8); hiss(t, .14, 400, 150, .4); }, slam: t => { tone(t, .35, 150, 32, 1); hiss(t, .3, 600, 120, .7, .6); },
    munch: t => { for (let i = 0; i < 3; i++) hiss(t + i * .055, .045, 1300 - i * 180, 800, .4, 2.5); }, graze: t => { for (let i = 0; i < 2; i++) hiss(t + i * .07, .05, 3200, 2200, .26, 2); }, snap: t => tone(t, .05, 700, 300, .14, "square"), gulp: t => { tone(t, .1, 220, 420, .4); tone(t + .1, .16, 420, 110, .45); }, spit: t => { hiss(t, .1, 2400, 900, .4, 1); tone(t, .12, 200, 520, .35); },
    wool: t => { [523, 659, 784, 1047].forEach((f, i) => tone(t + i * .055, .16, f, f, .2, "triangle")); }, use: t => tone(t, .1, 420, 760, .14, "triangle"), swap: t => { tone(t, .16, 900, 1900, .2); tone(t + .13, .18, 1900, 800, .2); }, bell: t => { for (const [f, v] of [[430, .34], [645, .25], [1080, .2], [1530, .13]]) tone(t, 1, f, f * .995, v, "triangle"); hiss(t, .05, 3000, 2000, .3); },
    tink: t => tone(t, .08, R(1300, 1700), 1200, .16, "triangle"), crack: t => { hiss(t, .09, 1600, 600, .45); bz(t + .05, .6); }, poof: t => hiss(t, .22, 900, 300, .22, .8), sprout: t => { tone(t, .3, 180, 720, .3, "triangle"); hiss(t, .2, 700, 1600, .15); }, plop: t => tone(t, .12, 480, 160, .32), boing: t => { tone(t, .13, 170, 520, .4, "triangle"); tone(t + .12, .24, 430, 260, .22, "triangle"); }, yank: t => { hiss(t, .16, 1200, 2600, .3, 3); tone(t, .14, 180, 330, .3); },
    bolt: t => { hiss(t, .1, 5000, 1500, .8, .6); hiss(t + .05, .6, 500, 70, .8, .5, "lowpass"); }, fire: t => hiss(t, .95, 500, 900, .4, .6), rocket: t => { hiss(t, .55, 400, 2200, .5, .8); }, eagle: t => { tone(t, .35, 2100, 1300, .16, "sawtooth"); tone(t + .32, .3, 1900, 1200, .1, "sawtooth"); }, gone: t => hiss(t, .4, 500, 150, .4, .7),
    tick: t => tone(t, .12, 520, 520, .26, "triangle"), go: t => { tone(t, .4, 784, 784, .3, "triangle"); bleat(t, .4, 420, .35); }, click: t => tone(t, .06, 480, 330, .22, "triangle"), pick: t => { tone(t, .08, 520, 520, .2, "triangle"); tone(t + .07, .12, 780, 780, .2, "triangle"); }, win: t => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { tone(t + i * .13, .3, f, f, .2, "triangle"); tone(t + i * .13, .3, f / 2, f / 2, .13, "sawtooth"); }); bleat(t + .85, .6, 440, .4); }, lose: t => { tone(t, .4, 330, 262, .2, "sawtooth"); tone(t + .32, .7, 247, 165, .2, "sawtooth"); }
  };
  function bz(t, d) { for (const f of [205, 214]) tone(t, d, f, f * 1.06, .1, "sawtooth"); }
  // Alpine oom-pah with a yodelling tune
  const CH = [[0, 4, 7], [0, 4, 7], [5, 9, 12], [0, 4, 7], [7, 11, 14], [7, 11, 14], [0, 4, 7], [7, 11, 14]], A = [7, , 12, , 16, 12, 7, , 12, , 16, , 19, , , , 17, , 21, 17, 14, , 17, , 16, , 12, , 7, , , , 14, , 19, , 17, 14, 11, , 14, , 17, , 19, , , , 16, 19, 16, 12, 7, , 16, , 14, , 12, , 11, , , ,], B = [19, , , 16, , , 12, , 16, , , 19, , , 24, , 21, , , 17, , , 21, , 19, , , 16, , , , , 17, , , 14, , , 11, , 14, , , 17, , , 19, , 16, , 12, , 7, , 12, , 14, , 11, , 12, , , ,];
  const hz = n => 196 * Math.pow(2, n / 12);
  function sequence() {
    if (!ac || ac.state !== "running" || document.hidden) { if (ac) next = Math.max(next, ac.currentTime + .1); return; } if (next < ac.currentTime - .5) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      if (music) {
        const bar = Math.floor(step / 8) % 8, part = Math.floor(step / 64) % 4, i = step % 8, c = CH[bar], t = next;
        if (i % 4 === 0) { const f = hz(c[i ? 2 : 0] - 24); tone(t, .24, f, f, .75, "triangle", mus); tone(t, .2, f * 2, f * 2, .12, "sawtooth", mus); }
        if (i % 4 === 2) { for (const n of c) tone(t, .13, hz(n), hz(n), .15, "sawtooth", mus, .015); hiss(t, .05, 5000, 4000, .14, 1, "bandpass", mus); }
        const n = (part === 2 ? B : part === 3 ? null : A) ? (part === 2 ? B : A)[step % 64] : null; if (n !== undefined && n !== null) { const f = hz(n + (part === 2 ? 0 : 0)); tone(t, .24, f * .985, f, .3, "triangle", mus, .012); tone(t, .2, f * 2, f * 2.004, .06, "square", mus, .012); }
        if (part === 3 && i % 2 === 0) { const q = c[(step / 2) % 3] + 12; tone(t, .2, hz(q), hz(q), .22, "triangle", mus); }
      }
      step++; next += 60 / 132 / 2;
    }
  }
  return {
    init, play(k) { if (!ac || !sfx || !S[k] || ac.state !== "running") return; const t = ac.currentTime; if (last[k] && t - last[k] < .05) return; last[k] = t; S[k](t); },
    toggle(w) { if (w === "sfx") { sfx = !sfx; put("goats-sfx", sfx ? "on" : "off"); if (ac) out.gain.value = sfx ? .5 : 0; } else { music = !music; put("goats-music", music ? "on" : "off"); if (ac) mus.gain.value = music ? .2 : 0; } },
    get sfx() { return sfx; }, get music() { return music; }
  };
})();

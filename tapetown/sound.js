// Tape Town: every sound and the music are made on the spot, there are no audio files.
"use strict";
const Snd = (() => {
  let ac = null, out, mus, noise, next = 0, step = 0; const last = {};
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let sfx = get("tapetown-sfx") !== "off", music = get("tapetown-music") !== "off";
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function init() {
    if (ac) { if (ac.state !== "running") ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); if (ac.state !== "running") ac.resume();
    const lim = ac.createDynamicsCompressor(); lim.connect(ac.destination);
    out = ac.createGain(); out.gain.value = sfx ? .5 : 0; out.connect(lim); mus = ac.createGain(); mus.gain.value = music ? .3 : 0; mus.connect(lim);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = ac.currentTime + .2; setInterval(sequence, 80);
  }
  function tone(t, dur, f0, f1, vol, type = "sine", to = out) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + .02); }
  function hiss(t, dur, f0, f1, vol, q = 1, to = out) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random() * .5); s.stop(t + dur); }
  // toy thumb piano
  function pluck(t, m, vol, to) { tone(t, .9, hz(m), hz(m), vol, "sine", to); tone(t, .18, hz(m) * 3.01, hz(m) * 3, vol * .3, "sine", to); hiss(t, .02, 2500, 1500, vol * .25, 1, to); }
  const CH = [[48, 55, 60, 64, 67], [45, 52, 57, 60, 64], [41, 53, 57, 60, 65], [43, 50, 55, 59, 62], [48, 55, 60, 64, 71], [40, 52, 55, 59, 64], [41, 53, 57, 60, 67], [43, 50, 55, 60, 62]];
  const PAT = [[0, 2, 3, 4, 2, 3, 4, 3], [0, 3, 2, 4, 1, 3, 4, 2], [0, 2, 4, 3, 2, -1, 4, 3]], TOP = [79, 76, 74, 72, 76, 79, 81, 84];
  function sequence() {
    if (ac.state !== "running") { next = ac.currentTime + .1; return; } if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) {
      const bar = (step >> 3) % 32, k = step & 7, c = CH[(bar >> 1) % 8], p = PAT[(bar >> 2) % 3][k];
      if (music) { if (p >= 0) pluck(next, c[p] + (k ? 12 : 0), k ? .16 : .26, mus); if (bar % 8 > 3 && (k === 0 || k === 3 || (k === 6 && bar & 1))) pluck(next, TOP[(bar * 3 + k) % 8], .13, mus); if (k % 4 === 2 && bar > 7) hiss(next, .04, 6000, 5000, .05, 2, mus); if (k === 0 && bar > 7) tone(next, .14, 95, 55, .22, "sine", mus); }
      next += k & 1 ? .19 : .23; step++;
    }
  }
  const NOTE = [72, 74, 76, 79, 81, 84];
  const S = {
    road: t => { hiss(t, .06, 1800, 3400, .22, 1.5); tone(t, .05, 240, 160, .12); },
    erase: t => hiss(t, .16, 3600, 900, .4, 1.2),
    no: t => { tone(t, .12, 190, 150, .25, "triangle"); },
    item: t => { tone(t, .08, 420, 640, .25, "triangle"); tone(t + .07, .1, 640, 860, .2, "triangle"); },
    click: t => tone(t, .05, 520, 420, .16, "triangle"),
    score: (t, c) => pluck(t, NOTE[c || 0], .2, out),
    house: t => { tone(t, .1, 300, 520, .2); },
    dest: t => { [60, 64, 67].forEach((m, i) => pluck(t + i * .08, m + 12, .3, out)); },
    pickup: t => tone(t, .22, 380, 900, .15),
    warn: t => { tone(t, .16, 660, 660, .2, "square"); tone(t + .2, .16, 560, 560, .2, "square"); },
    tick: t => tone(t, .04, 1100, 900, .14, "triangle"),
    week: t => { [67, 72, 76, 79, 84].forEach((m, i) => pluck(t + i * .1, m, .35, out)); },
    over: t => { [67, 64, 60, 55].forEach((m, i) => pluck(t + i * .22, m, .4, out)); },
    cat: t => { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(760, t + .15); o.frequency.linearRampToValueAtTime(430, t + .5); f.type = "bandpass"; f.Q.value = 3; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1700, t + .18); f.frequency.linearRampToValueAtTime(700, t + .5); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.3, t + .06); g.gain.exponentialRampToValueAtTime(.001, t + .52); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + .55); },
    shoo: t => { S.cat(t); hiss(t, .2, 800, 2500, .15); }
  };
  function play(n, a) { if (!ac || !sfx || ac.state !== "running") return; const t = ac.currentTime; if (t - (last[n] || -1) < .05) return; last[n] = t; S[n](t, a); }
  return { init, play, get sfx() { return sfx; }, get music() { return music; },
    setSfx(v) { sfx = v; put("tapetown-sfx", v ? "on" : "off"); if (ac) out.gain.value = v ? .5 : 0; }, setMusic(v) { music = v; put("tapetown-music", v ? "on" : "off"); if (ac) mus.gain.value = v ? .3 : 0; } };
})();

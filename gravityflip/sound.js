// Gravity Flip: all sounds and music are made on the spot, there are no audio files.
"use strict";
const Snd = (() => {
  let ac = null, out, mus, noise, next = 0, step = 0, mood = 0, fast = false;
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let sfx = get("gflip-sfx") !== "off", music = get("gflip-music") !== "off";
  function init() {
    if (ac) { if (ac.state !== "running") ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); if (ac.state !== "running") ac.resume();
    const lim = ac.createDynamicsCompressor(); lim.connect(ac.destination); out = ac.createGain(); out.gain.value = sfx ? .5 : 0; out.connect(lim); mus = ac.createGain(); mus.gain.value = music ? .3 : 0; mus.connect(lim);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = ac.currentTime + .15; setInterval(sequence, 60);
  }
  function hiss(t, dur, f0, f1, vol, q = 1, type = "bandpass", to = out) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random() * .5); s.stop(t + dur); }
  function tone(t, dur, f0, f1, vol, type = "sine", to = out, at = .006) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + .02); }
  // A meow: a buzzy note through a mouth that opens and closes
  function meow(t, dur, a, b, c, vol) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(a, t); o.frequency.linearRampToValueAtTime(b, t + dur * .35); o.frequency.linearRampToValueAtTime(c, t + dur); f.type = "bandpass"; f.Q.value = 3.2; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1900, t + dur * .4); f.frequency.linearRampToValueAtTime(800, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .05); g.gain.setValueAtTime(vol, t + dur * .55); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .03); }
  const S = {
    flip: (t, up) => { tone(t, .2, up ? 260 : 620, up ? 720 : 230, .2, "triangle"); hiss(t, .16, up ? 500 : 1500, up ? 1700 : 500, .16, 1.4); }, land: t => { tone(t, .08, 150, 70, .3); hiss(t, .05, 500, 250, .14); }, step: t => hiss(t, .025, 1500, 1100, .05, 2),
    die: t => { meow(t, .42, 640, 820, 300, .7); hiss(t, .2, 1200, 300, .3); }, treat: t => { [784, 1047, 1319].forEach((f, i) => tone(t + i * .05, .16, f, f, .18, "triangle")); }, key: t => { for (const [f, v] of [[1568, .22], [2349, .12], [3136, .08]]) tone(t, .8, f, f, v); }, open: t => { hiss(t, .4, 300, 900, .4); [392, 523, 659, 784].forEach((f, i) => tone(t + .1 + i * .07, .25, f, f, .16, "triangle")); },
    orb: t => { tone(t, .09, 500, 1300, .28); tone(t + .05, .1, 900, 1700, .14); }, bounce: t => { tone(t, .22, 160, 560, .4, "triangle"); }, crack: t => hiss(t, .1, 1400, 500, .3), mark: t => { tone(t, .1, 659, 659, .16, "triangle"); tone(t + .08, .2, 988, 988, .16, "triangle"); }, warn: t => { tone(t, .1, 880, 880, .12, "square"); tone(t + .16, .1, 880, 880, .12, "square"); }, throw: t => { hiss(t, .2, 500, 1500, .35, 1); tone(t, .15, 300, 120, .3); },
    win: t => { [523, 659, 784, 1047].forEach((f, i) => { tone(t + i * .1, .28, f, f, .2, "triangle"); }); meow(t + .42, .5, 480, 720, 520, .5); }, bosswin: t => { hiss(t, .9, 900, 80, .9, .5, "lowpass"); tone(t, .7, 140, 30, .9);[523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(t + .5 + i * .12, .3, f, f, .2, "triangle")); meow(t + 1.4, .6, 480, 760, 520, .5); }, roar: t => { tone(t, .9, 90, 50, .7, "sawtooth"); hiss(t, .9, 300, 900, .5, .7); }, click: t => tone(t, .06, 480, 330, .22, "triangle"), purr: t => { for (let i = 0; i < 9; i++) tone(t + i * .05, .045, 62, 50, .35, "triangle"); }, buy: t => { S.treat(t); meow(t + .15, .4, 520, 760, 560, .45); }
  };
  // Sneaky cat jazz: walking bass, brushes, vibes. Each world has its own key and tune.
  const TUNES = [
    { root: 45, sw: .2, bpm: 118, ch: [[0, 3, 7, 10], [0, 3, 7, 10], [5, 8, 12, 15], [0, 3, 7, 10], [5, 8, 12, 15], [0, 3, 7, 10], [7, 11, 14, 17], [0, 3, 7, 10]], mel: [12, , , 15, , 12, , , 19, , 18, 17, , 15, , 12, , , , , 10, , 12, , , , , , , , 7, 10, 12, , , 15, , 12, , , 17, , 20, , 19, , 17, 15, , 12, , 10, , 11, , , 12, , , , , , , ,] },
    { root: 48, sw: .16, bpm: 126, ch: [[0, 4, 7, 9], [9, 12, 16, 19], [2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 9], [9, 12, 16, 19], [2, 5, 9, 12], [7, 11, 14, 17]], mel: [16, , , 14, 12, , 9, , , , 12, , 16, , , , 17, , 16, , 14, , 12, , 11, , , 14, , , , , 19, , , 16, 12, , 9, , , 12, , 14, 16, , 21, , 20, , 19, , 17, , 14, , 12, , , , , , , ,] },
    { root: 43, sw: .1, bpm: 136, ch: [[0, 4, 7, 10], [0, 4, 7, 10], [5, 9, 12, 15], [5, 9, 12, 15], [0, 4, 7, 10], [0, 4, 7, 10], [2, 6, 9, 12], [7, 11, 14, 17]], mel: [12, 14, 16, , 19, , 16, , 12, , , , 16, , , , 17, 16, 17, , 21, , 17, , 15, , , , 12, , , , 12, 14, 16, , 19, , 22, , 21, , 19, , 16, , , , 18, , 21, , 18, , 14, , 19, , 17, , 14, , 11, ,] },
    { root: 40, sw: .06, bpm: 128, ch: [[0, 3, 7, 10], [0, 3, 7, 10], [1, 5, 8, 12], [1, 5, 8, 12], [0, 3, 7, 10], [8, 12, 15, 19], [6, 10, 13, 16], [7, 11, 14, 17]], mel: [12, , , , 13, , 12, , 7, , , , , , 10, 12, 13, , , , 17, , 13, , 12, , , , , , , , 19, , , , 18, , 15, , 12, , 15, , 20, , , , 18, , 16, , 13, , 10, , 11, , 14, , 17, , , ,] }
  ];
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  function sequence() {
    if (!ac || ac.state !== "running") return; if (next < ac.currentTime - .5) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      const M = TUNES[mood], e = 30 / (M.bpm * (fast ? 1.32 : 1)), i = step % 64, t = next + (i % 2 ? e * M.sw : 0), ch = M.ch[i >> 3], q = i % 8;
      if (q % 2 === 0) { const nxt = M.ch[((i >> 3) + 1) % 8], n = [ch[0], ch[1], ch[2], nxt[0] + (nxt[0] > ch[0] ? -1 : 1)][q >> 1]; tone(t, e * 1.7, hz(M.root + n - (n > 9 ? 12 : 0)), hz(M.root + n - (n > 9 ? 12 : 0)), .5, "triangle", mus); }
      if (fast && q % 2 === 1) tone(t, e * .6, hz(M.root + ch[0]), hz(M.root + ch[0]), .28, "triangle", mus);
      if (q % 4 === 2) { hiss(t, .09, 2600, 1800, .16, .8, "bandpass", mus); } if (q % 2 === 0 || q % 4 === 3) hiss(t, .045, 8200, 7000, .09, 1, "highpass", mus); if (fast && q % 4 === 0) tone(t, .12, 120, 45, .6, "sine", mus);
      if (q === 3 || q === 6) for (const c of ch.slice(1)) tone(t, .16, hz(M.root + 24 + c - (c > 11 ? 12 : 0)), hz(M.root + 24 + c - (c > 11 ? 12 : 0)), .06, "triangle", mus);
      const m = M.mel[i]; if (m !== undefined && (step >> 6) % 3 !== 2) { const f = hz(M.root + 24 + m); tone(t, .5, f, f, .16, "sine", mus); tone(t, .22, f * 4, f * 4, .025, "sine", mus); }
      next += e; step++;
    }
  }
  return {
    init, play(n, a) { if (!ac || !sfx || ac.state !== "running" || !S[n]) return; try { S[n](ac.currentTime + .005, a); } catch (e) {} }, mood(m, f) { if (m !== mood) step = 0; mood = m; fast = !!f; },
    pause(p) { if (ac) p ? ac.suspend() : ac.resume(); }, get sfx() { return sfx; }, get music() { return music; }, toggleSfx() { sfx = !sfx; put("gflip-sfx", sfx ? "on" : "off"); if (out) out.gain.value = sfx ? .5 : 0; }, toggleMusic() { music = !music; put("gflip-music", music ? "on" : "off"); if (mus) mus.gain.value = music ? .3 : 0; }
  };
})();

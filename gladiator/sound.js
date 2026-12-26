// Colosseum Clash: all sound is made on the spot, there are no audio files.
"use strict";
const Snd = (() => {
  let ac = null, out, mus, crowd, noise, sfx = localStorage.getItem("colosseum-sfx") !== "off", music = localStorage.getItem("colosseum-music") !== "off", next = 0, step = 0;
  const last = {};
  function init() {
    if (ac) { if (ac.state === "suspended") ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); out = ac.createGain(); out.gain.value = sfx ? .5 : 0;
    const lim = ac.createDynamicsCompressor(); out.connect(lim); lim.connect(ac.destination);
    mus = ac.createGain(); mus.gain.value = music ? .22 : 0; mus.connect(lim);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 620; f.Q.value = .6;
    crowd = ac.createGain(); crowd.gain.value = .03; s.connect(f); f.connect(crowd); crowd.connect(out); s.start();
    next = ac.currentTime + .1; setInterval(sequence, 60);
  }
  function hiss(t, dur, freq, vol, q = 1, type = "bandpass", to = out) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random()); s.stop(t + dur);
  }
  function tone(t, dur, f0, f1, vol, type = "sine", to = out) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + .02);
  }
  const S = {
    swing: t => hiss(t, .13, 1500, .16, 2), heavy: t => hiss(t, .24, 800, .28, 2),
    hit: t => { hiss(t, .1, 900, .55, .8); tone(t, .14, 170, 60, .5); },
    smash: t => { hiss(t, .2, 500, .8, .6); tone(t, .3, 130, 38, .9); },
    clang: t => { const k = .9 + Math.random() * .25; for (const f of [1240, 1890, 2710, 3520]) tone(t, .22, f * k, f * k * .985, .1, "triangle"); hiss(t, .05, 4000, .35); },
    parry: t => { for (const f of [1760, 2640, 3960]) tone(t, .6, f, f * .99, .15, "triangle"); hiss(t, .08, 6000, .4); },
    dodge: t => hiss(t, .2, 500, .2, 1.4), special: t => { tone(t, .28, 190, 520, .24, "sawtooth"); },
    slam: t => { tone(t, .45, 110, 28, 1); hiss(t, .35, 260, .8, .5); }, throw: t => hiss(t, .28, 1900, .32, 3), net: t => hiss(t, .22, 2600, .4, 1),
    death: t => { tone(t, .5, 160, 50, .5, "sawtooth"); }, coin: t => { for (let i = 0; i < 5; i++) tone(t + i * .06, .18, 1900 + i * 240, 1900 + i * 240, .15, "triangle"); },
    click: t => tone(t, .06, 520, 340, .2, "triangle"), buy: t => { tone(t, .1, 440, 660, .24, "triangle"); tone(t + .09, .2, 880, 880, .22, "triangle"); },
    horn: t => { tone(t, .4, 160, 900, .16, "sawtooth"); for (const f of [440, 554, 659]) tone(t + .36, .4, f, f, .1, "square"); },
    lose: t => { tone(t, .5, 300, 200, .22, "sawtooth"); tone(t + .35, .8, 220, 110, .22, "sawtooth"); }
  };
  // Fast electro: kick, clap, hats, a driving bass and an arpeggio
  const BASS = [0, 0, 12, 0, 0, 12, 0, 10], ARP = [0, 7, 12, 15, 12, 7, 19, 15], ROOT = [0, 0, -4, -2];
  function sequence() {
    if (!ac || document.hidden) { if (ac) next = Math.max(next, ac.currentTime + .1); return; }
    if (next < ac.currentTime - 1) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      if (music) {
        const i = step % 16, bar = (step / 16) | 0, r = ROOT[bar % 4], hz = n => 55 * Math.pow(2, (n + r) / 12);
        if (i % 4 === 0) tone(next, .18, 150, 42, .9, "sine", mus);
        if (i % 8 === 4) hiss(next, .13, 1700, .4, .8, "bandpass", mus);
        if (i % 2 === 0) hiss(next, .04, 7500, i % 4 === 2 ? .2 : .08, 1, "bandpass", mus);
        tone(next, .13, hz(BASS[i % 8]), hz(BASS[i % 8]), .2, "sawtooth", mus);
        if ((bar >> 2) % 3 !== 2) { const f = hz(ARP[(i + bar) % 8]) * 4; tone(next, .16, f, f, i % 4 ? .07 : .12, "square", mus); }
      }
      step++; next += 60 / 126 / 4;
    }
  }
  return {
    init,
    play(k) { if (!ac || !sfx) return; const t = ac.currentTime; if (last[k] && t - last[k] < .045) return; last[k] = t; S[k](t); },
    cheer(v, hold = .6) { if (!ac) return; const g = crowd.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.05 + v * .34, t, .08); g.setTargetAtTime(.03, t + hold, .7); },
    toggle(w) { if (w === "sfx") { sfx = !sfx; localStorage.setItem("colosseum-sfx", sfx ? "on" : "off"); if (ac) out.gain.value = sfx ? .5 : 0; } else { music = !music; localStorage.setItem("colosseum-music", music ? "on" : "off"); if (ac) mus.gain.value = music ? .22 : 0; } },
    get sfx() { return sfx; }, get music() { return music; }
  };
})();

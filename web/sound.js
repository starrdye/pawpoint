// The cat's voice, made from scratch in the browser: no recordings. By default it only purrs, and only while you stroke it.
'use strict';
/** Draws a curve through [time, value] points on an audio parameter. */
function curve(p, t, list, k = 1) { p.setValueAtTime(list[0][1] * k, t); for (const [s, v] of list.slice(1)) p.linearRampToValueAtTime(v * k, t + s); }
function hush(c, seconds, brown) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; q = (q + 0.03 * w) / 1.03; d[i] = brown ? q * 5 : w; } if (brown) { const step = d[d.length - 1] - d[0]; for (let i = 0; i < d.length; i++) d[i] -= step * i / d.length; } /* so it can loop without a click */ const s = c.createBufferSource(); s.buffer = b; return s; }
/** A voice: a buzzing throat, shaped by three moving resonances (the mouth opening and closing), plus a little breath. */
function voice(c, out, t, { note, open, low, mid, len, growl = 0, breath = 0.05, loud = 1 }) {
  const throat = c.createOscillator(), mix = c.createGain(), env = c.createGain(), air = hush(c, len, false), ag = c.createGain(), wob = c.createOscillator(), wg = c.createGain(); throat.type = 'sawtooth'; curve(throat.frequency, t, note);
  wob.frequency.value = growl ? 27 : 6.5; wg.gain.value = growl ? 0.5 * growl : 9; wob.connect(wg); const shake = c.createGain(); shake.gain.value = growl ? 1 - 0.5 * growl : 1; wg.connect(growl ? shake.gain : throat.frequency);
  ag.gain.value = breath; throat.connect(shake).connect(mix); air.connect(ag).connect(mix);
  for (const [f, q, g] of [[low, 5, 1], [mid, 8, 0.55], [[[0, 3500], [len, 3300]], 9, 0.16]]) { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.Q.value = q; curve(b.frequency, t, f); a.gain.value = g; mix.connect(b).connect(a).connect(env); }
  curve(env.gain, t, open, loud * 1.5); env.connect(out); for (const s of [throat, wob, air]) { s.start(t); s.stop(t + len + 0.02); } return len;
}
const SOUNDS = {
  meow(c, out, t, p) { const L = 0.52 + Math.random() * 0.22, w = l => l.map(([s, v]) => [s * L, v]); return voice(c, out, t, { len: L, note: w([[0, 500 * p], [0.2, 700 * p], [0.45, 690 * p], [1, 430 * p]]), low: w([[0, 380], [0.22, 700], [0.45, 980], [1, 460]]), mid: w([[0, 1500], [0.18, 2500], [0.45, 1750], [1, 950]]), open: w([[0, 0], [0.10, 0.35], [0.35, 1], [0.7, 0.75], [1, 0]]) }); },
  chirp(c, out, t, p) { return voice(c, out, t, { len: 0.30, growl: 0.9, loud: 0.8, note: [[0, 370 * p], [0.18, 480 * p], [0.30, 660 * p]], low: [[0, 420], [0.30, 720]], mid: [[0, 1500], [0.30, 2100]], open: [[0, 0], [0.04, 0.8], [0.2, 0.9], [0.30, 0]] }); },
  huff(c, out, t, p) { return voice(c, out, t, { len: 0.62, growl: 1, loud: 0.8, breath: 0.12, note: [[0, 170 * p], [0.25, 190 * p], [0.62, 140 * p]], low: [[0, 380], [0.62, 300]], mid: [[0, 900], [0.62, 750]], open: [[0, 0], [0.1, 0.8], [0.4, 0.7], [0.62, 0]] }); },
  hiss(c, out, t) { const L = 0.62, n = hush(c, L), h = c.createBiquadFilter(), b = c.createBiquadFilter(), g = c.createGain(); h.type = 'highpass'; h.frequency.value = 2400; b.type = 'peaking'; b.frequency.value = 5200; b.gain.value = 9; curve(g.gain, t, [[0, 0], [0.05, 0.26], [0.3, 0.2], [L, 0]]); n.connect(h).connect(b).connect(g).connect(out); n.start(t); return L; },
  pat(c, out, t, p, hard = 0.5) { const o = c.createOscillator(), g = c.createGain(), n = hush(c, 0.05), f = c.createBiquadFilter(), ng = c.createGain(); curve(o.frequency, t, [[0, 210], [0.06, 95]]); curve(g.gain, t, [[0, 0], [0.004, 0.55 * hard], [0.09, 0]]); f.type = 'lowpass'; f.frequency.value = 1400; curve(ng.gain, t, [[0, 0.3 * hard], [0.045, 0]]); o.connect(g).connect(out); n.connect(f).connect(ng).connect(out); o.start(t); o.stop(t + 0.1); n.start(t); return 0.1; },
  swat(c, out, t, p) { return SOUNDS.pat(c, out, t, p, 1); },
};
class CatSound {
  constructor() { this.on = false; this.purrs = false; this.motor = null; this.volume = 0.22; this.played = 0; this.pitch = 1; this.until = 0; this.last = {}; }
  open() { if (this.ctx) return; this.ctx = new AudioContext(); this.out = this.ctx.createGain(); this.out.gain.value = this.volume; this.out.connect(this.ctx.destination); }
  /** Keeps the sound system on for a while longer, then lets it sleep. */
  awake(ms) { this.until = Math.max(this.until, performance.now() + ms); clearTimeout(this.rest); this.rest = setTimeout(() => { this.ctx.suspend(); if (this.motor) { this.motor.all.forEach(n => n.stop()); this.motor = null; } }, this.until - performance.now()); }
  /** Called at every drawing with how contented it is, 0 to 1. The purr swells and fades with your hand, and stops by itself if the calls stop. */
  purring(k) {
    if (!this.purrs) k = 0; const M = this.motor; if (k < 0.03) { if (M && M.k) { M.k = 0; M.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.35); } return; }
    this.open(); if (this.ctx.state !== 'running') this.ctx.resume(); this.awake(2500); if (!M) this.motor = this.engine(); const Q = this.motor; clearTimeout(this.hush); this.hush = setTimeout(() => this.purring(0), 700);
    if (Math.abs(k - Q.k) > 0.03) { Q.k = k; Q.gain.gain.setTargetAtTime(k * 1.25, this.ctx.currentTime, 0.28); }
  }
  /** A purr is a run of soft pulses, about 25 a second, a little faster and louder on the breath out. */
  engine() {
    const c = this.ctx, n = hush(c, 4, true), low = c.createBiquadFilter(), beat = c.createOscillator(), depth = c.createGain(), pulse = c.createGain(), breath = c.createOscillator(), louder = c.createGain(), faster = c.createGain(), air = c.createGain(), gain = c.createGain();
    n.loop = true; low.type = 'lowpass'; low.frequency.value = 520; beat.type = 'triangle'; beat.frequency.value = 25 * Math.sqrt(this.pitch); pulse.gain.value = depth.gain.value = 0.5; breath.frequency.value = 0.58; louder.gain.value = 0.24; faster.gain.value = 1.8; air.gain.value = 0.76; gain.gain.value = 0;
    beat.connect(depth).connect(pulse.gain); breath.connect(louder).connect(air.gain); breath.connect(faster).connect(beat.frequency); n.connect(low).connect(pulse).connect(air).connect(gain).connect(this.out); for (const s of [n, beat, breath]) s.start(); return { gain, k: 0, all: [n, beat, breath] };
  }
  play(name) {
    if (!this.on || !SOUNDS[name]) return; const now = performance.now(), gap = { meow: 1500, chirp: 2500, huff: 2000, hiss: 1500 }[name] || 60; if (now - (this.last[name] ?? -1e9) < gap) return; this.last[name] = now;
    this.open();
    const go = () => { this.played++; const L = SOUNDS[name](this.ctx, this.out, this.ctx.currentTime + 0.01, this.pitch * (0.95 + Math.random() * 0.1)); this.awake(L * 1000 + 400); };
    this.ctx.state === 'running' ? go() : this.ctx.resume().then(go);      // the sound system sleeps between sounds, to save battery
  }
}

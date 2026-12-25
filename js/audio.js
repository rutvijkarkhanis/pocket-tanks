// All sound is synthesised, so there are no audio files to load.
let ctx, out, noise;
export let muted = false;

/** Browsers only allow audio after a click or key press, so call this from one. */
export function wake() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      surf();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.5; }

function surf() { // the sea, breathing in the background
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), a = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0.05; l.frequency.value = 0.13; a.gain.value = 0.03;
  l.connect(a).connect(g.gain); s.connect(f).connect(g).connect(out); s.start(); l.start();
}
function env(v, d, at) {
  const g = ctx.createGain(); g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0008, at + d); g.connect(out); return g;
}
function tone(from, to, d, v = 0.3, type = 'sine', wait = 0) {
  const at = ctx.currentTime + wait, o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + d);
  o.connect(env(v, d, at)); o.start(at); o.stop(at + d);
}
function hiss(freq, d, v = 0.3, type = 'lowpass', to = freq) {
  const at = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, at); f.frequency.exponentialRampToValueAtTime(to, at + d);
  s.connect(f).connect(env(v, d, at)); s.start(at, Math.random()); s.stop(at + d);
}

const SOUNDS = {
  throw: () => { hiss(700, 0.22, 0.25, 'bandpass', 2400); tone(260, 520, 0.12, 0.12, 'triangle'); },
  splash: () => hiss(2600, 0.45, 0.3, 'lowpass', 400),
  skip: (e) => { tone(420 * 1.16 ** e.n, 800 * 1.16 ** e.n, 0.13, 0.28); hiss(3000, 0.12, 0.15, 'highpass'); },
  boom: (e) => { const b = Math.min(1, 0.35 + e.r / 130); hiss(e.wet ? 600 : 1500, 0.5, 0.75 * b, 'lowpass', 70); tone(150, 38, 0.45, 0.7 * b); },
  thud: () => tone(170, 70, 0.1, 0.2),
  hurt: () => { tone(620, 210, 0.16, 0.16, 'square'); },
  heal: (e) => e.n > 0 && [523, 659, 784].forEach((f, i) => tone(f, f, 0.2, 0.14, 'sine', i * 0.07)),
  drill: () => tone(90, 240, 0.5, 0.18, 'sawtooth'),
  split: () => [700, 900, 1150].forEach((f, i) => tone(f, f * 1.2, 0.08, 0.12, 'triangle', i * 0.03)),
  gull: () => [0, 0.25, 0.5].forEach((w) => tone(1250, 720, 0.2, 0.13, 'triangle', w)),
  zap: () => { tone(1700, 90, 0.5, 0.16, 'sawtooth'); hiss(4000, 0.4, 0.25, 'highpass'); },
  castle: () => hiss(900, 0.5, 0.4, 'lowpass', 200),
  drop: () => tone(900, 420, 0.2, 0.08),
  tide: (e) => hiss(e.up ? 400 : 1300, 1.2, 0.16, 'bandpass', e.up ? 1300 : 400),
  turn: () => tone(520, 660, 0.12, 0.1, 'triangle'),
  tap: () => tone(660, 760, 0.05, 0.1, 'triangle'),
  break: () => { hiss(1800, 0.25, 0.5, 'bandpass', 500); tone(330, 110, 0.18, 0.3, 'square'); },
  pop: () => tone(500, 1500, 0.12, 0.25),
  combo: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, f, 0.14, 0.16, 'square', i * 0.06)),
  geyser: () => { hiss(500, 0.8, 0.6, 'bandpass', 3200); tone(80, 260, 0.4, 0.3); },
  thump: () => tone(300, 160, 0.07, 0.12, 'square'),
  streak: (e) => tone(500 * 1.06 ** Math.min(16, e.n), 900 * 1.06 ** Math.min(16, e.n), 0.12, 0.16, 'square'),
  bolt: () => { hiss(5000, 0.35, 0.4, 'highpass', 900); tone(1400, 60, 0.3, 0.2, 'sawtooth'); },
  assist: () => [523, 784, 1047].forEach((f, i) => tone(f, f, 0.14, 0.18, 'square', i * 0.05)),
  surge: (e) => { hiss(300, e.last ? 1.8 : 1.1, 0.6, 'lowpass', 2200); (e.last ? [196, 196, 262] : [262, 330]).forEach((f, i) => tone(f, f, 0.3, 0.22, 'sawtooth', i * 0.24)); },
  slow: () => [330, 247].forEach((f, i) => tone(f, f, 0.18, 0.16, 'square', i * 0.14)),
  counter: () => [440, 440].forEach((f, i) => tone(f, f, 0.1, 0.16, 'square', i * 0.14)),
  emote: () => tone(600, 900, 0.1, 0.14, 'triangle'),
  quake: () => { hiss(300, 0.9, 0.7, 'lowpass', 60); tone(70, 40, 0.8, 0.5); },
  coin: () => [988, 1319].forEach((f, i) => tone(f, f, 0.16, 0.14, 'square', i * 0.07)),
  star: (e) => tone(660 * 1.26 ** (e.n || 0), 660 * 1.26 ** (e.n || 0), 0.3, 0.2, 'triangle'),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.97, 0.35, 0.18, 'triangle', i * 0.16)),
  over: () => [392, 494, 587, 784].forEach((f, i) => tone(f, f, 0.35, 0.2, 'triangle', i * 0.13)),
};
export function play(type, e = {}) {
  if (!ctx || muted || ctx.state !== 'running') return;
  try { SOUNDS[type]?.(e); } catch { /* sound is optional */ }
}

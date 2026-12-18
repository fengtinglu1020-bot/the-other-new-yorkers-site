/**
 * audio.js — Every sound is synthesized with the Web Audio API: no files, nothing to load.
 *
 * Three layers: an ambient bed for the place (street hum, rain, drips, crickets…),
 * short effects for what happens (a shutter, chewing, a dog tag, a train), and a very
 * quiet musical pad. When the scene changes, the old bed fades out before the new one
 * comes in. Sound starts only after the player clicks "Begin". Everything can be muted;
 * the pictures carry every danger on their own.
 */
let ctx = null; let master = null; let amb = null; let sfx = null; let mus = null;
let noiseBuf = null; let current = null; let currentKind = null; let muted = false; let musicNodes = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return false;
  try {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
    amb = bus(0.55); sfx = bus(0.9); mus = bus(0.22);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    setTimeout(loadSamples, 0);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    return true;
  } catch { ctx = null; return false; }
}
function bus(v) { const g = ctx.createGain(); g.gain.value = v; g.connect(master); return g; }
export const audioReady = () => !!ctx;
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.08); }

/* ------------------------------------------------------------------ building blocks */
function noise({ type = 'lowpass', freq = 800, q = 0.7, gain = 0.2, dur = 1, attack = 0.02, release = 0.3, out = sfx, at = 0, loop = false }) {
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = 0;
  src.connect(f).connect(g).connect(out);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  if (!loop) { g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release)); g.gain.linearRampToValueAtTime(0, t + dur); src.start(t, Math.random()); src.stop(t + dur + 0.05); }
  else src.start(t, Math.random());
  return { src, f, g };
}
function tone({ type = 'sine', freq = 440, to = null, gain = 0.15, dur = 0.3, attack = 0.005, out = sfx, at = 0 }) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  return o;
}
const thump = (at, freq = 70, gain = 0.4) => tone({ freq, to: freq * 0.6, gain, dur: 0.18, at });

/* ------------------------------------------------------------------ effects */
const FX = {
  shutter() { for (let i = 0; i < 14; i += 1) noise({ type: 'bandpass', freq: 2400 + (i % 3) * 400, q: 4, gain: 0.12, dur: 0.07, at: i * 0.06 }); noise({ type: 'lowpass', freq: 300, gain: 0.25, dur: 0.9 }); },
  truck() { noise({ type: 'lowpass', freq: 160, gain: 0.5, dur: 2.2, attack: 0.6, release: 1 }); [0.9, 1.3].forEach((a) => tone({ type: 'square', freq: 1150, gain: 0.05, dur: 0.22, at: a })); },
  rice() { for (let i = 0; i < 9; i += 1) noise({ type: 'highpass', freq: 3500, gain: 0.08, dur: 0.03, at: i * 0.05 + Math.random() * 0.04 }); },
  chew() { for (let i = 0; i < 7; i += 1) noise({ type: 'bandpass', freq: 1800, q: 1.5, gain: 0.14, dur: 0.06, at: i * 0.17 }); },
  tag() { [2900, 3700, 4400, 5200].forEach((f, i) => tone({ freq: f, gain: 0.05, dur: 0.6, at: i * 0.03 + (i % 2) * 0.12 })); },
  paw() { thump(0, 90, 0.25); thump(0.18, 80, 0.2); noise({ type: 'bandpass', freq: 900, gain: 0.05, dur: 0.15, at: 0.05 }); },
  steps() { for (let i = 0; i < 4; i += 1) thump(i * 0.36, 60 + (i % 2) * 8, 0.35 - i * 0.06); },
  train() { noise({ type: 'lowpass', freq: 220, gain: 0.55, dur: 3, attack: 1.2, release: 1.3 }); noise({ type: 'bandpass', freq: 1200, q: 0.6, gain: 0.12, dur: 2.2, attack: 0.9, release: 1, at: 0.6 }); tone({ type: 'sawtooth', freq: 55, gain: 0.05, dur: 2.5, attack: 1 }); },
  drip() { tone({ freq: 1100, to: 650, gain: 0.12, dur: 0.12 }); tone({ freq: 900, to: 560, gain: 0.05, dur: 0.12, at: 0.28 }); },
  flood() { noise({ type: 'lowpass', freq: 700, gain: 0.5, dur: 3, attack: 1.4, release: 1 }); noise({ type: 'bandpass', freq: 2500, q: 0.5, gain: 0.15, dur: 3, attack: 1, release: 1 }); },
  squeak() { [0, 0.22].forEach((a) => tone({ freq: 2600, to: 3200, gain: 0.05, dur: 0.12, at: a })); },
  broom() { [0, 0.45].forEach((a) => noise({ type: 'bandpass', freq: 1400, q: 0.8, gain: 0.18, dur: 0.35, attack: 0.05, at: a })); },
  bark() { [0, 0.32].forEach((a) => { tone({ type: 'sawtooth', freq: 340, to: 220, gain: 0.12, dur: 0.16, at: a }); noise({ type: 'bandpass', freq: 700, gain: 0.12, dur: 0.14, at: a }); }); },
  hawk() { tone({ type: 'sawtooth', freq: 2100, to: 1150, gain: 0.05, dur: 1.1, attack: 0.05 }); noise({ type: 'bandpass', freq: 2000, q: 3, gain: 0.04, dur: 1 }); },
  heartbeat() { [0, 0.22, 1.0, 1.22].forEach((a, i) => thump(a, 52, i % 2 ? 0.25 : 0.4)); },
  breath() { [0, 1.2].forEach((a) => noise({ type: 'bandpass', freq: 600, q: 0.4, gain: 0.08, dur: 0.9, attack: 0.4, at: a })); },
  scrape() { noise({ type: 'bandpass', freq: 900, q: 1.2, gain: 0.16, dur: 1.2, attack: 0.2 }); },
  car() { const n = noise({ type: 'bandpass', freq: 300, q: 0.8, gain: 0.35, dur: 1.6, attack: 0.6, release: 0.8 }); n.f.frequency.linearRampToValueAtTime(900, ctx.currentTime + 0.8); n.f.frequency.linearRampToValueAtTime(250, ctx.currentTime + 1.6); },
  snap() { noise({ type: 'highpass', freq: 2500, gain: 0.5, dur: 0.05 }); thump(0.02, 120, 0.45); },
  creak() { tone({ type: 'triangle', freq: 180, to: 140, gain: 0.06, dur: 0.6 }); },
  crowd() { noise({ type: 'bandpass', freq: 500, q: 0.4, gain: 0.18, dur: 2.5, attack: 0.6, release: 1 }); },
  leafblower() { noise({ type: 'bandpass', freq: 1800, q: 0.6, gain: 0.2, dur: 2.5, attack: 0.5, release: 0.8 }); tone({ type: 'sawtooth', freq: 120, gain: 0.03, dur: 2.5, attack: 0.5 }); },
  drill() { for (let i = 0; i < 4; i += 1) tone({ type: 'square', freq: 95, gain: 0.05, dur: 0.25, at: i * 0.3 }); },
  wind() { noise({ type: 'lowpass', freq: 500, gain: 0.25, dur: 2.5, attack: 1, release: 1.2 }); },
  leaves() { for (let i = 0; i < 6; i += 1) noise({ type: 'highpass', freq: 3000, gain: 0.07, dur: 0.12, at: i * 0.11 }); },
  birds() { for (let i = 0; i < 3; i += 1) tone({ freq: 3200 + i * 300, to: 4200, gain: 0.04, dur: 0.12, at: i * 0.18 }); },
  crickets() { for (let i = 0; i < 6; i += 1) tone({ freq: 4400, gain: 0.03, dur: 0.05, at: i * 0.08 }); },
  boiler() { noise({ type: 'lowpass', freq: 120, gain: 0.3, dur: 2, attack: 0.6, release: 0.8 }); },
  pipes() { thump(0, 110, 0.3); thump(0.5, 95, 0.25); },
  // the five boroughs: steel over water, the ferry horn, the river, a locked lid
  bridge() { tone({ type: 'sine', freq: 62, gain: 0.09, dur: 2.6, attack: 0.8 }); tone({ type: 'sine', freq: 124, gain: 0.04, dur: 2.6, attack: 0.8 }); noise({ type: 'lowpass', freq: 420, gain: 0.22, dur: 2.4, attack: 0.9, release: 1 }); [0.4, 1.1, 1.8].forEach((a) => thump(a, 70, 0.18)); },
  ferry() { [98, 147].forEach((f) => tone({ type: 'sawtooth', freq: f, gain: 0.05, dur: 1.9, attack: 0.15 })); noise({ type: 'lowpass', freq: 240, gain: 0.2, dur: 2.6, attack: 0.8, release: 1 }); },
  water() { [0, 0.7, 1.4].forEach((a) => noise({ type: 'bandpass', freq: 520, q: 0.7, gain: 0.2, dur: 0.55, attack: 0.18, at: a })); },
  lid() { tone({ type: 'triangle', freq: 640, to: 520, gain: 0.1, dur: 0.3 }); noise({ type: 'highpass', freq: 3000, gain: 0.2, dur: 0.04 }); thump(0.02, 140, 0.3); },
};
/* ------------------------------------------------------------------ recorded sounds (assets/sfx) */
// the students' recordings stand in for the drawn sounds they match; the synthesised ones remain the fallback
const SAMPLE = { steps: 'boot', paw: 'paw', lid: 'lid', shutter: 'rattle', flood: 'water', water: 'water', wind: 'wind', car: 'engine', truck: 'engine', scrape: 'grit', grit: 'grit', drop: 'drop', squeak: 'pup', pup: 'pup' };
const buffers = {};
let loading = null;
function loadSamples() {
  if (loading || !ctx || typeof fetch !== 'function') return;
  loading = Promise.all([...new Set(Object.values(SAMPLE))].map((n) => fetch(`assets/sfx/${n}.wav`).then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => (b ? ctx.decodeAudioData(b) : null)).then((buf) => { if (buf) buffers[n] = buf; }).catch(() => {})));
}
function sample(name, gain = 0.8) {
  const b = buffers[name]; if (!b) return false;
  const src = ctx.createBufferSource(); src.buffer = b;
  const g = ctx.createGain(); g.gain.value = gain; src.connect(g).connect(sfx); src.start();
  return true;
}
export function play(id) {
  if (!ctx || muted || !id) return;
  loadSamples();
  try { if (SAMPLE[id] && sample(SAMPLE[id])) return; if (FX[id]) FX[id](); } catch { /* sound is never essential */ }
}

/* ------------------------------------------------------------------ ambient beds */
const BEDS = {
  street: () => [noise({ type: 'lowpass', freq: 260, gain: 0.25, loop: true, out: amb, attack: 1.2 })],
  rain: () => [noise({ type: 'bandpass', freq: 2200, q: 0.4, gain: 0.22, loop: true, out: amb, attack: 1.2 }), noise({ type: 'lowpass', freq: 300, gain: 0.15, loop: true, out: amb, attack: 1.2 })],
  storm: () => [noise({ type: 'bandpass', freq: 1800, q: 0.3, gain: 0.38, loop: true, out: amb, attack: 1 }), noise({ type: 'lowpass', freq: 120, gain: 0.3, loop: true, out: amb, attack: 1 })],
  tunnel: () => [noise({ type: 'lowpass', freq: 140, gain: 0.22, loop: true, out: amb, attack: 1.2 })],
  nest: () => [noise({ type: 'lowpass', freq: 180, gain: 0.12, loop: true, out: amb, attack: 1.5 })],
  basement: () => [noise({ type: 'lowpass', freq: 110, gain: 0.28, loop: true, out: amb, attack: 1.2 }), tone({ type: 'sine', freq: 58, gain: 0.04, dur: 600, attack: 1.5, out: amb })],
  park: () => [noise({ type: 'lowpass', freq: 600, gain: 0.12, loop: true, out: amb, attack: 1.5 })],
  platform: () => [noise({ type: 'lowpass', freq: 200, gain: 0.25, loop: true, out: amb, attack: 1.2 })],
  yard: () => [noise({ type: 'lowpass', freq: 400, gain: 0.08, loop: true, out: amb, attack: 1.5 })],
  snow: () => [noise({ type: 'lowpass', freq: 700, gain: 0.1, loop: true, out: amb, attack: 2 })],
  river: () => [noise({ type: 'lowpass', freq: 300, gain: 0.2, loop: true, out: amb, attack: 1.4 }), noise({ type: 'bandpass', freq: 650, q: 0.5, gain: 0.06, loop: true, out: amb, attack: 2 })],
  heat: () => [noise({ type: 'bandpass', freq: 4000, q: 2, gain: 0.04, loop: true, out: amb, attack: 2 }), noise({ type: 'lowpass', freq: 220, gain: 0.18, loop: true, out: amb, attack: 1.5 })],
};
let sprinkle = null;
export function ambient(kind) {
  if (!ctx || kind === currentKind) return;
  const old = current; currentKind = kind;
  if (old) for (const n of old) { try { (n.g ?? null)?.gain.setTargetAtTime(0, ctx.currentTime, 0.4); (n.src ?? n).stop?.(ctx.currentTime + 1.6); } catch { /* already stopped */ } }
  clearInterval(sprinkle); sprinkle = null;
  if (!kind || !BEDS[kind]) { current = null; return; }
  current = BEDS[kind]();
  // a few details on top of the bed, so a long card is not a flat hiss
  const details = { tunnel: 'drip', park: 'birds', yard: 'crickets', street: 'car', platform: 'train', basement: 'pipes', nest: 'squeak' }[kind];
  if (details) sprinkle = setInterval(() => { if (!muted && Math.random() < 0.35) play(details); }, 4200);
}
export function silence() { ambient(null); musicStop(); }

/* ------------------------------------------------------------------ a very quiet pad */
const MOODS = { home: [196, 247, 294, 370], tense: [185, 196, 277], calm: [220, 277, 330], end: [147, 220] };
export function music(mood) {
  if (!ctx) return;
  musicStop();
  const notes = MOODS[mood]; if (!notes) return;
  musicNodes = notes.map((f, i) => {
    const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.05 / notes.length, ctx.currentTime + 3 + i);
    o.connect(g).connect(mus); o.start(); return { o, g };
  });
}
export function musicStop() {
  if (!ctx || !musicNodes) return;
  for (const { o, g } of musicNodes) { g.gain.setTargetAtTime(0, ctx.currentTime, 0.6); o.stop(ctx.currentTime + 3); }
  musicNodes = null;
}

/** Which bed belongs to a card. */
export function bedFor(card) {
  if (!card) return null;
  if (card.ambient) return card.ambient;
  const w = card.weather;
  const scene = card.art?.scene;
  if (['nest'].includes(scene)) return 'nest';
  if (scene === 'basement') return 'basement';
  if (scene === 'tunnel') return w === 'storm' ? 'storm' : 'tunnel';
  if (w === 'storm') return 'storm';
  if (w === 'rain' || w === 'drizzle') return 'rain';
  if (w === 'snow' || w === 'snow-light') return 'snow';
  if (w === 'heat') return 'heat';
  if (scene === 'platform') return 'platform';
  if (['bridge', 'waterfront', 'ferry'].includes(scene) || card.type === 'map') return card.type === 'map' && !['bk', 'sg', 'wh', 'm59', 'eh', 'gp'].includes(card.hood) ? 'street' : 'river';
  if (scene === 'park' || scene === 'lawn' || scene === 'garden') return 'park';
  if (scene === 'slope') return 'yard';
  if (scene === 'yard') return 'yard';
  return 'street';
}
export const SOUND_IDS = Object.keys(FX);

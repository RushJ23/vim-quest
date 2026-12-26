/** Every sound is synthesised here, so there is nothing to download or license. */
let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let muted = false;

export function setMuted(m: boolean) { muted = m; }

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (muted || typeof AudioContext === 'undefined') return null;
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = 0.22;
    out.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return { ctx, out: out! };
}

function tone(freq: number, at: number, len: number, type: OscillatorType = 'sine', vol = 1, slide = 0) {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + at;
  const osc = a.ctx.createOscillator();
  const gain = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + len);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(a.out);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

function noise(at: number, len: number, freq: number, vol = 1) {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + at;
  const buf = a.ctx.createBuffer(1, a.ctx.sampleRate * len, a.ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const src = a.ctx.createBufferSource();
  src.buffer = buf;
  const filter = a.ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = a.ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(a.out);
  src.start(t);
}

// D minor pentatonic, so anything that overlaps still sounds friendly.
const SCALE = [293.7, 349.2, 392, 440, 523.3, 587.3, 698.5, 784, 880, 1046.5];
const note = (i: number) => SCALE[Math.min(i, SCALE.length - 1)];

export const sfx = {
  key: () => noise(0, 0.025, 2600 + Math.random() * 900, 0.35),
  step: () => tone(180 + Math.random() * 30, 0, 0.05, 'triangle', 0.35),
  leap: (cells: number) => { noise(0, 0.12, 700 + cells * 40, 0.5); tone(240, 0, 0.12, 'triangle', 0.4, 60 + cells * 12); },
  bump: () => { tone(110, 0, 0.12, 'square', 0.25, -50); noise(0, 0.08, 300, 0.6); },
  ember: (n: number) => { tone(note(n + 2), 0, 0.35, 'sine', 0.7); tone(note(n + 4), 0.06, 0.4, 'sine', 0.45); },
  page: () => [0, 2, 4, 7].forEach((n, i) => tone(note(n), i * 0.07, 0.4, 'triangle', 0.45)),
  no: () => tone(150, 0, 0.09, 'square', 0.18),
  hit: () => { noise(0, 0.18, 420, 1.2); tone(90, 0, 0.22, 'sawtooth', 0.35, -45); tone(note(5), 0.05, 0.2, 'sine', 0.4); },
  flood: () => { tone(70, 0, 0.5, 'sine', 0.7, -25); noise(0, 0.4, 220, 0.7); },
  win: (sparks: number) => { for (let i = 0; i <= sparks + 1; i++) tone(note(i * 2), i * 0.09, 0.6, 'triangle', 0.5); },
  spark: (i: number) => { tone(note(5 + i * 2), 0, 0.5, 'sine', 0.7); noise(0, 0.1, 5000, 0.25); },
  fail: () => [4, 2, 1, 0].forEach((n, i) => tone(note(n) / 2, i * 0.13, 0.35, 'triangle', 0.5)),
  menu: () => tone(note(3), 0, 0.06, 'sine', 0.3),
};

/*
  The sound of a riso print shop, synthesized live with the Web Audio API.
  No audio files: every sound is built from a little noise and a few oscillators.

  Off by default. It starts only after the visitor turns it on (a user gesture,
  which browsers require anyway) and the choice is remembered.

  The sonic logo is the brand in two notes: blue is the low note, pink the fifth
  above it, and where they overlap you hear the interval, the way the two inks
  overprint into violet.
*/

type Name = 'logo' | 'tick' | 'press' | 'paper' | 'drum' | 'stamp' | 'squish' | 'tap' | 'lift' | 'print' | 'passIn' | 'passOut';

const KEY = 'mm:sound';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let enabled = false;
// Browsers only allow audio after a real gesture. Until one happens, play() stays silent.
let gestured = false;
// Each voice is routed through this node, panned to where the pointer is.
let bus: AudioNode | null = null;
let pointerX = 0.5;
// Per-trigger variation so repeats never sound machine-made.
let vary = { cents: 0, gain: 1, freq: 1 };

if (typeof window !== 'undefined') {
  const mark = () => {
    gestured = true;
    void ctx?.resume();
  };
  window.addEventListener('pointerdown', mark, { capture: true, passive: true });
  window.addEventListener('keydown', mark, { capture: true });
  window.addEventListener('pointermove', (e) => (pointerX = e.clientX / Math.max(1, window.innerWidth)), { passive: true });
}
const listeners = new Set<(on: boolean) => void>();
const last: Partial<Record<Name, number>> = {};

try {
  enabled = localStorage.getItem(KEY) === 'on';
} catch {
  /* storage blocked: stay off */
}

function boot() {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  // A gentle limiter so stacked sounds never clip.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 6;
  master.connect(comp).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

export function soundOn() {
  return enabled;
}

export function onSound(fn: (on: boolean) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setSound(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* ignore */
  }
  if (on) {
    gestured = true;
    const c = boot();
    void c?.resume();
    play('logo');
  }
  listeners.forEach((l) => l(on));
}

/* Building blocks. */

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function burst(t: number, opts: { type: BiquadFilterType; f0: number; f1?: number; q?: number; peak: number; attack?: number; decay: number; rate?: number }) {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = opts.rate ?? 1;
  const f = c.createBiquadFilter();
  f.type = opts.type;
  f.Q.value = opts.q ?? 0.8;
  f.frequency.setValueAtTime(opts.f0 * vary.freq, t);
  if (opts.f1) f.frequency.exponentialRampToValueAtTime(opts.f1 * vary.freq, t + (opts.attack ?? 0.004) + opts.decay);
  const g = c.createGain();
  env(g, t, opts.peak * vary.gain, opts.attack ?? 0.004, opts.decay);
  src.connect(f).connect(g).connect(bus ?? master!);
  src.start(t, Math.random() * 0.5);
  src.stop(t + (opts.attack ?? 0.004) + opts.decay + 0.05);
}

function tone(t: number, opts: { type?: OscillatorType; f0: number; f1?: number; peak: number; attack?: number; decay: number; detune?: number }): OscillatorNode {
  const c = ctx!;
  const o = c.createOscillator();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(opts.f0, t);
  if (opts.f1) o.frequency.exponentialRampToValueAtTime(opts.f1, t + (opts.attack ?? 0.005) + opts.decay);
  o.detune.value = (opts.detune ?? 0) + vary.cents;
  const g = c.createGain();
  env(g, t, opts.peak * vary.gain, opts.attack ?? 0.005, opts.decay);
  o.connect(g).connect(bus ?? master!);
  o.start(t);
  o.stop(t + (opts.attack ?? 0.005) + opts.decay + 0.05);
  return o;
}

/* The sounds. Each one stands for something physical in the shop. */

const SOUNDS: Record<Name, (t: number) => void> = {
  // Two inks, two notes: blue (A3) then pink (E4), held together for a beat.
  logo: (t) => {
    tone(t, { type: 'triangle', f0: 220, peak: 0.16, attack: 0.01, decay: 1.1 });
    tone(t, { f0: 440, peak: 0.05, attack: 0.01, decay: 0.7 });
    // Pink starts 41 cents sharp, the loader's 2.40 mm, and slides into tune: it comes into register.
    const pink = tone(t + 0.11, { type: 'triangle', f0: 329.63, peak: 0.13, attack: 0.01, decay: 1.2, detune: 41 });
    pink.detune.setValueAtTime(41, t + 0.11);
    pink.detune.linearRampToValueAtTime(0, t + 0.95);
    tone(t + 0.11, { f0: 659.25, peak: 0.04, attack: 0.01, decay: 0.8 });
    burst(t, { type: 'lowpass', f0: 900, peak: 0.08, decay: 0.08 });
  },
  // A key on the press panel: a dry, tiny tick for hovering things you can click.
  tick: (t) => burst(t, { type: 'highpass', f0: 4200, peak: 0.028, attack: 0.001, decay: 0.016 }),
  // Pressing down.
  press: (t) => {
    burst(t, { type: 'bandpass', f0: 1800, q: 2, peak: 0.09, attack: 0.001, decay: 0.03 });
    tone(t, { f0: 180, f1: 120, peak: 0.06, decay: 0.05 });
  },
  // A sheet feeding through the rollers.
  paper: (t) => {
    burst(t, { type: 'bandpass', f0: 700, f1: 3800, q: 0.9, peak: 0.2, attack: 0.06, decay: 0.32, rate: 0.9 });
    burst(t + 0.05, { type: 'highpass', f0: 5000, peak: 0.05, attack: 0.04, decay: 0.2 });
  },
  // The drum turning over: a low thunk with a rattle on top.
  drum: (t) => {
    // Two knocks: the drum's clamp bar landing, then settling. Wood and steel, not a kick drum.
    tone(t, { f0: 210, f1: 120, peak: 0.22, attack: 0.002, decay: 0.07 });
    burst(t, { type: 'bandpass', f0: 1100, q: 4, peak: 0.16, attack: 0.001, decay: 0.05 });
    tone(t + 0.085, { f0: 180, f1: 110, peak: 0.1, attack: 0.002, decay: 0.06 });
    burst(t + 0.085, { type: 'bandpass', f0: 2400, q: 5, peak: 0.05, attack: 0.001, decay: 0.04 });
  },
  // A drum pass: ink rolling across the sheet. Rising on the way in, falling on the way out.
  passIn: (t) => {
    burst(t, { type: 'bandpass', f0: 220, f1: 1400, q: 1.6, peak: 0.16, attack: 0.12, decay: 0.42 });
    tone(t, { type: 'triangle', f0: 110, peak: 0.05, attack: 0.08, decay: 0.45 });
    burst(t + 0.08, { type: 'bandpass', f0: 330, f1: 2000, q: 1.6, peak: 0.12, attack: 0.12, decay: 0.4 });
    tone(t + 0.08, { type: 'triangle', f0: 164.8, peak: 0.04, attack: 0.08, decay: 0.42 });
  },
  passOut: (t) => {
    burst(t, { type: 'bandpass', f0: 1400, f1: 260, q: 1.6, peak: 0.13, attack: 0.04, decay: 0.5 });
    burst(t + 0.09, { type: 'bandpass', f0: 2000, f1: 380, q: 1.6, peak: 0.1, attack: 0.04, decay: 0.48 });
  },
  // A rubber stamp landing.
  stamp: (t) => {
    tone(t, { f0: 150, f1: 62, peak: 0.36, attack: 0.002, decay: 0.12 });
    burst(t, { type: 'lowpass', f0: 2200, f1: 400, peak: 0.22, attack: 0.001, decay: 0.07 });
  },
  // A drop of wet ink.
  squish: (t) => {
    tone(t, { type: 'sine', f0: 520, f1: 140, peak: 0.16, attack: 0.004, decay: 0.16 });
    burst(t, { type: 'lowpass', f0: 1600, f1: 250, q: 4, peak: 0.12, attack: 0.006, decay: 0.16 });
  },
  // A thermal printer head stepping the receipt forward.
  print: (t) => {
    burst(t, { type: 'bandpass', f0: 2900, q: 6, peak: 0.07, attack: 0.002, decay: 0.035 });
    tone(t, { type: 'square', f0: 1180, peak: 0.012, attack: 0.002, decay: 0.03 });
  },
  // A print picked up off the table.
  lift: (t) => burst(t, { type: 'bandpass', f0: 1600, f1: 3200, q: 1.2, peak: 0.08, attack: 0.02, decay: 0.12 }),
  // And put down again.
  tap: (t) => {
    burst(t, { type: 'lowpass', f0: 1800, f1: 500, peak: 0.12, attack: 0.002, decay: 0.08 });
    tone(t, { f0: 210, f1: 150, peak: 0.05, decay: 0.06 });
  },
};

// Some sounds would machine-gun if fired on every event; space them out.
const GAP: Partial<Record<Name, number>> = { print: 0.075, tick: 0.14, press: 0.04, lift: 0.08, tap: 0.08, squish: 0.06 };

export function play(name: Name) {
  if (!enabled || !gestured || !boot() || !master) return;
  const c = ctx!;
  if (c.state === 'suspended') void c.resume();
  const t = c.currentTime + 0.005;
  const gap = GAP[name] ?? 0;
  if (gap && last[name] !== undefined && t - last[name]! < gap) return;
  last[name] = t;
  // Pan to the pointer (gently), and nudge pitch, level and colour a little every time.
  const pan = c.createStereoPanner ? c.createStereoPanner() : null;
  if (pan) {
    pan.pan.value = name === 'logo' || name === 'passIn' || name === 'passOut' ? 0 : (pointerX - 0.5) * 1.1;
    pan.connect(master);
  }
  bus = pan;
  vary = name === 'logo' ? { cents: 0, gain: 1, freq: 1 } : { cents: (Math.random() - 0.5) * 70, gain: 0.8 + Math.random() * 0.4, freq: 0.94 + Math.random() * 0.12 };
  SOUNDS[name](t);
  bus = null;
  if (pan) window.setTimeout(() => pan.disconnect(), 2500);
}

/** Dice sounds made with the Web Audio API, so the app needs no audio files. */
const KEY = 'daggerheart-sheet:sound';
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

export const soundEnabled = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSoundEnabled = (on: boolean) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage unavailable */ } };

function audio(): AudioContext | null {
  if (!soundEnabled()) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function noiseBuffer(c: AudioContext) {
  if (!noise) {
    noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.25), c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** A short clack, like a die tapping a table. */
function clack(c: AudioContext, at: number, volume: number, freq: number) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 2.2;
  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(at, Math.random() * 0.1, 0.09);
}

/** A heavier thud for when the dice land on the table. */
function thud(c: AudioContext, at: number, volume: number) {
  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(170, at);
  osc.frequency.exponentialRampToValueAtTime(55, at + 0.13);
  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
  osc.connect(gain).connect(c.destination);
  osc.start(at); osc.stop(at + 0.18);
  clack(c, at, volume * 0.8, 1500);
}

/** Rattle and bounces, timed to the tumbling animation (about 0.95 s). */
export function playRoll(durationMs: number) {
  const c = audio(); if (!c) return;
  const scale = durationMs / 950, t0 = c.currentTime + 0.02;
  const rattle = [0.04, 0.09, 0.15, 0.22, 0.28, 0.4, 0.46, 0.52, 0.58, 0.63, 0.74, 0.79, 0.85];
  rattle.forEach((time, i) => clack(c, t0 + time * scale, 0.22 - i * 0.008, 1600 + Math.random() * 2800));
  thud(c, t0 + 0.33 * scale, 0.5);
  thud(c, t0 + 0.67 * scale, 0.38);
  thud(c, t0 + 0.93 * scale, 0.26);
}

function tone(c: AudioContext, at: number, freq: number, length: number, volume: number, type: OscillatorType = 'sine') {
  const osc = c.createOscillator();
  osc.type = type; osc.frequency.value = freq;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(c.destination);
  osc.start(at); osc.stop(at + length + 0.05);
}

/** A short sting for the result: bright for Hope, low for Fear, a rising run for a critical success. */
export function playOutcome(kind: 'hope' | 'fear' | 'crit') {
  const c = audio(); if (!c) return;
  const t = c.currentTime + 0.02;
  if (kind === 'hope') { tone(c, t, 660, 0.5, 0.16); tone(c, t + 0.09, 880, 0.6, 0.14); }
  else if (kind === 'fear') { tone(c, t, 98, 0.9, 0.22, 'triangle'); tone(c, t, 103.8, 0.9, 0.12, 'triangle'); }
  else [523, 659, 784, 1047].forEach((f, i) => { tone(c, t + i * 0.08, f, 0.7, 0.15); tone(c, t + i * 0.08, f * 2, 0.5, 0.05); });
}

/**
 * Dice sounds made with the Web Audio API (no audio files), modelled on how real dice behave:
 * dice rattle together in the hand, are thrown, make a few hard bounces that shrink and speed
 * up, then roll over their facets with clicks that get slower and softer until they rock to rest.
 * Each impact is a short noise click plus the ringing of the die and the surface (filtered
 * noise, so it sounds like an impact and not a musical note).
 */
const KEY = 'daggerheart-sheet:sound';
const MATERIAL_KEY = 'daggerheart-sheet:dice-material';

type Mode = [freq: number, q: number, gain: number];
type Material = { label: string; click: number; clickGain: number; modes: Mode[]; thump: number; scrape: number };
export const MATERIALS: Record<string, Material> = {
  resin: { label: 'Resin on wood', click: 3400, clickGain: 0.9, modes: [[950, 34, 1], [2100, 26, 0.8], [4300, 20, 0.5]], thump: 0.5, scrape: 1700 },
  metal: { label: 'Metal dice', click: 5200, clickGain: 0.7, modes: [[2300, 110, 0.9], [4400, 90, 0.8], [7000, 70, 0.6]], thump: 0.2, scrape: 3200 },
  felt: { label: 'Felt tray', click: 1900, clickGain: 0.6, modes: [[430, 22, 1], [920, 18, 0.7]], thump: 0.7, scrape: 900 },
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

export const soundEnabled = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSoundEnabled = (on: boolean) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage unavailable */ } };
export const getMaterial = (): string => { try { const m = localStorage.getItem(MATERIAL_KEY); return m && MATERIALS[m] ? m : 'resin'; } catch { return 'resin'; } };
export const setMaterial = (name: string) => { try { localStorage.setItem(MATERIAL_KEY, name); } catch { /* storage unavailable */ } };

function audio(): AudioContext | null {
  if (!soundEnabled()) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16; compressor.ratio.value = 5; compressor.attack.value = 0.001; compressor.release.value = 0.1;
    master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(compressor).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function noiseBuffer(c: AudioContext) {
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** A burst of noise lasting `length` seconds, starting at `at`, feeding `into`. */
function burst(c: AudioContext, at: number, length: number, vol: number, into: AudioNode) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0005, at + length);
  src.connect(g).connect(into);
  src.start(at, rand(0, 0.7), length + 0.01);
}

/** One impact: a sharp click plus the die and the table ringing. `vol` is the strength (0-1), `pitch` shifts the ring. */
function impact(c: AudioContext, m: Material, at: number, vol: number, pitch: number) {
  if (!master) return;
  const out = master;
  // the sharp contact click
  const band = c.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = m.click * pitch * rand(0.85, 1.15); band.Q.value = 0.9;
  band.connect(out);
  burst(c, at, 0.007, vol * m.clickGain * 1.4, band);
  // ringing of the die and the surface, excited by a 2 ms burst (filtered noise: no pure tones)
  m.modes.forEach(([freq, q, gain]) => {
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq * pitch * rand(0.93, 1.07); f.Q.value = q;
    const g = c.createGain(); g.gain.value = Math.sqrt(q) * 2.2 * gain;
    f.connect(g).connect(out);
    burst(c, at, 0.003, vol, f);
  });
  // the low knock of the table
  if (m.thump > 0.05 && vol > 0.12) {
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(rand(150, 230), at);
    o.frequency.exponentialRampToValueAtTime(70, at + 0.05);
    const g = c.createGain();
    g.gain.setValueAtTime(vol * m.thump, at);
    g.gain.exponentialRampToValueAtTime(0.0005, at + 0.06);
    o.connect(g).connect(out); o.start(at); o.stop(at + 0.08);
  }
}

/** Soft surface noise while the dice slide and roll. */
function rolling(c: AudioContext, m: Material, at: number, length: number, vol: number) {
  if (!master) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c); src.loop = true;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = m.scrape; bp.Q.value = 0.6;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + length * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(bp).connect(g).connect(master);
  src.start(at, rand(0, 0.5)); src.stop(at + length + 0.05);
}

/**
 * The whole roll, about 1.1 s. `dice` is how many dice to voice (1-6).
 * Timings follow the spin: shake in the hand, throw, bounce, roll, rock to rest.
 */
export function playRoll(durationMs: number, dice = 2) {
  const c = audio(); if (!c) return;
  const m = MATERIALS[getMaterial()];
  const k = durationMs / 1100, t0 = c.currentTime + 0.02;
  // dice knocking together in the hand
  for (let i = 0; i < 9; i++) impact(c, m, t0 + rand(0, 0.2) * k, rand(0.05, 0.13), rand(1.25, 1.5));
  rolling(c, m, t0 + 0.12 * k, 0.9 * k, 0.045);
  for (let d = 0; d < Math.min(dice, 6); d++) {
    const pitch = rand(0.9, 1.1);
    // 1. flight: hard bounces that shrink and come faster
    let when = (0.34 + d * 0.04 + rand(0, 0.03)) * k, gap = 0.2 * k, vol = rand(0.7, 0.9);
    for (let b = 0; b < 5 && gap > 0.03 * k; b++) {
      impact(c, m, t0 + when, vol, pitch);
      when += gap * rand(0.9, 1.1); gap *= 0.6; vol *= rand(0.45, 0.6);
    }
    // 2. rolling over the facets: clicks that get slower and softer
    let step = rand(0.022, 0.03) * k, v = rand(0.22, 0.3);
    for (let i = 0; i < 12 && when < 1.05 * k; i++) {
      impact(c, m, t0 + when, v * rand(0.6, 1.2), pitch * rand(0.95, 1.1));
      when += step; step *= rand(1.15, 1.32); v *= rand(0.78, 0.9);
    }
    // 3. the last rock as it settles
    impact(c, m, t0 + Math.min(when + 0.03 * k, 1.1 * k), rand(0.05, 0.1), pitch * 1.05);
  }
}

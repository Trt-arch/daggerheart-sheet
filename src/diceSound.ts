/**
 * Dice sounds made with the Web Audio API (no audio files). Each die is modelled as a few
 * bouncing impacts on a table: a sharp plastic "tick", the die's ringing resonances and a
 * dull thump from the wood, with bounces that shrink and speed up like a real roll.
 */
const KEY = 'daggerheart-sheet:sound';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

export const soundEnabled = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSoundEnabled = (on: boolean) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage unavailable */ } };

function audio(): AudioContext | null {
  if (!soundEnabled()) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14; compressor.ratio.value = 6; compressor.attack.value = 0.002; compressor.release.value = 0.12;
    master = ctx.createGain();
    master.gain.value = 0.9;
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

/** One die hitting the table. `pitch` shifts the plastic ring; `vol` is the impact strength (0-1). */
function impact(c: AudioContext, at: number, vol: number, pitch: number) {
  if (!master) return;
  // 1. the sharp transient: a few milliseconds of high-passed noise
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = rand(1800, 2600);
  const click = c.createGain();
  click.gain.setValueAtTime(vol * 0.9, at);
  click.gain.exponentialRampToValueAtTime(0.0005, at + 0.012);
  src.connect(hp).connect(click).connect(master);
  src.start(at, rand(0, 0.7), 0.02);
  // 2. the ringing body of a resin die: three quickly damped resonances
  [[2300, 0.5, 0.05], [3750, 0.32, 0.034], [5900, 0.18, 0.022]].forEach(([freq, amp, decay]) => {
    const osc = c.createOscillator(); osc.type = 'sine';
    osc.frequency.value = freq * pitch * rand(0.96, 1.04);
    const g = c.createGain();
    g.gain.setValueAtTime(vol * amp, at);
    g.gain.exponentialRampToValueAtTime(0.0005, at + decay * (0.6 + vol));
    osc.connect(g).connect(master!);
    osc.start(at); osc.stop(at + decay * 2 + 0.05);
  });
  // 3. the dull knock of the table underneath
  const thump = c.createOscillator(); thump.type = 'sine';
  thump.frequency.setValueAtTime(210 * rand(0.9, 1.1), at);
  thump.frequency.exponentialRampToValueAtTime(95, at + 0.06);
  const tg = c.createGain();
  tg.gain.setValueAtTime(vol * 0.55, at);
  tg.gain.exponentialRampToValueAtTime(0.0005, at + 0.075);
  thump.connect(tg).connect(master);
  thump.start(at); thump.stop(at + 0.1);
}

/** Dice sliding and tumbling between bounces: a soft, band-limited rumble. */
function scrape(c: AudioContext, at: number, length: number, vol: number) {
  if (!master) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c); src.loop = true;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rand(700, 1100); bp.Q.value = 0.7;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + length * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(bp).connect(g).connect(master);
  src.start(at, rand(0, 0.5)); src.stop(at + length + 0.05);
}

/**
 * Two dice shaken, thrown and settling, matched to the tumble animation (about 0.95 s).
 * `dice` is how many dice to voice (1-6); more dice add overlapping bounces.
 */
export function playRoll(durationMs: number, dice = 2) {
  const c = audio(); if (!c) return;
  const k = durationMs / 950, t0 = c.currentTime + 0.02;
  // dice rattling in the hand before the throw
  for (let i = 0; i < 12; i++) impact(c, t0 + rand(0, 0.24) * k, rand(0.05, 0.14), rand(1.05, 1.3));
  scrape(c, t0, 0.26 * k, 0.05);
  // each die: a first hard hit, then bounces that shrink and come faster (a bouncing-ball rhythm)
  for (let d = 0; d < Math.min(dice, 6); d++) {
    const pitch = rand(0.88, 1.12);
    let when = (0.31 + d * 0.035 + rand(0, 0.03)) * k, gap = 0.27 * k, vol = rand(0.55, 0.7);
    for (let bounce = 0; bounce < 5; bounce++) {
      impact(c, t0 + when, vol, pitch * (1 + bounce * 0.01));
      when += gap * rand(0.9, 1.08); gap *= 0.62; vol *= rand(0.5, 0.62);
      if (when > 0.97 * k) break;
    }
    // the final few edge-tumbles as the die comes to rest
    for (let i = 0; i < 3; i++) impact(c, t0 + (0.9 + i * 0.03 + d * 0.02 + rand(0, 0.02)) * k, rand(0.04, 0.09), pitch * 1.15);
  }
  scrape(c, t0 + 0.34 * k, 0.6 * k, 0.07);
}

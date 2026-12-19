import { useEffect, useRef } from 'react';

type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; seed: number };

/** Fire licking up from the bottom of the screen and the sides while Unstoppable. Additive particles, drawn at half size. */
export default function FireOverlay() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const SCALE = 0.5;
    let w = 0, h = 0, raf = 0, last = performance.now(), t = 0;
    const parts: P[] = [];
    const resize = () => { w = Math.ceil(window.innerWidth * SCALE); h = Math.ceil(window.innerHeight * SCALE); canvas.width = w; canvas.height = h; };
    resize(); window.addEventListener('resize', resize);
    const spawn = (edge: 'b' | 'l' | 'r') => {
      const big = edge === 'b' ? h * (0.16 + Math.random() * 0.24) : h * 0.16;
      const max = 0.7 + Math.random() * 0.9;
      const x = edge === 'b' ? Math.random() * w : edge === 'l' ? Math.random() * 14 : w - Math.random() * 14;
      const y = edge === 'b' ? h + 6 : h * (0.45 + Math.random() * 0.6);
      parts.push({ x, y, vx: edge === 'l' ? 12 + Math.random() * 12 : edge === 'r' ? -12 - Math.random() * 12 : (Math.random() - 0.5) * 14, vy: -(big / max) * (0.75 + Math.random() * 0.5), life: 0, max, r: 7 + Math.random() * 14, seed: Math.random() * 1000 });
    };
    const colour = (k: number) => { // k: 0 young .. 1 old
      if (k < 0.18) return `rgba(255,${Math.round(250 - k * 200)},${Math.round(190 - k * 700)},`;
      if (k < 0.55) return `rgba(255,${Math.round(214 - (k - 0.18) * 330)},${Math.round(40 - (k - 0.18) * 90)},`;
      return `rgba(${Math.round(240 - (k - 0.55) * 300)},${Math.round(60 - (k - 0.55) * 100)},10,`;
    };
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const rate = (w / 6 + h / 20) * dt * 6;
      for (let i = 0; i < rate; i++) spawn('b');
      for (let i = 0; i < rate * 0.12; i++) spawn(Math.random() < 0.5 ? 'l' : 'r');
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      // a low, flickering ember bed behind the flames
      const flick = 0.82 + Math.sin(t * 9) * 0.06 + Math.sin(t * 23.7) * 0.05;
      const bed = ctx.createLinearGradient(0, h, 0, h * 0.78);
      bed.addColorStop(0, `rgba(255,120,20,${0.3 * flick})`); bed.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = bed; ctx.fillRect(0, h * 0.78, w, h * 0.22);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life += dt;
        if (p.life >= p.max) { parts.splice(i, 1); continue; }
        const k = p.life / p.max;
        // turbulence: sideways wobble that grows as the flame rises, drift toward the middle as it cools
        p.vx += (Math.sin(t * 5 + p.seed) * 38 + Math.sin(t * 11.3 + p.seed * 1.7) * 18) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 1 - 0.35 * dt;
        const rad = p.r * (1 - k * 0.78);
        const a = (k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9) * (k > 0.55 ? 0.18 : 0.34);
        const c = colour(k);
        // stretched upward so the blobs read as tongues of flame rather than dots
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(0.8, 1.9);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
        g.addColorStop(0, c + a + ')'); g.addColorStop(1, c + '0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rad, 0, 6.2832); ctx.fill(); ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    if (reduced) { for (let i = 0; i < 260; i++) spawn('b'); for (const p of parts) { p.life = p.max * Math.random() * 0.8; p.y -= (p.life / p.max) * h * 0.3; } frame(performance.now()); cancelAnimationFrame(raf); }
    else raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);
  return <div className="unstoppable-fire" aria-hidden="true"><canvas ref={ref} /></div>;
}

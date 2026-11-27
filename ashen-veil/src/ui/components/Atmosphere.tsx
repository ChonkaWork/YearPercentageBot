import { useEffect, useRef } from 'react';
import type { BackdropId } from '../../content/artIds';
import { BACKDROPS } from '../art';

export function Backdrop({ id, dim }: { id: BackdropId; dim?: boolean }) {
  const C = BACKDROPS[id];
  return (
    <div className={`backdrop ${dim ? 'backdrop--dim' : ''}`} aria-hidden>
      <C />
      <div className="backdrop__vignette" />
    </div>
  );
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  hue: number;
}

/** Lightweight canvas ember/ash particles. Pauses when disabled or hidden. */
export function Particles({ enabled, density = 1, tint = 'ember' }: { enabled: boolean; density?: number; tint?: 'ember' | 'veil' | 'ash' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !enabled) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const hueBase = tint === 'veil' ? 172 : tint === 'ash' ? 30 : 28;
    const count = Math.round(Math.min(70, (w * h) / 22000) * density);
    const spawn = (initial: boolean): Mote => {
      const max = 6 + Math.random() * 8;
      return {
        x: Math.random() * w,
        y: initial ? Math.random() * h : h + 10,
        vx: (Math.random() - 0.5) * 12,
        vy: -(10 + Math.random() * 28),
        r: 0.6 + Math.random() * 1.8,
        life: initial ? Math.random() * max : 0,
        max,
        hue: tint === 'ash' && Math.random() < 0.6 ? -1 : hueBase + (Math.random() - 0.5) * 22,
      };
    };
    const motes: Mote[] = Array.from({ length: count }, () => spawn(true));
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.life += dt;
        m.x += (m.vx + Math.sin(now / 1300 + i) * 6) * dt;
        m.y += m.vy * dt;
        if (m.life > m.max || m.y < -10) {
          motes[i] = spawn(false);
          continue;
        }
        const t = m.life / m.max;
        const alpha = Math.sin(Math.PI * t) * 0.75;
        ctx.beginPath();
        if (m.hue < 0) ctx.fillStyle = `rgba(200, 192, 184, ${alpha * 0.5})`;
        else ctx.fillStyle = `hsla(${m.hue}, 90%, ${tint === 'veil' ? 62 : 58}%, ${alpha})`;
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        if (m.r > 1.6 && m.hue >= 0) {
          ctx.fillStyle = `hsla(${m.hue}, 90%, 60%, ${alpha * 0.18})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [enabled, density, tint]);
  if (!enabled) return null;
  return <canvas ref={ref} className="particles" aria-hidden />;
}

import { useEffect, useRef } from 'react';

export type ConfettiStyle = 'cannons' | 'burst';

const PALETTES: Record<string, string[]> = {
  lime: ['#a3e635', '#bef264', '#60a5fa', '#fbbf24', '#f472b6', '#ffffff'],
  gold: ['#fbbf24', '#fde68a', '#f59e0b', '#a3e635', '#ffffff'],
};

type Piece = {
  x: number; y: number; vx: number; vy: number;
  w: number; h: number; rot: number; vr: number;
  tilt: number; vt: number; color: string; round: boolean;
};

/**
 * Canvas confetti. 'cannons' fires from both bottom corners, 'burst' explodes
 * from the upper middle. Draws for ~3.2 s, then calls onDone.
 */
export function Confetti({
  style = 'burst', palette = 'lime', onDone,
}: { style?: ConfettiStyle; palette?: 'lime' | 'gold'; onDone?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    const colors = PALETTES[palette];
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const make = (x: number, y: number, angle: number, speed: number): Piece => ({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: rand(6, 11), h: rand(4, 7),
      rot: rand(0, Math.PI * 2), vr: rand(-0.25, 0.25),
      tilt: rand(0, Math.PI * 2), vt: rand(0.05, 0.15),
      color: colors[Math.floor(Math.random() * colors.length)],
      round: Math.random() < 0.25,
    });

    const pieces: Piece[] = [];
    if (style === 'cannons') {
      for (let i = 0; i < 90; i++) {
        pieces.push(make(0, H, rand(-Math.PI * 0.42, -Math.PI * 0.22), rand(13, 24)));
        pieces.push(make(W, H, rand(-Math.PI * 0.78, -Math.PI * 0.58), rand(13, 24)));
      }
    } else {
      for (let i = 0; i < 170; i++) {
        pieces.push(make(W / 2, H * 0.32, rand(0, Math.PI * 2), rand(4, 15)));
      }
    }

    const DURATION = 3200;
    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const t = now - start;
      ctx.clearRect(0, 0, W, H);
      const fade = t > DURATION - 900 ? Math.max(0, (DURATION - t) / 900) : 1;
      for (const p of pieces) {
        p.vy += 0.38;          // gravity
        p.vx *= 0.985;         // air drag
        p.vy *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.tilt += p.vt;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.h / 2 + 1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // flutter: squash the height with the tilt to fake a 3D flip
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.tilt)));
        }
        ctx.restore();
      }
      if (t < DURATION) raf = requestAnimationFrame(frame);
      else onDone?.();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // fire once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={ref} className="fixed inset-0 w-full h-full pointer-events-none z-[70]" aria-hidden="true" />;
}

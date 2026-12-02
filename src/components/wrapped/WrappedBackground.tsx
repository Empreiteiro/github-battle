import { useEffect, useRef } from 'react';

/** [accent A, accent B, base] — every slide picks one. */
export type Palette = [string, string, string];

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

interface Blob {
  colorIdx: 0 | 1;
  x: number; y: number; r: number;
  sx: number; sy: number; phase: number;
}

const BLOBS: Blob[] = [
  { colorIdx: 0, x: 0.2, y: 0.25, r: 0.75, sx: 0.00021, sy: 0.00017, phase: 0 },
  { colorIdx: 1, x: 0.85, y: 0.75, r: 0.8, sx: 0.00015, sy: 0.00023, phase: 2 },
  { colorIdx: 0, x: 0.7, y: 0.1, r: 0.5, sx: 0.00026, sy: 0.00012, phase: 4 },
  { colorIdx: 1, x: 0.15, y: 0.9, r: 0.55, sx: 0.00018, sy: 0.00028, phase: 1 },
];

/**
 * Slow-moving aurora of two accent colours over a base colour. Colours ease
 * toward the target palette, so a palette change reads as a smooth cross-fade.
 * Drawn at reduced resolution: it is all blur, so nobody can tell, and it
 * keeps the GPU cool on phones.
 */
export default function WrappedBackground({ palette, energy = 1 }: { palette: Palette; energy?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const target = useRef(palette.map(hexToRgb));
  const energyRef = useRef(energy);

  useEffect(() => {
    target.current = palette.map(hexToRgb);
  }, [palette]);

  useEffect(() => {
    energyRef.current = energy;
  }, [energy]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const current = target.current.map(c => [...c] as [number, number, number]);
    let raf = 0;
    let last = performance.now();
    let t = Math.random() * 10_000;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const scale = 0.5;
      canvas.width = Math.max(1, Math.floor(canvas.clientWidth * scale));
      canvas.height = Math.max(1, Math.floor(canvas.clientHeight * scale));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const frame = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      t += reduced ? 0 : dt * (0.6 + energyRef.current * 0.6);

      // Ease colours toward the target.
      const k = 1 - Math.pow(0.0025, dt / 1000);
      for (let i = 0; i < 3; i++) {
        for (let c = 0; c < 3; c++) {
          current[i][c] += (target.current[i][c] - current[i][c]) * k;
        }
      }

      const w = canvas.width;
      const h = canvas.height;
      const m = Math.max(w, h);
      const [base, a, b] = [current[2], current[0], current[1]];
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgb(${base[0] | 0},${base[1] | 0},${base[2] | 0})`;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'screen';
      for (const blob of BLOBS) {
        const col = blob.colorIdx === 0 ? a : b;
        const x = (blob.x + Math.sin(t * blob.sx + blob.phase) * 0.22) * w;
        const y = (blob.y + Math.cos(t * blob.sy + blob.phase) * 0.18) * h;
        const r = blob.r * m * (0.9 + Math.sin(t * 0.0004 + blob.phase) * 0.1);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const rgb = `${col[0] | 0},${col[1] | 0},${col[2] | 0}`;
        g.addColorStop(0, `rgba(${rgb},0.62)`);
        g.addColorStop(0.45, `rgba(${rgb},0.2)`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      // Vignette keeps text readable at the edges.
      ctx.globalCompositeOperation = 'source-over';
      const v = ctx.createRadialGradient(w / 2, h / 2, m * 0.2, w / 2, h / 2, m * 0.8);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, w, h);

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="wr-bg-canvas" aria-hidden="true" />;
}

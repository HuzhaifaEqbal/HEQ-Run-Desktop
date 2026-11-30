import React, { useEffect, useRef } from 'react';
import { drawPersona, type PersonaState } from './personasEngine';

// One persona, drawn by the personas engine and animated at 30 fps. `level` (0..1, a ref so it can change every
// frame without re-rendering) moves its voice while it speaks. Still mode draws a single frame.
export function PersonaArt({
  id,
  size,
  state = 'idle',
  level,
  still = false,
}: {
  id: string;
  size: number;
  state?: PersonaState;
  level?: React.MutableRefObject<number>;
  still?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    const draw = (frame: number) => {
      ctx.clearRect(0, 0, c.width, c.height);
      drawPersona(ctx, id, state, frame, level?.current ?? 0, theme);
    };
    if (still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      draw(Math.floor(((now - start) / 1000) * 30));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [id, state, still]);
  const px = Math.round(size * Math.min(window.devicePixelRatio || 1, 2));
  return <canvas ref={canvas} width={px} height={px} style={{ width: size, height: size, display: 'block' }} aria-hidden="true" />;
}

import React, { useEffect, useRef } from 'react';
import { CreditState, PlanTier, renderCredit, renderPlanBadge } from './brand/creditEngine';

const FRAMES = 30;
const FPS = 15;

type Draw = (ctx: CanvasRenderingContext2D, pixels: number, timeSec: number) => void;

// These drawings are too heavy to repaint live, so each frame is drawn once,
// kept, and then replayed back and forth as a loop.
const frameCache = new Map<string, (HTMLCanvasElement | undefined)[]>();

const useFrames = (cacheKey: string, size: number, draw: Draw, forwardLoop = false) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pixels = Math.round(size * Math.min(window.devicePixelRatio || 1, 2));
    canvas.width = pixels;
    canvas.height = pixels;

    const key = `${cacheKey}:${pixels}`;
    const frames = frameCache.get(key) || new Array(FRAMES);
    frameCache.set(key, frames);

    const frameAt = (index: number) => {
      if (!frames[index]) {
        const buffer = document.createElement('canvas');
        buffer.width = pixels;
        buffer.height = pixels;
        draw(buffer.getContext('2d') as CanvasRenderingContext2D, pixels, index / FPS);
        frames[index] = buffer;
      }
      return frames[index] as HTMLCanvasElement;
    };

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let frame = 0;
    let shown = -1;
    let running = true;

    const tick = (now: number) => {
      if (!running) return;
      const step = Math.floor(((now - start) / 1000) * FPS) % (forwardLoop ? FRAMES : FRAMES * 2 - 2);
      const index = step < FRAMES ? step : FRAMES * 2 - 2 - step;
      if (index !== shown) {
        shown = index;
        ctx.clearRect(0, 0, pixels, pixels);
        ctx.drawImage(frameAt(index), 0, 0);
      }
      if (!reduced) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
    };
  }, [cacheKey, size]);

  return canvasRef;
};

export const CreditSymbol: React.FC<{ state?: CreditState; size?: number }> = ({ state = 'idle', size = 32 }) => {
  const ref = useFrames(`credit:${state}`, size, (ctx, pixels, timeSec) => renderCredit(ctx, pixels, timeSec, state));
  return <canvas ref={ref} aria-hidden="true" style={{ width: size, height: size }} />;
};

export const PlanBadge: React.FC<{ tier: PlanTier; size?: number }> = ({ tier, size = 96 }) => {
  const ref = useFrames(`plan:${tier}`, size, (ctx, pixels, timeSec) => renderPlanBadge(ctx, pixels, timeSec, tier));
  return <canvas ref={ref} aria-hidden="true" style={{ width: size, height: size }} />;
};

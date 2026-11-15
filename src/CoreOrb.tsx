import React, { useEffect, useRef } from 'react';
import { CoreMode, createCore } from './brand/coreEngine';

interface CoreOrbProps {
  mode?: CoreMode;
  size?: number;
  // Eyes follow the pointer; worth it only on large orbs.
  followPointer?: boolean;
  // Closes the eyes, for when the user types a password.
  eyesClosed?: boolean;
  // Steers the eyes directly, from -1 to 1, instead of following the pointer.
  look?: number;
  className?: string;
}

export const CoreOrb: React.FC<CoreOrbProps> = ({ mode = 'idle', size = 40, followPointer = false, eyesClosed = false, look, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const coreRef = useRef(createCore());

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    coreRef.current.state.mode = reduced ? 'static' : mode;
  }, [mode]);

  useEffect(() => {
    coreRef.current.state.eyesClosed = eyesClosed;
    if (look !== undefined) {
      coreRef.current.state.mouseX = look;
      coreRef.current.state.mouseY = 0.5;
    }
  }, [eyesClosed, look]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const core = coreRef.current;
    const pixels = Math.round(size * Math.min(window.devicePixelRatio || 1, 2) * 1.4);
    canvas.width = pixels;
    canvas.height = pixels;

    let frame = 0;
    let running = true;
    const start = performance.now();

    const draw = (now: number) => {
      if (!running) return;
      const timeSec = (now - start) / 1000;
      core.updateBlink(timeSec);
      core.render(ctx, pixels, pixels, timeSec);
      if (core.state.mode !== 'static') frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    const onPointer = (event: MouseEvent) => {
      const box = canvas.getBoundingClientRect();
      const clamp = (value: number) => Math.max(-1, Math.min(1, value));
      core.state.mouseX = clamp((event.clientX - box.left - box.width / 2) / 420);
      core.state.mouseY = clamp((event.clientY - box.top - box.height / 2) / 320);
    };
    if (followPointer) window.addEventListener('mousemove', onPointer);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('mousemove', onPointer);
    };
  }, [size, followPointer]);

  return <canvas ref={canvasRef} aria-hidden="true" style={{ width: size, height: size }} className={className} />;
};

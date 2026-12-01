import React, { useEffect, useRef, useState } from 'react';
import { CoreOrb } from '../CoreOrb';
import { QUICK_STARTS } from '../QuickStarts';
import { drawWelcomeScene, getHajeenAnchor } from './welcomeEngine';
import './welcome.css';

// The welcome screen's starters as one showcase straight on the background: a scene of Hajeen at work
// (drawn by the welcome engine, with the real Hajeen orb on its path), its title and line typed out like a
// terminal, moving on to the next starter by itself after each loop. Clicking it starts that task.

const LOOP = 240; // frames per scene loop (8 s at 30 fps)
const FPS = 30;
const ACCENT: Record<string, string> = { drop: '#F472B6', web: '#A78BFA', video: '#FBBF24', terminal: '#34D399', code: '#22D3EE' };

// The "drop a video" scene: a clip falls into a tray, light rays rise from it, and it comes out as Light Motion.
const DropArt = () => (
  <span className="wl-drop-art" aria-hidden="true">
    <span className="wl-drop-tray" />
    <span className="wl-drop-clip">
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="M10 8.5l5 3.5-5 3.5z" />
      </svg>
    </span>
    <span className="wl-drop-ray r1" />
    <span className="wl-drop-ray r2" />
    <span className="wl-drop-ray r3" />
    <span className="wl-drop-spark s1" />
    <span className="wl-drop-spark s2" />
    <span className="wl-drop-spark s3" />
  </span>
);
const ORB = 150; // the engine's scale 1 is a 150 px orb in its 1600x1200 space

const paletteFor = (kind: string) =>
  document.documentElement.dataset.theme === 'light'
    ? { ink: '#18181B', soft: 'rgba(0,0,0,0.06)', line: 'rgba(0,0,0,0.16)', accent: ACCENT[kind], ok: '#059669', bad: '#DC2626' }
    : { ink: '#F4F4F5', soft: 'rgba(255,255,255,0.10)', line: 'rgba(255,255,255,0.22)', accent: ACCENT[kind], ok: '#34D399', bad: '#F87171' };

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Text that types itself, one character at a time, with a caret while it types.
const Typed: React.FC<{ text: string; delay?: number; speed?: number; className?: string }> = ({ text, delay = 0, speed = 28, className }) => {
  const [n, setN] = useState(reducedMotion() ? text.length : 0);
  useEffect(() => {
    if (reducedMotion()) return setN(text.length);
    setN(0);
    let i = 0;
    let timer = 0;
    const start = window.setTimeout(function step() {
      i += 1;
      setN(i);
      if (i < text.length) timer = window.setTimeout(step, speed);
    }, delay);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(timer);
    };
  }, [text, delay, speed]);
  return (
    <span className={className}>
      {text.slice(0, n)}
      <span className={`wl-caret ${n >= text.length ? 'done' : n === 0 ? 'idle' : ''}`} aria-hidden="true" />
    </span>
  );
};

export function WelcomeShowcase({ onPick, onDropVideo, dragging = false }: { onPick: (prompt: string) => void; onDropVideo: () => void; dragging?: boolean }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const card = QUICK_STARTS[index];
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Draw the scene and move the orb, frame by frame; after one full loop, the next starter.
  useEffect(() => {
    frame.current = 0;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const draw = () => {
      const c = canvas.current;
      const ctx = c?.getContext('2d');
      if (!c || !ctx) return;
      const rect = c.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      if (card.kind === 'drop') return; // drawn by DropArt, not the engine
      drawWelcomeScene(ctx, card.kind, frame.current, paletteFor(card.kind));
      const a = getHajeenAnchor(card.kind, frame.current);
      if (orb.current) {
        const s = rect.width / 1600;
        orb.current.style.transform = `translate(${a.x * s}px, ${a.y * s}px) translate(-50%, -50%) scale(${(a.scale * ORB * s) / 120})`;
      }
    };
    const tick = (now: number) => {
      acc += Math.min(100, now - last);
      last = now;
      if (!pausedRef.current && !reducedMotion()) {
        while (acc >= 1000 / FPS) {
          frame.current += 1;
          acc -= 1000 / FPS;
        }
        if (frame.current >= LOOP) {
          setIndex((i) => (i + 1) % QUICK_STARTS.length);
          return;
        }
      } else acc = 0;
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [card.kind]);

  return (
    <section
      className="wl-show"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="عرض متتابع"
      aria-label="ابدأ بمهمة سريعة"
    >
      <button
        type="button"
        className={`wl-slide ${card.kind === 'drop' ? 'is-drop' : ''} ${dragging ? 'is-dragging' : ''}`}
        onClick={() => (card.kind === 'drop' ? onDropVideo() : onPick(card.prompt))}
        style={{ ['--wl-accent' as string]: ACCENT[card.kind] }}
      >
        <span className="wl-text" key={card.kind}>
          <span className="wl-kicker" dir="ltr">
            <span className="wl-dot" />
            {`> hajeen ${card.kind}`}
          </span>
          <Typed className="wl-title" text={card.title} speed={45} />
          <Typed className="wl-desc" text={card.desc} delay={card.title.length * 45 + 250} speed={24} />
          <span className="wl-go">{card.kind === 'drop' ? 'اختار فيديو أو صوت' : 'ابدأ هذه المهمة'}</span>
        </span>
        <span className="wl-art" ref={box}>
          <canvas ref={canvas} className="wl-canvas" aria-hidden="true" style={card.kind === 'drop' ? { display: 'none' } : undefined} />
          {card.kind === 'drop' ? (
            <DropArt />
          ) : (
            <span className="wl-orb" ref={orb} aria-hidden="true">
              <CoreOrb mode="idle" size={120} />
            </span>
          )}
        </span>
      </button>
      <div className="wl-dots" role="tablist" aria-label="المهام السريعة">
        {QUICK_STARTS.map((q, i) => (
          <button
            key={q.kind}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={q.title}
            className={`wl-dotbtn ${i === index ? 'on' : ''}`}
            style={{ ['--wl-accent' as string]: ACCENT[q.kind] }}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
    </section>
  );
}

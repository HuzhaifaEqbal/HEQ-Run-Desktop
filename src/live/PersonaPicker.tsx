import React, { useEffect, useRef, useState } from 'react';
import { PersonaArt } from './PersonaArt';
import { PERSONAS } from './personas';
import './live.css';

// Choosing Hajeen's persona for live calls: one horizontal row, the chosen one large in the middle and its
// neighbours smaller on each side. Moving right or left brings the next persona to the middle and plays its voice.
// Free plans can choose the four free personas; the rest show a lock (the server also refuses them).

const wrap = (i: number) => (i + PERSONAS.length) % PERSONAS.length;

export function PersonaPicker({ current, paid, onPick, onClose }: { current: string; paid: boolean; onPick: (id: string) => void; onClose: () => void }) {
  const [index, setIndex] = useState(() => Math.max(0, PERSONAS.findIndex((p) => p.id === current)));
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  // How loud the sample is right now (0..1), so the persona's mouth and glow move with its own voice.
  const sampleLevel = useRef(0);
  const meter = useRef<{ ctx: AudioContext; analyser: AnalyserNode; raf: number } | null>(null);
  const p = PERSONAS[index];
  const locked = !paid && !p.free;

  const stop = () => {
    audio.current?.pause();
    audio.current = null;
    sampleLevel.current = 0;
    setPlaying(null);
  };

  const measure = (a: HTMLAudioElement) => {
    try {
      if (!meter.current) {
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        analyser.connect(ctx.destination);
        meter.current = { ctx, analyser, raf: 0 };
      }
      const m = meter.current;
      void m.ctx.resume();
      m.ctx.createMediaElementSource(a).connect(m.analyser);
      const buf = new Float32Array(m.analyser.fftSize);
      cancelAnimationFrame(m.raf);
      const tick = () => {
        m.analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        sampleLevel.current = Math.min(1, Math.sqrt(sum / buf.length) * 4);
        m.raf = requestAnimationFrame(tick);
      };
      m.raf = requestAnimationFrame(tick);
    } catch {
      // No meter: the persona still speaks, just without following the volume.
    }
  };

  const play = (id: string) => {
    stop();
    const a = new Audio(`./voices/${id}.m4a`);
    audio.current = a;
    measure(a);
    a.onended = () => audio.current === a && stop();
    a.onerror = () => audio.current === a && stop();
    setPlaying(id);
    void a.play().catch(() => stop());
  };

  // Moving to another persona plays its voice, so the user hears each one as they go.
  const go = (to: number) => {
    const i = wrap(to);
    setIndex(i);
    play(PERSONAS[i].id);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      // Right to left: the left arrow moves forward, the right arrow back.
      else if (e.key === 'ArrowLeft') go(index + 1);
      else if (e.key === 'ArrowRight') go(index - 1);
      else if (e.key === 'Enter' && !locked) onPick(p.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, locked]);

  useEffect(
    () => () => {
      audio.current?.pause();
      if (meter.current) {
        cancelAnimationFrame(meter.current.raf);
        void meter.current.ctx.close().catch(() => {});
      }
    },
    []
  );

  // Two neighbours on each side of the middle one.
  const row = [-2, -1, 0, 1, 2].map((offset) => ({ offset, persona: PERSONAS[wrap(index + offset)] }));

  return (
    <div className="pp-backdrop" onClick={onClose}>
      <div className="pp-panel pp-carousel" dir="rtl" role="dialog" aria-modal="true" aria-label="شخصية هجين" onClick={(e) => e.stopPropagation()}>
        <div className="pp-head">
          <div>
            <h3>شخصية هجين في المكالمة</h3>
            <p>{paid ? 'كل الشخصيات متاحة لخطتك.' : 'الخطة المجانية فيها أربع شخصيات، والباقي للخطط المدفوعة.'}</p>
          </div>
          <button type="button" className="pp-x" onClick={onClose} aria-label="إغلاق">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        <div className="pp-stage">
          <button type="button" className="pp-arrow" onClick={() => go(index - 1)} aria-label="الشخصية السابقة">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
          </button>
          <div className="pp-row">
            {row.map(({ offset, persona }) => {
              const size = offset === 0 ? 190 : Math.abs(offset) === 1 ? 104 : 64;
              const isPlaying = playing === persona.id;
              return (
                <button
                  key={`${offset}-${persona.id}`}
                  type="button"
                  className={`pp-slot pp-slot-${Math.abs(offset)} ${!paid && !persona.free ? 'locked' : ''}`}
                  onClick={() => (offset === 0 ? play(persona.id) : go(index + offset))}
                  aria-label={offset === 0 ? `اسمع صوت ${persona.nameAr}` : persona.nameAr}
                  tabIndex={offset === 0 ? 0 : -1}
                >
                  <PersonaArt id={persona.id} size={size} state={isPlaying ? 'speaking' : 'idle'} level={isPlaying ? sampleLevel : undefined} still={offset !== 0 && !isPlaying} />
                  {offset !== 0 && <span className="pp-slot-name">{persona.nameAr}</span>}
                </button>
              );
            })}
          </div>
          <button type="button" className="pp-arrow" onClick={() => go(index + 1)} aria-label="الشخصية التالية">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
        </div>

        <div className="pp-info" aria-live="polite">
          <div className="pp-title">
            <span className="pp-big-name">{p.nameAr}</span>
            {p.free ? <span className="pp-free">مجانية</span> : !paid ? <span className="pp-lock">مدفوعة</span> : null}
            {p.id === current && <span className="pp-current">الحالية</span>}
          </div>
          <p className="pp-big-trait">{p.traitAr}</p>
          <div className="pp-actions">
            <button type="button" className="pp-listen" onClick={() => (playing === p.id ? stop() : play(p.id))}>
              {playing === p.id ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
              )}
              {playing === p.id ? 'إيقاف' : 'اسمع صوته'}
            </button>
            <button type="button" className="pp-choose" disabled={locked} onClick={() => onPick(p.id)}>
              {locked ? 'للخطط المدفوعة' : p.id === current ? 'متابعة بها' : 'اختر هذه الشخصية'}
            </button>
          </div>
          <span className="pp-count">
            {index + 1} من {PERSONAS.length}
          </span>
        </div>
      </div>
    </div>
  );
}

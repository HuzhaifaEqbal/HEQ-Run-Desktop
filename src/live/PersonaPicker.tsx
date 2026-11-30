import React, { useEffect, useRef, useState } from 'react';
import { PersonaArt } from './PersonaArt';
import { PERSONAS } from './personas';
import './live.css';

// Choosing Hajeen's persona for live calls: each tile has the character and a sample of its voice.
// Free plans pick from the four free personas; the rest show a lock (the server also refuses them).

export function PersonaPicker({ current, paid, onPick, onClose }: { current: string; paid: boolean; onPick: (id: string) => void; onClose: () => void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  // How loud the sample is right now (0..1), so the persona's mouth and glow move with its own voice.
  const sampleLevel = useRef(0);
  const meter = useRef<{ ctx: AudioContext; analyser: AnalyserNode; raf: number } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      audio.current?.pause();
      if (meter.current) {
        cancelAnimationFrame(meter.current.raf);
        void meter.current.ctx.close().catch(() => {});
      }
    };
  }, []);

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

  const sample = (id: string) => {
    audio.current?.pause();
    sampleLevel.current = 0;
    if (playing === id) return setPlaying(null);
    const a = new Audio(`./voices/${id}.m4a`);
    audio.current = a;
    measure(a);
    a.onended = () => setPlaying(null);
    a.onerror = () => setPlaying(null);
    setPlaying(id);
    void a.play().catch(() => setPlaying(null));
  };

  return (
    <div className="pp-backdrop" onClick={onClose}>
      <div className="pp-panel" dir="rtl" role="dialog" aria-modal="true" aria-label="شخصية هجين" onClick={(e) => e.stopPropagation()}>
        <div className="pp-head">
          <div>
            <h3>شخصية هجين في المكالمة</h3>
            <p>اسمع كل صوت قبل ما تختار. {paid ? 'كل الشخصيات متاحة لخطتك.' : 'الخطة المجانية فيها أربع شخصيات، والباقي للخطط المدفوعة.'}</p>
          </div>
          <button type="button" className="pp-x" onClick={onClose} aria-label="إغلاق">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div className="pp-grid">
          {PERSONAS.map((p) => {
            const locked = !paid && !p.free;
            const on = p.id === current;
            return (
              <div key={p.id} className={`pp-tile ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}>
                <button type="button" className="pp-main" disabled={locked} onClick={() => onPick(p.id)} aria-pressed={on} title={locked ? 'للخطط المدفوعة' : p.traitAr}>
                  {/* Only the chosen persona and the one being heard move; the rest stay still to keep the grid light. */}
                  <span className="pp-art"><PersonaArt id={p.id} size={72} state={playing === p.id ? 'speaking' : 'idle'} level={playing === p.id ? sampleLevel : undefined} still={!on && playing !== p.id} /></span>
                  <span className="pp-name">{p.nameAr}</span>
                  <span className="pp-trait">{p.traitAr}</span>
                </button>
                <button type="button" className={`pp-play ${playing === p.id ? 'on' : ''}`} onClick={() => sample(p.id)} aria-label={`اسمع صوت ${p.nameAr}`}>
                  {playing === p.id ? (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
                  ) : (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                  )}
                </button>
                {locked && <span className="pp-lock">مدفوعة</span>}
                {p.free && !paid && <span className="pp-free">مجانية</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

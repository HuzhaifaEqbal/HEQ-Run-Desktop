import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {TemplateFrame, sceneDrawings} from '@motion/lightmotion/TemplateFrame';
import {LightMotionFrame} from '../lightmotion/LightMotionFrame';
import type {LightMotionIdentity, LightMotionScene, LightMotionTemplate, VideoSpec} from '../lightmotion/spec';
import {
  ALIGNS, CAMERAS, CHARACTER_ITEMS, DRAWING_ITEMS, ENTRANCES, FONTS, FRAMES, HIGHLIGHTS, LAYOUTS, OVERLAYS, PACES, PALETTES,
  PARTICLES, POSES, POSITIONS, SET_ITEMS, SIZES, TEMPLATES, TIMES, TRANSITIONS, matches, nameOf, type Item, type Option,
} from './catalog';
import {LibThumb, SetThumb, TplThumb} from './Thumbs';
import './studio.css';

// HEQ Run Desktop studio: a real editor for Light Motion videos. The preview plays with the voice, the library
// panel changes the look, the inspector edits the selected scene, and the timeline retimes and splits scenes.

type Tab = 'templates' | 'worlds' | 'characters' | 'drawings' | 'text' | 'colors' | 'effects';

interface StudioProps {
  spec: VideoSpec;
  onChange: (spec: VideoSpec) => void;
  title: string;
  onTitle: (title: string) => void;
  audioSrc: string | null;
  identity: LightMotionIdentity;
  onOpenIdentity: () => void;
  onExit: () => void;
  onRender: () => void;
  rendering: boolean;
  renderProgress: number;
  renderedPath: string | null;
  renderError: string;
  onReveal: () => void;
  lookupAyah: (surah: number, ayah: number) => Promise<{text: string; en?: string; surah: number; ayah: number; surahName: string}>;
}

const MIN_SCENE = 0.4;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const fmt = (s: number) => {
  const v = Math.max(0, s);
  const m = Math.floor(v / 60);
  const r = v - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`;
};
const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);

// ---------- Icons (inline, monochrome) ----------
const Svg: React.FC<{d: string; size?: number; fill?: boolean}> = ({d, size = 18, fill}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const I = {
  back: 'M9 6l6 6-6 6',
  undo: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 010 11H11',
  redo: 'M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 000 11H13',
  play: 'M7 4.5v15l13-7.5z',
  pause: 'M7 4h3.5v16H7zM13.5 4H17v16h-3.5z',
  prev: 'M18 6l-8 6 8 6zM6 6v12',
  next: 'M6 6l8 6-8 6zM18 6v12',
  split: 'M12 3v18M7 8l-4 4 4 4M17 8l4 4-4 4',
  merge: 'M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4',
  film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4',
  palette: 'M12 3a9 9 0 100 18c1 0 1.5-.8 1.5-1.6 0-1.3-1-1.4-1-2.4 0-1 .8-1.5 1.8-1.5H17a4 4 0 004-4c0-4.7-4-8.5-9-8.5zM7.5 11.5h.01M10 7.5h.01M14.5 7.5h.01',
  check: 'M5 12l5 5 9-10',
  x: 'M6 6l12 12M18 6L6 18',
  folder: 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z',
  search: 'M11 4a7 7 0 105 12l4 4M11 4a7 7 0 010 14',
};

// ---------- Small building blocks ----------
const Chips: React.FC<{options: Option[]; value: string; onPick: (id: string) => void; font?: boolean}> = ({options, value, onPick, font}) => (
  <div className="st-chips" role="radiogroup">
    {options.map((o) => (
      <button key={o.id} type="button" role="radio" aria-checked={value === o.id} className={`st-chip ${value === o.id ? 'on' : ''}`} onClick={() => onPick(o.id)} style={font ? {fontFamily: `'${o.id}', Alexandria`} : undefined}>
        {o.ar}
      </button>
    ))}
  </div>
);

const Field: React.FC<{label: string; children: React.ReactNode; hint?: string}> = ({label, children, hint}) => (
  <div className="st-field">
    <div className="st-label">{label}</div>
    {children}
    {hint && <div className="st-hint">{hint}</div>}
  </div>
);

const Search: React.FC<{value: string; onChange: (v: string) => void}> = ({value, onChange}) => (
  <label className="st-search">
    <Svg d={I.search} size={15} />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="ابحث بالاسم…" />
  </label>
);

const Grid: React.FC<{items: Item[]; selected: (v: string) => boolean; onPick: (v: string) => void; render: (item: Item) => React.ReactNode; page?: number}> = ({items, selected, onPick, render, page = 48}) => {
  const [shown, setShown] = useState(page);
  useEffect(() => setShown(page), [items.length, page]);
  return (
    <>
      <div className="st-grid">
        {items.slice(0, shown).map((item) => (
          <button key={item.value} type="button" className={`st-tile ${selected(item.value) ? 'on' : ''}`} onClick={() => onPick(item.value)} title={item.ar} aria-pressed={selected(item.value)}>
            <span className="st-tile-art">{render(item)}</span>
            <span className="st-tile-name">{item.ar}</span>
          </button>
        ))}
      </div>
      {shown < items.length && (
        <button type="button" className="st-more" onClick={() => setShown((n) => n + page)}>
          عرض {Math.min(page, items.length - shown)} أخرى
        </button>
      )}
    </>
  );
};

// ---------- Waveform ----------
const usePeaks = (src: string | null) => {
  const [peaks, setPeaks] = useState<Float32Array | null>(null);
  useEffect(() => {
    if (!src) return;
    let alive = true;
    (async () => {
      try {
        const buf = await (await fetch(src)).arrayBuffer();
        const ctx = new AudioContext();
        const audio = await ctx.decodeAudioData(buf);
        void ctx.close();
        const data = audio.getChannelData(0);
        const step = Math.max(1, Math.floor(audio.sampleRate / 100)); // one peak every 10 ms
        const out = new Float32Array(Math.ceil(data.length / step));
        for (let i = 0; i < out.length; i++) {
          let m = 0;
          for (let j = i * step, e = Math.min(data.length, j + step); j < e; j++) m = Math.max(m, Math.abs(data[j]));
          out[i] = m;
        }
        if (alive) setPeaks(out);
      } catch {
        // No waveform; the timeline still works.
      }
    })();
    return () => {
      alive = false;
    };
  }, [src]);
  return peaks;
};

const Waveform: React.FC<{peaks: Float32Array | null; pps: number; duration: number}> = ({peaks, pps, duration}) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const width = Math.min(32000, Math.max(1, Math.round(duration * pps)));
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !peaks) return;
    const h = ctx.canvas.height;
    ctx.clearRect(0, 0, width, h);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    const perPx = peaks.length / width;
    for (let x = 0; x < width; x++) {
      let m = 0;
      for (let i = Math.floor(x * perPx), e = Math.floor((x + 1) * perPx); i <= e && i < peaks.length; i++) m = Math.max(m, peaks[i]);
      const bar = Math.max(1, m * (h - 6));
      ctx.fillRect(x, (h - bar) / 2, 1, bar);
    }
  }, [peaks, width]);
  return <canvas ref={canvas} width={width} height={44} style={{width, height: 44, display: 'block'}} />;
};

// ---------- The studio ----------
export const Studio: React.FC<StudioProps> = (props) => {
  const {spec, onChange, title, onTitle, audioSrc, identity, onOpenIdentity, onExit, onRender, rendering, renderProgress, renderedPath, renderError, onReveal, lookupAyah} = props;

  const scenes = useMemo(() => spec.scenes.filter((s): s is LightMotionScene => (s as LightMotionScene).kind === 'lightmotion'), [spec.scenes]);
  const template = spec.lightmotion?.template ?? null;
  const duration = Math.max(spec.lightmotion?.duration ?? 0, scenes.length ? scenes[scenes.length - 1].end : 0, 1);

  // ----- Undo / redo: every change goes through commit; drags record once when they end -----
  const past = useRef<VideoSpec[]>([]);
  const future = useRef<VideoSpec[]>([]);
  const dragStart = useRef<VideoSpec | null>(null);
  const [, bump] = useState(0);
  const commit = useCallback(
    (next: VideoSpec, record = true) => {
      if (record) {
        past.current = [...past.current.slice(-99), dragStart.current ?? spec];
        future.current = [];
        dragStart.current = null;
        bump((n) => n + 1);
      }
      onChange(next);
    },
    [spec, onChange]
  );
  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(spec);
    bump((n) => n + 1);
    onChange(prev);
  };
  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(spec);
    bump((n) => n + 1);
    onChange(next);
  };

  const setScenes = (next: LightMotionScene[], record = true) => {
    const others = spec.scenes.filter((s) => (s as LightMotionScene).kind !== 'lightmotion');
    commit({...spec, scenes: [...others, ...next.map((s) => ({...s, seconds: Number((s.end - s.start).toFixed(2))}))]}, record);
  };
  const updateScene = (idx: number, patch: Partial<LightMotionScene>) =>
    setScenes(scenes.map((s, i) => (i === idx ? {...s, ...patch, ...(patch.ar !== undefined && patch.words === undefined ? {words: undefined} : {})} : s)));
  const setTemplate = (next: LightMotionTemplate) => commit({...spec, lightmotion: {...(spec.lightmotion || {identity}), template: next}});
  const patchTemplate = <K extends keyof LightMotionTemplate>(key: K, patch: Partial<LightMotionTemplate[K]>) => {
    if (!template) return;
    setTemplate({...template, [key]: {...(template[key] as object), ...patch}} as LightMotionTemplate);
  };

  // ----- Playback -----
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const clock = useRef<{at: number; from: number} | null>(null);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const a = audio.current;
      const now = a && audioSrc && !a.paused ? a.currentTime : clock.current ? clock.current.from + (performance.now() - clock.current.at) / 1000 : t;
      if (now >= duration) {
        setT(duration);
        setPlaying(false);
        return;
      }
      setT(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, duration, audioSrc]);
  const play = () => {
    const from = t >= duration - 0.05 ? 0 : t;
    setT(from);
    clock.current = {at: performance.now(), from};
    const a = audio.current;
    if (a && audioSrc) {
      a.currentTime = from;
      void a.play().catch(() => undefined);
    }
    setPlaying(true);
  };
  const pause = () => {
    audio.current?.pause();
    setPlaying(false);
  };
  const seek = (time: number) => {
    const v = clamp(time, 0, duration);
    setT(v);
    clock.current = {at: performance.now(), from: v};
    if (audio.current) audio.current.currentTime = v;
  };

  // ----- Selection follows the playhead while playing -----
  const [selected, setSelected] = useState(0);
  const sceneAt = (time: number) => Math.max(0, scenes.findIndex((s) => time >= s.start && time < s.end));
  useEffect(() => {
    if (playing) setSelected(sceneAt(t));
  }, [t, playing]);
  const scene = scenes[selected] ?? scenes[0];
  const selectScene = (idx: number) => {
    setSelected(idx);
    if (!playing && scenes[idx]) seek(scenes[idx].start + 0.01);
  };

  // ----- Split / merge -----
  const splitAtPlayhead = () => {
    const idx = sceneAt(t);
    const sc = scenes[idx];
    if (!sc || t - sc.start < MIN_SCENE || sc.end - t < MIN_SCENE) return;
    const at = Number(t.toFixed(2));
    const words = sc.ar.split(/\s+/).filter(Boolean);
    const timed = sc.words && sc.words.length === words.length ? sc.words : null;
    const cut = timed ? Math.max(1, timed.filter((w) => w.s < at).length) : Math.max(1, Math.round((words.length * (at - sc.start)) / (sc.end - sc.start)));
    const first: LightMotionScene = {...sc, end: at, ar: words.slice(0, cut).join(' '), words: timed ? timed.slice(0, cut) : undefined, uncertain: false};
    const second: LightMotionScene = {...sc, start: at, ar: words.slice(cut).join(' ') || first.ar, en: '', words: timed ? timed.slice(cut) : undefined, badge: null};
    setScenes([...scenes.slice(0, idx), first, second, ...scenes.slice(idx + 1)]);
    setSelected(idx + 1);
  };
  const mergeNext = () => {
    const a = scenes[selected];
    const b = scenes[selected + 1];
    if (!a || !b) return;
    const merged: LightMotionScene = {
      ...a,
      end: b.end,
      ar: `${a.ar} ${b.ar}`.trim(),
      en: [a.en, b.en].filter(Boolean).join(' '),
      words: a.words && b.words ? [...a.words, ...b.words] : undefined,
      uncertain: Boolean(a.uncertain || b.uncertain),
      uncertainReason: a.uncertainReason || b.uncertainReason || null,
    };
    setScenes([...scenes.slice(0, selected), merged, ...scenes.slice(selected + 2)]);
  };

  // ----- Keyboard -----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (e.code === 'Space') {
        e.preventDefault();
        playing ? pause() : play();
      } else if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (e.key.toLowerCase() === 's' && !mod) {
        e.preventDefault();
        splitAtPlayhead();
      } else if (e.key === 'ArrowRight') {
        // The timeline runs left to right, so the arrows follow it.
        seek(t + (e.shiftKey ? 5 : 0.5));
      } else if (e.key === 'ArrowLeft') {
        seek(t - (e.shiftKey ? 5 : 0.5));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ----- Preview size -----
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  useLayoutEffect(() => {
    const node = stage.current;
    if (!node) return;
    // The stage has 14px padding on each side; the video fits inside what is left.
    const ro = new ResizeObserver(() => setScale(Math.max(0.12, Math.min((node.clientHeight - 32) / 1920, (node.clientWidth - 32) / 1080))));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  // ----- Library panel -----
  const [tab, setTab] = useState<Tab>(template ? 'templates' : 'templates');
  const [query, setQuery] = useState('');
  const [castScope, setCastScope] = useState<'video' | 'scene'>('video');
  useEffect(() => setQuery(''), [tab]);
  const palette = template?.palette ?? {background: '#111', ink: '#111', accent: '#E8B53A', accent2: '#5FAE8B', textCard: '#fff'};
  const midT = scene ? (scene.start + scene.end) / 2 : 0;
  const orderedTemplates = useMemo(() => {
    if (!template) return TEMPLATES;
    const score = (x: LightMotionTemplate) => (x.id === template.id ? 1000 : 0) + x.topics.filter((k) => template.topics.includes(k)).length * 10 + (x.mood === template.mood ? 3 : 0);
    return [...TEMPLATES].sort((a, b) => score(b) - score(a));
  }, [template?.id]);
  const drawingsOfScene = template && scene ? sceneDrawings(template, scenes, selected) : [];
  const toggleDrawing = (value: string) => {
    if (!template || !scene) return;
    const max = template.props.maxPerScene;
    const has = drawingsOfScene.includes(value);
    updateScene(selected, {drawings: has ? drawingsOfScene.filter((v) => v !== value) : [...drawingsOfScene, value].slice(-max)});
  };
  const pickCharacter = (value: string | null) => {
    if (!template) return;
    if (castScope === 'scene') return updateScene(selected, {lead: value});
    setTemplate({...template, cast: value ? {lead: value, support: [], pose: template.cast.pose ?? 'stand', position: template.cast.position ?? 'center'} : {lead: null, support: []}});
  };
  const currentLead = castScope === 'scene' && scene?.lead !== undefined ? scene.lead : template?.cast.lead ?? null;

  const tabs: {id: Tab; ar: string}[] = [
    {id: 'templates', ar: 'القوالب'},
    {id: 'worlds', ar: 'العوالم'},
    {id: 'characters', ar: 'الشخصيات'},
    {id: 'drawings', ar: 'الرسومات'},
    {id: 'text', ar: 'النص'},
    {id: 'colors', ar: 'الألوان'},
    {id: 'effects', ar: 'المؤثرات'},
  ];

  const needsTemplate = !template && tab !== 'templates';

  const library = (
    <aside className="st-panel st-library">
      <div className="st-tabs" role="tablist">
        {tabs.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} className={`st-tab ${tab === x.id ? 'on' : ''}`} onClick={() => setTab(x.id)}>
            {x.ar}
          </button>
        ))}
      </div>
      <div className="st-panel-body">
        {needsTemplate && <p className="st-hint">اختر قالبًا أولًا من تبويب القوالب، ثم عدّل كل جزء منه هنا.</p>}

        {tab === 'templates' && (
          <>
            {template && <p className="st-hint">القوالب الأقرب لموضوع فيديوك أولًا. القالب الحالي: {template.name.ar}</p>}
            <div className="st-grid st-grid-tpl">
              {orderedTemplates.map((x) => (
                <button key={x.id} type="button" className={`st-tile ${template?.id === x.id ? 'on' : ''}`} onClick={() => setTemplate(template?.id === x.id ? template : x)} title={x.description.ar}>
                  <span className="st-tile-art"><TplThumb template={template?.id === x.id ? template : x} scenes={scenes} t={midT} width={118} /></span>
                  <span className="st-tile-name">{x.name.ar}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 'worlds' && template && (
          <>
            <Field label="وقت اليوم"><Chips options={TIMES} value={template.world.timeOfDay} onPick={(id) => patchTemplate('world', {timeOfDay: id as never})} /></Field>
            <Field label="الكاميرا"><Chips options={CAMERAS} value={template.world.camera} onPick={(id) => patchTemplate('world', {camera: id})} /></Field>
            <Search value={query} onChange={setQuery} />
            <Grid
              items={SET_ITEMS.filter((i) => matches(i, query)).sort((a, b) => Number(b.value === template.world.set) - Number(a.value === template.world.set))}
              selected={(v) => template.world.set === v}
              onPick={(v) => patchTemplate('world', {set: v})}
              render={(i) => <SetThumb value={i.value} width={132} />}
              page={24}
            />
          </>
        )}

        {tab === 'characters' && template && (
          <>
            <div className="st-seg">
              <button type="button" className={castScope === 'video' ? 'on' : ''} onClick={() => setCastScope('video')}>للفيديو كله</button>
              <button type="button" className={castScope === 'scene' ? 'on' : ''} onClick={() => setCastScope('scene')}>للمشهد {selected + 1} فقط</button>
            </div>
            {castScope === 'video' && template.cast.lead && (
              <>
                <Field label="الوقفة"><Chips options={POSES} value={template.cast.pose ?? 'stand'} onPick={(id) => patchTemplate('cast', {pose: id})} /></Field>
                <Field label="المكان"><Chips options={POSITIONS} value={template.cast.position ?? 'center'} onPick={(id) => patchTemplate('cast', {position: id as never})} /></Field>
              </>
            )}
            {castScope === 'scene' && scene?.lead !== undefined && (
              <button type="button" className="st-link" onClick={() => updateScene(selected, {lead: undefined})}>ارجع لشخصية القالب في هذا المشهد</button>
            )}
            <Search value={query} onChange={setQuery} />
            <div className="st-grid">
              <button type="button" className={`st-tile ${currentLead === null ? 'on' : ''}`} onClick={() => pickCharacter(null)}>
                <span className="st-tile-art st-none">بدون</span>
                <span className="st-tile-name">بدون شخصية</span>
              </button>
            </div>
            <Grid
              items={CHARACTER_ITEMS.filter((i) => matches(i, query))}
              selected={(v) => currentLead === v}
              onPick={(v) => pickCharacter(v)}
              render={(i) => <LibThumb value={i.value} size={92} palette={palette} />}
            />
          </>
        )}

        {tab === 'drawings' && template && (
          <>
            <p className="st-hint">رسومات المشهد {selected + 1}: اختر حتى {template.props.maxPerScene}.</p>
            <Field label="طريقة الدخول"><Chips options={ENTRANCES} value={template.props.entrance} onPick={(id) => patchTemplate('props', {entrance: id})} /></Field>
            <Field label="عدد الرسومات في كل مشهد"><Chips options={[{id: '1', ar: '1'}, {id: '2', ar: '2'}, {id: '3', ar: '3'}]} value={String(template.props.maxPerScene)} onPick={(id) => patchTemplate('props', {maxPerScene: Number(id) as 1 | 2 | 3})} /></Field>
            <Search value={query} onChange={setQuery} />
            <Grid
              items={DRAWING_ITEMS.filter((i) => matches(i, query)).sort((a, b) => Number(template.props.pool.includes(b.value)) - Number(template.props.pool.includes(a.value)))}
              selected={(v) => drawingsOfScene.includes(v)}
              onPick={toggleDrawing}
              render={(i) => <LibThumb value={i.value} size={92} palette={palette} />}
            />
          </>
        )}

        {tab === 'text' && template && (
          <>
            <Field label="شكل النص"><Chips options={LAYOUTS} value={template.text.layout} onPick={(id) => patchTemplate('text', {layout: id})} /></Field>
            <Field label="الخط"><Chips options={FONTS} value={template.text.font} onPick={(id) => patchTemplate('text', {font: id})} font /></Field>
            <Field label="الحجم"><Chips options={SIZES} value={template.text.size} onPick={(id) => patchTemplate('text', {size: id as never})} /></Field>
            <Field label="تمييز الكلمات المهمة"><Chips options={HIGHLIGHTS} value={template.text.highlight} onPick={(id) => patchTemplate('text', {highlight: id})} /></Field>
            <Field label="المحاذاة"><Chips options={ALIGNS} value={template.text.align} onPick={(id) => patchTemplate('text', {align: id as never})} /></Field>
            <Field label="اسم المتحدث" hint="يظهر أسفل الفيديو إذا كان مفعّلًا في الهوية البصرية.">
              <input className="st-input" value={spec.lightmotion?.speakerName ?? ''} onChange={(e) => commit({...spec, lightmotion: {...(spec.lightmotion || {identity}), speakerName: e.target.value}})} placeholder="اختياري" />
            </Field>
          </>
        )}

        {tab === 'colors' && template && (
          <>
            <div className="st-colors">
              {(
                [
                  ['background', 'الخلفية'],
                  ['accent', 'اللون المميز'],
                  ['accent2', 'اللون الثاني'],
                  ['textCard', 'بطاقة النص'],
                  ['ink', 'لون النص'],
                ] as const
              ).map(([key, ar]) => (
                <label key={key} className="st-color">
                  <input type="color" value={template.palette[key]} onChange={(e) => patchTemplate('palette', {[key]: e.target.value.toUpperCase()} as never)} />
                  <span>{ar}</span>
                </label>
              ))}
            </div>
            <div className="st-label">مجموعات جاهزة</div>
            <div className="st-palettes">
              {PALETTES.map((p, i) => (
                <button key={i} type="button" className="st-palette" onClick={() => setTemplate({...template, palette: p})} aria-label={`مجموعة ألوان ${i + 1}`}>
                  {[p.background, p.accent, p.accent2, p.textCard].map((c) => (
                    <span key={c} style={{background: c}} />
                  ))}
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 'effects' && template && (
          <>
            <Field label="الانتقال بين المشاهد"><Chips options={TRANSITIONS} value={template.motion.transition} onPick={(id) => patchTemplate('motion', {transition: id})} /></Field>
            <Field label="الإيقاع"><Chips options={PACES} value={template.motion.pace} onPick={(id) => patchTemplate('motion', {pace: id as never})} /></Field>
            <Field label="جزيئات"><Chips options={PARTICLES} value={template.decor.particles} onPick={(id) => patchTemplate('decor', {particles: id})} /></Field>
            <Field label="طبقة فوق الصورة"><Chips options={OVERLAYS} value={template.decor.overlay} onPick={(id) => patchTemplate('decor', {overlay: id})} /></Field>
            <Field label="الإطار"><Chips options={FRAMES} value={template.decor.frame} onPick={(id) => patchTemplate('decor', {frame: id})} /></Field>
          </>
        )}
      </div>
    </aside>
  );

  // ----- Inspector: the selected scene -----
  const [surah, setSurah] = useState('');
  const [ayah, setAyah] = useState('');
  const [ayahMsg, setAyahMsg] = useState('');
  const placeAyah = async () => {
    const s = Number(surah);
    const a = Number(ayah);
    if (!Number.isInteger(s) || !Number.isInteger(a) || s < 1 || s > 114 || a < 1) return setAyahMsg('اكتب رقم السورة (1 إلى 114) ورقم الآية.');
    setAyahMsg('');
    try {
      const res = await lookupAyah(s, a);
      updateScene(selected, {ar: res.text, en: res.en || scene?.en, badge: `${res.surahName} : ${res.ayah}`, isQuran: true, quranRef: {surah: res.surah, ayah: res.ayah, surahName: res.surahName, partial: false}, uncertain: false, uncertainReason: null});
    } catch {
      setAyahMsg('لم أجد هذه الآية.');
    }
  };

  const inspector = scene && (
    <aside className="st-panel st-inspector">
      <div className="st-panel-head">
        <strong>المشهد {selected + 1}</strong>
        <span className="st-muted">{fmt(scene.start)} – {fmt(scene.end)}</span>
      </div>
      <div className="st-panel-body">
        {scene.uncertain && (
          <div className="st-warn">
            <span>{scene.uncertainReason || 'هذا المشهد يحتاج مراجعتك قبل التصدير.'}</span>
            <button type="button" className="st-btn-sm" onClick={() => updateScene(selected, {uncertain: false, uncertainReason: null})}>تم التحقق</button>
          </div>
        )}
        <Field label="النص العربي">
          <textarea className="st-input st-textarea" dir="rtl" rows={4} value={scene.ar} onChange={(e) => updateScene(selected, {ar: e.target.value})} />
        </Field>
        <Field label="الترجمة الإنجليزية">
          <input className="st-input" dir="ltr" value={scene.en ?? ''} onChange={(e) => updateScene(selected, {en: e.target.value})} />
        </Field>
        <Field label="كلمات مميّزة" hint="افصل بينها بفاصلة.">
          <input className="st-input" value={(scene.highlight ?? []).join('، ')} onChange={(e) => updateScene(selected, {highlight: e.target.value.split(/[،,]/).map((x) => x.trim()).filter(Boolean)})} />
        </Field>
        <Field label="شارة المصدر">
          <input className="st-input" value={scene.badge ?? ''} placeholder="مثال: سورة البقرة : 286" onChange={(e) => updateScene(selected, {badge: e.target.value || null})} />
        </Field>
        {template && (
          <Field label="الشخصية في هذا المشهد">
            <div className="st-row">
              <span className="st-pill">{scene.lead === undefined ? `القالب (${nameOf(template.cast.lead)})` : nameOf(scene.lead)}</span>
              <button type="button" className="st-link" onClick={() => { setCastScope('scene'); setTab('characters'); }}>غيّر</button>
            </div>
          </Field>
        )}
        {template && (
          <Field label="رسومات المشهد">
            <div className="st-row st-wrap">
              {drawingsOfScene.map((v) => (
                <span key={v} className="st-pill">
                  {nameOf(v)}
                  <button type="button" aria-label="إزالة" onClick={() => toggleDrawing(v)}><Svg d={I.x} size={12} /></button>
                </span>
              ))}
              <button type="button" className="st-link" onClick={() => setTab('drawings')}>أضف من المكتبة</button>
            </div>
          </Field>
        )}
        <Field label="آية قرآنية بالنص الموثّق">
          <div className="st-row">
            <input className="st-input st-num" inputMode="numeric" placeholder="السورة" value={surah} onChange={(e) => setSurah(e.target.value.replace(/\D/g, ''))} />
            <input className="st-input st-num" inputMode="numeric" placeholder="الآية" value={ayah} onChange={(e) => setAyah(e.target.value.replace(/\D/g, ''))} />
            <button type="button" className="st-btn-sm" onClick={() => void placeAyah()}>ضع الآية</button>
          </div>
          {ayahMsg && <div className="st-hint st-bad">{ayahMsg}</div>}
        </Field>
        <div className="st-row">
          <button type="button" className="st-btn-sm" onClick={splitAtPlayhead}>قسّم عند المؤشر</button>
          <button type="button" className="st-btn-sm" disabled={selected >= scenes.length - 1} onClick={mergeNext}>ادمج مع التالي</button>
        </div>
      </div>
    </aside>
  );

  // ----- Timeline -----
  const peaks = usePeaks(audioSrc);
  const track = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [pps, setPps] = useState(60);
  useLayoutEffect(() => {
    const w = scroller.current?.clientWidth ?? 900;
    setPps(clamp(Math.floor((w - 40) / duration), 8, 240));
  }, [duration]);
  const timeAt = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    return clamp((clientX - r.left) / pps, 0, duration);
  };
  const scrub = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (playing) pause();
    seek(timeAt(e.clientX));
  };
  const dragging = useRef<number | null>(null);
  const onBoundaryDown = (i: number) => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragging.current = i;
    dragStart.current = spec;
  };
  const onBoundaryMove = (e: React.PointerEvent) => {
    const i = dragging.current;
    if (i === null) return;
    const a = scenes[i];
    const b = scenes[i + 1];
    const at = Number(clamp(timeAt(e.clientX), a.start + MIN_SCENE, b.end - MIN_SCENE).toFixed(2));
    setScenes(scenes.map((s, k) => (k === i ? {...s, end: at} : k === i + 1 ? {...s, start: at} : s)), false);
  };
  const onBoundaryUp = () => {
    if (dragging.current === null) return;
    dragging.current = null;
    if (dragStart.current) commit(spec, true);
  };
  const ticks = useMemo(() => {
    const step = pps >= 80 ? 1 : pps >= 30 ? 2 : pps >= 15 ? 5 : 10;
    return Array.from({length: Math.floor(duration / step) + 1}, (_, i) => i * step);
  }, [pps, duration]);
  const wordsOf = (sc: LightMotionScene) => {
    const ws = sc.ar.split(/\s+/).filter(Boolean);
    if (sc.words && sc.words.length === ws.length) return sc.words.map((w) => ({w: w.w, s: w.s}));
    const span = Math.max(0.5, (sc.end - sc.start) * 0.78);
    return ws.map((w, i) => ({w, s: sc.start + (span * i) / ws.length}));
  };

  const timeline = (
    <section className="st-timeline">
      <div className="st-tl-bar">
        <button type="button" className="st-icon" onClick={() => seek(scenes[Math.max(0, sceneAt(t) - 1)]?.start ?? 0)} aria-label="المشهد السابق"><Svg d={I.next} /></button>
        <button type="button" className="st-play" onClick={() => (playing ? pause() : play())} aria-label={playing ? 'إيقاف' : 'تشغيل'}>
          <Svg d={playing ? I.pause : I.play} fill />
        </button>
        <button type="button" className="st-icon" onClick={() => seek(scenes[Math.min(scenes.length - 1, sceneAt(t) + 1)]?.start ?? duration)} aria-label="المشهد التالي"><Svg d={I.prev} /></button>
        <span className="st-time" dir="ltr">{fmt(t)} / {fmt(duration)}</span>
        <span className="st-gap" />
        <button type="button" className="st-tool" onClick={splitAtPlayhead} title="قسّم المشهد عند المؤشر (S)"><Svg d={I.split} size={16} /> قسّم</button>
        <button type="button" className="st-tool" disabled={selected >= scenes.length - 1} onClick={mergeNext} title="ادمج المشهد المحدد مع التالي"><Svg d={I.merge} size={16} /> ادمج</button>
        <label className="st-zoom" title="تكبير الخط الزمني">
          <span>تكبير</span>
          <input type="range" min={8} max={240} value={pps} onChange={(e) => setPps(Number(e.target.value))} />
        </label>
      </div>
      <div className="st-tl-scroll" ref={scroller} dir="ltr">
        <div className="st-tl-inner" ref={track} style={{width: duration * pps + 40}} onPointerMove={onBoundaryMove} onPointerUp={onBoundaryUp}>
          <div className="st-ruler" onPointerDown={scrub} onPointerMove={(e) => e.buttons === 1 && dragging.current === null && seek(timeAt(e.clientX))}>
            {ticks.map((s) => (
              <span key={s} className="st-tick" style={{left: s * pps}}>{fmt(s).replace(/\.0$/, '')}</span>
            ))}
          </div>
          <div className="st-track st-track-scenes">
            {scenes.map((sc, i) => (
              <button
                key={i}
                type="button"
                className={`st-block ${i === selected ? 'on' : ''} ${sc.uncertain ? 'warn' : ''}`}
                style={{left: sc.start * pps, width: Math.max(4, (sc.end - sc.start) * pps - 2)}}
                onClick={() => selectScene(i)}
                title={sc.ar}
              >
                <span className="st-block-n">{i + 1}</span>
                <span className="st-block-text" dir="rtl">{sc.ar}</span>
              </button>
            ))}
            {scenes.slice(0, -1).map((sc, i) => (
              <span key={`h${i}`} className="st-handle" style={{left: sc.end * pps - 5}} onPointerDown={onBoundaryDown(i)} title="اسحب لتغيير توقيت المشهدين" />
            ))}
          </div>
          <div className="st-track st-track-words">
            {scenes.flatMap((sc, i) =>
              wordsOf(sc).map((w, k) => (
                <span key={`${i}-${k}`} className="st-word" style={{left: w.s * pps}} onPointerDown={(e) => { e.stopPropagation(); seek(w.s); }}>{w.w}</span>
              ))
            )}
          </div>
          <div className="st-track st-track-audio" onPointerDown={scrub}>
            {audioSrc ? <Waveform peaks={peaks} pps={pps} duration={duration} /> : <span className="st-muted">بدون صوت</span>}
          </div>
          <div className="st-playhead" style={{left: t * pps}} />
        </div>
      </div>
    </section>
  );

  // ----- Page -----
  return (
    <div className="st-root" dir="rtl">
      {audioSrc && <audio ref={audio} src={audioSrc} preload="auto" onEnded={() => setPlaying(false)} />}
      <header className="st-top">
        <div className="st-row">
          <button type="button" className="st-icon" onClick={onExit} aria-label="رجوع"><Svg d={I.back} /></button>
          <input className="st-title" value={title} onChange={(e) => onTitle(e.target.value)} aria-label="عنوان الفيديو" />
          <span className="st-muted">{scenes.length} مشاهد · {fmt(duration)}</span>
        </div>
        <div className="st-row">
          <button type="button" className="st-icon" onClick={undo} disabled={!past.current.length} aria-label="تراجع (Ctrl+Z)" title="تراجع (Ctrl+Z)"><Svg d={I.undo} /></button>
          <button type="button" className="st-icon" onClick={redo} disabled={!future.current.length} aria-label="إعادة (Ctrl+Y)" title="إعادة (Ctrl+Y)"><Svg d={I.redo} /></button>
          <button type="button" className="st-ghost" onClick={onOpenIdentity}><Svg d={I.palette} size={16} /> الهوية البصرية</button>
          {renderedPath && !rendering && (
            <button type="button" className="st-ghost" onClick={onReveal}><Svg d={I.folder} size={16} /> اعرض الفيديو</button>
          )}
          <button type="button" className="st-primary" onClick={onRender} disabled={rendering}>
            <Svg d={I.film} size={16} />
            {rendering ? `يُجهّز على جهازك ${renderProgress}%` : 'صدّر الفيديو'}
          </button>
        </div>
        {rendering && <div className="st-progress"><span style={{width: `${renderProgress}%`}} /></div>}
      </header>
      {renderError && <div className="st-error">{renderError}</div>}

      {library}

      <main className="st-stage" ref={stage}>
        <div className="st-canvas" dir="ltr" style={{width: 1080 * scale, height: 1920 * scale}}>
          <div style={{width: 1080, height: 1920, transform: `scale(${scale})`, transformOrigin: 'top left'}}>
            {template ? (
              <TemplateFrame template={template} scenes={scenes} t={t} identity={identity} speakerName={spec.lightmotion?.speakerName} showWatermark={Boolean(spec.watermark || identity.showWatermark)} />
            ) : (
              <LightMotionFrame
                scenes={scenes}
                t={t}
                identity={identity}
                speakerName={spec.lightmotion?.speakerName}
                showWatermark={Boolean(spec.watermark || identity.showWatermark)}
                world={spec.lightmotion?.world || 'islamic_courtyard'}
                visualStyle={spec.lightmotion?.visualStyle || 'illustrated'}
                characterStyle={spec.lightmotion?.characterStyle || 'thobe'}
              />
            )}
          </div>
        </div>
      </main>

      {inspector}
      {timeline}
    </div>
  );
};

import React from 'react';
import type {
  LightMotionAction,
  LightMotionCharacterStyle,
  LightMotionIdentity,
  LightMotionProp,
  LightMotionPropName,
  LightMotionScene,
  LightMotionTimeOfDay,
  LightMotionVisualStyle,
  LightMotionWorld,
} from './spec';

const W = 1080;
const H = 1920;
const DEFAULT_INK = '#2B2B2B';
const DEFAULT_ACCENT = '#E8B53A';

export const LIGHTMOTION_PALETTES = [
  {id: 'gold', nameAr: 'ذهبي دافئ', nameEn: 'Warm Gold', accent: '#E8B53A', sky: ['#BFDDF0', '#EAF4FA'] as [string, string]},
  {id: 'green', nameAr: 'أخضر هادئ', nameEn: 'Calm Green', accent: '#5FAE8B', sky: ['#C6E6DA', '#ECF7F2'] as [string, string]},
  {id: 'blue', nameAr: 'أزرق ليلي', nameEn: 'Night Blue', accent: '#3D5A98', sky: ['#C0D4EE', '#EBF2FA'] as [string, string]},
  {id: 'rose', nameAr: 'وردي ترابي', nameEn: 'Dusty Rose', accent: '#D98C8C', sky: ['#F2D6D6', '#FBF0F0'] as [string, string]},
] as const;

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const easeOut = (k: number) => 1 - Math.pow(1 - clamp(k), 3);
const easeInOut = (k: number) => {
  const c = clamp(k);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};
const easeBack = (k: number) => {
  const c = clamp(k);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
};

function stripArabicDecorations(text: string): string {
  return text.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640،,.؟?!:«»"()]/g, '').trim();
}

function getTimePalette(time: LightMotionTimeOfDay, accent: string) {
  const matched = LIGHTMOTION_PALETTES.find((p) => p.accent.toLowerCase() === accent.toLowerCase());
  if (time === 'sunset') {
    return {sky: ['#F4C29E', '#FCE9D6'] as [string, string], orb: '#F6AE5F', night: false};
  }
  if (time === 'night') {
    return {sky: ['#27315A', '#4E5A8A'] as [string, string], orb: '#F4EBC3', night: true};
  }
  return {sky: matched?.sky ?? (['#BFDDF0', '#EAF4FA'] as [string, string]), orb: '#FBE7A1', night: false};
}

const TILE_COLS = ['#F6CFC0', '#BFE0F2', '#D9D0F2', '#FBE7A1', '#CDE8C9', '#F3B8B8'];
const ARCH_COLS = ['#BFE0F2', '#F6CFC0', '#D9D0F2'];

const DomeSvg: React.FC<{x: number; base: number; w: number; fill: string; ink: string; accent: string}> = ({
  x,
  base,
  w,
  fill,
  ink,
  accent,
}) => {
  const h = w * 0.62;
  const st = {stroke: ink, strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const};
  return (
    <g>
      <rect x={x - w * 0.45} y={base - 70} width={w * 0.9} height={70} fill={fill} {...st} />
      <path
        d={`M${x - w / 2},${base - 70} Q${x - w / 2},${base - 70 - h} ${x},${base - 70 - h * 1.05} Q${x + w / 2},${base - 70 - h} ${x + w / 2},${base - 70} Z`}
        fill={fill}
        {...st}
      />
      <line x1={x} y1={base - 70 - h * 1.05} x2={x} y2={base - 70 - h * 1.05 - 34} {...st} />
      <circle cx={x} cy={base - 70 - h * 1.05 - 40} r={7} fill={accent} {...st} />
    </g>
  );
};

const MinaretSvg: React.FC<{x: number; base: number; h: number; fill: string; ink: string; accent: string}> = ({
  x,
  base,
  h,
  fill,
  ink,
  accent,
}) => {
  const st = {stroke: ink, strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const};
  return (
    <g>
      <rect x={x - 22} y={base - h} width={44} height={h} fill={fill} {...st} />
      <rect x={x - 34} y={base - h * 0.72} width={68} height={18} fill="#FFFFFF" {...st} />
      <rect x={x - 26} y={base - h - 50} width={52} height={50} fill={fill} {...st} />
      <path d={`M${x - 30},${base - h - 50} L${x},${base - h - 120} L${x + 30},${base - h - 50} Z`} fill={accent} {...st} />
    </g>
  );
};

const PropSvg: React.FC<{name: LightMotionPropName; x: number; k: number; ink: string; accent: string}> = ({
  name,
  x,
  k,
  ink,
  accent,
}) => {
  const st = {stroke: ink, strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const};
  switch (name) {
    case 'house':
      return (
        <g transform={`translate(${x},1310)`}>
          <rect x={-110} y={-220} width={220} height={220} fill="#FDF6E9" {...st} />
          <rect x={-125} y={-240} width={250} height={26} fill="#F7D9B5" {...st} />
          <path d="M-30,0 L-30,-110 A30,30 0 0,1 30,-110 L30,0" fill="#BFE0F2" {...st} />
          <rect x={-85} y={-185} width={44} height={44} fill="#FBE7A1" {...st} />
          <rect x={41} y={-185} width={44} height={44} fill="#FBE7A1" {...st} />
        </g>
      );
    case 'mosque':
      return (
        <g transform={`translate(${x},1310) scale(0.8)`}>
          <DomeSvg x={0} base={0} w={230} fill="#FFFFFF" ink={ink} accent={accent} />
          <MinaretSvg x={150} base={0} h={260} fill="#F7D9B5" ink={ink} accent={accent} />
        </g>
      );
    case 'palm':
      return (
        <g transform={`translate(${x},1310)`}>
          <path d="M-12,0 Q-4,-150 10,-300 L24,-300 Q12,-150 14,0 Z" fill="#D9B48A" {...st} />
          {[-60, -20, 20, 60, 100].map((a) => (
            <path
              key={a}
              d={`M17,-300 q${a},-60 ${a * 2},10 q${-a},-30 ${-a * 2},-10`}
              fill="#9FD3A0"
              {...st}
              transform={`rotate(${a / 4},17,-300)`}
            />
          ))}
        </g>
      );
    case 'book':
      return (
        <g transform={`translate(${x},1310)`}>
          <path d="M-70,0 L0,-40 L70,0" fill="none" {...st} />
          <path d="M0,-60 Q-40,-90 -90,-80 L-90,-20 Q-40,-30 0,0 Z" fill="#FFFFFF" {...st} />
          <path d="M0,-60 Q40,-90 90,-80 L90,-20 Q40,-30 0,0 Z" fill="#FFFFFF" {...st} />
        </g>
      );
    case 'scale': {
      const a = Math.sin(k * 2) * 8;
      return (
        <g transform={`translate(${x},1310)`}>
          <line x1={0} y1={0} x2={0} y2={-230} {...st} />
          <rect x={-50} y={-12} width={100} height={12} fill="#F7D9B5" {...st} />
          <g transform={`translate(0,-230) rotate(${a})`}>
            <line x1={-110} y1={0} x2={110} y2={0} {...st} />
            <g transform={`translate(-110,0) rotate(${-a})`}>
              <line x1={0} y1={0} x2={0} y2={60} {...st} />
              <path d="M-45,60 Q0,95 45,60 Z" fill="#FBE7A1" {...st} />
            </g>
            <g transform={`translate(110,0) rotate(${-a})`}>
              <line x1={0} y1={0} x2={0} y2={60} {...st} />
              <path d="M-45,60 Q0,95 45,60 Z" fill="#FBE7A1" {...st} />
            </g>
          </g>
        </g>
      );
    }
    case 'clock':
      return (
        <g transform={`translate(${x},1060)`}>
          <circle r={90} fill="#FFFFFF" {...st} />
          <line x1={0} y1={0} x2={0} y2={-60} {...st} transform={`rotate(${k * 60})`} />
          <line x1={0} y1={0} x2={40} y2={0} {...st} transform={`rotate(${k * 5})`} />
          <circle r={8} fill={ink} />
        </g>
      );
    case 'door':
      return (
        <g transform={`translate(${x},1310)`}>
          <path
            d="M-80,0 L-80,-230 A80,80 0 0,1 80,-230 L80,0 Z"
            fill="#FBE7A1"
            opacity={0.6 + 0.4 * Math.abs(Math.sin(k * 2))}
            {...st}
          />
          <path d="M-80,0 L-80,-230 A80,80 0 0,1 80,-230 L80,0" fill="none" {...st} />
        </g>
      );
    case 'heart': {
      const s = 1 + Math.sin(k * 4) * 0.06;
      return (
        <g transform={`translate(${x},900) scale(${s})`}>
          <path d="M0,40 C-90,-20 -60,-100 0,-60 C60,-100 90,-20 0,40 Z" fill="#F3B8B8" {...st} />
        </g>
      );
    }
    case 'rain':
      return (
        <g>
          {Array.from({length: 26}, (_, i) => {
            const xx = (i * 97) % W;
            const yy = ((k * 600 + i * 173) % 900) + 300;
            return (
              <line
                key={i}
                x1={xx}
                y1={yy}
                x2={xx - 8}
                y2={yy + 34}
                stroke="#7FB3D5"
                strokeWidth={5}
                strokeLinecap="round"
              />
            );
          })}
        </g>
      );
    case 'dunes':
      return (
        <path
          d="M-10,1310 Q200,1180 420,1270 Q640,1170 860,1260 Q980,1220 1090,1250 L1090,1310 Z"
          fill="#F4D7A8"
          {...st}
        />
      );
    default:
      return null;
  }
};

const PersonSvg: React.FC<{
  cx: number;
  feet: number;
  action: LightMotionAction;
  t: number;
  scale: number;
  flip?: boolean;
  ink: string;
  characterStyle?: LightMotionCharacterStyle;
  accent?: string;
}> = ({cx, feet, action, t, scale, flip = false, ink, characterStyle = 'thobe', accent = DEFAULT_ACCENT}) => {
  const st = {stroke: ink, strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const};
  const white = '#FFFFFF';
  const outfitFill = characterStyle === 'modern' ? '#1E2430' : white;
  const breath = Math.sin(t * 2.4) * 2;
  let lx1 = -16;
  let lx2 = 16;
  let bob = 0;
  let headDy = 0;
  if (action === 'walk') {
    const sw = Math.sin(t * 7) * 14;
    lx1 = -16 + sw;
    lx2 = 16 - sw;
    bob = Math.abs(Math.sin(t * 7)) * -6;
  }
  const sh = -285 + breath;
  const sitDy = action === 'sit' ? 40 : 0;
  const flipSign = flip ? -1 : 1;

  let arms: React.ReactNode;
  if (action === 'dua') {
    const lift = Math.sin(t * 1.5) * 4;
    arms = (
      <>
        <path d={`M-36,${sh + 10} Q-70,-200 -46,${-225 + lift}`} fill="none" {...st} />
        <path d={`M36,${sh + 10} Q70,-200 46,${-225 + lift}`} fill="none" {...st} />
        <ellipse cx={-44} cy={-232 + lift} rx={16} ry={10} fill={white} {...st} />
        <ellipse cx={44} cy={-232 + lift} rx={16} ry={10} fill={white} {...st} />
      </>
    );
  } else if (action === 'point' || action === 'look_up') {
    const up = action === 'look_up';
    if (up) headDy = -6;
    arms = (
      <>
        <path d={`M-36,${sh + 10} Q-52,-200 -44,-150`} fill="none" {...st} />
        <path d={`M36,${sh + 10} L${up ? 70 : 120},${up ? -420 : -270}`} fill="none" {...st} />
      </>
    );
  } else if (action === 'think') {
    arms = (
      <>
        <path d={`M-36,${sh + 10} Q-52,-200 -44,-150`} fill="none" {...st} />
        <path d={`M36,${sh + 10} Q60,-230 14,-300`} fill="none" {...st} />
      </>
    );
  } else {
    const sw = action === 'walk' ? Math.sin(t * 7) * 10 : 0;
    arms = (
      <>
        <path d={`M-36,${sh + 10} Q-54,-200 ${-46 - sw},-150`} fill="none" {...st} />
        <path d={`M36,${sh + 10} Q54,-200 ${46 + sw},-150`} fill="none" {...st} />
      </>
    );
  }

  return (
    <g transform={`translate(${cx},${feet + bob + sitDy}) scale(${scale * flipSign},${scale})`}>
      {action === 'sit' ? (
        <path d="M-60,-10 Q0,20 60,-10" fill="none" {...st} />
      ) : (
        <>
          <line x1={lx1} y1={-48} x2={lx1} y2={0} {...st} />
          <line x1={lx2} y1={-48} x2={lx2} y2={0} {...st} />
        </>
      )}
      {characterStyle === 'modern' ? (
        <>
          <path d={`M-36,${sh} L-44,-120 L44,-120 L36,${sh} Q0,${sh - 12} -36,${sh} Z`} fill={outfitFill} {...st} />
          <rect x={-32} y={-120} width={64} height={74} rx={8} fill="#334155" {...st} />
          <line x1={0} y1={sh} x2={0} y2={-120} stroke={accent} strokeWidth={4} />
        </>
      ) : (
        <>
          <path d={`M-38,${sh} Q-50,-150 -52,-48 L52,-48 Q50,-150 38,${sh} Q0,${sh - 14} -38,${sh} Z`} fill={white} {...st} />
          <line x1={0} y1={sh - 4} x2={0} y2={sh + 60} stroke={ink} strokeWidth={3} />
        </>
      )}
      {arms}
      <g transform={`translate(0,${headDy})`}>
        {characterStyle === 'modern' ? (
          <>
            <circle cx={0} cy={sh - 46} r={27} fill="#F8FAFC" {...st} />
            <path d={`M-26,${sh - 56} Q0,${sh - 86} 26,${sh - 56} Q0,${sh - 66} -26,${sh - 56} Z`} fill={ink} />
          </>
        ) : (
          <>
            <path
              d={`M-40,${sh - 6} Q-44,${sh - 80} 0,${sh - 92} Q44,${sh - 80} 40,${sh - 6} Q0,${sh - 30} -40,${sh - 6} Z`}
              fill={white}
              {...st}
            />
            <circle cx={0} cy={sh - 46} r={25} fill="#FFFFFF" {...st} />
            <path d={`M-30,${sh - 72} Q0,${sh - 84} 30,${sh - 72}`} fill="none" stroke={ink} strokeWidth={8} strokeLinecap="round" />
          </>
        )}
      </g>
    </g>
  );
};

function resolveSceneWords(sc: LightMotionScene): {w: string; s: number}[] {
  const arWords = (sc.ar || '').split(/\s+/).filter(Boolean);
  if (!arWords.length) return [];
  if (sc.words && sc.words.length === arWords.length) {
    const matchesAr = sc.words.every((wd, i) => wd.w.trim() === arWords[i]);
    if (matchesAr) return sc.words;
  }
  const dur = Math.max(0.5, (sc.end - sc.start) * 0.78);
  return arWords.map((w, i) => ({w, s: sc.start + (dur * i) / arWords.length}));
}

function isHighlightedWord(sc: LightMotionScene, w: string): boolean {
  if (!sc.highlight || !sc.highlight.length) return false;
  const cleanW = stripArabicDecorations(w);
  if (!cleanW) return false;
  return sc.highlight.some((h) => {
    const cleanH = stripArabicDecorations(h);
    return cleanH.length > 0 && cleanW.includes(cleanH);
  });
}

function avoidCharacterOverlap(propName: LightMotionPropName, rawX: number, charX: number, hasCharacter: boolean): number {
  if (!hasCharacter || propName === 'rain' || propName === 'dunes') return rawX;
  const minDist = 230;
  if (Math.abs(rawX - charX) >= minDist) return rawX;
  return rawX <= charX ? Math.max(150, charX - 310) : Math.min(930, charX + 310);
}

export interface LightMotionFrameProps {
  scenes: LightMotionScene[];
  t: number;
  identity: LightMotionIdentity;
  speakerName?: string;
  showWatermark: boolean;
  fontFamily?: string;
  revealAllWords?: boolean;
  world?: LightMotionWorld;
  visualStyle?: LightMotionVisualStyle;
  characterStyle?: LightMotionCharacterStyle;
}

export const LightMotionFrame: React.FC<LightMotionFrameProps> = ({
  scenes,
  t,
  identity,
  speakerName,
  showWatermark,
  fontFamily = '"Cairo", "Alexandria", sans-serif',
  revealAllWords = false,
  world = 'islamic_courtyard',
  visualStyle = 'illustrated',
  characterStyle = 'thobe',
}) => {
  const isDarkCard = visualStyle === 'editorial_dark';
  const ink = isDarkCard ? '#F4F4F5' : identity.inkColor || DEFAULT_INK;
  const lineInk = isDarkCard ? '#1E293B' : identity.inkColor || DEFAULT_INK;
  const accent = identity.accentColor || DEFAULT_ACCENT;
  const charScale = identity.characterSize === 'large' ? 1.35 : 1.15;

  const sc =
    scenes.find((item) => t >= item.start && t < item.end) ||
    scenes[scenes.length - 1];
  if (!sc) return null;

  const k = Math.max(0, t - sc.start);
  const dur = Math.max(0.1, sc.end - sc.start);
  const basePal = getTimePalette(sc.timeOfDay || 'day', accent);
  const pal = isDarkCard
    ? {sky: ['#0D111C', '#1A2338'] as [string, string], orb: accent, night: true}
    : visualStyle === 'warm_paper'
    ? {sky: ['#F5EFE4', '#FDFBF7'] as [string, string], orb: '#F4D48A', night: false}
    : basePal;
  const st = {stroke: lineInk, strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const};

  const hasCharacter = sc.action !== 'none' && !sc.isTitle;
  let charX = 540;
  let flip = false;
  if (sc.action === 'walk') {
    const from = sc.fromX ?? 300;
    const to = sc.toX ?? 780;
    charX = lerp(from, to, easeInOut(k / dur));
    flip = to < from;
  }

  const firstCaptionScene = scenes.find((x) => Boolean(x.ar));
  const cardIn = revealAllWords ? 1 : firstCaptionScene ? easeBack((t - firstCaptionScene.start) / 0.45) : 0;
  const words = resolveSceneWords(sc);
  const arLen = (sc.ar || '').length;
  const arFontSize = arLen > 85 ? 40 : arLen > 65 ? 45 : arLen > 45 ? 50 : 56;

  const footerItems: string[] = [];
  if (identity.showSpeakerName && speakerName?.trim()) {
    footerItems.push(speakerName.trim());
  }
  if (showWatermark) {
    footerItems.push('صُنع بواسطة HEQ');
  }

  const lanternAngle = Math.sin(t * 1.6) * 5;
  const sunPulse = 1 + Math.sin(t * 1.2) * 0.02;
  const cloudSpan = W + 500;
  const skyGradId = `lm-sky-${sc.timeOfDay}-${accent.replace('#', '')}`;

  return (
    <div
      style={{
        position: 'relative',
        width: W,
        height: H,
        overflow: 'hidden',
        fontFamily,
        background: pal.sky[0],
      }}
    >
      {/* Background SVG */}
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <defs>
          <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.sky[0]} />
            <stop offset="100%" stopColor={pal.sky[1]} />
          </linearGradient>
        </defs>
        <rect width={W} height={1100} fill={`url(#${skyGradId})`} />

        {pal.night ? (
          <>
            {Array.from({length: 26}, (_, i) => {
              const x = (i * 337) % W;
              const y = 80 + ((i * 191) % 700);
              const o = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + i));
              return <circle key={i} cx={x} cy={y} r={3 + (i % 3)} fill="#FFF6D5" opacity={o} />;
            })}
            <g transform="translate(820,330)">
              <circle r={95} fill={pal.orb} {...st} />
              <circle cx={40} cy={-25} r={85} fill={pal.sky[0]} />
            </g>
          </>
        ) : (
          <g transform={`translate(820,330) scale(${sunPulse})`}>
            <circle r={120} fill={pal.orb} opacity={0.35} />
            <circle r={95} fill={pal.orb} {...st} />
          </g>
        )}

        {[
          [0, 170, 1.0, 14],
          [520, 300, 0.8, 9],
          [260, 520, 1.15, 11],
          [880, 640, 0.7, 7],
        ].map(([x0, y, sc2, sp], idx) => {
          const x = ((x0 + t * sp) % cloudSpan) - 250;
          return (
            <g key={idx} transform={`translate(${x},${y}) scale(${sc2})`}>
              <path
                d="M0,60 a30,30 0 0,1 32,-30 a42,42 0 0,1 78,-14 a34,34 0 0,1 60,22 a24,24 0 0,1 26,22 z"
                fill="#FFFFFF"
                {...st}
              />
            </g>
          );
        })}

        {!pal.night &&
          [0, 1, 2].map((i) => {
            const bx = ((t * 40 + i * 60) % (W + 200)) - 100;
            const by = 560 - i * 22 + Math.sin(t * 3 + i) * 6;
            return (
              <path
                key={i}
                d={`M${bx},${by} q10,-10 18,0 q8,-10 18,0`}
                fill="none"
                stroke={ink}
                strokeWidth={3}
              />
            );
          })}

        {world === 'islamic_courtyard' && (
          <>
            <DomeSvg x={300} base={1050} w={300} fill="#FFFFFF" ink={lineInk} accent={accent} />
            <MinaretSvg x={690} base={1050} h={380} fill="#F7D9B5" ink={lineInk} accent={accent} />
            <DomeSvg x={880} base={1050} w={180} fill="#E7E2F6" ink={lineInk} accent={accent} />

            {/* Wall */}
            <rect x={-10} y={1060} width={W + 20} height={250} fill="#F7EEDC" {...st} />
            <rect x={-10} y={1040} width={W + 20} height={26} fill="#FFFFFF" {...st} />
            {Array.from({length: 27}, (_, idx) => (
              <path
                key={idx}
                d={`M${idx * 40},1053 l20,-9 l20,9`}
                fill="none"
                stroke={lineInk}
                strokeWidth={3}
              />
            ))}
            {[
              [180, 0],
              [540, 1],
              [900, 2],
            ].map(([x, i]) => {
              const w = 190;
              const top = 1120;
              return (
                <path
                  key={x}
                  d={`M${x - w / 2},1310 L${x - w / 2},${top + w / 2} A${w / 2},${w / 2} 0 0,1 ${x + w / 2},${top + w / 2} L${x + w / 2},1310 Z`}
                  fill={ARCH_COLS[i % ARCH_COLS.length]}
                  {...st}
                />
              );
            })}

            {/* Tiled floor */}
            <rect x={0} y={1300} width={W} height={H - 1300} fill="#FBF3E4" />
            {Array.from({length: 12}, (_, r) =>
              Array.from({length: 18}, (_, ci) => {
                const c = ci - 1;
                const dw = 72;
                const dh = 56;
                const cx = c * dw + (r % 2 ? dw / 2 : 0);
                const cy = 1320 + ((r * dh) / 2) * 1.9;
                const col = TILE_COLS[(c * 3 + r * 2 + 99) % TILE_COLS.length];
                return (
                  <path
                    key={`${r}-${ci}`}
                    d={`M${cx},${cy - dh / 2} L${cx + dw / 2 - 4},${cy} L${cx},${cy + dh / 2} L${cx - dw / 2 + 4},${cy} Z`}
                    fill={col}
                    stroke="#FFFFFF"
                    strokeWidth={5}
                  />
                );
              })
            )}
          </>
        )}

        {world === 'modern_studio' && (
          <>
            <circle cx={540} cy={720} r={420} fill={accent} opacity={isDarkCard ? 0.09 : 0.14} />
            <circle cx={540} cy={720} r={280} fill="none" stroke={accent} strokeWidth={3} opacity={0.35} />
            {/* Studio arched backdrop panels */}
            <rect x={110} y={540} width={220} height={770} rx={110} fill={isDarkCard ? '#161F33' : '#FFFFFF'} opacity={0.85} {...st} />
            <rect x={750} y={620} width={220} height={690} rx={110} fill={isDarkCard ? '#161F33' : '#F4F1EA'} opacity={0.85} {...st} />
            {/* Clean architectural floor */}
            <rect x={0} y={1300} width={W} height={H - 1300} fill={isDarkCard ? '#090D16' : '#EFECE6'} />
            <line x1={0} y1={1300} x2={W} y2={1300} stroke={accent} strokeWidth={5} opacity={0.65} />
          </>
        )}

        {world === 'nature_horizon' && (
          <>
            {/* Layered mountains */}
            <path d="M-20,1150 L240,760 L520,1080 L810,720 L1100,1120 L1100,1310 L-20,1310 Z" fill={isDarkCard ? '#1C2840' : '#D4E2D4'} {...st} />
            <path d="M-20,1240 Q270,1040 560,1190 Q830,1060 1100,1210 L1100,1310 L-20,1310 Z" fill={isDarkCard ? '#141E30' : '#E9D5B4'} {...st} />
            {/* Organic ground */}
            <rect x={0} y={1300} width={W} height={H - 1300} fill={isDarkCard ? '#0C1220' : '#F3E5CE'} />
          </>
        )}

        {world === 'city_dusk' && (
          <>
            {/* Stylized minimalist city skyline */}
            {[
              [40, 740, 150, 570],
              [210, 620, 170, 690],
              [410, 820, 130, 490],
              [570, 580, 180, 730],
              [780, 700, 140, 610],
              [935, 790, 130, 520],
            ].map(([bx, by, bw, bh], idx) => (
              <g key={idx}>
                <rect x={bx} y={by} width={bw} height={bh} rx={12} fill={isDarkCard ? '#182236' : '#DCE4EE'} {...st} />
                <rect x={bx + 26} y={by + 48} width={28} height={28} rx={4} fill={accent} opacity={0.75} />
                <rect x={bx + bw - 54} y={by + 48} width={28} height={28} rx={4} fill={accent} opacity={0.45} />
                <rect x={bx + 26} y={by + 110} width={28} height={28} rx={4} fill={accent} opacity={0.45} />
                <rect x={bx + bw - 54} y={by + 110} width={28} height={28} rx={4} fill={accent} opacity={0.8} />
              </g>
            ))}
            <rect x={0} y={1300} width={W} height={H - 1300} fill={isDarkCard ? '#0A0F1A' : '#E6EAF0'} />
            <line x1={0} y1={1300} x2={W} y2={1300} stroke={lineInk} strokeWidth={5} />
          </>
        )}

        {world === 'editorial_abstract' && (
          <>
            {/* Concentric editorial rings + light beams */}
            {[240, 380, 520].map((rad, idx) => (
              <circle
                key={rad}
                cx={540}
                cy={760}
                r={rad + Math.sin(t + idx) * 8}
                fill="none"
                stroke={accent}
                strokeWidth={3}
                opacity={0.28 - idx * 0.06}
              />
            ))}
            <polygon points="540,120 820,1300 260,1300" fill={accent} opacity={0.07} />
            <rect x={0} y={1300} width={W} height={H - 1300} fill={isDarkCard ? '#080B12' : '#F4F1EA'} />
            <line x1={120} y1={1300} x2={960} y2={1300} stroke={accent} strokeWidth={4} opacity={0.6} />
          </>
        )}

        {pal.night && !isDarkCard && <rect width={W} height={H} fill="#1B2550" opacity={0.28} />}

        {/* Hanging Lantern only for Islamic Courtyard */}
        {world === 'islamic_courtyard' && (
          <g transform={`translate(990,0) rotate(${lanternAngle})`}>
            {pal.night && <circle cx={0} cy={250} r={90} fill="#FBE7A1" opacity={0.35} />}
            <line x1={0} y1={0} x2={0} y2={170} {...st} />
            <path d="M-34,180 L34,180 L44,290 L-44,290 Z" fill="#F4C46A" {...st} />
            <path d="M-22,180 L0,150 L22,180 Z" fill="#E59A3C" {...st} />
            <rect x={-48} y={288} width={96} height={16} rx={6} fill="#E59A3C" {...st} />
          </g>
        )}
      </svg>

      {/* Foreground SVG (Props + Character) */}
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{position: 'absolute', inset: 0}}>
        {(sc.props || []).slice(0, 3).map((p, i) => {
          const name: LightMotionPropName = typeof p === 'string' ? p : p.name;
          const defaultSlot = [215, 865, 215][i % 3];
          const rawX = typeof p === 'object' && p.x != null ? p.x : defaultSlot;
          const x = avoidCharacterOverlap(name, rawX, charX, hasCharacter);
          const pop = revealAllWords ? 1 : easeBack(k / 0.5);
          const pivotY = name === 'heart' ? 900 : name === 'clock' ? 1060 : 1310;
          return (
            <g key={`${name}-${i}`} transform={`translate(${x},${pivotY}) scale(${pop}) translate(${-x},${-pivotY})`}>
              <PropSvg name={name} x={x} k={k} ink={ink} accent={accent} />
            </g>
          );
        })}

        {hasCharacter && (
          <>
            <PersonSvg
              cx={charX}
              feet={1300}
              action={sc.action || 'stand'}
              t={t}
              scale={charScale}
              flip={flip}
              ink={lineInk}
              characterStyle={characterStyle}
              accent={accent}
            />
            {sc.companion && (
              <PersonSvg
                cx={charX + (flip ? 220 : -220)}
                feet={1300}
                action="stand"
                t={t + 1}
                scale={charScale * 0.92}
                ink={lineInk}
                characterStyle={characterStyle}
                accent={accent}
              />
            )}
          </>
        )}
      </svg>

      {/* Title Overlay */}
      {sc.isTitle && (
        <div
          style={{
            position: 'absolute',
            left: 70,
            right: 70,
            top: 300,
            textAlign: 'center',
            direction: 'rtl',
            fontWeight: 800,
            fontSize: 92,
            lineHeight: 1.3,
            color: accent,
            WebkitTextStroke: `5px ${ink}`,
            paintOrder: 'stroke fill',
            opacity: revealAllWords ? 1 : easeOut(k / 0.4),
            transform: `scale(${revealAllWords ? 1 : easeBack(k / 0.6)})`,
          }}
        >
          {sc.title || sc.ar}
        </div>
      )}

      {/* Top Verse / Hadith Source Badge */}
      {sc.badge && (
        <div
          style={{
            position: 'absolute',
            top: 112,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#FFFFFF',
            border: `4px solid ${ink}`,
            borderRadius: 40,
            padding: '10px 34px',
            fontWeight: 800,
            fontSize: 36,
            color: ink,
            whiteSpace: 'nowrap',
            direction: 'rtl',
            opacity: revealAllWords ? 1 : easeOut(k / 0.4),
          }}
        >
          {sc.badge}
        </div>
      )}

      {/* Caption Card */}
      {sc.ar && !sc.isTitle && (
        <div
          style={{
            position: 'absolute',
            left: 60,
            right: 60,
            top: 1338,
            minHeight: 185,
            maxHeight: 450,
            overflow: 'hidden',
            background: isDarkCard ? 'rgba(17, 24, 39, 0.92)' : visualStyle === 'warm_paper' ? '#FFFDF8' : '#FFFFFF',
            border: isDarkCard ? `3px solid ${accent}` : `4px solid ${lineInk}`,
            borderRadius: 34,
            boxShadow: isDarkCard ? '0 18px 50px rgba(0,0,0,0.45)' : '0 10px 0 rgba(0,0,0,0.08)',
            padding: '28px 42px 26px',
            boxSizing: 'border-box',
            textAlign: 'center',
            transform: `scale(${Math.max(0, cardIn)})`,
          }}
        >
          <div
            dir="rtl"
            style={{
              direction: 'rtl',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'baseline',
              columnGap: 14,
              rowGap: 4,
              fontWeight: 800,
              fontSize: arFontSize,
              lineHeight: 1.48,
              color: ink,
              overflowWrap: 'break-word',
            }}
          >
            {words.map((wd, idx) => {
              const a = revealAllWords ? 1 : clamp((t - wd.s) / 0.18);
              const y = revealAllWords ? 0 : (1 - easeOut(a)) * 14;
              const col = isHighlightedWord(sc, wd.w) ? accent : ink;
              return (
                <span
                  key={`${idx}-${wd.w}`}
                  style={{
                    display: 'inline-block',
                    opacity: a,
                    transform: `translateY(${y}px)`,
                    color: col,
                  }}
                >
                  {wd.w}
                </span>
              );
            })}
          </div>
          {sc.en && (
            <div
              style={{
                direction: 'ltr',
                fontWeight: 400,
                fontSize: sc.en.length > 110 ? 22 : 26,
                color: '#5F5F5F',
                marginTop: 10,
                lineHeight: 1.38,
                opacity: revealAllWords ? 1 : clamp((k - 0.3) / 0.4),
              }}
            >
              {sc.en}
            </div>
          )}
        </div>
      )}

      {/* Footer: Speaker Name (per-video) + Watermark */}
      {footerItems.length > 0 && (
        <div
          style={{
            position: 'absolute',
            bottom: 42,
            left: 48,
            right: 48,
            textAlign: 'center',
            fontSize: 26,
            fontWeight: 700,
            color: ink,
            opacity: 0.78,
            direction: 'rtl',
          }}
        >
          {footerItems.join('  ·  ')}
        </div>
      )}
    </div>
  );
};

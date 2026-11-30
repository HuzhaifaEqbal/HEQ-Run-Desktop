import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {TemplateFrame} from '@motion/lightmotion/TemplateFrame';
import {drawCharacter} from '@motion/characterEngine';
import {drawAnyProp} from '@motion/Prop';
import {drawPlace} from '@motion/placeEngine';
import {drawStoryProp} from '@motion/storyPropEngine';
import {SET_HEIGHT, SET_WIDTH, drawSet} from '@motion/setEngine';
import type {LightMotionScene, LightMotionTemplate} from '../lightmotion/spec';
import {RIGS_BY_SLUG, SETS_BY_SLUG} from './catalog';

// Still thumbnails drawn by the same engines as the video. Each one draws only once it scrolls into view,
// so a panel of a hundred items stays light.

const useVisible = <T extends Element>() => {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || visible) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), {rootMargin: '200px'});
    io.observe(node);
    return () => io.disconnect();
  }, [visible]);
  return [ref, visible] as const;
};

type Palette = LightMotionTemplate['palette'];

export const LibThumb: React.FC<{value: string; size: number; palette: Palette}> = ({value, size, palette}) => {
  const [box, visible] = useVisible<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !visible) return;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const i = value.indexOf(':');
    const kind = value.slice(0, i);
    const id = value.slice(i + 1);
    ctx.save();
    try {
      if (kind === 'rig' || kind === 'char') drawCharacter(ctx, kind === 'rig' ? RIGS_BY_SLUG[id] ?? id : id, 'stand', 0, {skin: '#D9A77C', cloth: palette.accent2, accent: palette.accent, ink: '#17120F', paper: '#E9E2D0', noGround: true});
      else if (kind === 'prop') drawAnyProp(ctx, id, 'idle', 40, {primary: palette.accent, secondary: palette.accent2, highlight: '#FFFFFF', deep: palette.background, text: palette.ink});
      else if (kind === 'story') drawStoryProp(ctx, id, 'idle', 40, {main: palette.accent, second: palette.accent2, accent: palette.accent2, ink: '#2B2B2B', paper: '#FDF6E3'});
      else if (kind === 'place') drawPlace(ctx, id, 'day', 40, {wall: '#F4EBDD', roof: palette.accent, accent: palette.accent2, ink: '#2B2B2B', paper: '#FDF6E7'});
    } catch {
      // A drawing that fails stays empty.
    }
    ctx.restore();
  }, [value, visible, palette.accent, palette.accent2]);
  const person = value.startsWith('rig:') || value.startsWith('char:');
  return (
    <div ref={box} style={{width: size, height: size, overflow: 'hidden'}}>
      {visible && (
        <canvas ref={canvas} width={size * 2} height={size * 2} style={{width: size, height: size, display: 'block', transform: person ? 'scale(1.35)' : undefined, transformOrigin: '50% 94%'}} />
      )}
    </div>
  );
};

export const SetThumb: React.FC<{value: string; width: number}> = ({value, width}) => {
  const [box, visible] = useVisible<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const height = Math.round((width * SET_HEIGHT) / SET_WIDTH) + 16;
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    const set = SETS_BY_SLUG[value.slice(4)];
    if (!ctx || !visible || !set) return;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.fillStyle = set.palette.sky ?? '#222';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const scale = ctx.canvas.width / SET_WIDTH;
    ctx.save();
    ctx.translate(0, ctx.canvas.height - SET_HEIGHT * scale);
    drawSet(ctx, set as never, scale, 0, 0, false);
    ctx.restore();
  }, [value, visible]);
  return (
    <div ref={box} style={{width, height}}>
      {visible && <canvas ref={canvas} width={width * 2} height={height * 2} style={{width, height, display: 'block'}} />}
    </div>
  );
};

export const TplThumb: React.FC<{template: LightMotionTemplate; scenes: LightMotionScene[]; t: number; width: number}> = ({template, scenes, t, width}) => {
  const [box, visible] = useVisible<HTMLDivElement>();
  const scale = width / 1080;
  return (
    <div ref={box} dir="ltr" style={{width, height: (width * 16) / 9, position: 'relative', overflow: 'hidden', background: template.palette.background}}>
      {visible && (
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${scale})`, transformOrigin: 'top left'}}>
          <TemplateFrame template={template} scenes={scenes} t={t} identity={{accentColor: template.palette.accent, showSpeakerName: false, characterSize: 'normal'}} showWatermark={false} revealAllWords />
        </div>
      )}
    </div>
  );
};

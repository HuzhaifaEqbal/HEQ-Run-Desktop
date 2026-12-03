import React, { useEffect, useRef } from 'react';
import { drawIcon, drawProp, drawWordmark, type IconState } from './heqIconsEngine';
import { drawPersona } from '../live/personasEngine';

// HEQ Run's animated icons (src/icons/heqIconsEngine.js, drawn by Argun in the studio palette).
// - StepIcon: the small icon of one step (read, write, terminal…) and the result icons (done, failed…).
// - HajeenAtWork: Hajeen's persona with the step's object in hand (a pen, a book, a magnifier…).
// - Wordmark: the moving "HEQ Run" / "HEQ" letters, for places with no icon of their own.
// Only a running step loops; done and failed play their 1-second ending once and stop, so long chats stay light.

// Which icon each agent tool uses.
const TOOL_ICON: Record<string, string> = {
  read_file: 'read',
  write_file: 'write',
  edit_file: 'edit',
  delete_file: 'delete',
  move_file: 'move',
  list_project_files: 'files',
  find_files: 'files',
  map_workspace_project: 'files',
  grep_search: 'search',
  search_knowledge: 'search',
  run_command: 'terminal',
  web_search: 'web',
  fetch_url: 'web',
  browser_open: 'browser',
  browser_snapshot: 'browser',
  browser_scroll: 'browser',
  browser_console: 'browser',
  browser_click: 'browser-click',
  browser_type: 'browser-click',
  screen_look: 'screen',
  computer_click: 'mouse',
  computer_drag: 'mouse',
  computer_scroll: 'mouse',
  computer_type: 'keyboard',
  computer_key: 'keyboard',
  open_on_computer: 'open',
  email_search: 'mail',
  email_read: 'mail',
  email_draft: 'mail',
  preview_site: 'preview',
  builder_build: 'build',
  builder_fix: 'build',
  builder_build_video: 'compose',
  builder_fix_video: 'compose',
  write_script: 'script',
  plan_video: 'plan',
  import_files: 'import',
  measure_audio: 'audio',
  inspect_video_file: 'video-inspect',
  probe_media: 'video-inspect',
  make_contact_sheet: 'video-inspect',
  cut_video_clip: 'cut',
  compose_video: 'compose',
  check_video: 'check',
  render_video: 'render',
  read_skill: 'skill',
  save_skill: 'skill',
  publish_to_heq_link: 'publish',
};
export const iconForTool = (tool: string) => TOOL_ICON[tool] || 'think';

const theme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Runs `paint(frame)`: a 30 fps loop while running, the 0-30 ending once for done/failed, frame 0 otherwise.
function useCanvasLoop(paint: (ctx: CanvasRenderingContext2D, frame: number) => void, state: IconState, deps: unknown[]) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const draw = (frame: number) => {
      ctx.clearRect(0, 0, c.width, c.height);
      paint(ctx, frame);
    };
    if (state === 'idle' || reduced()) {
      draw(state === 'done' || state === 'failed' ? 30 : 0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const frame = Math.floor(((now - start) / 1000) * 30);
      if (state === 'running') {
        draw(frame % 120);
        raf = requestAnimationFrame(tick);
      } else {
        draw(Math.min(frame, 30));
        if (frame < 30) raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, ...deps]);
  return canvas;
}

const px = (size: number) => Math.round(size * Math.min(window.devicePixelRatio || 1, 2));

export function StepIcon({ id, state, size = 18, label }: { id: string; state: IconState; size?: number; label?: string }) {
  const canvas = useCanvasLoop((ctx, frame) => drawIcon(ctx, id, state, frame, theme()), state, [id]);
  return (
    <canvas
      ref={canvas}
      width={px(size)}
      height={px(size)}
      style={{ width: size, height: size, display: 'block', flex: 'none' }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

// Hajeen in front of the step's object. The object is drawn first, then the persona on top, scaled into the circle
// the icon engine leaves for him (centre 206,236, radius 150 in its 512 space; the persona is drawn at 256,256, ~142).
export function HajeenAtWork({ persona, icon, state = 'running', size = 72 }: { persona: string; icon: string; state?: IconState; size?: number }) {
  const face = useRef<HTMLCanvasElement | null>(null);
  const canvas = useCanvasLoop(
    (ctx, frame) => {
      const w = ctx.canvas.width;
      drawProp(ctx, icon, state, frame, theme());
      if (!face.current || face.current.width !== w) {
        face.current = document.createElement('canvas');
        face.current.width = w;
        face.current.height = w;
      }
      const f = face.current.getContext('2d')!;
      f.clearRect(0, 0, w, w);
      drawPersona(f, persona, icon === 'think' ? 'thinking' : icon === 'audio' ? 'listening' : 'idle', frame, 0, theme());
      const s = 150 / 142;
      const d = w * s;
      ctx.drawImage(face.current, (206 / 512) * w - d / 2, (236 / 512) * w - d / 2, d, d);
    },
    state,
    [persona, icon]
  );
  return <canvas ref={canvas} width={px(size)} height={px(size)} style={{ width: size, height: size, display: 'block', flex: 'none' }} aria-hidden="true" />;
}

export function Wordmark({ text = 'HEQ Run', mode = 'wave', size = 120 }: { text?: 'HEQ Run' | 'HEQ'; mode?: 'wave' | 'pop' | 'pulse' | 'still'; size?: number }) {
  const canvas = useCanvasLoop((ctx, frame) => drawWordmark(ctx, text, mode, frame, theme()), mode === 'still' ? 'idle' : mode === 'pop' ? 'done' : 'running', [text, mode]);
  return <canvas ref={canvas} width={px(size)} height={px(size)} style={{ width: size, height: size, display: 'block' }} role="img" aria-label={text} />;
}

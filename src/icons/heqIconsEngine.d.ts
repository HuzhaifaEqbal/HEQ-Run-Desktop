export type IconState = 'running' | 'done' | 'failed' | 'idle';
export type IconTheme = 'dark' | 'light';
export const ICONS: { id: string; nameAr: string; nameEn: string }[];
export function drawIcon(ctx: CanvasRenderingContext2D, id: string, state: IconState, frame: number, theme: IconTheme): void;
export function drawProp(ctx: CanvasRenderingContext2D, id: string, state: IconState, frame: number, theme: IconTheme): void;
export function drawWordmark(ctx: CanvasRenderingContext2D, text: 'HEQ Run' | 'HEQ', mode: 'wave' | 'pop' | 'pulse' | 'still', frame: number, theme: IconTheme): void;

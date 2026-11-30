// Types for the generated welcome scenes engine (welcomeEngine.js).
export type WelcomePalette = { ink: string; soft: string; line: string; accent: string; ok: string; bad: string };
export function drawWelcomeScene(ctx: CanvasRenderingContext2D, name: string, frame: number, palette: WelcomePalette): void;
export function getHajeenAnchor(name: string, frame: number): { x: number; y: number; scale: number };

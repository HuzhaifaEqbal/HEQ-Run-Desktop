// Types for the generated personas engine (personasEngine.js).
export type PersonaState = 'idle' | 'listening' | 'speaking' | 'thinking';
export const PERSONAS: { id: string; nameAr: string; nameEn: string; traitAr: string; gender: 'male' | 'female' }[];
export function drawPersona(ctx: CanvasRenderingContext2D, id: string, state: PersonaState, frame: number, level: number, theme: 'dark' | 'light'): void;

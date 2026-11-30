/// <reference types="vite/client" />
// The studio imports the HEQ Run motion package through the "@motion" alias (vite.config.ts).
// Its sources are checked in their own project, so here they are typed only as far as the studio uses them.
declare module '@motion/lightmotion/TemplateFrame' {
  import type {FC} from 'react';
  // The template and scene shapes are the ones in src/lightmotion/spec.ts.
  export const TemplateFrame: FC<{
    template: any;
    scenes: any[];
    t: number;
    identity: {accentColor: string; showSpeakerName: boolean; characterSize: 'normal' | 'large'; inkColor?: string; showWatermark?: boolean};
    speakerName?: string;
    showWatermark: boolean;
    revealAllWords?: boolean;
    layers?: any[];
    stillLayers?: boolean;
  }>;
  export function sceneDrawings(template: any, scenes: any[], index: number): string[];
}

declare module '@motion/lightmotion/Layers' {
  export type LayerState = {x: number; y: number; scale: number; rotation: number; opacity: number};
  export function layerStateAt(layer: any, local: number): LayerState;
  export function layerBox(layer: any): {w: number; h: number};
}

declare module '@motion/characterEngine' {
  export function drawCharacter(ctx: CanvasRenderingContext2D, who: unknown, pose: string, frame: number, palette: Record<string, unknown>): void;
}
declare module '@motion/Prop' {
  export function drawAnyProp(ctx: CanvasRenderingContext2D, name: string, pose: string, frame: number, palette: Record<string, string>): void;
}
declare module '@motion/placeEngine' {
  export function drawPlace(ctx: CanvasRenderingContext2D, name: string, time: string, frame: number, palette: Record<string, string>): void;
}
declare module '@motion/storyPropEngine' {
  export function drawStoryProp(ctx: CanvasRenderingContext2D, name: string, pose: string, frame: number, palette: Record<string, string>): void;
}
declare module '@motion/setEngine' {
  export type PlaceSet = {slug: string; ar: string; category: string; tags?: string[]; palette: Record<string, string>; layers: unknown[]};
  export const SET_WIDTH: number;
  export const SET_HEIGHT: number;
  export function drawSet(ctx: CanvasRenderingContext2D, set: PlaceSet, scale: number, offsetX: number, travel: number, insideCamera?: boolean): void;
}
declare module '@motion/library' {
  export type LibraryItem = {id: string; ar: string};
  export const CHARACTERS: LibraryItem[];
  export const STORY_SYMBOLS: LibraryItem[];
  export const PLACES: LibraryItem[];
}
declare module '@motion/sets.json' {
  const value: {slug: string; ar: string; category: string; tags?: string[]; palette: Record<string, string>; layers: unknown[]}[];
  export default value;
}
declare module '@motion/rigs.json' {
  const value: {slug: string; ar: string; tags?: string[]}[];
  export default value;
}
declare module '@motion/props.json' {
  const value: {id: string; ar: string; pack: number}[];
  export default value;
}

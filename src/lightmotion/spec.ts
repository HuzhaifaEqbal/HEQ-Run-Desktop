// The video is plain data: the model and the future editor both change this
// object, and the engine renders whatever it receives.
export type StyleName = 'noir' | 'gold' | 'pop' | 'sunset' | 'mint';

import type {FreeCamera, MoveKey} from './camera';

// A look is a whole visual language; style only sets its colours.
export type Look = 'classic' | 'kinetic' | 'editorial' | 'blocks' | 'cinematic' | 'phone' | 'voice' | 'story' | 'quran' | 'film' | 'free' | 'lightmotion';

export type LightMotionTimeOfDay = 'day' | 'sunset' | 'night';
export type LightMotionAction = 'stand' | 'walk' | 'dua' | 'look_up' | 'point' | 'think' | 'sit' | 'none';
export type LightMotionPropName = 'house' | 'mosque' | 'palm' | 'book' | 'scale' | 'clock' | 'door' | 'heart' | 'rain' | 'dunes';
export type LightMotionProp = LightMotionPropName | {name: LightMotionPropName; x?: number};
export type LightMotionWorld = 'islamic_courtyard' | 'modern_studio' | 'nature_horizon' | 'city_dusk' | 'editorial_abstract';
export type LightMotionVisualStyle = 'illustrated' | 'editorial_dark' | 'warm_paper';
export type LightMotionCharacterStyle = 'thobe' | 'modern';

export type LightMotionIdentity = {
  accentColor: string;
  inkColor?: string;
  showSpeakerName: boolean;
  characterSize: 'normal' | 'large';
  showWatermark?: boolean;
  socialHandle?: string | null;
};

export type LightMotionScene = {
  kind: 'lightmotion';
  seconds: number;
  start: number;
  end: number;
  isTitle?: boolean;
  title?: string;
  timeOfDay: LightMotionTimeOfDay;
  action: LightMotionAction;
  fromX?: number;
  toX?: number;
  props?: LightMotionProp[];
  companion?: boolean;
  ar: string;
  en?: string;
  highlight?: string[];
  badge?: string | null;
  words?: {w: string; s: number; e?: number}[];
  isQuran?: boolean;
  quranRef?: {surah: number; ayah: number; surahName?: string; partial?: boolean} | null;
  uncertain?: boolean;
  uncertainReason?: string | null;
  // Template videos only (same as motion/src/spec.ts): the scene's own library drawings, and its character (null = none).
  drawings?: string[];
  lead?: string | null;
};

// A free layer over the video (same as motion/src/spec.ts): a text, a library drawing or character, with keyframes.
export type LightMotionKeyframe = {t: number; x: number; y: number; scale: number; rotation: number; opacity: number};
export type LightMotionLayer = {
  id: string;
  kind: 'text' | 'drawing' | 'character' | 'image';
  value: string;
  aspect?: number;
  start: number;
  end: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  enter: string;
  pose?: string;
  text?: {font: string; size: number; color: string; background: string | null; bold: boolean};
  keyframes?: LightMotionKeyframe[];
};

// A Light Motion template (HEQ Run motion/templates/tpl_*.json). Library references are "kind:id".
export type LightMotionTemplate = {
  schemaVersion: 1;
  id: string;
  name: {ar: string; en: string};
  description: {ar: string};
  mood: string;
  topics: string[];
  world: {set: string; timeOfDay: 'day' | 'sunset' | 'night' | 'dawn'; camera: string};
  palette: {background: string; ink: string; accent: string; accent2: string; textCard: string};
  cast: {lead: string | null; support: string[]; pose?: string; position?: 'left' | 'center' | 'right'};
  props: {pool: string[]; maxPerScene: 1 | 2 | 3; entrance: string};
  text: {layout: string; font: string; size: 's' | 'm' | 'l' | 'xl'; highlight: string; align: 'center' | 'start'};
  motion: {transition: string; pace: 'slow' | 'medium' | 'fast'; sceneSeconds: [number, number]};
  decor: {frame: string; particles: string; overlay: string};
};

export type Camera = 'still' | 'zoomIn' | 'zoomOut' | 'panUp';

export type Scene = SceneBody & {prop?: string};

type SceneBody =
  | {kind: 'hook'; seconds: number; title: string; subtitle?: string}
  | {kind: 'shot'; seconds: number; caption: string; image?: string; placeholder?: string; camera?: Camera}
  | {kind: 'points'; seconds: number; title: string; points: string[]}
  | {kind: 'delivery'; seconds: number; title: string; subtitle?: string}
  | {kind: 'offer'; seconds: number; value: string; title: string}
  | {kind: 'counter'; seconds: number; value: number; suffix?: string; title: string}
  | {kind: 'rating'; seconds: number; title: string; quote?: string}
  | {kind: 'cta'; seconds: number; title: string; action: string}
  | {kind: 'statement'; seconds: number; text: string; sub?: string}
  | {kind: 'list'; seconds: number; title: string; items: string[]}
  | {kind: 'number'; seconds: number; value: number; suffix?: string; label: string}
  | {kind: 'compare'; seconds: number; title?: string; before: string; after: string}
  | {kind: 'media'; seconds: number; caption: string; image?: string; placeholder?: string}
  | {kind: 'quote'; seconds: number; text: string; by?: string}
  | {kind: 'end'; seconds: number; title: string; action: string}
  | {kind: 'beat'; seconds: number}
  | {kind: 'ayah'; seconds: number}
  | {
      kind: 'film';
      seconds: number;
      text: string;
      keywords: string[];
      sub?: string;
      stage?: string;
      textMotion?: 'words' | 'rise' | 'decrypt';
      transition?: 'none' | 'fade' | 'flash' | 'crosszoom';
      audio?: {id: string; src: string; start?: number; words?: {w: string; s: number; e: number}[]};
      set?: 'open' | 'ship' | 'harbor';
      mood: string;
      camera: {x: number; zoom: number; lift: number};
      actors: FilmActor[];
      beam?: number;
      object?: {name: string; x: number; motion: 'gather' | 'held' | 'sink'};
      compare?: {top: FilmPanel; bottom: FilmPanel};
    }
  | {
      kind: 'free';
      seconds: number;
      text: string;
      transition: string;
      // later: the colours the background drifts to by the end of the scene; vignette darkens the edges.
      background: {from: string; to: string; angle: number; texture: string; later?: {from: string; to: string}; vignette?: boolean};
      camera: FreeCamera;
      elements: FreeElement[];
      image?: {id: string; src: string; description?: string};
      set?: string;
      audio?: {id: string; src: string; start?: number; words?: {w: string; s: number; e: number}[]};
      // Several voice recordings placed in one long shot, each starting at its own second.
      voices?: SceneVoice[];
      // Short sound effects from the engine's own set, each on its own second.
      sfx?: SceneSound[];
      // Words and captions move with the camera, as part of the world.
      textInWorld?: boolean;
    }
  | {kind: 'story'; seconds: number; text: string; place: number; keywords?: string[]; bubble?: string; rain?: boolean; reveal?: boolean; pose?: string; speaker?: string}
  | LightMotionScene;

// Scenes that fill the frame with an image or a long list have no room for one.
export const allowsProp = (scene: Scene) => !['media', 'shot', 'list', 'points', 'delivery'].includes(scene.kind) && Boolean(scene.prop);

export type SceneVoice = {src: string; at: number; trim?: number; until?: number; volume?: number};
export type SceneSound = {at: number; kind: 'hit' | 'whoosh' | 'whoosh-soft' | 'tap' | 'tick' | 'pluck' | 'sweep' | 'riser' | 'pop'; volume?: number};

export type FreeElement = {
  type: 'caption' | 'word' | 'seal' | 'image' | 'character' | 'rect' | 'circle' | 'ring' | 'triangle' | 'glow' | 'prop' | 'video' | 'tap' | 'progress';
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  opacity: number;
  rotate: number;
  round: number;
  stroke: number;
  size: number;
  align: 'start' | 'center' | 'end';
  text?: string;
  keywords?: string[];
  name?: string;
  kind?: 'story' | 'place';
  variant?: 'ring' | 'emblem';
  action?: string;
  flip?: boolean;
  enter: string;
  at: number;
  dur: number;
  exit: string;
  exitAt?: number;
  loop: string;
  hidden?: boolean;
  locked?: boolean;
  keys?: MoveKey[];
  // The second each word lands (with enter "words"), for words timed to a voice; each pops in on its own beat.
  times?: number[];
  // An image or video of its own, from the project, instead of the scene's one picture.
  src?: string;
  // 'contain' keeps a whole cut-out character visible; 'cover' fills the box.
  fit?: 'cover' | 'contain';
  // How a word looks: a soft shadow, a glow in the accent colour, or coloured bars behind each word.
  look?: 'plain' | 'shadow' | 'glow' | 'bar';
  barColor?: string;
  // Video: where to start inside the clip, how fast it plays, and whether it sits in a tilted phone.
  trim?: number;
  rate?: number;
  frame?: 'none' | 'phone';
  tilt?: number;
};

export type FreeDirection = {font: string; pace: 'snappy' | 'smooth' | 'bouncy' | 'slow'; palette: string[]};

export type GeneratedCharacter = {
  palette: Record<string, string>;
  headShapes?: {d: string; fill: string}[];
  propShapes?: {d: string; fill: string}[];
  bones?: Record<string, unknown[]>;
  [part: string]: unknown;
};

export type FilmActor = {
  id: string;
  type: 'person' | 'light' | 'crowd' | 'character';
  x: number;
  state: 'still' | 'turmoil' | 'glow';
  size?: number;
  name?: string;
  action?: string;
  flip?: boolean;
  cloth?: string;
};

export type FilmPanel = {label: string; object: string; motion: 'sink' | 'glow'};

export type QuranAyah = {number: number; text: string; audio: string; trimStart?: number; tafsir?: string};

export type VoiceWord = {w: string; s: number; e: number; line: number; hot?: boolean};

export type VideoSpec = {
  look?: Look;
  quran?: {surah: number; surahName: string; reciter: string; background: string; font: string; transition?: string; textColor?: string; hideHajeen?: boolean; ayahs: QuranAyah[]};
  places?: string[];
  hero?: string;
  ground?: 'desert' | 'sea';
  stages?: {id: string; ar: string; en?: string}[];
  direction?: FreeDirection;
  assets?: string[];
  characters?: Record<string, GeneratedCharacter>;
  companion?: string;
  companionPlace?: number;
  voice?: {id: string; src: string; words: VoiceWord[]};
  lightmotion?: {
    identity: LightMotionIdentity;
    speakerName?: string;
    audioUrl?: string;
    voiceId?: string;
    duration?: number;
    world?: LightMotionWorld;
    template?: LightMotionTemplate;
    layers?: LightMotionLayer[];
    visualStyle?: LightMotionVisualStyle;
    characterStyle?: LightMotionCharacterStyle;
  };
  style: StyleName;
  fps: number;
  watermark: boolean;
  scenes: Scene[];
};

export const WIDTH = 1080;
export const HEIGHT = 1920;

export const framesOf = (seconds: number, fps: number) => Math.round(seconds * fps);

export const totalFrames = (spec: VideoSpec) =>
  spec.scenes.reduce((sum, scene) => sum + framesOf(scene.seconds, spec.fps), 0);

export const DEFAULT_SPEC: VideoSpec = {
  style: 'noir',
  fps: 30,
  watermark: true,
  scenes: [{kind: 'hook', seconds: 3, title: 'HEQ Run'}],
};

import sets from '@motion/sets.json';
import rigs from '@motion/rigs.json';
import props from '@motion/props.json';
import {CHARACTERS, PLACES, STORY_SYMBOLS} from '@motion/library';
import type {LightMotionTemplate} from '../lightmotion/spec';

// Everything the studio can choose from: the 100 templates and the drawing library, with Arabic names.

const files = import.meta.glob('@motion-templates/tpl_*.json', {eager: true, import: 'default'}) as Record<string, LightMotionTemplate>;
export const TEMPLATES: LightMotionTemplate[] = Object.keys(files).sort().map((key) => files[key]);

export type Item = {value: string; ar: string; tags?: string[]};

export const SET_ITEMS: Item[] = sets.map((s) => ({value: `set:${s.slug}`, ar: s.ar, tags: [s.category, ...(s.tags ?? [])]}));
export const CHARACTER_ITEMS: Item[] = [
  ...rigs.map((r) => ({value: `rig:${r.slug}`, ar: r.ar, tags: r.tags})),
  ...CHARACTERS.map((c) => ({value: `char:${c.id}`, ar: c.ar})),
];
export const DRAWING_ITEMS: Item[] = [
  ...props.map((p) => ({value: `prop:${p.id}`, ar: p.ar})),
  ...STORY_SYMBOLS.map((s) => ({value: `story:${s.id}`, ar: s.ar})),
  ...PLACES.map((p) => ({value: `place:${p.id}`, ar: p.ar})),
];
export const SETS_BY_SLUG = Object.fromEntries(sets.map((s) => [s.slug, s]));
export const RIGS_BY_SLUG = Object.fromEntries(rigs.map((r) => [r.slug, r]));

const byValue = new Map([...SET_ITEMS, ...CHARACTER_ITEMS, ...DRAWING_ITEMS].map((i) => [i.value, i.ar]));
export const nameOf = (value: string | null | undefined) => (value ? byValue.get(value) ?? value : 'بدون شخصية');

// Matching Arabic text loosely: no diacritics, alef/ya/ta-marbuta forms folded.
export const fold = (s: string) =>
  s
    .replace(/[ؐ-ًؚ-ٰٟ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .trim();
export const matches = (item: Item, query: string) => {
  const q = fold(query);
  return !q || fold(item.ar).includes(q) || item.value.toLowerCase().includes(q) || (item.tags ?? []).some((t) => t.toLowerCase().includes(q));
};

export type Option = {id: string; ar: string};
const opts = (pairs: [string, string][]): Option[] => pairs.map(([id, ar]) => ({id, ar}));

export const LAYOUTS = opts([
  ['bottom_card', 'بطاقة سفلية'], ['center_big', 'نص كبير بالوسط'], ['top_banner', 'شريط علوي'], ['side_column', 'عمود جانبي'],
  ['word_by_word', 'كلمة كلمة'], ['lower_third', 'شريط سفلي'], ['split_screen', 'شاشة مقسومة'], ['quote_frame', 'إطار اقتباس'],
  ['stacked_lines', 'أسطر متراكبة'], ['speech_bubble', 'فقاعة كلام'], ['chapter_title', 'عنوان فصل'], ['karaoke_line', 'كاريوكي'],
]);
export const FONTS = opts([
  ['Almarai', 'المراعي'], ['Cairo', 'القاهرة'], ['Tajawal', 'تجوال'], ['Amiri', 'الأميري'], ['Reem Kufi', 'ريم كوفي'],
  ['Noto Naskh Arabic', 'نسخ'], ['El Messiri', 'المسيري'], ['Changa', 'شنغا'], ['Lalezar', 'لاله زار'], ['Aref Ruqaa', 'رقعة'],
  ['Kufam', 'كوفام'], ['Readex Pro', 'ريدكس'],
]);
export const SIZES = opts([['s', 'صغير'], ['m', 'وسط'], ['l', 'كبير'], ['xl', 'كبير جدًا']]);
export const HIGHLIGHTS = opts([
  ['underline', 'خط تحت'], ['marker', 'قلم تحديد'], ['color', 'لون'], ['glow', 'توهج'], ['box', 'مربع'], ['bold_scale', 'تكبير'], ['none', 'بدون'],
]);
export const ALIGNS = opts([['center', 'بالوسط'], ['start', 'من البداية']]);
export const TIMES = opts([['day', 'نهار'], ['sunset', 'غروب'], ['night', 'ليل'], ['dawn', 'فجر']]);
export const CAMERAS = opts([
  ['static', 'ثابتة'], ['pan_slow', 'حركة بطيئة'], ['pan', 'حركة جانبية'], ['push_in', 'اقتراب'], ['pull_out', 'ابتعاد'],
  ['parallax', 'عمق'], ['tilt_up', 'ميلان للأعلى'], ['drift', 'انسياب'],
]);
export const TRANSITIONS = opts([
  ['cut', 'قطع'], ['fade', 'تلاشي'], ['wipe', 'مسح'], ['slide', 'انزلاق'], ['zoom', 'تقريب'], ['iris', 'دائرة'],
  ['page_turn', 'قلب صفحة'], ['blur', 'ضبابية'], ['push', 'دفع'], ['flash', 'وميض'], ['ink_spread', 'انتشار حبر'], ['shutter', 'مصراع'],
]);
export const PACES = opts([['slow', 'هادئ'], ['medium', 'متوسط'], ['fast', 'سريع']]);
export const ENTRANCES = opts([
  ['pop', 'قفزة'], ['slide', 'انزلاق'], ['draw', 'رسم'], ['fade', 'ظهور'], ['bounce', 'ارتداد'], ['grow', 'نمو'], ['drop', 'سقوط'], ['spin_in', 'دوران'],
]);
export const PARTICLES = opts([
  ['none', 'بدون'], ['dust', 'غبار'], ['stars', 'نجوم'], ['rain', 'مطر'], ['leaves', 'أوراق'], ['sparkles', 'لمعان'],
  ['bubbles', 'فقاعات'], ['snow', 'ثلج'], ['sand', 'رمل'], ['fireflies', 'يراعات'], ['light_beams', 'أشعة'],
]);
export const OVERLAYS = opts([
  ['none', 'بدون'], ['vignette', 'تعتيم الأطراف'], ['gradient', 'تدرج'], ['light_rays', 'أشعة ضوء'], ['grain', 'حبيبات'],
  ['paper_texture', 'ورق'], ['halftone', 'نقاط'], ['scanlines', 'خطوط شاشة'],
]);
export const FRAMES = opts([
  ['none', 'بدون'], ['thin_border', 'حد رفيع'], ['rounded', 'زوايا دائرية'], ['ornament_islamic', 'زخرفة'], ['film_strip', 'شريط فيلم'],
  ['paper_edge', 'حافة ورق'], ['polaroid', 'بولارويد'], ['arch_window', 'قوس'], ['corner_marks', 'زوايا'],
]);
export const POSITIONS = opts([['right', 'يمين'], ['center', 'وسط'], ['left', 'يسار']]);
export const POSES = opts([
  ['stand', 'واقف'], ['walk', 'يمشي'], ['talk', 'يتكلم'], ['think', 'يفكر'], ['point', 'يشير'], ['sit', 'جالس'], ['pray', 'يدعو'], ['happy', 'فرحان'], ['run', 'يركض'],
]);

// Colour sets taken from the templates, for one-click palettes.
export const PALETTES = (() => {
  const seen = new Set<string>();
  return TEMPLATES.map((t) => t.palette).filter((p) => {
    const key = `${p.background}${p.accent}${p.textCard}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
})();

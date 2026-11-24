const fs = require('node:fs');
const path = require('node:path');
const { measureAudio, describe } = require('./media.cjs');
const { layoutReport } = require('./check.cjs');

// Builds a whole video file from a plan, the way the user's own ads were built in code (style "Tw01"):
// every speaker and every screenshot or phone has its own station a full screen apart, so nothing overlaps;
// the camera hops between stations on the spoken words; each line's words leave when the next line starts.
// Hajeen decides the content (lines, pictures, which words glow); this file decides every position and time.

const STATION = 100; // stations are a full frame apart in the world
const WORDS_TOP = 12; // words live in the top part of the frame
const WORDS_BOTTOM = 44;
const CHARACTER_HEIGHT = 44; // percent of the frame's height
const PAUSE_LONG = 0.45; // longer silences inside a recording are shortened
const PAUSE_SHORT = 0.24;
const LINE_GAP = 0.2;
const DEFAULT_PALETTE = ['#0B1026', '#1B2450', '#FFFFFF', '#FACC15', '#38BDF8'];

const round = (n) => Math.round(n * 100) / 100;
const bare = (word) => String(word).replace(/[…،,.؟?!:؛"«»]/g, '').trim();
const base = { opacity: 1, rotate: 0, round: 0, stroke: 0, align: 'center', exit: 'none', loop: 'none', dur: 0.35 };

// Pictures keep their own shape: width and height in percent of the frame from the file's pixels.
async function shapeOf(project, src) {
  const info = await describe(project, path.join(project, src)).catch(() => ({}));
  return info.width && info.height ? info.width / info.height : 0.55;
}

// One recording on the timeline: long pauses inside it are cut down by splitting it into chunks.
async function placeVoice(project, line, start) {
  const file = path.join(project, line.audio);
  if (!fs.existsSync(file)) throw new Error(`ما لقيت الصوت ${line.audio}.`);
  const m = await measureAudio(project, file, line.text);
  const phrases = m.phrases.length ? m.phrases : [[0, m.seconds]];
  const chunks = [];
  for (const [a, b] of phrases) {
    const last = chunks[chunks.length - 1];
    if (last && a - last.end <= PAUSE_LONG) last.end = b;
    else chunks.push({ start: a, end: b });
  }
  const voices = [];
  let cursor = start;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const trim = Math.max(0, chunk.start - 0.08);
    const until = Math.min(m.seconds, chunk.end + 0.12);
    chunk.at = cursor;
    chunk.trim = trim;
    voices.push({ src: line.audio, at: round(cursor), trim: round(trim), until: round(until) });
    cursor += until - trim + (i < chunks.length - 1 ? PAUSE_SHORT - 0.2 : 0);
  }
  // A word's second in the scene, through the chunk it falls in.
  const toScene = (t) => {
    const chunk = [...chunks].reverse().find((item) => t >= item.trim) || chunks[0];
    return round(chunk.at + (t - chunk.trim));
  };
  const words = (m.words || line.text.split(/\s+/).map((w, i, all) => ({ w, s: phrases[0][0] + (i / all.length) * (phrases[phrases.length - 1][1] - phrases[0][0]) }))).map((word) => ({
    w: word.w,
    t: toScene(word.s),
  }));
  return { voices, words, end: cursor, estimated: m.matched === false };
}

// Words in blocks: a glowing or big word alone, the rest in groups of up to three, each block on its own row.
function blocksOf(words, line) {
  const glow = new Set((line.glow || []).map(bare));
  const bar = new Set((line.bar || []).map(bare));
  const blocks = [];
  let current = null;
  for (const word of words) {
    const key = bare(word.w);
    const special = glow.has(key) ? 'glow' : bar.has(key) ? 'bar' : null;
    if (special === 'glow') {
      blocks.push({ words: [word], look: 'glow' });
      current = null;
      continue;
    }
    const look = special === 'bar' ? 'bar' : 'shadow';
    if (!current || current.look !== look || current.words.length >= 3) {
      current = { words: [], look };
      blocks.push(current);
    }
    current.words.push(word);
  }
  return blocks;
}

// Rows from the top down; sizes shrink until the rows fit the word area.
function layoutRows(blocks, top, bottom, long) {
  let scale = 1;
  for (let tries = 0; tries < 8; tries++) {
    let y = top;
    const rows = blocks.map((block) => {
      const size = Math.round((block.look === 'glow' ? 165 : long ? 74 : 96) * scale);
      const text = block.words.map((word) => word.w).join(' ');
      const width = block.look === 'glow' ? 70 : 66;
      const lines = Math.max(1, Math.ceil((text.length * size * 0.56) / ((width / 100) * 1080)));
      const height = ((lines * size * 1.32) / 1920) * 100;
      const row = { ...block, text, size, width, height, y: y + height / 2 };
      y += height + 1.2;
      return row;
    });
    if (y <= bottom) return rows;
    scale *= 0.86;
  }
  return blocks.map((block, i) => ({ ...block, text: block.words.map((w) => w.w).join(' '), size: 60, width: 66, height: 4, y: top + i * 5 }));
}

async function buildScene(project, plan, sceneIndex, scene, ticks) {
  const elements = [];
  const voices = [];
  const sfx = [];
  const keys = [];
  const stations = new Map(); // speaker name or extra id -> world x
  const stationFor = (id) => {
    if (!stations.has(id)) stations.set(id, 50 + stations.size * STATION);
    return stations.get(id);
  };
  const shown = new Map(); // speaker -> the picture element now standing at their station
  let cursor = 0.15;
  let tilt = -1;
  let view = null;
  const hop = (t, x, zoom, sound) => {
    tilt = -tilt;
    // Hold where the camera is until just before the word, so the move is a quick hop and not a slow drift.
    const holdAt = round(Math.max(0, t - 0.47));
    const lastKey = keys[keys.length - 1];
    if (view && (!lastKey || holdAt > lastKey.t + 0.1)) keys.push({ ...view, t: holdAt, ease: 'smooth' });
    view = { zoom: round(zoom - 0.1), x, y: 50, pan: round(50 - x), r: 0 };
    keys.push({ t: round(Math.max(0, t - 0.12)), zoom, x, y: 50, pan: round(50 - x), r: 3 * tilt, ease: 'hop' });
    keys.push({ t: round(t + 0.7), zoom: round(zoom - 0.1), x, y: 50, pan: round(50 - x), r: 0, ease: 'smooth' });
    if (sound) sfx.push({ at: round(Math.max(0, t - 0.12)), kind: sound, volume: sound === 'hit' ? 0.32 : 0.28 });
  };

  const lines = [];
  for (const line of scene.lines || []) {
    const placed = await placeVoice(project, line, cursor);
    lines.push({ line, placed, start: cursor });
    voices.push(...placed.voices);
    cursor = placed.end + LINE_GAP;
  }
  const seconds = round(cursor + 0.35);
  let previousSpeaker = null;

  for (let n = 0; n < lines.length; n++) {
    const { line, placed, start } = lines[n];
    const leave = n < lines.length - 1 ? lines[n + 1].start : seconds;
    const speaker = line.speaker || `speaker-${n}`;
    const x = stationFor(speaker);

    // The speaker's picture: the first one slides in, a new pose pops in and the old one fades out.
    if (line.picture) {
      const aspect = await shapeOf(project, line.picture);
      const w = round(((CHARACTER_HEIGHT / 100) * 1920 * aspect / 1080) * 100);
      const before = shown.get(speaker);
      if (!before || before.src !== line.picture) {
        if (before) {
          // The old pose is gone just before the new one pops in, so the two never stand on each other.
          before.exitAt = round(Math.max(before.at + 0.3, start - 0.4));
          before.exit = 'fade';
        }
        const element = { ...base, type: 'image', src: line.picture, fit: 'contain', x, y: 70, w, h: CHARACTER_HEIGHT, color: '#FFFFFF', size: 60, enter: before ? 'pop' : stations.size % 2 ? 'left' : 'right', at: round(before ? start : Math.max(0, start - 0.1)), dur: 0.4 };
        elements.push(element);
        shown.set(speaker, element);
      }
    }

    // Extras (screenshot, phone, logo) each get their own station when their word is spoken.
    const extras = [];
    for (const [i, extra] of (line.extras || []).entries()) {
      const at = placed.words.find((word) => extra.at_word && bare(word.w).includes(bare(extra.at_word)))?.t ?? start;
      const ex = stationFor(`${speaker}-extra-${n}-${i}`);
      const aspect = extra.src ? await shapeOf(project, extra.src) : 1;
      let element;
      if (extra.type === 'phone') {
        // trim: where the clip starts. sync_second + sync_word: a moment inside the clip (a compass turning green,
        // a highlight, a toast) is made to land exactly when that word is spoken, by adjusting the playback speed.
        let trim = Math.max(0, Number(extra.trim) || 0);
        let rate = Number(extra.rate) || 1;
        const syncSecond = Number(extra.sync_second);
        const syncAt = Number.isFinite(syncSecond)
          ? placed.words.find((word) => bare(word.w).includes(bare(extra.sync_word || extra.at_word || '')))?.t
          : undefined;
        if (syncAt !== undefined && syncSecond > trim && syncAt > at + 0.2) {
          const wait = syncAt - at;
          const needed = (syncSecond - trim) / wait;
          // Readable speeds only; when the in-point is too early or too late for that, move the in-point instead.
          rate = round(Math.min(2.2, Math.max(0.35, needed)));
          if (rate !== round(needed)) trim = Math.max(0, syncSecond - wait * rate);
          // The moment itself: a short white flash and a hit, like a cut on the beat.
          elements.push({ ...base, type: 'glow', x: ex, y: 60, w: 120, h: 80, color: '#FFFFFF', opacity: 0.75, size: 60, enter: 'fade', at: round(syncAt - 0.03), dur: 0.08, exit: 'fade', exitAt: round(syncAt + 0.25) });
          sfx.push({ at: round(syncAt - 0.02), kind: 'hit', volume: 0.4 });
        }
        element = { ...base, type: 'video', src: extra.src, frame: 'phone', tilt: -18, trim: round(trim), rate, x: ex, y: 62, w: 46, h: 56, color: '#FFFFFF', size: 60, enter: 'right', at: round(at), dur: 0.45 };
      } else if (extra.type === 'logo') {
        element = { ...base, type: 'image', src: extra.src, fit: 'contain', x: ex, y: 58, w: 46, h: round((46 * 1080) / 1920), color: '#FFFFFF', size: 60, enter: 'spin', at: round(at), dur: 0.6 };
      } else {
        const w = 78;
        const h = round(((w / 100) * 1080) / aspect / 1920 * 100);
        element = { ...base, type: 'image', src: extra.src, fit: 'cover', x: ex, y: 60, w, h, round: 34, color: '#FFFFFF', size: 60, enter: 'pop', at: round(at), dur: 0.4 };
        if (extra.tap_word || extra.tap_x !== undefined) {
          const tapAt = placed.words.find((word) => extra.tap_word && bare(word.w).includes(bare(extra.tap_word)))?.t ?? at + 1;
          elements.push(element);
          element = { ...base, type: 'tap', x: round(ex - w / 2 + (extra.tap_x ?? 0.65) * w), y: round(60 - h / 2 + (extra.tap_y ?? 0.5) * h), w: 11, h: 6, color: '#FFFFFF', size: 60, enter: 'fade', at: round(tapAt), dur: 0.2 };
          sfx.push({ at: round(tapAt), kind: 'tap', volume: 0.42 });
        }
      }
      elements.push(element);
      extras.push({ at: round(at), x: ex });
      sfx.push({ at: round(at), kind: extra.type === 'logo' ? 'sweep' : 'pop', volume: 0.32 });
    }

    // The camera hops to whoever speaks, then to each extra as it is mentioned.
    hop(start, x, n === 0 ? 1.28 : 1.18, previousSpeaker && previousSpeaker !== speaker ? 'whoosh' : 'hit');
    for (const extra of extras) hop(extra.at, extra.x, 1.0, 'whoosh-soft');
    previousSpeaker = speaker;

    // Words: each block goes to the station active when its first word is spoken, above the picture.
    const blocks = blocksOf(placed.words, line);
    const stops = [{ at: 0, x, top: WORDS_TOP, bottom: WORDS_BOTTOM }, ...extras.map((extra) => ({ at: extra.at, x: extra.x, top: 8, bottom: 30 }))];
    const groups = new Map();
    for (const block of blocks) {
      const stop = [...stops].reverse().find((item) => block.words[0].t >= item.at - 0.05) || stops[0];
      if (!groups.has(stop)) groups.set(stop, []);
      groups.get(stop).push(block);
    }
    const long = placed.words.length > 8;
    let flip = 1;
    for (const [stop, group] of groups) {
      for (const row of layoutRows(group, stop.top, stop.bottom, long)) {
        flip = -flip;
        elements.push({
          ...base,
          type: 'word',
          text: row.text,
          times: row.words.map((word) => word.t),
          x: stop.x,
          y: round(row.y),
          w: row.width,
          h: round(row.height),
          color: row.look === 'bar' ? '#0B1026' : '#FFFFFF',
          size: row.size,
          rotate: row.look === 'glow' ? 4 * flip : 2.5 * flip,
          look: row.look,
          enter: 'words',
          at: row.words[0].t,
          dur: 0.3,
          exit: 'fade',
          exitAt: round(leave),
        });
        if (ticks) for (const word of row.words) sfx.push({ at: word.t, kind: 'tick', volume: 0.07 });
      }
    }
  }

  keys.push({ t: round(seconds - 0.05), zoom: 1.0, x: stationFor(previousSpeaker || 'end'), y: 50, pan: round(50 - stationFor(previousSpeaker || 'end')), r: 0, ease: 'smooth' });
  if (['flash', 'punch'].includes(plan.scenes[sceneIndex + 1]?.transition) || (sceneIndex === plan.scenes.length - 1 && plan.outro))
    sfx.push({ at: round(Math.max(0, seconds - 1.3)), kind: 'riser', volume: 0.22 });

  const colors = scene.colors?.length ? scene.colors : ['#2A1B5C', '#1B3A7A', '#0F5C66'];
  return {
    kind: 'free',
    seconds,
    text: '',
    transition: scene.transition || 'flash',
    textInWorld: true,
    background: { from: colors[0], to: colors[1] || colors[0], angle: 160, texture: 'dots', later: { from: colors[1] || colors[0], to: colors[2] || colors[1] || colors[0] }, vignette: true },
    camera: { from: 1, to: 1, x: 50, y: 50, keys: dedupe(keys), blur: true, parallax: true, alive: true, world: true },
    elements,
    voices,
    sfx: sfx.sort((a, b) => a.at - b.at),
  };
}

// Camera moments closer than a quarter second collapse into the later one, so hops never fight.
function dedupe(keys) {
  const sorted = keys.sort((a, b) => a.t - b.t);
  return sorted.filter((key, i) => i === sorted.length - 1 || sorted[i + 1].t - key.t >= 0.25);
}

function introScene(intro) {
  const words = intro.words?.length ? intro.words : ['ARE', 'YOU', 'READY?'];
  // An accent outside the list (counting from 1, say) falls back to the last word.
  const accent = Number.isInteger(intro.accent) && intro.accent >= 0 && intro.accent < words.length ? intro.accent : words.length - 1;
  const elements = words.map((word, i) => ({
    ...base,
    type: 'word',
    text: word,
    x: 50,
    y: round(26 + i * 11),
    w: 86,
    h: 8,
    color: i === accent ? '#FACC15' : '#FFFFFF',
    size: i === accent ? 170 : 120,
    rotate: i % 2 ? 4 : -4,
    look: i === accent ? 'glow' : 'shadow',
    enter: 'slam',
    at: round(0.1 + i * 0.17),
    dur: 0.25,
  }));
  if (intro.progress !== false) elements.push({ ...base, type: 'progress', x: 50, y: round(30 + words.length * 11), w: 70, h: 8, color: '#FACC15', size: 60, enter: 'fade', at: 0.85, dur: 1.15 });
  const shake = [1.6, 1.75, 1.9, 2.05].map((t, i) => ({ t, zoom: 1 + i * 0.015, x: 50, y: 50, pan: 0, r: i % 2 ? 1.5 : -1.5, ease: 'hop' }));
  return {
    kind: 'free',
    seconds: 2.3,
    text: '',
    transition: 'fade',
    background: { from: '#05060F', to: '#111633', angle: 180, texture: 'dots', vignette: true },
    camera: { from: 1, to: 1, x: 50, y: 50, keys: [{ t: 0, zoom: 1, x: 50, y: 50, pan: 0, r: 0 }, ...shake], blur: true, world: true },
    elements,
    sfx: [...words.map((_, i) => ({ at: round(0.1 + i * 0.17), kind: 'hit', volume: 0.4 })), { at: 0.85, kind: 'riser', volume: 0.3 }],
  };
}

function outroScene(outro) {
  const colors = outro.colors?.length ? outro.colors : ['#06261C', '#0B3B2C'];
  const elements = [];
  if (outro.logo) elements.push({ ...base, type: 'image', src: outro.logo, fit: 'contain', x: 50, y: 30, w: 36, h: round((36 * 1080) / 1920), color: '#FFFFFF', size: 60, enter: 'spin', at: 0.1, dur: 0.6 });
  elements.push({ ...base, type: 'glow', x: 50, y: 30, w: 70, h: 40, color: '#FACC1555', size: 60, enter: 'fade', at: 0, dur: 0.6 });
  if (outro.title) elements.push({ ...base, type: 'word', text: outro.title, x: 50, y: 50, w: 86, h: 8, color: '#FFFFFF', size: 120, look: 'shadow', enter: 'pop', at: 0.6, dur: 0.35 });
  if (outro.button) {
    elements.push({ ...base, type: 'rect', x: 50, y: 62, w: 76, h: 6.5, color: '#2563EB', round: 60, size: 60, enter: 'pop', at: 1.0, dur: 0.35 });
    elements.push({ ...base, type: 'word', text: outro.button, x: 50, y: 62, w: 72, h: 5, color: '#FFFFFF', size: 62, look: 'plain', enter: 'pop', at: 1.05, dur: 0.35 });
  }
  if (outro.note) elements.push({ ...base, type: 'word', text: outro.note, x: 50, y: 73, w: 80, h: 5, color: '#FFFFFF', size: 58, look: 'shadow', enter: 'up', at: 1.5, dur: 0.4 });
  return {
    kind: 'free',
    seconds: 3.6,
    text: '',
    transition: outro.transition || 'flash',
    background: { from: colors[0], to: colors[1] || colors[0], angle: 160, texture: 'dots', vignette: true },
    camera: { from: 1.05, to: 1, x: 50, y: 45, keys: [], world: true },
    elements: elements.sort((a, b) => (a.type === 'glow' ? -1 : b.type === 'glow' ? 1 : 0)),
    sfx: [{ at: 0.1, kind: 'sweep', volume: 0.35 }, { at: 0.6, kind: 'hit', volume: 0.35 }, { at: 1.0, kind: 'pop', volume: 0.3 }],
  };
}

async function composeVideo(project, plan) {
  if (!Array.isArray(plan?.scenes) || !plan.scenes.length) throw new Error('الخطة ما فيها مشاهد.');
  for (const scene of plan.scenes)
    for (const line of scene.lines || []) {
      for (const src of [line.audio, line.picture, ...(line.extras || []).map((extra) => extra.src)].filter(Boolean))
        if (!fs.existsSync(path.join(project, src))) throw Object.assign(new Error(`ما لقيت الملف ${src} بالمشروع.`), { detail: `missing ${src}` });
    }
  const scenes = [];
  if (plan.intro) scenes.push(introScene(plan.intro));
  const estimated = [];
  for (let i = 0; i < plan.scenes.length; i++) {
    const built = await buildScene(project, plan, i, plan.scenes[i], plan.ticks !== false);
    scenes.push(built);
  }
  if (plan.outro) scenes.push(outroScene(plan.outro));
  const spec = {
    look: 'free',
    fps: 30,
    watermark: true,
    direction: { font: plan.font || 'cairo', pace: 'snappy', palette: plan.palette?.length === 5 ? plan.palette : DEFAULT_PALETTE },
    scenes,
  };
  const name = String(plan.name || 'video').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'video';
  const file = `videos/${name}.json`;
  fs.mkdirSync(path.join(project, 'videos'), { recursive: true });
  fs.writeFileSync(path.join(project, file), JSON.stringify(spec, null, 2));
  const report = layoutReport(spec);
  return {
    saved: file,
    seconds: round(scenes.reduce((sum, scene) => sum + scene.seconds, 0)),
    scenes: scenes.map((scene, i) => ({ scene: i + 1, seconds: scene.seconds, elements: scene.elements.length, voices: (scene.voices || []).length })),
    problems: report.problems,
    estimatedTiming: estimated,
  };
}

module.exports = { composeVideo };

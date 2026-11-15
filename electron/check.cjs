const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { MOTION_DIR, MOTION_ENTRY } = require('./config.cjs');
const { serveProject, localSources } = require('./media.cjs');

const W = 1080;
const H = 1920;
const TEXT = ['word', 'caption'];
const SOLID = ['word', 'caption', 'image', 'video', 'character', 'prop', 'seal', 'progress'];
const num = (value, fallback) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

// The same camera the engine uses, close enough to place boxes: keys ease from one to the next.
const smooth = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
function cameraAt(camera, t, seconds) {
  const keys = [...(camera.keys || [])].filter((key) => [key.t, key.zoom, key.x, key.y, key.pan].every(Number.isFinite)).sort((a, b) => a.t - b.t);
  if (!keys.length) {
    const p = Math.min(1, Math.max(0, t / seconds));
    return { zoom: num(camera.from, 1) + (num(camera.to, 1) - num(camera.from, 1)) * p, x: num(camera.x, 50), y: num(camera.y, 50), pan: num(camera.panFrom, 0) + (num(camera.panTo, 0) - num(camera.panFrom, 0)) * smooth(p) };
  }
  if (t <= keys[0].t) return keys[0];
  const next = keys.findIndex((key) => key.t >= t);
  if (next < 0) return keys[keys.length - 1];
  const a = keys[next - 1];
  const b = keys[next];
  const p = smooth(Math.min(1, Math.max(0, (t - a.t) / Math.max(0.001, b.t - a.t))));
  const mix = (field) => a[field] + (b[field] - a[field]) * p;
  return { zoom: mix('zoom'), x: mix('x'), y: mix('y'), pan: mix('pan') };
}

const spotAt = (el, t) => {
  const keys = (el.keys || []).filter((key) => Number.isFinite(key.t)).sort((a, b) => a.t - b.t);
  if (!keys.length) return { x: num(el.x, 50), y: num(el.y, 50) };
  if (t <= keys[0].t) return keys[0];
  const next = keys.findIndex((key) => key.t >= t);
  if (next < 0) return keys[keys.length - 1];
  const a = keys[next - 1];
  const b = keys[next];
  const p = smooth((t - a.t) / Math.max(0.001, b.t - a.t));
  return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
};

// Where an element sits on screen at second t, in percent, after the camera.
function boxAt(el, scene, t) {
  const spot = spotAt(el, t);
  const wide = num(el.w, 30);
  let tall = num(el.h, 10);
  const round = ['circle', 'ring', 'glow', 'prop', 'character', 'seal', 'tap'].includes(el.type);
  if (round) tall = (wide * W) / H;
  if (TEXT.includes(el.type)) {
    // Text grows to as many lines as it needs: about 0.55 of the font size per letter, 1.35 per line.
    const text = el.type === 'caption' ? scene.text || '' : el.text || '';
    const size = num(el.size, 90);
    const lines = Math.max(1, Math.ceil((text.length * size * 0.55) / ((wide / 100) * W)));
    tall = ((lines * size * 1.35) / H) * 100;
  }
  let box = { x: spot.x - wide / 2, y: spot.y - tall / 2, w: wide, h: tall };
  const inWorld = !TEXT.includes(el.type) || scene.textInWorld;
  if (inWorld) {
    const view = cameraAt(scene.camera || {}, t, scene.seconds);
    const widest = Math.max(Math.abs(num(scene.camera?.panFrom, 0)), Math.abs(num(scene.camera?.panTo, 0)), ...(scene.camera?.keys || []).map((key) => Math.abs(num(key.pan, 0))));
    const s = scene.camera?.world ? num(view.zoom, 1) : Math.max(num(view.zoom, 1), 1 + (widest * 2) / 100);
    box = { x: view.x + num(view.pan, 0) + (box.x - view.x) * s, y: view.y + (box.y - view.y) * s, w: box.w * s, h: box.h * s };
  }
  return box;
}

const label = (el) => (TEXT.includes(el.type) ? `word «${(el.text || '').slice(0, 30)}»` : `${el.type}${el.src ? ` ${path.basename(el.src)}` : ''}`);

// Moments worth checking: just after each word or picture lands, and the middle and end of each scene.
function moments(scene) {
  const times = new Set([scene.seconds / 2, Math.max(0, scene.seconds - 0.25)]);
  for (const el of scene.elements || []) if (SOLID.includes(el.type)) times.add(Math.min(scene.seconds - 0.05, num(el.at, 0) + 0.35));
  return [...times].sort((a, b) => a - b).filter((t, i, list) => i === 0 || t - list[i - 1] > 0.3);
}

function layoutReport(spec) {
  const problems = [];
  const checked = [];
  (spec.scenes || []).forEach((scene, index) => {
    if (scene.kind !== 'free') return;
    for (const t of moments(scene)) {
      const visible = (scene.elements || []).filter(
        (el) => SOLID.includes(el.type) && !el.hidden && t >= num(el.at, 0) && t < (el.exitAt !== undefined ? num(el.exitAt, scene.seconds) : scene.seconds) + 0.33
      );
      // Things at another station are off screen entirely; they are neither cut nor in the way.
      const onScreen = (box) => box.x < 100 && box.x + box.w > 0 && box.y < 100 && box.y + box.h > 0;
      const boxes = visible.map((el) => ({ el, box: boxAt(el, scene, t) })).filter(({ box }) => onScreen(box));
      checked.push({ scene: index + 1, t: Math.round(t * 100) / 100, visible: visible.length });
      for (const { el, box } of boxes) {
        const out = box.x < 2 || box.x + box.w > 98 || box.y < 2 || box.y + box.h > 98;
        // A cut-out character may stand on the bottom edge; words and screens must be fully inside.
        if (out && (TEXT.includes(el.type) || ['video', 'progress'].includes(el.type) || (el.type === 'image' && el.fit !== 'contain')))
          problems.push({ scene: index + 1, second: Math.round(t * 100) / 100, problem: 'cut at the edge', what: label(el) });
      }
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i].box;
          const b = boxes[j].box;
          const across = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
          const down = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
          const smaller = Math.min(a.w * a.h, b.w * b.h);
          if (smaller > 0 && (across * down) / smaller > 0.15)
            problems.push({ scene: index + 1, second: Math.round(t * 100) / 100, problem: 'overlap', what: `${label(boxes[i].el)} + ${label(boxes[j].el)}` });
        }
    }
  });
  // The same pair overlapping across many moments is one problem.
  const seen = new Set();
  const unique = problems.filter((item) => {
    const key = `${item.scene}|${item.problem}|${item.what}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { problems: unique.slice(0, 40), more: Math.max(0, unique.length - 40), moments: checked.length };
}

// One browser renders all the frames, as in the user's own pipeline, so a check takes seconds, not minutes.
const STILLS = `
const fs = require('fs');
const path = require('path');
const { openBrowser, selectComposition, renderStill } = require(path.join(process.cwd(), 'node_modules', '@remotion', 'renderer'));
(async () => {
  const [serveUrl, propsFile, outDir, list] = process.argv.slice(2);
  const inputProps = JSON.parse(fs.readFileSync(propsFile, 'utf8'));
  const browser = await openBrowser('chrome');
  const composition = await selectComposition({ serveUrl, id: 'HeqMotion', inputProps, puppeteerInstance: browser, timeoutInMilliseconds: 120000 });
  for (const frame of list.split(',').map(Number)) {
    await renderStill({ composition, serveUrl, inputProps, frame: Math.min(frame, composition.durationInFrames - 1), output: path.join(outDir, frame + '.jpeg'), imageFormat: 'jpeg', jpegQuality: 70, scale: 0.3, puppeteerInstance: browser, timeoutInMilliseconds: 120000 });
  }
  await browser.close({ silent: true });
})().catch((error) => { console.error(error.message); process.exit(1); });
`;

async function frames(project, spec, picks) {
  if (!fs.existsSync(path.join(MOTION_ENTRY, 'index.html'))) return [];
  const work = path.join(project, '.heq', 'check');
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const script = path.join(work, 'stills.cjs');
  fs.writeFileSync(script, STILLS);
  const server = await serveProject(project);
  try {
    const props = path.join(work, 'props.json');
    fs.writeFileSync(props, JSON.stringify(localSources(spec, project, server.port)));
    await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [script, MOTION_ENTRY, props, work, picks.map((pick) => pick.frame).join(',')], { cwd: MOTION_DIR, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true });
      let err = '';
      child.stderr.on('data', (chunk) => (err += chunk));
      child.on('error', reject);
      child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(err.trim().split('\n').pop() || `exit ${code}`))));
    });
  } finally {
    server.close();
  }
  return picks
    .map((pick) => ({ ...pick, file: path.join(work, `${pick.frame}.jpeg`) }))
    .filter((pick) => fs.existsSync(pick.file))
    .map((pick) => ({ scene: pick.scene, second: pick.second, data: fs.readFileSync(pick.file).toString('base64') }));
}

// The check Hajeen runs before rendering: a computed report of overlaps and edges, and up to eight frames to look at.
async function checkVideo(project, specPath, seconds) {
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const report = layoutReport(spec);
  const fps = num(spec.fps, 30);
  let start = 0;
  const all = [];
  (spec.scenes || []).forEach((scene, index) => {
    for (const t of moments(scene)) all.push({ scene: index + 1, second: Math.round(t * 100) / 100, frame: Math.round((start + t) * fps) });
    start += num(scene.seconds, 0);
  });
  // Frames at the moments the model asked for, or spread evenly, with the problem moments first.
  let picks = Array.isArray(seconds) && seconds.length ? seconds.slice(0, 8).map((s) => ({ scene: 0, second: s, frame: Math.round(s * fps) })) : [];
  if (!picks.length) {
    const flagged = all.filter((pick) => report.problems.some((item) => item.scene === pick.scene && Math.abs(item.second - pick.second) < 0.05));
    const spread = all.filter((_, i) => i % Math.max(1, Math.ceil(all.length / 8)) === 0);
    picks = [...flagged, ...spread].filter((pick, i, list) => list.findIndex((other) => other.frame === pick.frame) === i).slice(0, 8);
  }
  const pictures = await frames(project, spec, picks);
  return { ...report, pictures };
}

module.exports = { checkVideo, layoutReport };

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { SERVER, MOTION_DIR } = require('./config.cjs');
const { api } = require('./session.cjs');

const MAX_READ = 200 * 1024;
const MAX_WRITE = 500 * 1024;

// Every path the agent names must stay inside the project folder.
function inside(project, relative) {
  const target = path.resolve(project, String(relative || ''));
  const root = path.resolve(project);
  if (target !== root && !target.startsWith(root + path.sep)) throw new Error('This path is outside the project folder.');
  return target;
}

function listFiles(project) {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (files.length >= 300 || entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.push({ path: path.relative(project, full).split(path.sep).join('/'), bytes: fs.statSync(full).size });
    }
  };
  walk(project);
  return files;
}

async function json(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

async function planVideo(project, { idea, seconds, name }) {
  const length = [30, 60, 90, 120].includes(Number(seconds)) ? Number(seconds) : 30;
  const slug = String(name || 'video').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'video';
  const script = await json(await api('/api/motion/script', { method: 'POST', body: JSON.stringify({ prompt: idea, language: 'ar', seconds: length }) }));
  const plan = await json(
    await api('/api/motion/plan', {
      method: 'POST',
      body: JSON.stringify({ prompt: idea, language: 'ar', look: 'free', seconds: length, cast: 2, script: script.shots, videoId: randomUUID() }),
    })
  );
  const file = `videos/${slug}.json`;
  const target = inside(project, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(plan.spec, null, 2));
  return { saved: file, shots: plan.spec.scenes.length, seconds: plan.spec.scenes.reduce((sum, scene) => sum + scene.seconds, 0) };
}

// Images and voices live on the server, so the local renderer fetches them from there.
const absolute = (spec) => {
  const fix = (src) => (typeof src === 'string' && src.startsWith('/api/') ? `${SERVER}${src}` : src);
  return {
    ...spec,
    voice: spec.voice ? { ...spec.voice, src: fix(spec.voice.src) } : spec.voice,
    scenes: (spec.scenes || []).map((scene) => ({
      ...scene,
      ...(scene.audio ? { audio: { ...scene.audio, src: fix(scene.audio.src) } } : {}),
      ...(scene.image && typeof scene.image === 'object' ? { image: { ...scene.image, src: fix(scene.image.src) } } : {}),
    })),
  };
};

function renderVideo(project, { spec }, onProgress) {
  return new Promise((resolve, reject) => {
    const source = inside(project, spec);
    if (!fs.existsSync(source)) return reject(new Error(`No spec at ${spec}.`));
    const name = path.basename(source, '.json');
    const props = path.join(project, '.heq', `${name}.props.json`);
    const output = inside(project, `renders/${name}.mp4`);
    fs.mkdirSync(path.dirname(props), { recursive: true });
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(props, JSON.stringify(absolute(JSON.parse(fs.readFileSync(source, 'utf8')))));
    const started = Date.now();
    const child = spawn(
      process.execPath,
      [path.join(MOTION_DIR, 'node_modules', '@remotion', 'cli', 'remotion-cli.js'), 'render', 'src/index.ts', 'HeqMotion', output, `--props=${props}`, '--codec=h264', '--crf=20', '--x264-preset=veryfast', '--concurrency=4'],
      // Electron runs the Remotion command line as plain Node.
      { cwd: MOTION_DIR, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }
    );
    let log = '';
    const logFile = path.join(project, '.heq', `${name}.render.log`);
    fs.writeFileSync(logFile, '');
    const read = (chunk) => {
      const text = chunk.toString();
      fs.appendFileSync(logFile, text);
      log = (log + text).slice(-4000);
      const done = [...text.matchAll(/Rendered (\d+)\/(\d+)/g)].pop();
      if (done) onProgress(Number(done[1]) / Number(done[2]));
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve({ video: `renders/${name}.mp4`, renderSeconds: Math.round((Date.now() - started) / 1000) });
      else {
        // The first error line says what went wrong; the stack after it rarely helps.
        const lines = log.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        const reason = lines.find((line) => /error/i.test(line)) || lines.slice(-3).join(' ');
        reject(new Error(reason || `Render stopped with code ${code}.`));
      }
    });
  });
}

async function runTool(project, name, args, onProgress) {
  if (name === 'list_project_files') return { files: listFiles(project) };
  if (name === 'read_file') {
    const target = inside(project, args.path);
    if (fs.statSync(target).size > MAX_READ) throw new Error('This file is too large to read.');
    return { content: fs.readFileSync(target, 'utf8') };
  }
  if (name === 'write_file') {
    const content = String(args.content ?? '');
    if (Buffer.byteLength(content) > MAX_WRITE) throw new Error('This content is too large to write.');
    const target = inside(project, args.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
    return { written: args.path };
  }
  if (name === 'plan_video') return planVideo(project, args);
  if (name === 'render_video') {
    // On a busy computer the render browser can be slow to start the first time, so one failure gets a second try.
    try {
      return await renderVideo(project, args, onProgress);
    } catch {
      return renderVideo(project, args, onProgress);
    }
  }
  throw new Error(`Unknown tool ${name}.`);
}

module.exports = { listFiles, runTool, inside };

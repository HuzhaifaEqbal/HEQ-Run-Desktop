const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { SERVER, MOTION_DIR, MOTION_ENTRY } = require('./config.cjs');
const { api } = require('./session.cjs');
const { importFiles, measureAudio, serveProject, localSources } = require('./media.cjs');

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

// A failure the user can read: `message` in plain words, `detail` kept for whoever wants to look closer.
function plain(message, detail) {
  const error = new Error(message);
  error.detail = detail;
  return error;
}

async function json(response) {
  if (!response) throw plain('ما قدرت أوصل للسيرفر. تأكد إن النت شغال.', 'network');
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;
  if (response.status === 402) throw plain('رصيدك ما بيكفي لتخطيط فيديو جديد اليوم.', data.error);
  if (response.status === 429) throw plain('طلبت كتير بوقت قصير. استنى دقيقة وجرب.', data.error);
  throw plain('السيرفر ما قدر يخطط الفيديو هالمرة.', data.error || `HTTP ${response.status}`);
}

// Turns the renderer's log into what happened, in words the user understands.
function explainRender(log) {
  if (/timed? ?out|timeout|Failed to launch|browser/i.test(log)) return 'جهازك كان مضغوط وما لحق يفتح أداة الرندر بالوقت.';
  if (/ENOSPC|no space/i.test(log)) return 'المساحة على جهازك خلصت. فضّي شوية مساحة وجرب.';
  if (/fetch|ECONNREFUSED|ENOTFOUND|404|network/i.test(log)) return 'ما قدرت جيب صورة أو صوت من السيرفر. تأكد إن النت شغال.';
  if (/ENOENT/i.test(log)) return 'محرك الرندر مش موجود على هالجهاز.';
  return 'صار خطأ بالرندر.';
}

const lengthOf = (seconds) => ([30, 60, 90, 120].includes(Number(seconds)) ? Number(seconds) : 30);

async function writeScript({ idea, seconds, dialect }, stage) {
  stage('عم اكتب النص');
  // The lines follow the user's own dialect, never a mix.
  const prompt = dialect ? `${idea}\n\nWrite every line in ${String(dialect).slice(0, 60)} dialect only, the way people speak it; do not mix dialects.` : idea;
  const language = /english/i.test(String(dialect || '')) ? 'en' : 'ar';
  const script = await json(
    await api('/api/motion/script', { method: 'POST', body: JSON.stringify({ prompt, language, seconds: lengthOf(seconds) }) }).catch(() => null)
  );
  return { seconds: script.seconds, lines: script.shots };
}

async function planVideo(project, { idea, seconds, name, script }, stage) {
  const length = lengthOf(seconds);
  const slug = String(name || 'video').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'video';
  // The lines the user approved go in as they are; only without them does the server write its own.
  let lines = (Array.isArray(script) ? script : [])
    .map((line) => ({ text: String(line?.text || '').trim(), seconds: Number(line?.seconds) || 0 }))
    .filter((line) => line.text);
  if (!lines.length) lines = (await writeScript({ idea, seconds: length }, stage)).lines;
  stage('عم وزّع اللقطات والشخصيات والكاميرا');
  const plan = await json(
    await api('/api/motion/plan', {
      method: 'POST',
      body: JSON.stringify({ prompt: idea, language: 'ar', look: 'free', seconds: length, cast: 2, script: lines, videoId: randomUUID() }),
    }).catch(() => null)
  );
  stage('عم احفظ ملف الفيديو');
  const file = `videos/${slug}.json`;
  const target = inside(project, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(plan.spec, null, 2));
  return {
    saved: file,
    seconds: plan.spec.scenes.reduce((sum, scene) => sum + scene.seconds, 0),
    shots: plan.spec.scenes.map((scene) => ({ seconds: scene.seconds, text: scene.text || '' })),
  };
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

// What the renderer is doing right now, read from its log, in the user's words.
const RENDER_STAGES = [
  [/Bundling/, 'عم جهّز الفيديو للرندر'],
  [/Getting composition|Composition/, 'عم افتح أداة الرندر'],
  [/Rendered \d+\/\d+/, 'عم ارسم اللقطات'],
  [/Encoded|Stitching|Encoding/, 'عم احفظ الفيديو'],
];

async function renderVideo(project, args, onProgress, stage = () => undefined) {
  // The project's own pictures, voices and clips are served on this computer while the render runs.
  // The plan decides the watermark, never the video file: the server says which plan this account has.
  const credits = await api('/api/credits').then((response) => response.json()).catch(() => null);
  const plan = credits?.plans?.find((item) => item.id === credits?.usage?.plan);
  const watermark = plan ? Boolean(plan.watermark) : true;
  const server = await serveProject(project);
  try {
    return await renderWith(project, args, onProgress, stage, server.port, watermark);
  } finally {
    server.close();
  }
}

function renderWith(project, { spec }, onProgress, stage, port, watermark) {
  return new Promise((resolve, reject) => {
    const source = inside(project, spec);
    if (!fs.existsSync(source)) return reject(plain(`ما لقيت ملف الفيديو ${spec}.`, 'missing spec'));
    const name = path.basename(source, '.json');
    const props = path.join(project, '.heq', `${name}.props.json`);
    const output = inside(project, `renders/${name}.mp4`);
    fs.mkdirSync(path.dirname(props), { recursive: true });
    fs.mkdirSync(path.dirname(output), { recursive: true });
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(source, 'utf8'));
    } catch (error) {
      return reject(plain('ملف الفيديو فيه غلط بالكتابة وما قدرت اقرأه.', error.message));
    }
    fs.writeFileSync(props, JSON.stringify(localSources(absolute({ ...parsed, watermark }), project, port)));
    const started = Date.now();
    const child = spawn(
      process.execPath,
      [path.join(MOTION_DIR, 'node_modules', '@remotion', 'cli', 'remotion-cli.js'), 'render', MOTION_ENTRY, 'HeqMotion', output, `--props=${props}`, '--codec=h264', '--crf=20', '--x264-preset=veryfast', '--concurrency=4', '--timeout=120000'],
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
      const now = RENDER_STAGES.filter(([pattern]) => pattern.test(text)).pop();
      if (now) stage(now[1]);
      const done = [...text.matchAll(/Rendered (\d+)\/(\d+)/g)].pop();
      if (done) onProgress(Number(done[1]) / Number(done[2]));
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', (error) => reject(plain(explainRender(error.message), error.message)));
    child.on('exit', (code) => {
      if (code === 0) resolve({ video: `renders/${name}.mp4`, renderSeconds: Math.round((Date.now() - started) / 1000) });
      else {
        // The first error line says what went wrong; the stack after it rarely helps.
        const lines = log.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        const reason = lines.find((line) => /error/i.test(line)) || lines.slice(-3).join(' ') || `code ${code}`;
        reject(plain(explainRender(log), reason));
      }
    });
  });
}

async function runTool(project, name, args, { onProgress = () => undefined, notify = () => undefined, onStage = () => undefined } = {}) {
  // The same stage is reported once, so the chat shows each change and not a stream of repeats.
  let last = '';
  const stage = (text) => text !== last && onStage((last = text));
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
  if (name === 'edit_file') {
    const target = inside(project, args.path);
    if (!fs.existsSync(target)) throw plain(`ما لقيت الملف ${args.path}.`, 'missing file');
    const content = fs.readFileSync(target, 'utf8');
    const find = String(args.find ?? '');
    const count = find ? content.split(find).length - 1 : 0;
    // Wrong or repeated text is sent back to the model, which reads the file again and retries.
    if (count !== 1) throw plain(count ? 'النص المطلوب تغييره موجود أكتر من مرة بالملف.' : 'ما لقيت النص المطلوب تغييره بالملف.', `matches: ${count}`);
    const next = content.replace(find, () => String(args.replace ?? ''));
    if (Buffer.byteLength(next) > MAX_WRITE) throw plain('الملف رح يصير كبير كتير.', 'too large');
    fs.writeFileSync(target, next);
    return { edited: args.path };
  }
  if (name === 'preview_site') {
    const target = inside(project, args.path);
    if (!/\.html?$/i.test(target) || !fs.existsSync(target)) throw plain(`ما لقيت صفحة ${args.path}.`, 'missing page');
    return { site: path.relative(project, target).split(path.sep).join('/') };
  }
  if (name === 'import_files') {
    stage('عم انسخ ملفاتك لجوّا المشروع');
    return importFiles(project, args.from);
  }
  if (name === 'measure_audio') {
    stage('عم قيس الصوت وحدد وين الكلمات');
    return measureAudio(project, inside(project, args.path), args.text);
  }
  if (name === 'compose_video') {
    stage('عم قيس الأصوات وعم رتّب المحطات والكلمات والكاميرا');
    return require('./compose.cjs').composeVideo(project, args);
  }
  if (name === 'check_video') {
    stage('عم افحص الترتيب وعم صوّر لقطات من الفيديو');
    return require('./check.cjs').checkVideo(project, inside(project, args.spec), args.seconds);
  }
  if (name === 'read_skill') {
    const skill = require('./recipes.cjs').readRecipe(String(args.name || '').replace(/^\/+/, ''));
    if (!skill) throw plain(`ما في مهارة اسمها ${args.name}.`, 'missing skill');
    return { name: skill.name, title: skill.title, instructions: skill.body };
  }
  if (name === 'save_skill') {
    const saved = require('./recipes.cjs').saveRecipe({ name: args.name, title: args.title, description: args.description, body: args.body });
    return { saved: `/${saved.name}` };
  }
  if (name === 'write_script') return writeScript(args, stage);
  if (name === 'plan_video') return planVideo(project, args, stage);
  if (name === 'render_video') {
    // On a busy computer the render browser can be slow to start the first time, so one failure gets a second try.
    try {
      return await renderVideo(project, args, onProgress, stage);
    } catch (error) {
      if (/ما لقيت|مش موجود|المساحة/.test(error.message)) throw error;
      notify(`${error.message} رح استنى 10 ثواني حتى يرتاح الجهاز، وبعدين بعيد الرندر.`);
      stage('عم استنى الجهاز يرتاح');
      await new Promise((resolve) => setTimeout(resolve, 10_000));
      try {
        return await renderVideo(project, args, onProgress, stage);
      } catch (again) {
        throw plain(`${again.message} حاولت مرتين وما زبط. سكّر البرامج التقيلة وجرب كمان مرة.`, again.detail);
      }
    }
  }
  throw new Error(`Unknown tool ${name}.`);
}

module.exports = { listFiles, runTool, inside };

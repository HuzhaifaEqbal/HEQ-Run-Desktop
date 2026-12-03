const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { nativeImage } = require('electron');
const { MOTION_DIR } = require('./config.cjs');

const TOOLS = path.join(MOTION_DIR, 'node_modules', '@remotion', 'compositor-win32-x64-msvc');
const FFMPEG = path.join(TOOLS, 'ffmpeg.exe');
const FFPROBE = path.join(TOOLS, 'ffprobe.exe');

const KINDS = {
  image: ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'],
  audio: ['.mp3', '.wav', '.m4a', '.ogg', '.aac', '.opus'],
  video: ['.mp4', '.mov', '.webm', '.m4v', '.mkv', '.avi'],
  text: ['.md', '.txt', '.json'],
};
const kindOf = (file) => Object.keys(KINDS).find((kind) => KINDS[kind].includes(path.extname(file).toLowerCase()));
const TYPES = {
  // web pages (the agent opens the sites it builds through this same local server)
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.aac': 'audio/aac', '.opus': 'audio/opus', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.m4v': 'video/mp4' };

function run(binary, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { windowsHide: true });
    const out = [];
    let err = '';
    child.stdout.on('data', (chunk) => out.push(chunk));
    child.stderr.on('data', (chunk) => (err += chunk));
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(err.trim().split('\n').pop() || `exit ${code}`))));
  });
}

async function seconds(file) {
  const out = await run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]).catch(() => null);
  return out ? Math.round(Number(out.toString().trim()) * 100) / 100 : undefined;
}

// What the agent needs to place a file: its size on screen for pictures, its length for sound and video.
async function describe(project, file) {
  const kind = kindOf(file);
  const info = { path: path.relative(project, file).split(path.sep).join('/'), kind, bytes: fs.statSync(file).size };
  if (kind === 'image' && !file.toLowerCase().endsWith('.svg')) {
    const size = nativeImage.createFromPath(file).getSize();
    if (size.width) Object.assign(info, { width: size.width, height: size.height });
  }
  if (kind === 'audio' || kind === 'video') info.seconds = await seconds(file);
  return info;
}

// Copies the user's media from a folder or file they named into the project's assets folder.
// It only copies, never moves or changes the originals.
async function importFiles(project, from) {
  const source = path.resolve(String(from || '').trim().replace(/^["']|["']$/g, ''));
  if (!fs.existsSync(source)) throw Object.assign(new Error(`ما لقيت المسار ${from}. تأكد إنه مكتوب صح.`), { detail: 'missing path' });
  const root = fs.statSync(source).isDirectory() ? source : path.dirname(source);
  const target = path.join(project, 'assets', path.basename(root));
  const copied = [];
  const skipped = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (copied.length >= 400) return;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (!kindOf(full) || fs.statSync(full).size > 300 * 1024 * 1024) skipped.push(entry.name);
      else {
        const dest = path.join(target, path.relative(root, full));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(full, dest);
        copied.push(dest);
      }
    }
  };
  if (fs.statSync(source).isDirectory()) walk(source);
  else if (kindOf(source)) {
    const dest = path.join(target, path.basename(source));
    fs.mkdirSync(target, { recursive: true });
    fs.copyFileSync(source, dest);
    copied.push(dest);
  }
  const files = [];
  for (const file of copied) files.push(await describe(project, file));
  return { folder: path.relative(project, target).split(path.sep).join('/'), files, skipped: skipped.slice(0, 30) };
}

// Finds the spoken phrases by loudness and times each word, the way the user's own pipeline does:
// 20 ms windows, voiced above 3.5 % of the peak, gaps under 0.26 s merged, blips under 0.1 s dropped.
// Words are spread inside their phrase by letter count; there is no speech recognition.
async function measureAudio(project, file, text) {
  // The engine's ffmpeg writes WAV, so the samples are read from the file's data chunk.
  const wav = await run(FFMPEG, ['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1']);
  let offset = 12;
  while (offset + 8 <= wav.length && wav.toString('ascii', offset, offset + 4) !== 'data') offset += 8 + wav.readUInt32LE(offset + 4);
  const dataStart = offset + 8;
  // Streamed WAV leaves the data size unknown, so it runs to the end of what ffmpeg wrote.
  const raw = Buffer.from(wav.subarray(dataStart));
  const samples = new Int16Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 2));
  const WINDOW = 960;
  const levels = [];
  let peak = 0;
  for (let i = 0; i + WINDOW <= samples.length; i += WINDOW) {
    let sum = 0;
    for (let j = i; j < i + WINDOW; j++) sum += samples[j] * samples[j];
    const rms = Math.sqrt(sum / WINDOW);
    levels.push(rms);
    peak = Math.max(peak, rms);
  }
  const threshold = peak * 0.035;
  const step = WINDOW / 48000;
  let phrases = [];
  let start = null;
  levels.forEach((level, i) => {
    if (level > threshold && start === null) start = i * step;
    if (level <= threshold && start !== null) {
      phrases.push([start, i * step]);
      start = null;
    }
  });
  if (start !== null) phrases.push([start, levels.length * step]);
  phrases = phrases.reduce((merged, phrase) => {
    const last = merged[merged.length - 1];
    if (last && phrase[0] - last[1] < 0.26) last[1] = phrase[1];
    else merged.push([...phrase]);
    return merged;
  }, []);
  phrases = phrases.filter(([a, b]) => b - a >= 0.1).map(([a, b]) => [Math.round(a * 100) / 100, Math.round(b * 100) / 100]);
  const result = { path: path.relative(project, file).split(path.sep).join('/'), seconds: Math.round((samples.length / 48000) * 100) / 100, phrases };
  if (phrases.length) result.speech = { start: phrases[0][0], end: phrases[phrases.length - 1][1] };

  if (text && phrases.length) {
    const weight = (word) => word.replace(/[…،,.؟?!:؛"«»]/g, '').length + 1;
    const scripted = String(text)
      .split(/(?<=[…،,.؟?!:؛])\s+/)
      .map((part) => part.trim().split(/\s+/).filter(Boolean))
      .filter((part) => part.length);
    const round = (n) => Math.round(n * 100) / 100;
    result.words = [];
    if (scripted.length === phrases.length) {
      // Counts agree: each scripted phrase fills its own spoken phrase.
      scripted.forEach((words, g) => {
        const [a, b] = phrases[g];
        const total = words.reduce((sum, word) => sum + weight(word), 0);
        let before = 0;
        for (const word of words) {
          const s = a + (before / total) * (b - a);
          before += weight(word);
          result.words.push({ w: word, s: round(s), e: round(a + (before / total) * (b - a)) });
        }
      });
    } else {
      // Counts differ: the words are laid over the speaking time only, skipping the silences between phrases.
      const voiced = phrases.reduce((sum, [a, b]) => sum + (b - a), 0);
      const at = (share) => {
        let left = share * voiced;
        for (const [a, b] of phrases) {
          if (left <= b - a) return a + left;
          left -= b - a;
        }
        return phrases[phrases.length - 1][1];
      };
      const words = scripted.flat();
      const total = words.reduce((sum, word) => sum + weight(word), 0);
      let before = 0;
      for (const word of words) {
        const s = at(before / total);
        before += weight(word);
        result.words.push({ w: word, s: round(s), e: round(at(before / total)) });
      }
    }
    result.matched = scripted.length === phrases.length;
  }
  return result;
}

// While a video renders, the project's own files are served on this computer only, so the engine can load them.
function serveProject(project) {
  const root = path.resolve(project);
  const server = http.createServer((req, res) => {
    try {
      const relative = decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '');
      const file = path.resolve(root, relative);
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404).end();
        return;
      }
      const size = fs.statSync(file).size;
      const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
      const range = String(req.headers.range || '').match(/bytes=(\d*)-(\d*)/);
      if (range) {
        const start = range[1] ? Number(range[1]) : 0;
        const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
        res.writeHead(206, { 'Content-Type': type, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes' });
        fs.createReadStream(file, { start, end }).pipe(res);
      } else {
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' });
        fs.createReadStream(file).pipe(res);
      }
    } catch {
      res.writeHead(400).end();
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ port: server.address().port, close: () => server.close() })));
}

// Any src naming a file in the project becomes an address on that local server.
function localSources(value, project, port) {
  if (Array.isArray(value)) return value.map((item) => localSources(item, project, port));
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === 'src' && typeof item === 'string' && !/^(https?:|data:|\/api\/)/.test(item)) {
      const clean = item.replace(/^\.?\/+/, '');
      out[key] = fs.existsSync(path.join(project, clean)) ? `http://127.0.0.1:${port}/${clean.split('/').map(encodeURIComponent).join('/')}` : item;
    } else out[key] = localSources(item, project, port);
  }
  return out;
}

// Extracts evenly-spaced JPEG key frames + metadata from any local video file on the user's PC using bundled FFmpeg/FFprobe.
async function extractVideoFrames(filePath, { count = 6, seconds: wanted = null } = {}) {
  const frameCount = Math.min(Math.max(Number(count) || 6, 1), 8);
  let durationSeconds = 0;
  let width = 0;
  let height = 0;

  try {
    const probeBuf = await run(FFPROBE, [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height:format=duration',
      '-of', 'json',
      filePath,
    ]);
    const info = JSON.parse(probeBuf.toString('utf8') || '{}');
    const stream = Array.isArray(info.streams) ? info.streams[0] : null;
    width = Number(stream?.width) || 0;
    height = Number(stream?.height) || 0;
    durationSeconds = Math.round((Number(info?.format?.duration) || 0) * 100) / 100;
  } catch {
    durationSeconds = (await seconds(filePath)) || 0;
  }

  const effectiveDur = durationSeconds > 0.2 ? durationSeconds : 6;
  const timestamps = [];
  // Exact seconds when the agent asks for them (choosing cut points, checking a moment); otherwise evenly spaced.
  if (Array.isArray(wanted) && wanted.length) {
    for (const s of wanted.slice(0, 8)) {
      const t = Math.max(0, Math.min(effectiveDur - 0.05, Math.round(Number(s) * 100) / 100));
      if (Number.isFinite(t) && !timestamps.includes(t)) timestamps.push(t);
    }
  }
  const evenly = !timestamps.length;
  for (let i = 0; evenly && i < frameCount; i++) {
    const ratio = frameCount === 1 ? 0.25 : 0.06 + (i / (frameCount - 1)) * 0.86;
    const t = Math.max(0, Math.min(effectiveDur - 0.05, Math.round(effectiveDur * ratio * 100) / 100));
    if (!timestamps.includes(t)) timestamps.push(t);
  }

  const frames = [];
  for (const sec of timestamps) {
    try {
      const jpgBuf = await run(FFMPEG, [
        '-v', 'error',
        '-ss', String(sec),
        '-i', filePath,
        '-frames:v', '1',
        '-vf', 'scale=640:-2',
        '-q:v', '6',
        '-f', 'image2pipe',
        '-vcodec', 'mjpeg',
        'pipe:1',
      ]);
      if (jpgBuf && jpgBuf.length > 200 && jpgBuf.length <= 1_400_000) {
        frames.push({
          second: sec,
          mimeType: 'image/jpeg',
          data: jpgBuf.toString('base64'),
        });
      }
    } catch {
      // Skip unreadable timestamp
    }
  }

  // Fallback: if seeking near timestamps failed (e.g. very short clip), grab frame at t=0
  if (!frames.length) {
    try {
      const jpgBuf = await run(FFMPEG, [
        '-v', 'error',
        '-i', filePath,
        '-frames:v', '1',
        '-vf', 'scale=640:-2',
        '-q:v', '6',
        '-f', 'image2pipe',
        '-vcodec', 'mjpeg',
        'pipe:1',
      ]);
      if (jpgBuf && jpgBuf.length > 200) {
        frames.push({ second: 0, mimeType: 'image/jpeg', data: jpgBuf.toString('base64') });
      }
    } catch {}
  }

  return { durationSeconds, width, height, frames };
}

async function probeMedia(filePath) {
  if (!fs.existsSync(filePath)) throw new Error('الملف غير موجود.');
  const stat = fs.statSync(filePath);
  let durationSeconds = 0;
  let width = 0;
  let height = 0;
  let fps = 0;
  let hasVideo = false;
  let hasAudio = false;
  let codecVideo = '';
  let codecAudio = '';

  // Use ffprobe JSON output (clean exit 0, works reliably on all audio & video formats on Windows)
  const ffprobeBin = fs.existsSync(FFPROBE) ? FFPROBE : 'ffprobe';
  try {
    const outBuf = await run(ffprobeBin, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', filePath]);
    const data = JSON.parse(outBuf.toString('utf8') || '{}');
    const fmtDur = Number(data?.format?.duration);
    if (Number.isFinite(fmtDur) && fmtDur > 0) durationSeconds = Number(fmtDur.toFixed(2));
    for (const st of Array.isArray(data?.streams) ? data.streams : []) {
      if (st.codec_type === 'video' && !hasVideo && st.disposition?.attached_pic !== 1) {
        hasVideo = true;
        codecVideo = String(st.codec_name || '');
        width = Number(st.width) || 0;
        height = Number(st.height) || 0;
        const rateStr = String(st.avg_frame_rate || st.r_frame_rate || '');
        const [num, den] = rateStr.split('/').map(Number);
        if (num > 0 && den > 0) fps = Number((num / den).toFixed(2));
        if (!durationSeconds && Number(st.duration) > 0) durationSeconds = Number(Number(st.duration).toFixed(2));
      } else if (st.codec_type === 'audio' && !hasAudio) {
        hasAudio = true;
        codecAudio = String(st.codec_name || '');
        if (!durationSeconds && Number(st.duration) > 0) durationSeconds = Number(Number(st.duration).toFixed(2));
      }
    }
  } catch {
    // Fallback: parse full stderr from ffmpeg -i (never truncate to last line)
    const ffmpegBin = fs.existsSync(FFMPEG) ? FFMPEG : 'ffmpeg';
    const info = await new Promise((resolve) => {
      const child = spawn(ffmpegBin, ['-hide_banner', '-i', filePath], { windowsHide: true });
      let stderr = '';
      child.stderr.on('data', (c) => (stderr += c.toString('utf8')));
      child.on('error', () => resolve(''));
      child.on('close', () => resolve(stderr));
    });
    const durMatch = info.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    if (durMatch) durationSeconds = Number((Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3])).toFixed(2));
    const videoLine = info.match(/Stream #[^\n]*Video:\s*([^,\s]+)[^\n]*/);
    if (videoLine) {
      hasVideo = true;
      codecVideo = videoLine[1];
      const dimMatch = videoLine[0].match(/(\d{2,5})x(\d{2,5})/);
      if (dimMatch) { width = Number(dimMatch[1]); height = Number(dimMatch[2]); }
      const fpsMatch = videoLine[0].match(/(\d+(?:\.\d+)?)\s*fps/);
      if (fpsMatch) fps = Number(fpsMatch[1]);
    }
    const audioLine = info.match(/Stream #[^\n]*Audio:\s*([^,\s]+)[^\n]*/);
    if (audioLine) {
      hasAudio = true;
      codecAudio = audioLine[1];
    }
  }

  return {
    durationSeconds,
    width,
    height,
    fps,
    hasVideo,
    hasAudio,
    codecVideo,
    codecAudio,
    sizeBytes: stat.size,
  };
}

async function makeContactSheet(filePath, outPath, { cols = 4, rows = 3, tileWidth = 360 } = {}) {
  if (!FFMPEG) throw new Error('FFmpeg غير متوفر على هذا الجهاز.');
  const meta = await probeMedia(filePath);
  const totalTiles = Math.max(1, Math.min(24, Number(cols) * Number(rows)));
  const dur = Math.max(0.5, meta.durationSeconds || 5);
  const interval = Math.max(0.15, dur / totalTiles);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const w = Math.max(160, Math.min(640, Number(tileWidth) || 360));
  try {
    await run(FFMPEG, [
      '-y',
      '-v', 'error',
      '-i', filePath,
      '-vf', `fps=1/${interval.toFixed(3)},scale=${w}:-2,tile=${cols}x${rows}`,
      '-frames:v', '1',
      outPath,
    ]);
  } catch {
    // Minimal bundled FFmpeg may omit the `tile` filter; fall back to a crisp mid-video PNG snapshot
    await run(FFMPEG, [
      '-y',
      '-v', 'error',
      '-ss', String((dur / 2).toFixed(2)),
      '-i', filePath,
      '-vf', `scale=${w * 2}:-2`,
      '-frames:v', '1',
      outPath,
    ]);
  }

  const buf = fs.readFileSync(outPath);
  return {
    outPath,
    cols,
    rows,
    durationSeconds: meta.durationSeconds,
    width: meta.width,
    height: meta.height,
    sizeBytes: buf.length,
    picture: buf.length <= 2_000_000 ? { second: 0, mimeType: 'image/png', data: buf.toString('base64') } : null,
  };
}

async function cutVideoClip(filePath, outPath, { start = 0, end, reencode = true } = {}) {
  if (!FFMPEG) throw new Error('FFmpeg غير متوفر على هذا الجهاز.');
  const meta = await probeMedia(filePath);
  const s = Math.max(0, Number(start) || 0);
  const e = Number.isFinite(Number(end)) ? Math.min(meta.durationSeconds || Number(end), Number(end)) : meta.durationSeconds;
  const dur = Math.max(0.2, Math.min(300, (e > s ? e - s : 10)));

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const args = ['-y', '-v', 'error', '-ss', String(s), '-i', filePath, '-t', String(dur)];
  if (reencode) {
    args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', outPath);
  } else {
    args.push('-c', 'copy', '-movflags', '+faststart', outPath);
  }
  await run(FFMPEG, args);
  const stat = fs.statSync(outPath);
  return {
    outPath,
    start: Number(s.toFixed(2)),
    end: Number((s + dur).toFixed(2)),
    durationSeconds: Number(dur.toFixed(2)),
    sizeBytes: stat.size,
  };
}

module.exports = {
  importFiles,
  measureAudio,
  serveProject,
  localSources,
  describe,
  extractVideoFrames,
  probeMedia,
  makeContactSheet,
  cutVideoClip,
};

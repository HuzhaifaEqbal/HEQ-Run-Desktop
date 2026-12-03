// Desktop Light Motion Pipeline IPC helpers:
// - Media picking & local FFmpeg probing (up to 300s on Desktop)
// - Local audio extraction (keeps original audio for local Remotion render)
// - Server STT with automatic localStt.cjs fallback
// - Scenario planning, highlights, verbatim Quran ayah lookup
// - 100% Local Remotion rendering (1080x1920, 30fps, H.264, original audio untouched)

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { MOTION_DIR, MOTION_ENTRY } = require('./config.cjs');
const { api } = require('./session.cjs');
const { probeMedia, makeContactSheet, cutVideoClip, serveProject } = require('./media.cjs');
const { transcribeWithLocalHeqStt } = require('./localStt.cjs');

const FFMPEG = (() => {
  const bundled = path.join(MOTION_DIR, 'node_modules', '@remotion', 'compositor-win32-x64-msvc', 'ffmpeg.exe');
  if (fs.existsSync(bundled)) return bundled;
  return 'ffmpeg';
})();

function runFfmpeg(args, timeoutMs = 120_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, args, { windowsHide: true });
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGTERM'); } catch {}
      reject(new Error('ffmpeg_timeout'));
    }, timeoutMs);
    child.stderr.on('data', (d) => (stderr += d.toString('utf8')));
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stderr);
      else reject(new Error(stderr.slice(-500) || `ffmpeg_exit_${code}`));
    });
  });
}

async function extractLocalAudio(project, sourceFilePath) {
  const id = randomUUID().slice(0, 8);
  const relPath = `.heq/lm-audio-${id}.wav`;
  const absPath = path.join(project, relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  await runFfmpeg([
    '-nostdin',
    '-y',
    '-i', sourceFilePath,
    '-vn',
    '-ar', '16000',
    '-ac', '1',
    '-c:a', 'pcm_s16le',
    '-f', 'wav',
    absPath,
  ]);
  return { relPath, absPath, sizeBytes: fs.statSync(absPath).size };
}

async function getLightMotionIdentity() {
  const res = await api('/api/lightmotion/identity');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'identity_load_failed');
  return { ...data, maxSeconds: 300 };
}

async function saveLightMotionIdentity(identity) {
  const res = await api('/api/lightmotion/identity', {
    method: 'PUT',
    body: JSON.stringify(identity),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'identity_save_failed');
  return { ...data, maxSeconds: 300 };
}

async function ingestDesktopLightMotion(app, project, { filePath, language = 'ar' }) {
  if (!filePath || !fs.existsSync(filePath)) throw new Error('file_not_found');
  const meta = await probeMedia(filePath);
  if (meta.durationSeconds > 300.5) {
    const err = new Error('lightmotion_too_long');
    err.code = 'lightmotion_too_long';
    err.seconds = meta.durationSeconds;
    err.limit = 300;
    throw err;
  }

  const audio = await extractLocalAudio(project, filePath);
  const audioBuf = fs.readFileSync(audio.absPath);

  // 1. Try server Light Motion ingest first (uses session.cjs api() which attaches the encrypted Bearer token automatically)
  let lastError = '';
  try {
    const res = await api(`/api/lightmotion/ingest?language=${encodeURIComponent(language)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'audio/wav',
        'X-Media-Kind': 'audio',
        'X-HEQ-Client': 'desktop',
      },
      body: audioBuf,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.id) {
      return {
        voiceId: data.id,
        seconds: data.seconds || meta.durationSeconds,
        words: Array.isArray(data.words) ? data.words : [],
        localAudioRel: audio.relPath,
        localAudioAbs: audio.absPath,
        sourceFilePath: filePath,
        usedLocalStt: false,
        durationSeconds: meta.durationSeconds,
      };
    }
    lastError = data?.error || `ingest_http_${res.status}`;
  } catch (err) {
    lastError = err?.message || 'ingest_network_error';
  }

  // 2. Fallback: server Gemini STT (/api/agent/stt) with base64 WAV (for clips up to ~8MB WAV)
  if (audioBuf.length <= 8 * 1024 * 1024) {
    try {
      const sttRes = await api('/api/agent/stt', {
        method: 'POST',
        body: JSON.stringify({ audioBase64: audioBuf.toString('base64'), mimeType: 'audio/wav' }),
      });
      const sttData = await sttRes.json().catch(() => ({}));
      if (sttRes.ok && sttData?.text) {
        const tokens = String(sttData.text).trim().split(/\s+/).filter(Boolean);
        const dur = Math.max(1, meta.durationSeconds || tokens.length * 0.45);
        const words = tokens.map((w, i) => ({
          w,
          s: Number(((dur * i) / Math.max(1, tokens.length)).toFixed(2)),
          e: Number(((dur * (i + 1)) / Math.max(1, tokens.length)).toFixed(2)),
        }));
        return {
          voiceId: '',
          seconds: Number(dur.toFixed(2)),
          words,
          localAudioRel: audio.relPath,
          localAudioAbs: audio.absPath,
          sourceFilePath: filePath,
          usedLocalStt: true,
          durationSeconds: meta.durationSeconds,
        };
      }
      if (sttData?.error) lastError = sttData.error;
    } catch (err) {
      lastError = err?.message || lastError;
    }
  }

  // 3. Fallback: 100% local PC transcription via localStt.cjs (HothaifaEqbal/heq-ai-stt-lite)
  const localRes = await transcribeWithLocalHeqStt(app, audioBuf.toString('base64'), 'audio/wav');
  if (!localRes?.ok || !localRes.text) {
    throw new Error(localRes?.error || lastError || 'stt_failed');
  }
  const tokens = String(localRes.text).trim().split(/\s+/).filter(Boolean);
  const dur = Math.max(1, meta.durationSeconds || tokens.length * 0.45);
  const words = tokens.map((w, i) => ({
    w,
    s: Number(((dur * i) / Math.max(1, tokens.length)).toFixed(2)),
    e: Number(((dur * (i + 1)) / Math.max(1, tokens.length)).toFixed(2)),
  }));

  return {
    voiceId: '',
    seconds: Number(dur.toFixed(2)),
    words,
    localAudioRel: audio.relPath,
    localAudioAbs: audio.absPath,
    sourceFilePath: filePath,
    usedLocalStt: true,
    durationSeconds: meta.durationSeconds,
  };
}

async function planDesktopLightMotion({ voiceId, words, duration, speakerName = '' }) {
  const res = await api('/api/lightmotion/plan', {
    method: 'POST',
    body: JSON.stringify({ voiceId, words, duration, speakerName }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'lightmotion_plan_failed');
  return data;
}

async function findDesktopHighlights({ words, duration }) {
  const res = await api('/api/lightmotion/highlights', {
    method: 'POST',
    body: JSON.stringify({ words, duration }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'highlights_failed');
  return data;
}

async function lookupDesktopAyah(surah, ayah) {
  const res = await api(`/api/lightmotion/ayah/${Number(surah)}/${Number(ayah)}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'ayah_not_found');
  return data;
}

async function prepareTutorialMedia(project, filePath) {
  const meta = await probeMedia(filePath);
  const sheetRel = `.heq/tutorial-sheet-${Date.now()}.png`;
  const sheetAbs = path.join(project, sheetRel);
  const sheet = await makeContactSheet(filePath, sheetAbs, { cols: 4, rows: 3, tileWidth: 320 });
  return { meta, sheetRel, sheetAbs, sheet };
}

async function cutDesktopClip(project, { filePath, start, end, title }) {
  const safeName = String(title || 'clip').replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '_').slice(0, 32);
  const outRel = `renders/${safeName}-${Date.now()}.mp4`;
  const outAbs = path.join(project, outRel);
  const res = await cutVideoClip(filePath, outAbs, { start, end, reencode: true });
  return { ...res, outRel, outAbs };
}

async function renderLightMotionLocally(project, { spec, localAudioRel, title }, onProgress = () => {}) {
  const server = await serveProject(project);
  const safeName = String(title || 'lightmotion').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 32) || 'lightmotion';
  const id = `${safeName}-${Date.now()}`;
  const propsPath = path.join(project, '.heq', `${id}.props.json`);
  const outRel = `renders/${id}.mp4`;
  const outAbs = path.join(project, outRel);
  fs.mkdirSync(path.dirname(propsPath), { recursive: true });
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });

  const localAudioUrl = localAudioRel
    ? `http://127.0.0.1:${server.port}/${encodeURI(localAudioRel.replace(/\\/g, '/'))}`
    : '';

  const renderSpec = {
    ...spec,
    voice: localAudioUrl ? { id: spec?.voice?.id || id, src: localAudioUrl, words: [] } : spec.voice,
    lightmotion: {
      ...(spec.lightmotion || {}),
      audioUrl: localAudioUrl || spec?.lightmotion?.audioUrl || '',
    },
  };
  fs.writeFileSync(propsPath, JSON.stringify(renderSpec, null, 2), 'utf8');

  const started = Date.now();
  try {
    await new Promise((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [
          path.join(MOTION_DIR, 'node_modules', '@remotion', 'cli', 'remotion-cli.js'),
          'render',
          MOTION_ENTRY,
          'HeqMotion',
          outAbs,
          `--props=${propsPath}`,
          '--codec=h264',
          '--crf=20',
          '--x264-preset=veryfast',
          '--concurrency=4',
          '--timeout=180000',
        ],
        { cwd: MOTION_DIR, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }
      );
      let log = '';
      const handle = (chunk) => {
        const text = chunk.toString('utf8');
        log = (log + text).slice(-4000);
        const m = [...text.matchAll(/Rendered (\d+)\/(\d+)/g)].pop();
        if (m) onProgress(Math.min(0.95, Number(m[1]) / Math.max(1, Number(m[2]))));
        if (/Encoded \d+\/\d+/.test(text)) onProgress(0.98);
      };
      child.stdout.on('data', handle);
      child.stderr.on('data', handle);
      child.on('error', reject);
      child.on('exit', (code) => {
        if (code === 0) {
          onProgress(1);
          resolve();
        } else {
          reject(new Error(log.slice(-600) || `render_exit_${code}`));
        }
      });
    });

    return {
      ok: true,
      outRel,
      outAbs,
      renderSeconds: Math.round((Date.now() - started) / 1000),
      sizeBytes: fs.statSync(outAbs).size,
    };
  } finally {
    server.close();
  }
}

module.exports = {
  getLightMotionIdentity,
  saveLightMotionIdentity,
  ingestDesktopLightMotion,
  planDesktopLightMotion,
  findDesktopHighlights,
  lookupDesktopAyah,
  prepareTutorialMedia,
  cutDesktopClip,
  renderLightMotionLocally,
};

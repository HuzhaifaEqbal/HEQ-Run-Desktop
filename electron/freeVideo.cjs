const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { MOTION_DIR } = require('./config.cjs');
const { serveProject } = require('./media.cjs');

/**
 * Resolve a spec path to a TSX video entry if it points to a .tsx/.ts file or a directory containing index.tsx.
 * Returns null for standard JSON specs (so the existing engine stays 100% untouched).
 */
function resolveTsxEntry(specAbs) {
  if (!specAbs || !fs.existsSync(specAbs)) return null;
  const stat = fs.statSync(specAbs);
  if (stat.isDirectory()) {
    const idx = path.join(specAbs, 'index.tsx');
    return fs.existsSync(idx) ? idx : null;
  }
  if (/\.tsx?$/i.test(specAbs)) return specAbs;
  return null;
}

function writeBootstrapEntry(project, entryAbs) {
  const workDir = path.join(project, '.heq', 'free-video');
  fs.mkdirSync(workDir, { recursive: true });
  const bootstrapPath = path.join(workDir, 'entry.tsx');
  const posixEntry = entryAbs.split(path.sep).join('/');
  const code = `import React from 'react';
import { registerRoot, Composition } from 'remotion';
import * as UserVideo from ${JSON.stringify(posixEntry)};

const Comp = ((UserVideo as any).Video || (UserVideo as any).default) as React.FC<{ assetBaseUrl?: string }>;
const cfg = ((UserVideo as any).VIDEO_CONFIG || {}) as {
  width?: number;
  height?: number;
  fps?: number;
  durationInFrames?: number;
};

const HeqFreeRoot: React.FC = () => (
  <Composition
    id="HeqFreeVideo"
    component={Comp}
    width={Math.max(320, Number(cfg.width) || 1080)}
    height={Math.max(320, Number(cfg.height) || 1920)}
    fps={Math.max(15, Number(cfg.fps) || 30)}
    durationInFrames={Math.max(15, Math.round(Number(cfg.durationInFrames) || 300))}
    defaultProps={{ assetBaseUrl: '' }}
  />
);

registerRoot(HeqFreeRoot);
`;
  fs.writeFileSync(bootstrapPath, code, 'utf8');
  return { workDir, bootstrapPath };
}

const WORKER_SCRIPT = `
const fs = require('fs');
const path = require('path');
const motionDir = process.cwd();
const { bundle } = require(path.join(motionDir, 'node_modules', '@remotion', 'bundler'));
const { openBrowser, selectComposition, renderStill, renderMedia } = require(path.join(motionDir, 'node_modules', '@remotion', 'renderer'));

const [mode, entryPoint, configFile] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(configFile, 'utf8'));

function webpackOverride(current) {
  const nm = path.join(motionDir, 'node_modules');
  const libFile = path.join(motionDir, 'src', 'heqLibrary.tsx');
  return {
    ...current,
    resolve: {
      ...(current.resolve || {}),
      modules: [nm, ...((current.resolve && current.resolve.modules) || ['node_modules'])],
      alias: {
        ...((current.resolve && current.resolve.alias) || {}),
        '@heq/library': libFile,
        react: path.join(nm, 'react'),
        'react-dom': path.join(nm, 'react-dom'),
        remotion: path.join(nm, 'remotion'),
      },
    },
  };
}

(async () => {
  process.stdout.write('HEQ_STAGE:bundling\\n');
  const serveUrl = await bundle({
    entryPoint,
    webpackOverride,
    onProgress: (p) => {
      if (p === 100) process.stdout.write('HEQ_STAGE:bundled\\n');
    },
  });

  const inputProps = { assetBaseUrl: cfg.assetBaseUrl || '' };
  const browser = await openBrowser('chrome');
  try {
    process.stdout.write('HEQ_STAGE:selecting\\n');
    const composition = await selectComposition({
      serveUrl,
      id: 'HeqFreeVideo',
      inputProps,
      puppeteerInstance: browser,
      timeoutInMilliseconds: 120000,
    });

    if (mode === 'check') {
      const fps = composition.fps || 30;
      const totalFrames = composition.durationInFrames || 300;
      const totalSec = totalFrames / fps;
      let secs = Array.isArray(cfg.seconds) && cfg.seconds.length
        ? cfg.seconds.map(Number).filter((n) => Number.isFinite(n) && n >= 0).slice(0, 8)
        : [];
      if (!secs.length) {
        const count = Math.min(8, Math.max(4, Math.round(totalSec / 3.5)));
        secs = Array.from({ length: count }, (_, i) => Number(((totalSec * (i + 0.5)) / count).toFixed(2)));
      }
      const framesOut = [];
      process.stdout.write('HEQ_STAGE:stills\\n');
      for (const sec of secs) {
        const frame = Math.min(totalFrames - 1, Math.max(0, Math.round(sec * fps)));
        const outPath = path.join(cfg.outDir, 'still_' + frame + '.jpeg');
        await renderStill({
          composition,
          serveUrl,
          inputProps,
          frame,
          output: outPath,
          imageFormat: 'jpeg',
          jpegQuality: 72,
          scale: 0.35,
          puppeteerInstance: browser,
          timeoutInMilliseconds: 120000,
        });
        framesOut.push({ second: sec, frame, file: outPath });
      }
      fs.writeFileSync(
        cfg.resultFile,
        JSON.stringify({
          width: composition.width,
          height: composition.height,
          fps,
          durationInFrames: totalFrames,
          durationSeconds: Number(totalSec.toFixed(2)),
          frames: framesOut,
        })
      );
    } else if (mode === 'render') {
      process.stdout.write('HEQ_STAGE:rendering\\n');
      await renderMedia({
        composition,
        serveUrl,
        codec: 'h264',
        crf: 20,
        x264Preset: 'veryfast',
        concurrency: 4,
        outputLocation: cfg.output,
        inputProps,
        puppeteerInstance: browser,
        timeoutInMilliseconds: 120000,
        onProgress: ({ progress }) => {
          process.stdout.write('HEQ_PROG:' + progress.toFixed(4) + '\\n');
        },
      });
      fs.writeFileSync(
        cfg.resultFile,
        JSON.stringify({
          width: composition.width,
          height: composition.height,
          fps: composition.fps,
          durationInFrames: composition.durationInFrames,
        })
      );
    }
  } finally {
    await browser.close({ silent: true });
  }
})().catch((err) => {
  console.error(err && err.stack ? err.stack : String(err));
  process.exit(1);
});
`;

function runWorker(mode, project, entryAbs, payload, { onStage = () => undefined, onProgress = () => undefined } = {}) {
  const { workDir, bootstrapPath } = writeBootstrapEntry(project, entryAbs);
  const workerPath = path.join(workDir, 'worker.cjs');
  const configPath = path.join(workDir, `${mode}.cfg.json`);
  const resultPath = path.join(workDir, `${mode}.result.json`);
  fs.writeFileSync(workerPath, WORKER_SCRIPT, 'utf8');
  fs.writeFileSync(configPath, JSON.stringify({ ...payload, resultFile: resultPath }), 'utf8');
  if (fs.existsSync(resultPath)) fs.unlinkSync(resultPath);

  const stageNames = {
    bundling: 'جارٍ تجميع كود الفيديو (Remotion TSX)',
    bundled: 'تم تجميع كود الفيديو بنجاح',
    selecting: 'جارٍ تهيئة مشاهد الفيديو',
    stills: 'جارٍ التقاط إطارات الفحص البصري',
    rendering: 'جارٍ تصيير الفيديو محلياً على جهازك',
  };

  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [workerPath, mode, bootstrapPath, configPath], {
      cwd: MOTION_DIR,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      windowsHide: true,
    });
    let stderr = '';
    let stdoutBuf = '';
    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString();
      const lines = stdoutBuf.split(/\r?\n/);
      stdoutBuf = lines.pop() || '';
      for (const line of lines) {
        if (line.startsWith('HEQ_STAGE:')) {
          const k = line.slice(10).trim();
          if (stageNames[k]) onStage(stageNames[k]);
        } else if (line.startsWith('HEQ_PROG:')) {
          const p = Number(line.slice(9).trim());
          if (Number.isFinite(p)) onProgress(Math.min(1, Math.max(0, p)));
        }
      }
    });
    child.stderr.on('data', (chunk) => {
      stderr = (stderr + chunk.toString()).slice(-6000);
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0 && fs.existsSync(resultPath)) {
        try {
          return resolve(JSON.parse(fs.readFileSync(resultPath, 'utf8')));
        } catch (err) {
          return reject(err);
        }
      }
      const errMsg = stderr.trim() || `Remotion TSX worker exited with code ${code}`;
      const error = new Error(errMsg.split(/\r?\n/).slice(-8).join('\n'));
      error.detail = errMsg;
      reject(error);
    });
  });
}

async function checkFreeVideo(project, entryAbs, seconds, { onStage = () => undefined } = {}) {
  const outDir = path.join(project, '.heq', 'free-video', 'stills');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const server = await serveProject(project);
  try {
    const res = await runWorker(
      'check',
      project,
      entryAbs,
      { assetBaseUrl: `http://127.0.0.1:${server.port}`, seconds, outDir },
      { onStage }
    );
    const pictures = (res.frames || [])
      .filter((f) => fs.existsSync(f.file))
      .map((f) => ({ scene: 0, second: f.second, data: fs.readFileSync(f.file).toString('base64') }));
    return {
      ok: true,
      mode: 'tsx',
      width: res.width,
      height: res.height,
      fps: res.fps,
      durationSeconds: res.durationSeconds,
      checkedSeconds: (res.frames || []).map((f) => f.second),
      pictures,
    };
  } finally {
    server.close();
  }
}

async function renderFreeVideo(project, entryAbs, { outputRel, onProgress = () => undefined, onStage = () => undefined } = {}) {
  const folderName = path.basename(path.dirname(entryAbs));
  const fileBase = path.basename(entryAbs, path.extname(entryAbs));
  const slug = (fileBase.toLowerCase() === 'index' ? folderName : fileBase).replace(/[^a-z0-9_-]+/gi, '-') || 'video';
  const rel = outputRel || `renders/${slug}.mp4`;
  const outputAbs = path.join(project, rel);
  fs.mkdirSync(path.dirname(outputAbs), { recursive: true });
  const started = Date.now();
  const server = await serveProject(project);
  try {
    await runWorker(
      'render',
      project,
      entryAbs,
      { assetBaseUrl: `http://127.0.0.1:${server.port}`, output: outputAbs },
      { onProgress, onStage }
    );
    return { video: rel.replace(/\\/g, '/'), renderSeconds: Math.round((Date.now() - started) / 1000) };
  } finally {
    server.close();
  }
}

module.exports = { resolveTsxEntry, checkFreeVideo, renderFreeVideo };

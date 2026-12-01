const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');

// The live server by default (app.heqrun.com, the same Render service as before); HEQ_SERVER points the app at a
// local server while developing.
const SERVER = (process.env.HEQ_SERVER || 'https://app.heqrun.com').replace(/\/+$/, '');

// The installed app carries its own render engine; while developing it uses the HEQ Run project:
// the main checkout (HEQ-Run-repo beside this app's folder) when it is there, otherwise the older copy.
const devMotionDir = () => {
  const main = path.resolve(__dirname, '..', '..', '..', 'HEQ-Run-repo', 'motion');
  return fs.existsSync(path.join(main, 'src', 'index.ts')) ? main : path.resolve(__dirname, '..', '..', 'heq_run_motion', 'motion');
};
const MOTION_DIR = process.env.HEQ_MOTION_DIR || (app.isPackaged ? path.join(process.resourcesPath, 'motion') : devMotionDir());

// A bundle built ahead of time makes each render start faster; without one the engine bundles from source.
const bundled = app.isPackaged ? path.join(MOTION_DIR, 'bundle') : path.resolve(__dirname, '..', 'build', 'motion-bundle');
const MOTION_ENTRY = fs.existsSync(path.join(bundled, 'index.html')) ? bundled : 'src/index.ts';

// The production knowledge base (Markdown + INDEX.json + PowerShell helpers) ships as an extra resource,
// outside app.asar, so PowerShell can run its scripts.
const KB_DIR = process.env.HEQ_KB_DIR || (app.isPackaged ? path.join(process.resourcesPath, 'production-kb') : path.resolve(__dirname, '..', 'production-kb'));

module.exports = { SERVER, MOTION_DIR, MOTION_ENTRY, KB_DIR };

// Builds the render engine once, ahead of time, so the installed app never bundles at render time.
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const motion = process.env.HEQ_MOTION_DIR || path.resolve(__dirname, '..', '..', 'heq_run_motion', 'motion');
const out = path.resolve(__dirname, '..', 'build', 'motion-bundle');
execFileSync(process.execPath, [path.join(motion, 'node_modules', '@remotion', 'cli', 'remotion-cli.js'), 'bundle', 'src/index.ts', `--out-dir=${out}`], {
  cwd: motion,
  stdio: 'inherit',
});

// Where the HEQ Run motion package is while building: HEQ_MOTION_DIR, else the main checkout
// (HEQ-Run-repo beside this app's folder), else the older heq_run_motion copy.
const fs = require('node:fs');
const path = require('node:path');

module.exports = function motionDir() {
  if (process.env.HEQ_MOTION_DIR) return path.resolve(process.env.HEQ_MOTION_DIR);
  const main = path.resolve(__dirname, '..', '..', '..', 'HEQ-Run-repo', 'motion');
  if (fs.existsSync(path.join(main, 'src', 'index.ts'))) return main;
  return path.resolve(__dirname, '..', '..', 'heq_run_motion', 'motion');
};

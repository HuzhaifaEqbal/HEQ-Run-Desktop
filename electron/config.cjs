const path = require('node:path');

// The live site by default; HEQ_SERVER points the app at a local server while developing.
const SERVER = (process.env.HEQ_SERVER || 'https://heq-run-6hf7.onrender.com').replace(/\/+$/, '');

// The motion engine renders on this computer. Until the app ships its own copy, it uses the HEQ Run project beside it.
const MOTION_DIR = process.env.HEQ_MOTION_DIR || path.resolve(__dirname, '..', '..', 'heq_run_motion', 'motion');

module.exports = { SERVER, MOTION_DIR };

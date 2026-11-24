// Local Speech-to-Text Engine for HEQ Run Desktop powered by `HothaifaEqbal/heq-ai-stt-lite`.
// Converts `HothaifaEqbal/heq-ai-stt-lite` (HuggingFace Safetensors) into whisper.cpp GGML format (FP16)
// in pure Node.js (zero Python required!) and executes transcription locally on the user's PC
// via FFmpeg's built-in `whisper` filter (`--enable-whisper`, GPU-accelerated), falling back to
// the server's dedicated Voice API key whenever local FFmpeg-whisper is unavailable or still warming up.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const HF_MODEL_ID = 'HothaifaEqbal/heq-ai-stt-lite';
const SAFETENSORS_URL = `https://huggingface.co/${HF_MODEL_ID}/resolve/main/model.safetensors`;
const GGML_BASE_HEADER_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin';
// Exact byte offset in ggml-base.bin where the first tensor (`decoder.positional_embedding`) begins
const GGML_BASE_HEADER_LEN = 572465;

let cachedFfmpegBin = null;
let preparingPromise = null;

function getModelsDir(app) {
  const base = app ? app.getPath('userData') : path.join(os.homedir(), '.heq-run-desktop');
  const dir = path.join(base, 'models');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getGgmlModelPath(app) {
  return path.join(getModelsDir(app), 'ggml-heq-ai-stt-lite.bin');
}

function runProc(bin, args, timeoutMs = 30_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGTERM'); } catch {}
      reject(new Error('timeout'));
    }, timeoutMs);
    child.stdout.on('data', (d) => (stdout += d.toString('utf8')));
    child.stderr.on('data', (d) => (stderr += d.toString('utf8')));
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

async function detectWhisperFfmpeg() {
  if (cachedFfmpegBin !== null) return cachedFfmpegBin;
  const candidates = [
    'ffmpeg',
    path.join(os.homedir(), 'AppData', 'Local', 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'),
  ];
  for (const bin of candidates) {
    try {
      const res = await runProc(bin, ['-hide_banner', '-h', 'filter=whisper'], 5000);
      if (res.code === 0 && /Filter whisper|Transcribe audio using whisper/i.test(res.stdout + res.stderr)) {
        cachedFfmpegBin = bin;
        return bin;
      }
    } catch {}
  }
  cachedFfmpegBin = '';
  return '';
}

function hfNameToGgmlName(hf) {
  if (hf === 'proj_out.weight') return null;
  return hf
    .replace(/^model\./, '')
    .replace('encoder.embed_positions.weight', 'encoder.positional_embedding')
    .replace('decoder.embed_positions.weight', 'decoder.positional_embedding')
    .replace('decoder.embed_tokens.weight', 'decoder.token_embedding.weight')
    .replace('encoder.layer_norm.', 'encoder.ln_post.')
    .replace('decoder.layer_norm.', 'decoder.ln.')
    .replace(/\.layers\./g, '.blocks.')
    .replace(/\.self_attn\./g, '.attn.')
    .replace(/\.self_attn_layer_norm\./g, '.attn_ln.')
    .replace(/\.encoder_attn\./g, '.cross_attn.')
    .replace(/\.encoder_attn_layer_norm\./g, '.cross_attn_ln.')
    .replace(/\.q_proj\./g, '.query.')
    .replace(/\.k_proj\./g, '.key.')
    .replace(/\.v_proj\./g, '.value.')
    .replace(/\.out_proj\./g, '.out.')
    .replace(/\.fc1\./g, '.mlp.0.')
    .replace(/\.fc2\./g, '.mlp.2.')
    .replace(/\.final_layer_norm\./g, '.mlp_ln.');
}

// IEEE-754 Float32 -> Float16 conversion table/helper for compact 141 MB FP16 GGML weights
const f32Arr = new Float32Array(1);
const u32Arr = new Uint32Array(f32Arr.buffer);
function float32ToFloat16Bits(val) {
  f32Arr[0] = val;
  const x = u32Arr[0];
  const sign = (x >>> 16) & 0x8000;
  let exp = ((x >>> 23) & 0xff) - 127 + 15;
  let mant = x & 0x7fffff;
  if (exp <= 0) {
    if (exp < -10) return sign;
    mant = (mant | 0x800000) >>> (1 - exp);
    return sign | ((mant + 0x1000) >>> 13);
  }
  if (exp >= 0x1f) return sign | 0x7c00;
  return sign | (exp << 10) | ((mant + 0x1000) >>> 13);
}

function f32BufferToF16Buffer(f32Buf) {
  const count = f32Buf.byteLength >>> 2;
  const out = Buffer.allocUnsafe(count * 2);
  const view = new DataView(f32Buf.buffer, f32Buf.byteOffset, f32Buf.byteLength);
  for (let i = 0; i < count; i++) {
    out.writeUInt16LE(float32ToFloat16Bits(view.getFloat32(i * 4, true)), i * 2);
  }
  return out;
}

async function ensureLocalHeqSttModel(app) {
  const outPath = getGgmlModelPath(app);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 100 * 1024 * 1024) {
    return outPath;
  }
  if (preparingPromise) return preparingPromise;

  preparingPromise = (async () => {
    try {
      const ffmpegBin = await detectWhisperFfmpeg();
      if (!ffmpegBin) return '';

      const tmpPath = `${outPath}.tmp`;
      const stTmpPath = `${outPath}.safetensors.tmp`;

      // 1. Download the 559 KB GGML whisper-base header (magic + hparams + mel filters + 51,865 tokenizer vocab)
      const headRes = await fetch(GGML_BASE_HEADER_URL, {
        headers: { Range: `bytes=0-${GGML_BASE_HEADER_LEN - 1}` },
      });
      if (!headRes.ok && headRes.status !== 206) throw new Error(`ggml header HTTP ${headRes.status}`);
      const ggmlHeaderBuf = Buffer.from(await headRes.arrayBuffer()).subarray(0, GGML_BASE_HEADER_LEN);
      if (ggmlHeaderBuf.readUInt32LE(0) !== 0x67676d6c) throw new Error('invalid ggml magic');

      // 2. Stream-download HothaifaEqbal/heq-ai-stt-lite/model.safetensors to disk if not cached
      if (!fs.existsSync(stTmpPath) || fs.statSync(stTmpPath).size < 250 * 1024 * 1024) {
        const stRes = await fetch(SAFETENSORS_URL);
        if (!stRes.ok || !stRes.body) throw new Error(`safetensors HTTP ${stRes.status}`);
        const fileStream = fs.createWriteStream(stTmpPath);
        const reader = stRes.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          fileStream.write(Buffer.from(value));
        }
        await new Promise((r) => fileStream.end(r));
      }

      // 3. Parse Safetensors header & convert all 245 tensors to whisper.cpp GGML format
      const fd = fs.openSync(stTmpPath, 'r');
      const lenBuf = Buffer.allocUnsafe(8);
      fs.readSync(fd, lenBuf, 0, 8, 0);
      const stHeaderLen = Number(lenBuf.readBigUInt64LE(0));
      const stHeaderBuf = Buffer.allocUnsafe(stHeaderLen);
      fs.readSync(fd, stHeaderBuf, 0, stHeaderLen, 8);
      const stHeader = JSON.parse(stHeaderBuf.toString('utf8'));
      const dataBaseOffset = 8 + stHeaderLen;

      const outFd = fs.openSync(tmpPath, 'w');
      fs.writeSync(outFd, ggmlHeaderBuf);

      for (const [hfName, meta] of Object.entries(stHeader)) {
        if (hfName === '__metadata__') continue;
        const ggmlName = hfNameToGgmlName(hfName);
        if (!ggmlName) continue;

        const shape = Array.isArray(meta.shape) ? meta.shape : [];
        const isConvBias = ggmlName === 'encoder.conv1.bias' || ggmlName === 'encoder.conv2.bias';
        const dims = isConvBias ? [1, shape[0]] : [...shape].reverse();
        const nDims = dims.length;
        const useF16 =
          (nDims === 3 && ggmlName.endsWith('.weight')) ||
          (nDims === 2 && ggmlName.endsWith('.weight') && !ggmlName.endsWith('positional_embedding'));
        const ftype = useF16 ? 1 : 0;

        const nameBuf = Buffer.from(ggmlName, 'utf8');
        const tHead = Buffer.allocUnsafe(12 + nDims * 4 + nameBuf.length);
        tHead.writeInt32LE(nDims, 0);
        tHead.writeInt32LE(nameBuf.length, 4);
        tHead.writeInt32LE(ftype, 8);
        for (let d = 0; d < nDims; d++) {
          tHead.writeInt32LE(dims[d], 12 + d * 4);
        }
        nameBuf.copy(tHead, 12 + nDims * 4);
        fs.writeSync(outFd, tHead);

        const [startOff, endOff] = meta.data_offsets;
        const byteLen = endOff - startOff;
        const rawTensor = Buffer.allocUnsafe(byteLen);
        fs.readSync(fd, rawTensor, 0, byteLen, dataBaseOffset + startOff);
        const outTensor = useF16 ? f32BufferToF16Buffer(rawTensor) : rawTensor;
        fs.writeSync(outFd, outTensor);
      }

      fs.closeSync(outFd);
      fs.closeSync(fd);
      try { fs.unlinkSync(stTmpPath); } catch {}
      fs.renameSync(tmpPath, outPath);
      console.log('[localStt] Ready:', outPath);
      return outPath;
    } catch (err) {
      console.error('[localStt] Model prep skipped/failed:', err?.message || err);
      return '';
    } finally {
      preparingPromise = null;
    }
  })();

  return preparingPromise;
}

// Transcribe audio buffer locally on the user's PC if `ggml-heq-ai-stt-lite.bin` is ready; returns null if not ready so caller falls back to cloud STT.
async function transcribeWithLocalHeqStt(app, audioBase64, mimeType = 'audio/webm') {
  try {
    const ffmpegBin = await detectWhisperFfmpeg();
    if (!ffmpegBin) return null;
    const modelPath = getGgmlModelPath(app);
    if (!fs.existsSync(modelPath) || fs.statSync(modelPath).size < 100 * 1024 * 1024) {
      // Kick off background download/conversion for next time without blocking this request!
      void ensureLocalHeqSttModel(app);
      return null;
    }

    const ext = mimeType.includes('wav') ? '.wav' : mimeType.includes('ogg') ? '.ogg' : '.webm';
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const tmpIn = path.join(os.tmpdir(), `heq-stt-in-${stamp}${ext}`);
    const tmpOut = path.join(os.tmpdir(), `heq-stt-out-${stamp}.txt`);
    fs.writeFileSync(tmpIn, Buffer.from(audioBase64, 'base64'));

    try {
      // Escape Windows drive colon and backslashes for FFmpeg filtergraph syntax
      const escModel = modelPath.replace(/\\/g, '/').replace(/:/g, '\\:');
      const escOut = tmpOut.replace(/\\/g, '/').replace(/:/g, '\\:');
      const filter = `whisper=model='${escModel}':language=ar:use_gpu=true:format=text:destination='${escOut}'`;
      await runProc(ffmpegBin, ['-hide_banner', '-loglevel', 'error', '-i', tmpIn, '-af', filter, '-f', 'null', '-'], 25_000);
      if (fs.existsSync(tmpOut)) {
        const text = fs.readFileSync(tmpOut, 'utf8').replace(/\s+/g, ' ').trim();
        if (text) return { ok: true, text, source: 'local-heq-ai-stt-lite' };
      }
      return null;
    } finally {
      try { fs.unlinkSync(tmpIn); } catch {}
      try { fs.unlinkSync(tmpOut); } catch {}
    }
  } catch {
    return null;
  }
}

module.exports = { ensureLocalHeqSttModel, transcribeWithLocalHeqStt };

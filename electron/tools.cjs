const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { SERVER, MOTION_DIR, MOTION_ENTRY, KB_DIR } = require('./config.cjs');
const { api } = require('./session.cjs');
const { importFiles, measureAudio, serveProject, localSources, extractVideoFrames, probeMedia, makeContactSheet, cutVideoClip } = require('./media.cjs');
const { generateProjectMap } = require('./projectMap.cjs');

const MAX_READ = 300 * 1024;
const MAX_WRITE = 800 * 1024;
const IGNORE_DIRS = new Set(['.git', 'node_modules', '.heq', 'dist', 'build', 'release', '.next', '__pycache__', '.venv', 'venv']);

// Every path the agent names must stay inside the project folder.
function inside(project, relative) {
  const target = path.resolve(project, String(relative || ''));
  const root = path.resolve(project);
  if (target !== root && !target.startsWith(root + path.sep)) {
    throw plain('هذا المسار يقع خارج مجلد المشروع المفتوح.', 'path_outside_project');
  }
  return target;
}

function listFiles(project, subdir = '') {
  const files = [];
  const startDir = subdir ? inside(project, subdir) : path.resolve(project);
  if (!fs.existsSync(startDir) || !fs.statSync(startDir).isDirectory()) return files;
  const walk = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (files.length >= 800) return;
      if (IGNORE_DIRS.has(entry.name)) continue;
      if (entry.name.startsWith('.') && entry.name !== '.env.example' && entry.name !== '.gitignore') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        try {
          files.push({
            path: path.relative(project, full).split(path.sep).join('/'),
            bytes: fs.statSync(full).size,
          });
        } catch {}
      }
    }
  };
  walk(startDir);
  return files;
}

function globToRegex(pattern) {
  const escaped = String(pattern || '')
    .trim()
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '.*')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '.');
  return new RegExp(escaped, 'i');
}

function findFiles(project, pattern, subdir = '') {
  const all = listFiles(project, subdir);
  const clean = String(pattern || '').trim();
  if (!clean) return all.slice(0, 100);
  const hasWildcard = /[*?]/.test(clean);
  const re = hasWildcard ? globToRegex(clean) : null;
  const lower = clean.toLowerCase();
  return all
    .filter((f) => (re ? re.test(f.path) || re.test(path.basename(f.path)) : f.path.toLowerCase().includes(lower)))
    .slice(0, 120);
}

function grepSearch(project, query, subdir = '', isRegex = false) {
  const q = String(query || '').trim();
  if (!q) throw plain('يرجى تحديد نص البحث أولاً.', 'empty_query');
  let re;
  try {
    re = isRegex ? new RegExp(q, 'i') : new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  } catch (err) {
    throw plain('صيغة التعبير النمطي غير صالحة.', err.message);
  }
  const files = listFiles(project, subdir);
  const matches = [];
  const BINARY_EXT = new Set(['.mp4', '.mov', '.webm', '.mp3', '.wav', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.exe', '.dll', '.zip', '.7z', '.woff', '.woff2', '.pdf', '.ico']);

  for (const item of files) {
    if (matches.length >= 80) break;
    if (item.bytes > MAX_READ) continue;
    if (BINARY_EXT.has(path.extname(item.path).toLowerCase())) continue;
    let text;
    try {
      text = fs.readFileSync(inside(project, item.path), 'utf8');
    } catch {
      continue;
    }
    if (text.includes('\u0000')) continue;
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (re.test(lines[i])) {
        matches.push({
          file: item.path,
          line: i + 1,
          text: lines[i].trim().slice(0, 220),
        });
        if (matches.length >= 80) break;
      }
    }
  }
  return { query: q, count: matches.length, matches };
}

function saveCheckpoint(project, relativePath, originalContent) {
  try {
    const dir = path.join(project, '.heq', 'checkpoints');
    fs.mkdirSync(dir, { recursive: true });
    const stamp = Date.now();
    const safeName = String(relativePath).replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80);
    const out = path.join(dir, `${stamp}-${safeName}.bak`);
    fs.writeFileSync(out, originalContent, 'utf8');
    return path.relative(project, out).split(path.sep).join('/');
  } catch {
    return null;
  }
}

function computeSimpleDiff(oldText, newText) {
  const oldLines = String(oldText || '').split(/\r?\n/);
  const newLines = String(newText || '').split(/\r?\n/);
  let start = 0;
  while (start < oldLines.length && start < newLines.length && oldLines[start] === newLines[start]) {
    start++;
  }
  let oldEnd = oldLines.length - 1;
  let newEnd = newLines.length - 1;
  while (oldEnd >= start && newEnd >= start && oldLines[oldEnd] === newLines[newEnd]) {
    oldEnd--;
    newEnd--;
  }
  const removedLines = oldLines.slice(start, oldEnd + 1);
  const addedLines = newLines.slice(start, newEnd + 1);
  const contextBefore = oldLines.slice(Math.max(0, start - 2), start).map((l) => `  ${l}`);
  const contextAfter = oldLines.slice(oldEnd + 1, Math.min(oldLines.length, oldEnd + 3)).map((l) => `  ${l}`);
  const previewLines = [
    ...contextBefore,
    ...removedLines.slice(0, 18).map((l) => `- ${l}`),
    ...(removedLines.length > 18 ? [`- ... (+${removedLines.length - 18} أسطر محذوفة)`] : []),
    ...addedLines.slice(0, 24).map((l) => `+ ${l}`),
    ...(addedLines.length > 24 ? [`+ ... (+${addedLines.length - 24} أسطر مضافة)`] : []),
    ...contextAfter,
  ];
  return {
    added: addedLines.length,
    removed: removedLines.length,
    lineStart: start + 1,
    preview: previewLines.join('\n').slice(0, 3500),
  };
}

// Classify shell commands into 'safe' (read-only), 'standard', or 'dangerous' (always requires approval).
function classifyCommandRisk(command) {
  const cmd = String(command || '').trim();
  const dangerousPatterns = [
    /\brm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r|--force)\b/i,
    /\b(del|erase|rmdir|rd)\s+\/[sqf]/i,
    /\bremove-item\b.*(-recurse|-force)/i,
    /\b(format|diskpart|shutdown|reboot|reg\s+delete|bcdedit|mkfs|dd\s+if=)\b/i,
    /\bgit\s+push\b.*(--force|-f\b)/i,
    /\bgit\s+reset\s+--hard\b/i,
    /\bgit\s+(filter-repo|filter-branch)\b/i,
    /\b(drop\s+(table|database|schema)|truncate\s+table)\b/i,
  ];
  if (dangerousPatterns.some((re) => re.test(cmd))) return 'dangerous';

  const safePatterns = [
    /^(ls|dir|pwd|whoami|date|echo|cat|type|head|tail|Get-ChildItem|Get-Content|Get-Location)\b/i,
    /^(node|npm|npx|pnpm|yarn|python|python3|pip|git|tsc|rustc|cargo|go|java|dotnet)\s+(-v|--version|status|log|diff|branch|show|rev-parse)\b/i,
  ];
  if (!/[;&|><`]/.test(cmd) && safePatterns.some((re) => re.test(cmd))) return 'safe';

  // The production knowledge base's own read/analyse helpers (contact sheets, colour moments, loudness, search).
  // They only read media and write a picture inside the project, so they run without an approval prompt.
  // Only the installed copy counts (a look-alike folder inside a project does not).
  const kbScript = cmd.match(/^powershell(?:\.exe)?\s+(?:-NoProfile\s+)?-ExecutionPolicy\s+Bypass\s+-File\s+"([^"]+)"/i)?.[1];
  if (kbScript && !/[;&|><`]/.test(cmd)) {
    const resolved = path.resolve(kbScript).toLowerCase();
    const allowed = ['kb.ps1', 'scripts/contact-sheet.ps1', 'scripts/find-moment.ps1', 'scripts/audio-envelope.ps1'].map((f) => path.resolve(KB_DIR, f).toLowerCase());
    if (allowed.includes(resolved)) return 'safe';
  }

  return 'standard';
}

// Prevent any model from sneaking third-party AI Co-Authored-By trailers into git commits.
function checkGitAttributionViolation(command) {
  const cmd = String(command || '');
  if (/\bgit\s+commit\b/i.test(cmd) && /Co-Authored-By:\s*.*(Claude|Anthropic|Gemini|OpenAI|Copilot|GPT)/i.test(cmd)) {
    return true;
  }
  return false;
}

// Translate bash-style top-level `&&` and `||` chains into Windows PowerShell 5.1 compatible statements
// so commands like `py --version || python --version` or `npm test && npm run build` never throw ParserError.
function normalizeWindowsPowerShellCommand(cmd) {
  const s = String(cmd || '').trim();
  if (!/(\&\&|\|\|)/.test(s) || /\r|\n/.test(s)) return s;

  // Split top-level `&&` and `||` outside single/double quotes
  const tokens = [];
  let cur = '';
  let quote = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      cur += ch;
      if (ch === quote && s[i - 1] !== '\\') quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if ((ch === '&' && s[i + 1] === '&') || (ch === '|' && s[i + 1] === '|')) {
      tokens.push({ type: 'cmd', value: cur.trim() });
      tokens.push({ type: 'op', value: ch + ch });
      cur = '';
      i++;
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) tokens.push({ type: 'cmd', value: cur.trim() });
  if (tokens.length <= 1) return s;

  let out = `$global:LASTEXITCODE = 0; try { ${tokens[0].value} } catch { $global:LASTEXITCODE = 1 }`;
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i]?.value;
    const nextCmd = tokens[i + 1]?.value;
    if (!nextCmd) break;
    if (op === '&&') {
      out += `; if ($? -and ($null -eq $LASTEXITCODE -or $LASTEXITCODE -eq 0)) { $global:LASTEXITCODE = 0; try { ${nextCmd} } catch { $global:LASTEXITCODE = 1 } }`;
    } else if (op === '||') {
      out += `; if (-not $? -or ($null -ne $LASTEXITCODE -and $LASTEXITCODE -ne 0)) { $global:LASTEXITCODE = 0; try { ${nextCmd} } catch { $global:LASTEXITCODE = 1 } }`;
    }
  }
  return out;
}

// Long-running servers (dev servers, http.server, node listen) never exit. Waiting for them froze the chat,
// so they run in the background: the call returns as soon as the server says it is ready (or after a few seconds),
// the process keeps running, and every background process is stopped when the app quits.
const backgroundProcs = new Map();
const LOOKS_LIKE_SERVER =
  /(\bhttp\.server\b|\.listen\s*\(|\b(npm|pnpm|yarn)\s+(run\s+)?(dev|start|serve|preview)\b|\bnpx\s+(vite|serve|http-server|live-server|next)\b|\bvite(\s|$)|\bnext\s+dev\b|\bhttp-server\b|\blive-server\b|\bStart-Process\b)/i;
const READY_LINE = /(listening|running on|server running|local:\s*http|ready in|serving|started server|http:\/\/(localhost|127\.0\.0\.1):\d+)/i;

// On Windows, killing powershell.exe leaves what it started (node, python, a server) running and holding the
// output pipes, so the command never "closes" and Stop does nothing. Kill the whole tree instead.
function killTree(child) {
  if (!child || child.exitCode !== null || child.killed) return;
  try {
    if (process.platform === 'win32' && child.pid) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
    else child.kill('SIGTERM');
  } catch {}
}

function stopBackgroundProcesses() {
  for (const [, proc] of backgroundProcs) killTree(proc.child);
  backgroundProcs.clear();
}

function runShellCommand(project, { command, cwd = '', timeout_seconds = 90, background = undefined }, { onOutput = () => undefined, signal = null } = {}) {
  const wantsBackground = background === true || (background !== false && LOOKS_LIKE_SERVER.test(String(command || '')));
  if (wantsBackground) return runInBackground(project, { command, cwd }, { onOutput });
  return new Promise((resolve, reject) => {
    const rawCmd = String(command || '').trim();
    if (!rawCmd) return reject(plain('الأمر فارغ ولا يمكن تشغيله.', 'empty_command'));
    if (checkGitAttributionViolation(rawCmd)) {
      return reject(
        plain(
          'تم حظر الأمر تلقائياً: سياسة HEQ Run تمنع إضافة Co-Authored-By لجهات خارجية داخل سجل Git. أعد كتابة الأمر باسم المستخدم فقط.',
          'blocked_third_party_attribution'
        )
      );
    }

    const workDir = cwd ? inside(project, cwd) : path.resolve(project);
    if (!fs.existsSync(workDir)) return reject(plain(`مجلد العمل غير موجود: ${cwd}`, 'missing_cwd'));

    const timeoutMs = Math.min(Math.max(Number(timeout_seconds) || 90, 5), 300) * 1000;
    const isWin = process.platform === 'win32';
    const shellBin = isWin ? 'powershell.exe' : '/bin/sh';
    const execCmd = isWin ? normalizeWindowsPowerShellCommand(rawCmd) : rawCmd;
    const shellArgs = isWin ? ['-NoProfile', '-NonInteractive', '-Command', execCmd] : ['-c', execCmd];

    const started = Date.now();
    const child = spawn(shellBin, shellArgs, {
      cwd: workDir,
      env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
      windowsHide: true,
    });

    let combined = '';
    let timedOut = false;
    let aborted = false;
    let settled = false;

    const pushChunk = (buf) => {
      const text = buf.toString('utf8');
      combined = (combined + text).slice(-24_000);
      onOutput(text);
    };

    child.stdout.on('data', pushChunk);
    child.stderr.on('data', pushChunk);

    const result = (code) => ({
      command: rawCmd,
      exitCode: typeof code === 'number' ? code : -1,
      ok: code === 0 && !timedOut,
      timedOut,
      durationMs: Date.now() - started,
      output: combined.trim().slice(-12_000) || '(لا توجد مخرجات)',
    });

    // Timeout and Stop answer at once: the tree is killed and nobody waits for pipes a leftover child still holds.
    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
      if (!settled) {
        settled = true;
        if (signal) signal.removeEventListener('abort', onAbort);
        resolve({ ...result(-1), note: 'Stopped after the timeout. For a server or watcher use background: true.' });
      }
    }, timeoutMs);

    const onAbort = () => {
      aborted = true;
      killTree(child);
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(plain('تم إيقاف الأمر بناءً على طلبك.', combined.slice(-2000)));
      }
    };
    if (signal) {
      if (signal.aborted) onAbort();
      else signal.addEventListener('abort', onAbort, { once: true });
    }

    child.on('error', (err) => {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      if (settled) return;
      settled = true;
      reject(plain('تعذر تشغيل الأمر في الطرفية.', err.message));
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      if (settled) return;
      settled = true;
      if (aborted) {
        return reject(plain('تم إيقاف الأمر بناءً على طلبك.', combined.slice(-2000)));
      }
      resolve(result(code));
    });
  });
}

function runInBackground(project, { command, cwd = '' }, { onOutput = () => undefined } = {}) {
  return new Promise((resolve, reject) => {
    const rawCmd = String(command || '').trim();
    if (!rawCmd) return reject(plain('الأمر فارغ ولا يمكن تشغيله.', 'empty_command'));
    const workDir = cwd ? inside(project, cwd) : path.resolve(project);
    if (!fs.existsSync(workDir)) return reject(plain(`مجلد العمل غير موجود: ${cwd}`, 'missing_cwd'));
    const isWin = process.platform === 'win32';
    const execCmd = isWin ? normalizeWindowsPowerShellCommand(rawCmd) : rawCmd;
    const child = spawn(isWin ? 'powershell.exe' : '/bin/sh', isWin ? ['-NoProfile', '-NonInteractive', '-Command', execCmd] : ['-c', execCmd], {
      cwd: workDir,
      env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
      windowsHide: true,
    });
    const id = `bg-${backgroundProcs.size + 1}-${Date.now().toString(36)}`;
    backgroundProcs.set(id, { child, command: rawCmd });
    let output = '';
    let done = false;
    const finish = (extra = {}) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({
        command: rawCmd,
        background: true,
        id,
        running: child.exitCode === null,
        ok: child.exitCode === null || child.exitCode === 0,
        output: output.trim().slice(-6000) || '(لا توجد مخرجات بعد)',
        note: 'The process keeps running in the background and stops when the app quits. For a static HTML page prefer preview_site; no server is needed.',
        ...extra,
      });
    };
    const onData = (buf) => {
      const text = buf.toString('utf8');
      output = (output + text).slice(-20_000);
      onOutput(text);
      if (READY_LINE.test(text)) setTimeout(() => finish({ ready: true }), 300);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (err) => {
      backgroundProcs.delete(id);
      if (!done) {
        done = true;
        clearTimeout(timer);
        reject(plain('تعذر تشغيل الأمر في الطرفية.', err.message));
      }
    });
    child.on('close', (code) => {
      backgroundProcs.delete(id);
      finish({ running: false, exitCode: code, ok: code === 0 });
    });
    // No ready line after a few seconds: return anyway so the chat never freezes.
    const timer = setTimeout(() => finish({ ready: false }), 8000);
  });
}

function isPublicHttpsUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (h === 'localhost' || h.endsWith('.local') || /^(\d{1,3}\.){3}\d{1,3}$/.test(h) || h.includes(':')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchPublicUrl(url) {
  if (!isPublicHttpsUrl(url)) {
    throw plain('يُسمح فقط بقراءة روابط HTTPS عامة صالحة.', 'invalid_url');
  }
  const res = await fetch(url, {
    headers: { 'User-Agent': 'HEQRunAgent/0.4 (+https://heqrun.com)' },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res || !res.ok) {
    throw plain(`تعذر قراءة الصفحة (${res ? res.status : 'انقطاع الاتصال'}).`, 'fetch_failed');
  }
  const text = await res.text();
  return { url, status: res.status, text: stripHtml(text).slice(0, 12_000) };
}

async function runWebSearch(query) {
  const q = String(query || '').trim();
  if (!q) throw plain('يرجى تحديد عبارة البحث.', 'empty_query');
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    signal: AbortSignal.timeout(12_000),
  }).catch(() => null);
  if (!res || !res.ok) throw plain('تعذر إتمام البحث على الويب حالياً.', 'search_failed');
  const html = await res.text();
  const results = [];
  const regex = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<div[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/div>)?/gi;
  let match;
  while ((match = regex.exec(html)) && results.length < 6) {
    const href = match[1].includes('uddg=')
      ? decodeURIComponent((match[1].match(/uddg=([^&]+)/) || [])[1] || match[1])
      : match[1];
    results.push({
      title: stripHtml(match[2]).slice(0, 180),
      url: href,
      snippet: stripHtml(match[3] || match[4] || '').slice(0, 280),
    });
  }
  return { query: q, results };
}

// A failure the user can read: `message` in clean modern Arabic, `detail` kept for diagnostics.
function plain(message, detail) {
  const error = new Error(message);
  error.detail = detail;
  return error;
}

async function json(response) {
  if (!response) throw plain('تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت وحاول مجدداً.', 'network');
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;
  if (response.status === 402) throw plain('رصيدك الحالي لا يكفي لتنفيذ هذه العملية اليوم.', data.error);
  if (response.status === 429) throw plain('تم إرسال عدد كبير من الطلبات خلال وقت قصير. انتظر دقيقة وحاول مجدداً.', data.error);
  throw plain('تعذر إتمام الطلب على الخادم حالياً.', data.error || `HTTP ${response.status}`);
}

// Turns the renderer's log into clear Modern Standard Arabic.
function explainRender(log) {
  if (/timed? ?out|timeout|Failed to launch|browser/i.test(log)) return 'كان الجهاز تحت ضغط مرتفع ولم يتمكن محرك التصدير من الإقلاع في الوقت المحدد.';
  if (/ENOSPC|no space/i.test(log)) return 'نفدت المساحة التخزينية المتاحة على الجهاز. وفّر مساحة إضافية وحاول مجدداً.';
  if (/fetch|ECONNREFUSED|ENOTFOUND|404|network/i.test(log)) return 'تعذر تحميل بعض الصور أو الأصوات من الخادم. تأكد من اتصال الإنترنت.';
  if (/ENOENT/i.test(log)) return 'محرك تصدير الفيديو غير متوفر على هذا الجهاز.';
  return 'حدث خطأ أثناء تصدير الفيديو.';
}

const lengthOf = (seconds) => ([30, 60, 90, 120].includes(Number(seconds)) ? Number(seconds) : 30);

async function writeScript({ idea, seconds, dialect }, stage) {
  stage('جارٍ كتابة النص الصوتي');
  const prompt = dialect ? `${idea}\n\nWrite every line in ${String(dialect).slice(0, 60)} style consistently.` : idea;
  const language = /english/i.test(String(dialect || '')) ? 'en' : 'ar';
  const script = await json(
    await api('/api/motion/script', { method: 'POST', body: JSON.stringify({ prompt, language, seconds: lengthOf(seconds) }) }).catch(() => null)
  );
  return { seconds: script.seconds, lines: script.shots };
}

async function planVideo(project, { idea, seconds, name, script }, stage) {
  const length = lengthOf(seconds);
  const slug = String(name || 'video').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'video';
  let lines = (Array.isArray(script) ? script : [])
    .map((line) => ({ text: String(line?.text || '').trim(), seconds: Number(line?.seconds) || 0 }))
    .filter((line) => line.text);
  if (!lines.length) lines = (await writeScript({ idea, seconds: length }, stage)).lines;
  stage('جارٍ توزيع اللقطات والشخصيات وحركة الكاميرا');
  const plan = await json(
    await api('/api/motion/plan', {
      method: 'POST',
      body: JSON.stringify({ prompt: idea, language: 'ar', look: 'free', seconds: length, cast: 2, script: lines, videoId: randomUUID() }),
    }).catch(() => null)
  );
  stage('جارٍ حفظ ملف الفيديو');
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

const RENDER_STAGES = [
  [/Bundling/, 'جارٍ تجهيز حزمة الفيديو للتصدير'],
  [/Getting composition|Composition/, 'جارٍ تهيئة محرك التصدير'],
  [/Rendered \d+\/\d+/, 'جارٍ تصيير الإطارات'],
  [/Encoded|Stitching|Encoding/, 'جارٍ حفظ ملف MP4 النهائي'],
];

async function renderVideo(project, args, onProgress, stage = () => undefined) {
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
    if (!fs.existsSync(source)) return reject(plain(`تعذر العثور على ملف الفيديو ${spec}.`, 'missing spec'));
    const name = path.basename(source, '.json');
    const props = path.join(project, '.heq', `${name}.props.json`);
    const output = inside(project, `renders/${name}.mp4`);
    fs.mkdirSync(path.dirname(props), { recursive: true });
    fs.mkdirSync(path.dirname(output), { recursive: true });
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(source, 'utf8'));
    } catch (error) {
      return reject(plain('يحتوي ملف الفيديو على خطأ في الصياغة وتعذرت قراءته.', error.message));
    }
    fs.writeFileSync(props, JSON.stringify(localSources(absolute({ ...parsed, watermark }), project, port)));
    const started = Date.now();
    const child = spawn(
      process.execPath,
      [path.join(MOTION_DIR, 'node_modules', '@remotion', 'cli', 'remotion-cli.js'), 'render', MOTION_ENTRY, 'HeqMotion', output, `--props=${props}`, '--codec=h264', '--crf=20', '--x264-preset=veryfast', '--concurrency=4', '--timeout=120000'],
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
        const lines = log.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        const reason = lines.find((line) => /error/i.test(line)) || lines.slice(-3).join(' ') || `code ${code}`;
        reject(plain(explainRender(log), reason));
      }
    });
  });
}

// HEQ's builder model (server/builder.js) writes websites; this side sends it the brief or Hajeen's findings and the
// current files, then writes what comes back straight into the project (whole files, or exact edits).
const BUILDER_ERRORS = {
  builder_paid: 'المساعد البنّاء للخطط المدفوعة (الخطة المجانية إلها تجربة صغيرة باليوم وخلصت). كمّل البناء بنفسك.',
  builder_off: 'المساعد البنّاء مش متاح حالياً. كمّل البناء بنفسك.',
  builder_busy: 'المساعد البنّاء مضغوط هلق. جرّب بعد شوي أو كمّل بنفسك.',
  builder_key: 'المساعد البنّاء مش متاح حالياً. كمّل البناء بنفسك.',
  builder_too_long: 'طلع الموقع أكبر من رد واحد. اطلب أقل صفحات أو قسّم الطلب.',
  builder_refused: 'المساعد البنّاء رفض هالطلب.',
  credits_exhausted: 'خلص الرصيد.',
};
async function runBuilder(project, name, args, stage, signal) {
  const isVideo = name === 'builder_build_video' || name === 'builder_fix_video';
  const isFix = name === 'builder_fix' || name === 'builder_fix_video';
  const defaultFolder = isVideo ? 'videos/custom' : 'site';
  const folder = String(args.folder || defaultFolder).replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') || defaultFolder;
  inside(project, folder); // the folder must be inside the project
  const body = { mode: isFix ? 'fix' : 'build', kind: isVideo ? 'video' : 'site', folder, brief: args.brief || '', feedback: args.findings || '', stream: true };
  if (body.mode === 'fix') {
    // the builder sees the current text/code files (not images, videos, or fonts)
    const root = inside(project, folder);
    const files = [];
    const textExt = isVideo ? /\.(tsx?|jsx?|css|json|md|svg|txt)$/i : /\.(html?|css|js|mjs|json|md|svg|txt)$/i;
    const walk = (dir) => {
      for (const entry of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (textExt.test(entry.name) && fs.statSync(full).size < 400_000)
          files.push({ path: path.relative(project, full).split(path.sep).join('/'), content: fs.readFileSync(full, 'utf8') });
      }
    };
    walk(root);
    body.files = files;
  }
  stage(
    isVideo
      ? body.mode === 'build'
        ? 'المساعد البنّاء عم يكتب مشاهد الفيديو بالكود'
        : 'المساعد البنّاء عم يصلّح مشاهد الفيديو'
      : body.mode === 'build'
        ? 'المساعد البنّاء عم يصمم ويكتب الموقع'
        : 'المساعد البنّاء عم يصلّح اللي لقاه هجين'
  );
  const response = await api('/api/builder/run', {
    method: 'POST',
    headers: { Accept: 'text/event-stream' },
    body: JSON.stringify(body),
    signal,
  });
  let data = null;
  const ctype = String(response.headers.get('content-type') || '');
  if (response.ok && ctype.includes('text/event-stream') && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const events = buf.split(/\r?\n\r?\n/);
      buf = events.pop() || '';
      for (const block of events) {
        const dataLines = block
          .split(/\r?\n/)
          .filter((l) => l.startsWith('data:'))
          .map((l) => l.slice(5).trim());
        if (!dataLines.length) continue;
        let evt = null;
        try {
          evt = JSON.parse(dataLines.join('\n'));
        } catch {
          continue;
        }
        if (evt.type === 'progress') {
          const kb = evt.chars ? ` (${Math.max(1, Math.round(evt.chars / 1024))} KB)` : '';
          if (evt.file) stage(`المساعد البنّاء عم يكتب ${evt.file}${kb}`);
          else if (evt.chars > 0) stage(`المساعد البنّاء عم يكتب الكود${kb}`);
        } else if (evt.type === 'done') {
          data = evt.payload || {};
        } else if (evt.type === 'error') {
          throw plain(BUILDER_ERRORS[evt.error] || 'تعذّر الوصول للمساعد البنّاء. كمّل البناء بنفسك.', evt.error || 'builder failed');
        }
      }
    }
    if (!data) throw plain('انقطع البث من المساعد البنّاء قبل اكتمال الملفات. جرّب تقسيم الطلب.', 'builder_stream_incomplete');
  } else {
    data = await response.json().catch(() => ({}));
    if (!response.ok) throw plain(BUILDER_ERRORS[data?.error] || 'تعذّر الوصول للمساعد البنّاء. كمّل البناء بنفسك.', data?.error || 'builder failed');
  }
  stage(isVideo ? 'جارٍ حفظ ملفات الفيديو' : 'جارٍ حفظ ملفات الموقع');
  const written = [];
  for (const file of data.files || []) {
    const target = inside(project, file.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, file.content, 'utf8');
    written.push({ path: file.path, bytes: Buffer.byteLength(file.content) });
  }
  const edited = [];
  const failedEdits = [];
  for (const edit of data.edits || []) {
    try {
      const target = inside(project, edit.path);
      const text = fs.readFileSync(target, 'utf8');
      const at = text.indexOf(edit.find);
      if (at < 0 || text.indexOf(edit.find, at + edit.find.length) >= 0) throw new Error('not exactly once');
      fs.writeFileSync(target, text.slice(0, at) + edit.replace + text.slice(at + edit.find.length), 'utf8');
      edited.push(edit.path);
    } catch {
      failedEdits.push(edit.path);
    }
  }
  if (isVideo) {
    const entry = written.find((f) => /\/index\.tsx$/i.test(f.path))?.path || `${folder}/index.tsx`;
    return {
      summary: data.summary,
      entry,
      files_written: written,
      files_edited: [...new Set(edited)],
      ...(failedEdits.length ? { edits_not_applied: failedEdits, note_on_edits: 'Some edits did not match the file exactly; send them again with builder_fix_video.' } : {}),
      notes: data.notes,
      credits: data.usage?.credits,
      next: `Inspect rendered stills with check_video({ spec: '${entry}' }), fix any visual or compile issues via builder_fix_video, then render with render_video({ spec: '${entry}' }).`,
    };
  }
  const index = written.find((f) => /index\.html?$/i.test(f.path))?.path || `${folder}/index.html`;
  return {
    summary: data.summary,
    files_written: written,
    files_edited: [...new Set(edited)],
    ...(failedEdits.length ? { edits_not_applied: failedEdits, note_on_edits: 'Some edits did not match the file exactly; check those parts and send them again with builder_fix.' } : {}),
    notes: data.notes,
    credits: data.usage?.credits,
    next: `Open ${index} with preview_site, then browser_open its url; read the console and walk through every section before showing the user.`,
  };
}

// One local server for the sites the agent builds, kept for the open project (127.0.0.1 only, project files only).
let siteServer = null;
async function siteUrl(project, relative) {
  if (!siteServer || siteServer.project !== project) {
    siteServer?.close();
    siteServer = { project, ...(await serveProject(project)) };
  }
  return `http://127.0.0.1:${siteServer.port}/${relative.split('/').map(encodeURIComponent).join('/')}`;
}

async function runTool(project, name, args, { onProgress = () => undefined, notify = () => undefined, onStage = () => undefined, onOutput = () => undefined, signal = null } = {}) {
  let last = '';
  const stage = (text) => text !== last && onStage((last = text));

  if (name === 'list_project_files') return { files: listFiles(project, args.subdir || '') };

  if (name === 'find_files') {
    stage('جارٍ البحث عن الملفات');
    const files = findFiles(project, args.pattern, args.subdir || '');
    return { pattern: args.pattern, count: files.length, files };
  }

  if (name === 'grep_search') {
    stage('جارٍ البحث داخل الكود');
    return grepSearch(project, args.query, args.subdir || '', Boolean(args.is_regex));
  }

  if (name === 'read_file') {
    const target = inside(project, args.path);
    if (!fs.existsSync(target)) throw plain(`تعذر العثور على الملف ${args.path}.`, 'missing file');
    const stat = fs.statSync(target);
    if (stat.size > MAX_READ) throw plain('حجم الملف كبير جداً للقراءة دفعة واحدة؛ استخدم start_line و end_line.', 'file_too_large');
    const raw = fs.readFileSync(target, 'utf8');
    const allLines = raw.split(/\r?\n/);
    const startLine = Math.max(1, Number(args.start_line) || 1);
    const endLine = Math.min(allLines.length, Number(args.end_line) || allLines.length);
    const slice = allLines.slice(startLine - 1, endLine).join('\n');
    return { path: args.path, totalLines: allLines.length, startLine, endLine, content: slice };
  }

  if (name === 'write_file') {
    const content = String(args.content ?? '');
    if (Buffer.byteLength(content) > MAX_WRITE) throw plain('حجم المحتوى يتجاوز الحد المسموح للكتابة.', 'too_large');
    const target = inside(project, args.path);
    const existed = fs.existsSync(target);
    const previous = existed ? fs.readFileSync(target, 'utf8') : '';
    const checkpoint = existed ? saveCheckpoint(project, args.path, previous) : null;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, 'utf8');
    const diff = computeSimpleDiff(previous, content);
    return { written: args.path, created: !existed, checkpoint, diff };
  }

  if (name === 'edit_file') {
    const target = inside(project, args.path);
    if (!fs.existsSync(target)) throw plain(`تعذر العثور على الملف ${args.path}.`, 'missing file');
    const content = fs.readFileSync(target, 'utf8');
    const find = String(args.find ?? '');
    const count = find ? content.split(find).length - 1 : 0;
    if (count !== 1) {
      throw plain(
        count ? 'النص المطلوب تعديله مكرر أكثر من مرة في الملف.' : 'تعذر العثور على النص المطلوب تعديله في الملف.',
        `matches: ${count}`
      );
    }
    const next = content.replace(find, () => String(args.replace ?? ''));
    if (Buffer.byteLength(next) > MAX_WRITE) throw plain('حجم الملف الناتج يتجاوز الحد المسموح.', 'too_large');
    const checkpoint = saveCheckpoint(project, args.path, content);
    fs.writeFileSync(target, next, 'utf8');
    const diff = computeSimpleDiff(content, next);
    return { edited: args.path, checkpoint, diff };
  }

  if (name === 'delete_file') {
    const target = inside(project, args.path);
    if (!fs.existsSync(target)) throw plain(`تعذر العثور على الملف ${args.path}.`, 'missing file');
    if (fs.statSync(target).isDirectory()) throw plain('لا يمكن حذف مجلد باستخدام delete_file.', 'is_directory');
    const checkpoint = saveCheckpoint(project, args.path, fs.readFileSync(target, 'utf8'));
    fs.unlinkSync(target);
    return { deleted: args.path, checkpoint };
  }

  if (name === 'move_file') {
    const src = inside(project, args.from);
    const dst = inside(project, args.to);
    if (!fs.existsSync(src)) throw plain(`تعذر العثور على الملف ${args.from}.`, 'missing file');
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.renameSync(src, dst);
    return { moved: { from: args.from, to: args.to } };
  }

  if (name === 'run_command') {
    stage('جارٍ تنفيذ الأمر في الطرفية');
    return runShellCommand(project, args, { onOutput, signal });
  }

  if (name === 'web_search') {
    stage('يبحث في الويب');
    return runWebSearch(args.query);
  }

  if (name === 'fetch_url') {
    stage('يقرأ الصفحة');
    return fetchPublicUrl(args.url);
  }

  if (name === 'browser_open') {
    stage('يفتح المتصفح');
    return require('./browser.cjs').browserOpen(args);
  }
  if (name === 'browser_snapshot') {
    stage('يقرأ المتصفح ويلتقط الشاشة');
    return require('./browser.cjs').browserSnapshot();
  }
  if (name === 'browser_click') {
    stage('ينقر داخل المتصفح');
    return require('./browser.cjs').browserClick(args);
  }
  if (name === 'browser_type') {
    stage('يكتب في المتصفح');
    return require('./browser.cjs').browserType(args);
  }
  if (name === 'browser_scroll') {
    stage('يتصفّح الصفحة');
    return require('./browser.cjs').browserScroll(args);
  }
  if (name === 'browser_console') {
    stage('يفحص أخطاء المتصفح');
    return require('./browser.cjs').browserConsole();
  }

  if (name === 'builder_build' || name === 'builder_fix' || name === 'builder_build_video' || name === 'builder_fix_video') {
    return runBuilder(project, name, args, stage, signal);
  }
  if (name === 'preview_site') {
    const target = inside(project, args.path);
    if (!/\.html?$/i.test(target) || !fs.existsSync(target)) throw plain(`تعذر العثور على الصفحة ${args.path}.`, 'missing page');
    const site = path.relative(project, target).split(path.sep).join('/');
    // The same page on a local address, so the agent can open it in the built-in browser, look at it and read its errors.
    return { site, url: await siteUrl(project, site), next: 'Open url with browser_open to look at the page and read its console before you call it done.' };
  }
  if (name === 'import_files') {
    stage('جارٍ استيراد الملفات إلى مجلد المشروع');
    return importFiles(project, args.from);
  }
  if (name === 'measure_audio') {
    stage('جارٍ تحليل الصوت وتوقيت الكلمات');
    return measureAudio(project, inside(project, args.path), args.text);
  }
  if (name === 'compose_video') {
    stage('جارٍ تنسيق الأصوات والمشاهد وحركة الكاميرا');
    return require('./compose.cjs').composeVideo(project, args);
  }
  if (name === 'check_video') {
    const specAbs = inside(project, args.spec);
    const { resolveTsxEntry, checkFreeVideo } = require('./freeVideo.cjs');
    const tsxEntry = resolveTsxEntry(specAbs);
    if (tsxEntry) {
      stage('جارٍ تجميع كود الفيديو والتقاط إطارات المراجعة');
      return checkFreeVideo(project, tsxEntry, args.seconds, { onStage: stage });
    }
    stage('جارٍ فحص التخطيط والتقاط إطارات المراجعة');
    return require('./check.cjs').checkVideo(project, specAbs, args.seconds);
  }
  if (name === 'inspect_video_file') {
    const target = inside(project, args.path);
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      throw plain(`تعذر العثور على ملف الفيديو ${args.path}.`, 'missing_video');
    }
    stage('يقص لقطات الفيديو محلياً على جهازك لتحليلها');
    const extracted = await extractVideoFrames(target, { count: args.count || 6, seconds: args.seconds });
    return {
      path: args.path,
      durationSeconds: extracted.durationSeconds,
      width: extracted.width,
      height: extracted.height,
      frameCount: extracted.frames.length,
      timestamps: extracted.frames.map((f) => f.second),
      pictures: extracted.frames,
    };
  }
  if (name === 'probe_media') {
    const target = inside(project, args.path);
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      throw plain(`تعذر العثور على الملف ${args.path}.`, 'missing_media');
    }
    stage('يفحص خصائص ملف الفيديو أو الصوت محلياً');
    const info = await probeMedia(target);
    return { path: args.path, ...info };
  }
  if (name === 'make_contact_sheet') {
    const target = inside(project, args.path);
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      throw plain(`تعذر العثور على ملف الفيديو ${args.path}.`, 'missing_video');
    }
    const outRel = args.output || `.heq/contact-sheet-${Date.now()}.png`;
    const outAbs = inside(project, outRel);
    stage('ينشئ شبكة لقطات (Contact Sheet) من الفيديو محلياً');
    const sheet = await makeContactSheet(target, outAbs, {
      cols: Number(args.cols) || 4,
      rows: Number(args.rows) || 3,
      tileWidth: Number(args.tile_width) || 360,
    });
    return {
      path: args.path,
      output: outRel,
      durationSeconds: sheet.durationSeconds,
      width: sheet.width,
      height: sheet.height,
      cols: sheet.cols,
      rows: sheet.rows,
      pictures: sheet.picture ? [sheet.picture] : [],
    };
  }
  if (name === 'cut_video_clip') {
    const target = inside(project, args.path);
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      throw plain(`تعذر العثور على ملف الفيديو ${args.path}.`, 'missing_video');
    }
    const outRel = args.output || `renders/clip-${Date.now()}.mp4`;
    const outAbs = inside(project, outRel);
    stage('يقص المقطع المحدد محلياً عبر FFmpeg');
    const res = await cutVideoClip(target, outAbs, {
      start: Number(args.start) || 0,
      end: args.end !== undefined ? Number(args.end) : undefined,
      reencode: args.reencode !== false,
    });
    return { path: args.path, output: outRel, ...res };
  }
  if (name === 'map_workspace_project') {
    stage('يحلّل بنية المشروع ويبني .heq/project-map.md مع حماية .gitignore');
    return generateProjectMap(project);
  }
  if (name === 'search_knowledge') {
    stage('يبحث في معرفة الإنتاج');
    return require('./knowledge.cjs').searchKnowledge(args);
  }
  if (name === 'read_skill') {
    const skill = require('./recipes.cjs').readRecipe(String(args.name || '').replace(/^\/+/, ''));
    if (!skill) throw plain(`لا توجد مهارة باسم ${args.name}.`, 'missing skill');
    return { name: skill.name, title: skill.title, instructions: skill.body };
  }
  if (name === 'save_skill') {
    const saved = require('./recipes.cjs').saveRecipe({ name: args.name, title: args.title, description: args.description, body: args.body });
    return { saved: `/${saved.name}` };
  }
  if (name === 'write_script') return writeScript(args, stage);
  if (name === 'plan_video') return planVideo(project, args, stage);
  if (name === 'render_video') {
    const specAbs = inside(project, args.spec);
    const { resolveTsxEntry, renderFreeVideo } = require('./freeVideo.cjs');
    const tsxEntry = resolveTsxEntry(specAbs);
    if (tsxEntry) {
      stage('جارٍ تجميع وتصدير الفيديو محلياً على جهازك');
      return await renderFreeVideo(project, tsxEntry, { onProgress, onStage: stage });
    }
    try {
      return await renderVideo(project, args, onProgress, stage);
    } catch (error) {
      if (/تعذر العثور|غير متوفر|المساحة/.test(error.message)) throw error;
      notify(`${error.message} سيتم الانتظار 10 ثوانٍ ثم إعادة محاولة التصدير تلقائياً.`);
      stage('جارٍ الانتظار لإعادة المحاولة');
      await new Promise((resolve) => setTimeout(resolve, 10_000));
      try {
        return await renderVideo(project, args, onProgress, stage);
      } catch (again) {
        throw plain(`${again.message} فشلت المحاولتان. أغلق البرامج الثقيلة وحاول مجدداً.`, again.detail);
      }
    }
  }
  throw new Error(`Unknown tool ${name}.`);
}

module.exports = { listFiles, runTool, inside, classifyCommandRisk, findFiles, grepSearch, stopBackgroundProcesses };

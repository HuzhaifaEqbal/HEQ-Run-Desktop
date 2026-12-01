// Hajeen opens things on the user's computer for them: a file (in its usual app), a folder (in Explorer/Finder),
// an installed app, or a web page (in the default browser). It only OPENS: it never deletes, edits or runs a script.
// The first time for each kind the user decides in the chat: allow once, always allow, or refuse. "Always" is
// remembered per kind in the app's own data folder and can be taken back in Settings.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, shell } = require('electron');

const KINDS = ['file', 'folder', 'app', 'url'];
const KIND_NAMES = { file: 'ملف', folder: 'مجلد', app: 'تطبيق', url: 'صفحة ويب' };
// Permissions remembered as "always": the four kinds of opening, and controlling the mouse and keyboard.
const PERM_KINDS = [...KINDS, 'control', 'email'];

// Files that would run code when "opened": never opened as a file. Apps go through the "app" kind instead.
const RUNNABLE = /\.(exe|bat|cmd|com|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|msi|msp|scr|pif|hta|cpl|reg|lnk|jar|sh|command|app|scpt)$/i;

const permFile = () => path.join(app.getPath('userData'), 'open-permissions.json');
function readPermissions() {
  try {
    const data = JSON.parse(fs.readFileSync(permFile(), 'utf8'));
    return { always: PERM_KINDS.filter((k) => data?.always?.[k] === true) };
  } catch {
    return { always: [] };
  }
}
function setAlways(kind, on) {
  if (!PERM_KINDS.includes(kind)) return readPermissions();
  const current = new Set(readPermissions().always);
  if (on) current.add(kind);
  else current.delete(kind);
  const always = Object.fromEntries(PERM_KINDS.map((k) => [k, current.has(k)]));
  fs.mkdirSync(path.dirname(permFile()), { recursive: true });
  fs.writeFileSync(permFile(), JSON.stringify({ always }, null, 2), 'utf8');
  return readPermissions();
}
const isAlwaysAllowed = (kind) => readPermissions().always.includes(kind);

// Installed apps, found by their Start menu shortcuts (Windows) or the Applications folder (macOS).
function appShortcuts() {
  const roots =
    process.platform === 'win32'
      ? [
          path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
          path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
        ]
      : process.platform === 'darwin'
        ? ['/Applications', path.join(os.homedir(), 'Applications'), '/System/Applications']
        : [];
  const found = [];
  const walk = (dir, depth) => {
    if (depth > 3 || found.length > 2000) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (process.platform === 'darwin' && e.name.endsWith('.app')) found.push({ name: e.name.slice(0, -4), path: full });
      else if (e.isDirectory()) walk(full, depth + 1);
      else if (/\.(lnk|url)$/i.test(e.name) && !/uninstall|إلغاء التثبيت|readme|help/i.test(e.name)) found.push({ name: e.name.replace(/\.(lnk|url)$/i, ''), path: full });
    }
  };
  roots.forEach((r) => walk(r, 0));
  return found;
}

// A few built-in Windows apps that have no Start menu shortcut of their own.
const WINDOWS_BUILTINS = {
  notepad: 'notepad.exe', 'المفكرة': 'notepad.exe', 'نوت باد': 'notepad.exe',
  calculator: 'calc.exe', calc: 'calc.exe', 'الآلة الحاسبة': 'calc.exe', 'الحاسبة': 'calc.exe',
  paint: 'mspaint.exe', 'الرسام': 'mspaint.exe',
  explorer: 'explorer.exe', 'مستكشف الملفات': 'explorer.exe',
};
const WINDOWS_SETTINGS = ['settings', 'الإعدادات', 'اعدادات', 'إعدادات ويندوز'];

const norm = (s) => String(s || '').toLowerCase().replace(/[\s._-]+/g, ' ').trim();
function findApp(query) {
  const q = norm(query);
  if (!q) return null;
  const list = appShortcuts();
  const scored = list
    .map((a) => {
      const n = norm(a.name);
      const score = n === q ? 3 : n.startsWith(q) ? 2 : n.includes(q) ? 1 : q.split(' ').every((w) => n.includes(w)) ? 0.5 : 0;
      return { ...a, score };
    })
    .filter((a) => a.score > 0)
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length);
  return scored[0] || null;
}

function resolvePath(project, target) {
  const raw = String(target || '').trim().replace(/^["']|["']$/g, '');
  if (!raw) return null;
  const expanded = raw.replace(/^~(?=$|[\\/])/, os.homedir());
  const special = { desktop: 'desktop', 'سطح المكتب': 'desktop', downloads: 'downloads', 'التنزيلات': 'downloads', documents: 'documents', 'المستندات': 'documents', pictures: 'pictures', 'الصور': 'pictures', videos: 'videos', 'الفيديوهات': 'videos', music: 'music', 'الموسيقى': 'music' };
  if (special[norm(raw)]) return app.getPath(special[norm(raw)]);
  return path.isAbsolute(expanded) ? path.normalize(expanded) : path.resolve(project, expanded);
}

// Works out exactly what would open, without opening it (for the permission card and the check).
function describe(project, kind, target) {
  if (!KINDS.includes(kind)) throw new Error('نوع غير معروف. استخدم file أو folder أو app أو url.');
  if (kind === 'url') {
    const url = String(target || '').trim();
    if (!/^https?:\/\//i.test(url)) throw new Error('الرابط يجب أن يبدأ بـ https:// أو http://');
    return { kind, label: url, open: { url } };
  }
  if (kind === 'app') {
    const q = String(target || '').trim();
    if (process.platform === 'win32' && WINDOWS_SETTINGS.includes(norm(q))) return { kind, label: 'إعدادات ويندوز', open: { url: 'ms-settings:' } };
    if (process.platform === 'win32' && WINDOWS_BUILTINS[norm(q)]) {
      const exe = path.join(process.env.SystemRoot || 'C:\\Windows', /explorer/.test(WINDOWS_BUILTINS[norm(q)]) ? '' : 'System32', WINDOWS_BUILTINS[norm(q)]);
      return { kind, label: q, open: { path: exe } };
    }
    const hit = findApp(q);
    if (!hit) throw new Error(`لم أجد تطبيقاً باسم «${q}» على هذا الجهاز.`);
    return { kind, label: hit.name, open: { path: hit.path } };
  }
  const full = resolvePath(project, target);
  if (!full || !fs.existsSync(full)) throw new Error(`لا يوجد ${KIND_NAMES[kind]} بهذا المسار: ${String(target || '')}`);
  const isDir = fs.statSync(full).isDirectory();
  if (kind === 'folder' && !isDir) throw new Error('هذا المسار ملف وليس مجلداً.');
  if (kind === 'file' && isDir) throw new Error('هذا المسار مجلد وليس ملفاً.');
  if (kind === 'file' && RUNNABLE.test(full)) throw new Error('هذا ملف يشغّل برنامجاً، ولا أفتحه كملف. إذا كان تطبيقاً، اطلب فتحه بالاسم كتطبيق.');
  return { kind, label: full, open: { path: full } };
}

async function openTarget(described) {
  if (described.open.url) {
    await shell.openExternal(described.open.url);
  } else {
    const error = await shell.openPath(described.open.path);
    if (error) throw new Error(`تعذّر الفتح: ${error}`);
  }
  return { opened: described.label, kind: described.kind };
}

module.exports = { KINDS, KIND_NAMES, readPermissions, setAlways, isAlwaysAllowed, describe, openTarget };

const fs = require('node:fs');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { Readable } = require('node:stream');
const { app, BrowserWindow, dialog, ipcMain, net, protocol, session: electronSession, shell } = require('electron');
const { SERVER, MOTION_DIR } = require('./config.cjs');
const { attachContextMenu } = require('./contextMenu.cjs');
const { api, clearToken, hasToken, loadToken, saveToken } = require('./session.cjs');
const { inside, listFiles, runTool, stopBackgroundProcesses } = require('./tools.cjs');
const { extractVideoFrames } = require('./media.cjs');
const { ensureLocalHeqSttModel, transcribeWithLocalHeqStt } = require('./localStt.cjs');
const { runAgent } = require('./agent.cjs');
const { setBrowserStateListener, browserOpen, showBrowserWindow, closeBrowserWindow, browserPick, setAgentActive } = require('./browser.cjs');
const { deleteChat, listChats, readChat, recentProjects, rememberProject, saveChat } = require('./history.cjs');
const { deleteRecipe, listRecipes, readRecipe, saveRecipe, userFolder } = require('./recipes.cjs');
const remote = require('./remote.cjs');

// Project files reach the window through their own scheme, never through open file access.
// Development only: keep tests out of the real Documents folder.
if (process.env.HEQ_DOCUMENTS) app.setPath('documents', process.env.HEQ_DOCUMENTS);

protocol.registerSchemesAsPrivileged([{ scheme: 'heq-file', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);

let win = null;
let project = process.env.HEQ_PROJECT || path.join(app.getPath('documents'), 'HEQ Run', 'My first project');
let history = [];
// Each conversation has its own id, so the server can hold it to the plan's token limit.
let session = randomUUID();
let lastRun = null; // { session, history } of the agent run in progress (or the last one)
const pendingPublishConfirmations = new Map();
const pendingCommandConfirmations = new Map();
const pendingEmails = new Map();
let activeAbortController = null;
let activeTerminalController = null;
const clearPendingPublishes = () => {
  for (const [, resolve] of pendingPublishConfirmations) resolve({ action: 'cancel' });
  pendingPublishConfirmations.clear();
  for (const [, resolve] of pendingEmails) resolve({ action: 'cancel' });
  pendingEmails.clear();
  for (const [, resolve] of pendingCommandConfirmations) resolve({ action: 'deny' });
  pendingCommandConfirmations.clear();
  if (activeAbortController) {
    try { activeAbortController.abort(); } catch {}
    activeAbortController = null;
  }
};
const newConversation = () => {
  clearPendingPublishes();
  history = [];
  session = randomUUID();
};
let polling = null;

const send = (channel, payload) => win?.webContents.send(channel, payload);

let cachedUpdate = null;

function isNewerVersion(latest, current) {
  const a = String(latest || '').replace(/^v/i, '').split('.').map(Number);
  const b = String(current || '').replace(/^v/i, '').split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff > 0) return true;
    if (diff < 0) return false;
  }
  return false;
}

async function checkForUpdate() {
  if (cachedUpdate !== null) return cachedUpdate;
  try {
    const res = await fetch(`${SERVER}/api/downloads`, { signal: AbortSignal.timeout(5000) });
    const data = await res.json().catch(() => ({}));
    const current = app.getVersion();
    const latest = String(data?.version || '').trim();
    const downloadUrl = String(data?.downloadUrl || data?.desktop || '').trim();
    cachedUpdate = latest && downloadUrl && isNewerVersion(latest, current)
      ? { currentVersion: current, latestVersion: latest, downloadUrl }
      : false;
  } catch {
    cachedUpdate = false;
  }
  return cachedUpdate;
}

function currentDeviceInfo(switchAccount = false) {
  const platformLabel = process.platform === 'win32' ? 'Windows' : process.platform === 'darwin' ? 'macOS' : process.platform;
  return {
    deviceName: os.hostname() || 'Desktop',
    os: `${platformLabel} ${os.release()}`,
    appVersion: app.getVersion(),
    switchAccount: Boolean(switchAccount),
  };
}

async function status() {
  const update = await checkForUpdate().catch(() => false);
  const appVersion = app.getVersion();
  if (!hasToken()) return { signedIn: false, server: SERVER, appVersion, updateAvailable: update || null };
  const me = await api('/api/auth/me').catch(() => null);
  if (!me?.ok) return { signedIn: false, server: SERVER, appVersion, updateAvailable: update || null };
  const credits = await api('/api/credits').then((response) => response.json()).catch(() => ({}));
  return {
    signedIn: true,
    user: (await me.json()).user,
    usage: credits.usage,
    server: SERVER,
    appVersion,
    updateAvailable: update || null,
    motionReady: fs.existsSync(MOTION_DIR),
  };
}

function projectState() {
  fs.mkdirSync(project, { recursive: true });
  rememberProject(project);
  return { dir: project, name: path.basename(project), files: listFiles(project) };
}

// Live voice: Hajeen floats in a small transparent window above every app (the user drags it anywhere, even outside
// HEQ Run). It runs the real-time voice session itself; tasks and the agent's progress travel through here.
let liveWin = null;
function openLiveWindow(voice) {
  // Every call starts fresh: a window left from an earlier call (ended by Google, by sleep or by the network) would
  // only show "the call ended" again, so it is replaced, not reused.
  if (liveWin && !liveWin.isDestroyed()) {
    const old = liveWin;
    liveWin = null;
    old.removeAllListeners('closed');
    old.destroy();
  }
  const { screen } = require('electron');
  const area = screen.getPrimaryDisplay().workArea;
  const width = 340;
  const height = 420;
  liveWin = new BrowserWindow({
    width,
    height,
    x: area.x + area.width - width - 24,
    y: area.y + area.height - height - 24,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    title: 'هجين',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  liveWin.setAlwaysOnTop(true, 'floating');
  liveWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  liveWin.removeMenu();
  liveWin.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: `live-overlay=${encodeURIComponent(voice || 'Charon')}` });
  const self = liveWin;
  liveWin.on('closed', () => {
    if (liveWin === self) liveWin = null;
    if (win && !win.isDestroyed()) win.webContents.send('live:closed');
  });
}
// While Hajeen controls the mouse and keyboard, a small bar stays at the top of the screen with a stop button.
// It never takes focus, so it cannot steal the keyboard from the app he is working in.
let controlBar = null;
function showControlBar() {
  if (controlBar && !controlBar.isDestroyed()) return;
  const { screen } = require('electron');
  const area = screen.getPrimaryDisplay().workArea;
  const width = 330;
  controlBar = new BrowserWindow({
    width,
    height: 48,
    x: Math.round(area.x + (area.width - width) / 2),
    y: area.y + 8,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    title: 'هجين يتحكم بجهازك',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  });
  controlBar.setAlwaysOnTop(true, 'screen-saver');
  controlBar.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  controlBar.removeMenu();
  controlBar.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: 'control-bar' });
  controlBar.on('closed', () => (controlBar = null));
  // Hajeen works in other apps: HEQ Run steps aside so it is not in his way (it comes back when he finishes).
  if (win && !win.isDestroyed() && !win.isMinimized()) win.minimize();
}
function hideControlBar() {
  if (controlBar && !controlBar.isDestroyed()) {
    controlBar.close();
    if (win && !win.isDestroyed()) win.flashFrame(true);
  }
  controlBar = null;
}
function closeLiveWindow() {
  if (liveWin && !liveWin.isDestroyed()) liveWin.close();
  liveWin = null;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#0b0b14',
    title: 'HEQ Run Desktop',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  });
  win.removeMenu();
  attachContextMenu(win.webContents, { allowInspect: !app.isPackaged });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  // Development only: save a picture of the window and close, to check the layout without clicking.
  if (process.env.HEQ_CAPTURE) {
    win.webContents.once('did-finish-load', () =>
      setTimeout(async () => {
        // HEQ_CAPTURE_SCRIPT clicks through the page first; HEQ_CAPTURE_WAIT gives it time to finish.
        if (process.env.HEQ_CAPTURE_SCRIPT) await win.webContents.executeJavaScript(process.env.HEQ_CAPTURE_SCRIPT).then((result) => result !== undefined && console.log('capture result:', result)).catch((error) => console.log('capture script:', error.message));
        await new Promise((resolve) => setTimeout(resolve, Number(process.env.HEQ_CAPTURE_WAIT) || 0));
        // Ask for a fresh frame first: a window nobody is looking at may still hold an old one.
        win.webContents.invalidate();
        await new Promise((resolve) => setTimeout(resolve, 400));
        fs.writeFileSync(process.env.HEQ_CAPTURE, (await win.webContents.capturePage()).toPNG());
        app.quit();
      }, 4000)
    );
  }
}

app.whenReady().then(() => {
  loadToken();
  // A live call cannot survive the computer sleeping: end it, so the button is ready for a new call on waking.
  require('electron').powerMonitor.on('suspend', closeLiveWindow);
  // Warm up local HothaifaEqbal/heq-ai-stt-lite GGML model in the background if FFmpeg-whisper is present
  setTimeout(() => void ensureLocalHeqSttModel(app), 3000);
  electronSession.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media' || permission === 'audioCapture' || permission === 'clipboard-read') {
      return callback(true);
    }
    callback(false);
  });
  setBrowserStateListener((payload) => send('browser:state', payload));
  ipcMain.handle('browser:open', (event, url) => browserOpen({ url }).then((r) => ({ ok: true, url: r.url, title: r.title })).catch((e) => ({ ok: false, error: e?.message || 'تعذر فتح الرابط' })));
  ipcMain.handle('browser:show', () => showBrowserWindow());
  ipcMain.handle('browser:close', () => closeBrowserWindow());
  ipcMain.handle('browser:pick', () => browserPick().catch((e) => ({ ok: false, error: e?.message || 'تعذر تحديد العنصر' })));

  ipcMain.handle('terminal:run', async (event, command, cwd = '') => {
    const cleanCmd = String(command || '').trim();
    if (!cleanCmd) return { ok: false, error: 'الأمر فارغ' };
    const id = `term-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (activeTerminalController) {
      try { activeTerminalController.abort(); } catch {}
    }
    const controller = new AbortController();
    activeTerminalController = controller;
    send('terminal:event', { type: 'start', id, command: cleanCmd });
    try {
      const res = await runTool(
        project,
        'run_command',
        { command: cleanCmd, cwd: String(cwd || ''), timeout_seconds: 180 },
        {
          onOutput: (chunk) => send('terminal:event', { type: 'chunk', id, chunk }),
          signal: controller.signal,
        }
      );
      send('terminal:event', { type: 'done', id, result: res });
      return { ok: true, id, result: res };
    } catch (err) {
      const msg = err?.message || 'تعذر تنفيذ الأمر';
      send('terminal:event', { type: 'error', id, error: msg });
      return { ok: false, id, error: msg };
    } finally {
      if (activeTerminalController === controller) activeTerminalController = null;
    }
  });

  ipcMain.handle('terminal:abort', async () => {
    if (activeTerminalController) {
      try { activeTerminalController.abort(); } catch {}
      activeTerminalController = null;
    }
    return { ok: true };
  });
  protocol.handle('heq-file', (request) => {
    try {
      const relative = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '');
      const file = inside(project, relative);
      // Videos ask for parts of the file when the user skips ahead; a plain file fetch ignores that and the preview cannot seek.
      const range = String(request.headers.get('range') || '').match(/bytes=(\d*)-(\d*)/);
      if (!range || !fs.existsSync(file)) return net.fetch(pathToFileURL(file).toString());
      const size = fs.statSync(file).size;
      const start = range[1] ? Number(range[1]) : 0;
      const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      const type = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4' }[path.extname(file).toLowerCase()] || 'application/octet-stream';
      return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), {
        status: 206,
        headers: { 'Content-Type': type, 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes' },
      });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });

  ipcMain.handle('auth:status', status);

  async function beginDesktopSignIn(options = {}) {
    const switchAccount = Boolean(options?.switchAccount);
    const response = await api('/api/desktop/start', {
      method: 'POST',
      body: JSON.stringify(currentDeviceInfo(switchAccount)),
    });
    const { id, code } = await response.json();
    const query = `code=${encodeURIComponent(code)}${switchAccount ? '&switch=1' : ''}`;
    await shell.openExternal(`${SERVER}/desktop?${query}`);
    clearInterval(polling);
    const stop = Date.now() + 10 * 60 * 1000;
    polling = setInterval(async () => {
      if (Date.now() > stop) {
        clearInterval(polling);
        send('auth:event', { type: 'expired' });
        return;
      }
      const result = await api(`/api/desktop/poll?id=${encodeURIComponent(id)}`).then((r) => r.json()).catch(() => ({}));
      if (result.token) {
        clearInterval(polling);
        saveToken(result.token);
        send('auth:changed', await status());
      } else if (result.cancelled) {
        clearInterval(polling);
        send('auth:event', { type: 'cancelled' });
      } else if (result.expired) {
        clearInterval(polling);
        send('auth:event', { type: 'expired' });
      }
    }, 2000);
    return { code };
  }

  async function revokeAndClearLocalSession() {
    clearInterval(polling);
    if (hasToken()) {
      await api('/api/desktop/signout', { method: 'POST' }).catch(() => null);
    }
    clearToken();
    newConversation();
  }

  // Signing in happens on the site consent page, where the user confirms which account to sign in to.
  ipcMain.handle('auth:start', async (event, options = {}) => beginDesktopSignIn(options));

  ipcMain.handle('auth:signout', async () => {
    await revokeAndClearLocalSession();
    return status();
  });

  ipcMain.handle('auth:switchAccount', async () => {
    await revokeAndClearLocalSession();
    const signedOut = await status();
    send('auth:changed', signedOut);
    const started = await beginDesktopSignIn({ switchAccount: true });
    send('auth:event', { type: 'started', code: started.code });
    return started;
  });

  ipcMain.handle('project:get', projectState);
  // History: the conversations of the open project, and the projects opened before.
  ipcMain.handle('chats:list', () => listChats(project));
  // `asRun`: save the chat the last run belongs to (the user may be looking at another chat by now).
  ipcMain.handle('chats:save', (event, steps, asRun) =>
    asRun && lastRun ? saveChat(project, lastRun.session, { history: lastRun.history, steps }) : saveChat(project, session, { history, steps })
  );
  // Back to the chat of the running (or last) run.
  ipcMain.handle('chats:resume', () => {
    if (!lastRun) return null;
    history = lastRun.history;
    session = lastRun.session;
    return { id: session };
  });
  // A fresh chat while a run goes on: new memory for the new chat, without stopping the run.
  ipcMain.handle('chats:detach', () => {
    history = [];
    session = randomUUID();
    return { id: session };
  });
  ipcMain.handle('chats:open', (event, id) => {
    const chat = readChat(project, id);
    if (!chat) return null;
    history = Array.isArray(chat.history) ? chat.history : [];
    session = chat.id;
    return { id: chat.id, steps: chat.steps || [] };
  });
  ipcMain.handle('chats:delete', (event, id) => {
    deleteChat(project, id);
    if (id === session) newConversation();
    return listChats(project);
  });
  ipcMain.handle('projects:recent', recentProjects);
  ipcMain.handle('project:open', (event, dir) => {
    if (dir && fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
      project = dir;
      newConversation();
    }
    return projectState();
  });
  ipcMain.handle('project:choose', async () => {
    const picked = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: project });
    if (!picked.canceled && picked.filePaths[0]) {
      project = picked.filePaths[0];
      newConversation();
    }
    return projectState();
  });
  ipcMain.handle('project:reveal', (event, relative) => shell.showItemInFolder(inside(project, relative)));
  ipcMain.handle('project:readFile', (event, relative) => {
    try {
      const target = inside(project, relative);
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) return { ok: false, error: 'الملف غير موجود' };
      if (fs.statSync(target).size > 300 * 1024) return { ok: false, error: 'حجم الملف كبير للعرض المباشر' };
      return { ok: true, path: relative, content: fs.readFileSync(target, 'utf8') };
    } catch (error) {
      return { ok: false, error: error?.message || 'تعذرت قراءة الملف' };
    }
  });
  ipcMain.handle('project:pickAttachments', async () => {
    const picked = await dialog.showOpenDialog(win, {
      title: 'إرفاق صور أو فيديو أو ملفات للمحادثة',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'الصور والفيديو والملفات', extensions: ['png', 'jpg', 'jpeg', 'webp', 'mp4', 'mov', 'webm', 'm4v', 'mkv', 'txt', 'md', 'json', 'js', 'ts', 'tsx', 'jsx', 'css', 'html', 'py', 'sql', 'yml', 'yaml', 'csv', 'log', 'mp3', 'wav'] },
        { name: 'جميع الملفات', extensions: ['*'] },
      ],
    });
    if (picked.canceled || !picked.filePaths?.length) return [];
    const IMAGE_MIMES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
    const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.m4v', '.mkv', '.avi']);
    const TEXT_EXTS = new Set(['.txt', '.md', '.json', '.js', '.cjs', '.mjs', '.ts', '.tsx', '.jsx', '.css', '.scss', '.html', '.htm', '.py', '.sql', '.yml', '.yaml', '.csv', '.log', '.env', '.sh', '.ps1']);
    const items = [];
    for (const fullPath of picked.filePaths.slice(0, 6)) {
      try {
        const stat = fs.statSync(fullPath);
        const name = path.basename(fullPath);
        const ext = path.extname(name).toLowerCase();
        // Sanitize uploaded filename to clean ASCII + single extension so ffprobe, Remotion, and shell tools never break on emoji/ornate brackets/double extensions.
        const safeUploadName = (raw) => {
          const baseExt = path.extname(raw).toLowerCase();
          let stem = path.basename(raw, baseExt).replace(/\.(mp4|m4a|mp3|wav|mov|webm|mkv|png|jpg|jpeg|webp)$/i, '');
          stem = stem.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
          if (!stem) stem = `upload-${randomUUID().slice(0, 6)}`;
          return `${stem}${baseExt}`;
        };
        if (IMAGE_MIMES[ext] && stat.size <= 1_400_000) {
          const base64 = fs.readFileSync(fullPath).toString('base64');
          items.push({
            id: randomUUID(),
            kind: 'image',
            name,
            size: stat.size,
            mimeType: IMAGE_MIMES[ext],
            dataBase64: base64,
            previewUrl: `data:${IMAGE_MIMES[ext]};base64,${base64}`,
          });
        } else if (VIDEO_EXTS.has(ext) && stat.size <= 300 * 1024 * 1024) {
          // Copy video into project/assets/uploads with a clean filename AND extract key frames locally on the user's PC!
          const uploadDir = path.join(project, 'assets', 'uploads');
          fs.mkdirSync(uploadDir, { recursive: true });
          const dst = path.join(uploadDir, safeUploadName(name));
          try {
            if (path.resolve(fullPath) !== path.resolve(dst)) fs.copyFileSync(fullPath, dst);
          } catch {}
          const relPath = fs.existsSync(dst) ? path.relative(project, dst).split(path.sep).join('/') : '';
          const extracted = await extractVideoFrames(dst || fullPath, { count: 6 });
          const firstFrame = extracted.frames[0]?.data;
          items.push({
            id: randomUUID(),
            kind: 'video',
            name,
            size: stat.size,
            durationSeconds: extracted.durationSeconds,
            width: extracted.width,
            height: extracted.height,
            projectPath: relPath || undefined,
            previewUrl: firstFrame ? `data:image/jpeg;base64,${firstFrame}` : undefined,
            frames: extracted.frames,
          });
        } else if (TEXT_EXTS.has(ext) && stat.size <= 120_000) {
          items.push({
            id: randomUUID(),
            kind: 'file',
            name,
            size: stat.size,
            path: fullPath,
            textContent: fs.readFileSync(fullPath, 'utf8').slice(0, 24_000),
          });
        } else {
          // Copy binary/media attachment into project/assets/uploads with a clean filename so agent tools can use it locally
          const uploadDir = path.join(project, 'assets', 'uploads');
          fs.mkdirSync(uploadDir, { recursive: true });
          const dst = path.join(uploadDir, safeUploadName(name));
          fs.copyFileSync(fullPath, dst);
          items.push({
            id: randomUUID(),
            kind: 'file',
            name,
            size: stat.size,
            projectPath: path.relative(project, dst).split(path.sep).join('/'),
          });
        }
      } catch {}
    }
    return items;
  });
  // A finished website opens in the user's own browser; only pages, never programs.
  ipcMain.handle('project:openPage', (event, relative) => (/\.html?$/i.test(relative) ? shell.openPath(inside(project, relative)) : null));
  ipcMain.handle('media:probe', async (event, relative) => {
    const { probeMedia } = require('./media.cjs');
    return probeMedia(inside(project, relative));
  });
  ipcMain.handle('media:contactSheet', async (event, relative, options = {}) => {
    const { makeContactSheet } = require('./media.cjs');
    const outRel = options.output || `.heq/contact-sheet-${Date.now()}.png`;
    return makeContactSheet(inside(project, relative), inside(project, outRel), options);
  });
  ipcMain.handle('media:cutClip', async (event, relative, options = {}) => {
    const { cutVideoClip } = require('./media.cjs');
    const outRel = options.output || `renders/clip-${Date.now()}.mp4`;
    return cutVideoClip(inside(project, relative), inside(project, outRel), options);
  });
  ipcMain.handle('project:map', () => {
    const { generateProjectMap } = require('./projectMap.cjs');
    return generateProjectMap(project);
  });
  ipcMain.handle('lightmotion:pickMedia', async () => {
    const picked = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: 'Video & Audio', extensions: ['mp4', 'mov', 'mkv', 'webm', 'm4a', 'mp3', 'wav', 'ogg'] }],
    });
    if (picked.canceled || !picked.filePaths[0]) return null;
    const filePath = picked.filePaths[0];
    const { probeMedia } = require('./media.cjs');
    const meta = await probeMedia(filePath);
    return { filePath, fileName: path.basename(filePath), ...meta };
  });
  ipcMain.handle('lightmotion:probeFile', async (_event, filePath) => {
    if (!filePath || !fs.existsSync(filePath)) throw new Error('file_not_found');
    const { probeMedia } = require('./media.cjs');
    const meta = await probeMedia(filePath);
    return { filePath, fileName: path.basename(filePath), ...meta };
  });
  ipcMain.handle('lightmotion:identityGet', () => require('./lightmotion.cjs').getLightMotionIdentity());
  ipcMain.handle('lightmotion:identitySave', (_e, identity) => require('./lightmotion.cjs').saveLightMotionIdentity(identity));
  ipcMain.handle('lightmotion:ingest', (_e, payload) => require('./lightmotion.cjs').ingestDesktopLightMotion(app, project, payload));
  ipcMain.handle('lightmotion:plan', (_e, payload) => require('./lightmotion.cjs').planDesktopLightMotion(payload));
  ipcMain.handle('lightmotion:highlights', (_e, payload) => require('./lightmotion.cjs').findDesktopHighlights(payload));
  ipcMain.handle('lightmotion:ayah', (_e, surah, ayah) => require('./lightmotion.cjs').lookupDesktopAyah(surah, ayah));
  ipcMain.handle('lightmotion:tutorialPrepare', (_e, filePath) => require('./lightmotion.cjs').prepareTutorialMedia(project, filePath));
  ipcMain.handle('lightmotion:cutClip', (_e, payload) => require('./lightmotion.cjs').cutDesktopClip(project, payload));
  ipcMain.handle('lightmotion:renderLocal', (_e, payload) =>
    require('./lightmotion.cjs').renderLightMotionLocally(project, payload, (progress) => {
      try { win.webContents.send('lightmotion:renderProgress', { progress }); } catch {}
    })
  );

  ipcMain.handle('credits:get', () => api('/api/credits').then((response) => response.json()).catch(() => null));
  ipcMain.handle('agent:models', () => api('/api/agent/models').then((response) => response.json()).catch(() => null));
  ipcMain.handle('agent:stt', async (event, { audioBase64, mimeType }) => {
    try {
      // 1. Try 100% local PC transcription with HothaifaEqbal/heq-ai-stt-lite first
      const localRes = await transcribeWithLocalHeqStt(app, audioBase64, mimeType);
      if (localRes?.ok && localRes.text) {
        return localRes;
      }
      // 2. Fallback to server's dedicated Voice API key
      const response = await api('/api/agent/stt', { method: 'POST', body: JSON.stringify({ audioBase64, mimeType }) });
      const data = await response.json().catch(() => ({}));
      return response.ok && data?.text ? { ok: true, text: data.text } : { ok: false, error: data?.error || 'تعذر تحويل الصوت إلى نص' };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بخدمة تحويل الصوت' };
    }
  });
  // Real-time live voice (floating window): open/close it, get a one-use session token from the server (locked to
  // the chosen voice, which the plan must allow), and relay tasks to the chat and the agent's progress back.
  ipcMain.handle('live:open', (event, voice) => {
    openLiveWindow(voice);
    return { ok: true };
  });
  ipcMain.handle('live:close', () => {
    closeLiveWindow();
    return { ok: true };
  });
  ipcMain.handle('live:token', async (event, voice) => {
    try {
      const response = await api('/api/agent/live-token', { method: 'POST', body: JSON.stringify({ voice }) });
      const data = await response.json().catch(() => ({}));
      return response.ok && data?.token
        ? { ok: true, token: data.token, model: data.model, voice: data.voice }
        : { ok: false, error: data?.error || 'live_unavailable' };
    } catch {
      return { ok: false, error: 'offline' };
    }
  });
  // Each further minute of an open call is paid for here; a refusal ends the call in the floating window.
  ipcMain.handle('live:minute', async () => {
    try {
      const response = await api('/api/agent/live-minute', { method: 'POST', body: '{}' });
      const data = await response.json().catch(() => ({}));
      return response.ok ? { ok: true } : { ok: false, error: data?.error || 'live_minute_failed', status: response.status };
    } catch {
      return { ok: false, error: 'offline' };
    }
  });
  ipcMain.on('live:task', (event, task) => {
    if (win && !win.isDestroyed()) win.webContents.send('live:task', String(task || '').slice(0, 4000));
  });
  ipcMain.on('live:stopAgent', () => {
    if (win && !win.isDestroyed()) win.webContents.send('live:stopAgent');
  });
  ipcMain.on('live:agent', (event, update) => {
    if (liveWin && !liveWin.isDestroyed()) liveWin.webContents.send('live:agent', update);
    remote.setStatus(update);
  });

  // Phone remote (Settings > connections): the phone's commands arrive here and run as if clicked in the app.
  remote.init({
    onTask: (task) => {
      if (win && !win.isDestroyed()) win.webContents.send('live:task', String(task).slice(0, 4000));
    },
    onStop: () => {
      if (win && !win.isDestroyed()) win.webContents.send('live:stopAgent');
    },
    onPermission: (id, action) => {
      const resolver = pendingCommandConfirmations.get(id);
      if (!resolver) return;
      pendingCommandConfirmations.delete(id);
      resolver({ action: ['allow', 'always'].includes(action) ? action : 'deny' });
    },
    onEmail: (id, action) => {
      const resolver = pendingEmails.get(id);
      if (!resolver) return;
      pendingEmails.delete(id);
      void resolver({ action });
    },
    onChange: (state) => send('remote:state', state),
  });
  ipcMain.handle('remote:get', () => remote.state());
  ipcMain.handle('remote:set', (event, on) => remote.setEnabled(Boolean(on)));
  ipcMain.on('live:showApp', () => {
    if (win && !win.isDestroyed()) {
      win.show();
      win.focus();
    }
  });

  // Live voice: one short exchange with the live model (it may hand a task to the agent or stop it).
  ipcMain.handle('agent:live', async (event, payload) => {
    try {
      const response = await api('/api/agent/live', { method: 'POST', body: JSON.stringify(payload || {}) });
      const data = await response.json().catch(() => ({}));
      return response.ok ? { ok: true, ...data } : { ok: false, error: data?.error || 'live_failed' };
    } catch {
      return { ok: false, error: 'offline' };
    }
  });
  ipcMain.handle('agent:tts', async (event, { text, voice }) => {
    try {
      const response = await api('/api/agent/tts', { method: 'POST', body: JSON.stringify({ text, voice }) });
      const data = await response.json().catch(() => ({}));
      return response.ok && data?.audioBase64
        ? { ok: true, mimeType: data.mimeType || 'audio/wav', audioBase64: data.audioBase64 }
        : { ok: false, error: data?.error || 'تعذر تحويل النص إلى صوت', retryAfterSeconds: Number(data?.retryAfterSeconds) || 0 };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بخدمة النطق الصوتي' };
    }
  });

  // HEQ Link ecosystem helpers (Desktop NEVER holds HEQ_RUN_CLIENT_SECRET; all calls go via HEQ Run server)
  ipcMain.handle('heqlink:sync', async () => {
    try {
      const response = await api('/api/heqlink/sync', { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) return { ok: false, error: data.error || 'تعذر مزامنة الحساب' };
      const fresh = await status();
      send('auth:changed', fresh);
      return { ok: true, status: fresh };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بخادم HEQ Run' };
    }
  });

  ipcMain.handle('heqlink:shareVideo', async (event, relative, options = {}) => {
    try {
      const cleanRel = String(relative || '').split('?')[0];
      if (!/\.mp4$/i.test(cleanRel)) {
        return { ok: false, code: 'INVALID_FILE', error: 'يمكن نشر ملفات MP4 فقط' };
      }
      const file = inside(project, cleanRel);
      if (!fs.existsSync(file)) {
        return { ok: false, code: 'FILE_NOT_FOUND', error: 'ملف الفيديو غير موجود على جهازك' };
      }
      const stat = fs.statSync(file);
      if (stat.size <= 0 || stat.size > 200 * 1024 * 1024) {
        return { ok: false, code: 'FILE_TOO_LARGE', error: 'حجم الفيديو يتجاوز الحد المسموح (200 ميغابايت)' };
      }
      const buffer = fs.readFileSync(file);
      const description = String(options?.description || '').trim().slice(0, 1000);
      const privacy = ['everyone', 'connections', 'none'].includes(options?.privacy_level) ? options.privacy_level : 'everyone';
      const duration = Number(options?.duration);

      const response = await api('/api/heqlink/share-video', {
        method: 'POST',
        headers: {
          'Content-Type': 'video/mp4',
          'X-Video-Description': encodeURIComponent(description),
          'X-Video-Privacy': privacy,
          ...(Number.isFinite(duration) && duration > 0 ? { 'X-Video-Duration': String(Math.round(duration)) } : {}),
        },
        body: buffer,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return {
          ok: false,
          code: data.code || 'SHARE_FAILED',
          error: data.error || 'تعذر نشر الفيديو على HEQ Link',
        };
      }
      return {
        ok: true,
        moderation_status: data.moderation_status || 'approved',
        watch_url: data.watch_url || '',
        video: data.video || null,
      };
    } catch (error) {
      return { ok: false, code: 'SHARE_FAILED', error: error?.message || 'تعذر رفع الفيديو للنشر' };
    }
  });

  ipcMain.handle('heqlink:agentPosts', () => api('/api/heqlink/agent-posts').then((response) => response.json()).catch(() => null));

  ipcMain.handle('heqlink:confirmPublish', async (event, id, decision = {}) => {
    const resolver = pendingPublishConfirmations.get(id);
    if (!resolver) return { ok: false, error: 'انتهت صلاحية طلب التأكيد' };
    pendingPublishConfirmations.delete(id);
    resolver(decision);
    return { ok: true };
  });

  async function publishConfirmedAgentPost(projectDir, draft, decision) {
    if (!decision || decision.action !== 'publish') {
      return { cancelled: true, message: 'ألغى المستخدم النشر على HEQ Link.' };
    }
    const content = String(decision.content ?? draft.content ?? '').trim();
    const publishAt = decision.publish_at || null;
    const idempotencyKey = draft.idempotency_key || randomUUID();

    if (draft.kind === 'video' && draft.video_path) {
      const file = inside(projectDir, String(draft.video_path).split('?')[0]);
      if (!fs.existsSync(file)) return { ok: false, code: 'FILE_NOT_FOUND', error: 'ملف الفيديو غير موجود على جهازك' };
      const stat = fs.statSync(file);
      if (stat.size <= 0 || stat.size > 200 * 1024 * 1024) {
        return { ok: false, code: 'FILE_TOO_LARGE', error: 'حجم الفيديو يتجاوز الحد المسموح (200 ميغابايت)' };
      }
      const buffer = fs.readFileSync(file);
      const response = await api('/api/heqlink/agent-posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'video/mp4',
          'X-Post-Content': encodeURIComponent(content),
          'X-Idempotency-Key': idempotencyKey,
          ...(publishAt ? { 'X-Post-Publish-At': String(publishAt) } : {}),
          ...(draft.source_url ? { 'X-Post-Source-Url': String(draft.source_url) } : {}),
        },
        body: buffer,
      });
      return await response.json().catch(() => ({ ok: false, error: 'تعذر إرسال الفيديو للنشر' }));
    }

    const inlineImages = [];
    if (Array.isArray(draft.image_paths) && draft.image_paths.length) {
      for (const rel of draft.image_paths.slice(0, 4)) {
        const imgFile = inside(projectDir, String(rel).split('?')[0]);
        if (!fs.existsSync(imgFile)) continue;
        const ext = path.extname(imgFile).toLowerCase();
        const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        inlineImages.push({
          filename: path.basename(imgFile),
          mimeType,
          dataBase64: fs.readFileSync(imgFile).toString('base64'),
        });
      }
    }

    const response = await api('/api/heqlink/agent-posts', {
      method: 'POST',
      body: JSON.stringify({
        kind: draft.kind,
        content,
        source_url: draft.source_url || null,
        publish_at: publishAt,
        idempotency_key: idempotencyKey,
        ...(inlineImages.length ? { inline_images: inlineImages } : {}),
      }),
    });
    return await response.json().catch(() => ({ ok: false, error: 'تعذر إرسال المنشور إلى HEQ Link' }));
  }

  ipcMain.handle('shell:openExternal', (event, url) => {
    const cleanUrl = String(url || '').trim();
    if (/^https:\/\//i.test(cleanUrl)) {
      return shell.openExternal(cleanUrl);
    }
    return null;
  });
  ipcMain.handle('recipes:list', listRecipes);
  ipcMain.handle('recipes:read', (event, name) => readRecipe(name));
  // Errors come back as data so the page can show them in its own words.
  ipcMain.handle('recipes:save', (event, recipe, previousName) => {
    try {
      return saveRecipe(recipe, previousName);
    } catch (error) {
      return { error: error.message };
    }
  });
  ipcMain.handle('recipes:delete', (event, name) => {
    try {
      return deleteRecipe(name);
    } catch (error) {
      return { error: error.message };
    }
  });
  ipcMain.handle('recipes:folder', () => shell.openPath(userFolder()));
  // What Hajeen may open without asking ("always allow" per kind), shown and changed in Settings.
  ipcMain.handle('open:permissions', () => require('./openOnComputer.cjs').readPermissions());
  ipcMain.handle('open:setAlways', (event, kind, on) => require('./openOnComputer.cjs').setAlways(String(kind), Boolean(on)));
  ipcMain.handle('agent:confirmCommand', async (event, id, decision = {}) => {
    const resolver = pendingCommandConfirmations.get(id);
    if (!resolver) return { ok: false, error: 'انتهت صلاحية طلب الموافقة' };
    pendingCommandConfirmations.delete(id);
    resolver(decision);
    return { ok: true };
  });

  // Gmail: connect (Google's sign-in in the browser), status and disconnect, from Settings.
  ipcMain.handle('gmail:status', () => require('./gmail.cjs').status());
  ipcMain.handle('gmail:connect', () => require('./gmail.cjs').connect().catch((e) => ({ connected: false, error: e?.message || 'تعذّر ربط Gmail' })));
  ipcMain.handle('gmail:disconnect', () => require('./gmail.cjs').disconnect());
  // The user's answer on an email card: send (possibly edited) or cancel.
  ipcMain.handle('email:decide', async (event, id, decision = {}) => {
    const resolver = pendingEmails.get(id);
    if (!resolver) return { ok: false, error: 'انتهت صلاحية هذا الإيميل' };
    pendingEmails.delete(id);
    await resolver(decision);
    return { ok: true };
  });

  ipcMain.handle('agent:abort', async () => {
    for (const [, resolve] of pendingCommandConfirmations) resolve({ action: 'deny' });
    pendingCommandConfirmations.clear();
    for (const [, resolve] of pendingEmails) resolve({ action: 'cancel' });
    pendingEmails.clear();
    if (activeAbortController) {
      try { activeAbortController.abort(); } catch {}
      activeAbortController = null;
    }
    return { ok: true };
  });

  ipcMain.handle('agent:send', async (event, text, model, choice = {}) => {
    const controller = new AbortController();
    activeAbortController = controller;
    // The browser shows "هجين يعمل على المتصفح" for as long as this request runs.
    setAgentActive(true);
    try {
      const confirmPublish = (draft, projectDir) =>
        new Promise((resolve) => {
          const MODERATION_EDITABLE_CODES = new Set([
            'CONTENT_BLOCKED',
            'CONTENT_MODERATION_BLOCKED',
            'IMAGE_MODERATION_BLOCKED',
            'INVALID_AGENT_POST',
          ]);
          const registerHandler = () => {
            pendingPublishConfirmations.set(draft.id, async (decision) => {
              const res = await publishConfirmedAgentPost(projectDir, draft, decision).catch((err) => ({
                ok: false,
                error: err?.message || 'تعذر إرسال المنشور',
              }));
              // On moderation/validation rejection, rotate idempotency_key and keep card open so user can edit and retry
              if (
                decision?.action === 'publish' &&
                !res?.ok &&
                (res?.editable || res?.new_idempotency_key || MODERATION_EDITABLE_CODES.has(res?.code))
              ) {
                draft.idempotency_key = randomUUID();
                if (typeof decision.content === 'string') draft.content = decision.content;
                registerHandler();
                send('agent:event', { type: 'publish_rejected', id: draft.id, error: res.error || 'تم رفض المحتوى، يمكنك تعديله وإعادة المحاولة.' });
                return;
              }
              send('agent:event', { type: 'publish_result', id: draft.id, result: res });
              resolve(res);
            });
          };
          registerHandler();
          send('agent:event', { type: 'confirm_publish', draft });
        });

      // An approval shows in the chat and, during a live call, in Hajeen's floating window too, so the user can
      // allow it there (or by voice) without coming back to the app.
      const confirmCommand = (req) =>
        new Promise((resolve) => {
          pendingCommandConfirmations.set(req.id, (decision) => {
            send('agent:event', { type: 'command_resolved', id: req.id, decision });
            if (liveWin && !liveWin.isDestroyed()) liveWin.webContents.send('live:confirmDone', { id: req.id });
            remote.clearPermission(req.id);
            resolve(decision);
          });
          send('agent:event', { type: 'confirm_command', request: req });
          if (liveWin && !liveWin.isDestroyed()) liveWin.webContents.send('live:confirm', req);
          remote.setPermission(req);
        });

      // An email Hajeen drafted: a card in the chat (and on the floating window during a call) where the user
      // edits it or sends it. It is sent only from that card.
      const confirmEmail = (draft) =>
        new Promise((resolve) => {
          pendingEmails.set(draft.id, async (decision) => {
            let outcome;
            if (decision?.action === 'send') {
              const final = {
                to: String(decision.to ?? draft.to),
                cc: String(decision.cc ?? draft.cc),
                subject: String(decision.subject ?? draft.subject),
                body: String(decision.body ?? draft.body),
                reply_to_id: draft.reply_to_id,
              };
              outcome = await require('./gmail.cjs')
                .send(final)
                .then((r) => ({ ...r, edited: final.body !== draft.body || final.subject !== draft.subject || final.to !== draft.to }))
                .catch((e) => ({ sent: false, error: e?.message || 'تعذّر الإرسال' }));
            } else outcome = { sent: false, cancelled: true, message: 'ألغى المستخدم الإيميل.' };
            send('agent:event', { type: 'email_result', id: draft.id, result: outcome });
            if (liveWin && !liveWin.isDestroyed()) liveWin.webContents.send('live:emailDone', { id: draft.id, result: outcome });
            remote.clearEmail(draft.id);
            resolve(outcome);
          });
          send('agent:event', { type: 'confirm_email', draft });
          if (liveWin && !liveWin.isDestroyed()) liveWin.webContents.send('live:email', draft);
          remote.setEmail(draft);
        });

      const allowedModels = new Set(['auto', 'pro', 'hybrid', 'lite', 'ultra']);
      const allowedModes = new Set(['plan', 'ask', 'auto']);
      const allowedTones = new Set(['auto', 'msa', 'dialect']);
      const options = {
        model: allowedModels.has(model) ? model : 'auto',
        session,
        mode: allowedModes.has(choice.mode) ? choice.mode : 'ask',
        tone: allowedTones.has(choice.tone) ? choice.tone : 'auto',
        recipe: choice.recipe ? readRecipe(choice.recipe) : null,
        attachments: Array.isArray(choice.attachments) ? choice.attachments.slice(0, 6) : [],
        skills: listRecipes(),
        confirmPublish,
        confirmCommand,
        confirmEmail,
        onControl: showControlBar,
        signal: controller.signal,
      };
      // The run keeps its own chat (id and memory) even if the user opens another chat while it works.
      lastRun = { session, history };
      await runAgent(history, String(text).slice(0, 12000), project, options, (payload) => send('agent:event', payload));
      send('agent:event', { type: 'done', project: projectState(), chat: lastRun.session });
    } catch (error) {
      send('agent:event', { type: 'error', error: error.message, project: projectState(), chat: lastRun?.session });
    } finally {
      if (activeAbortController === controller) activeAbortController = null;
      setAgentActive(false);
      hideControlBar();
    }
  });
  ipcMain.handle('agent:reset', newConversation);

  createWindow();
});

app.on('window-all-closed', () => app.quit());
// Servers Hajeen started in the background (run_command) stop with the app.
app.on('before-quit', () => stopBackgroundProcesses());

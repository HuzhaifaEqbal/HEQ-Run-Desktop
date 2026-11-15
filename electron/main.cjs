const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } = require('electron');
const { SERVER, MOTION_DIR } = require('./config.cjs');
const { api, clearToken, hasToken, loadToken, saveToken } = require('./session.cjs');
const { inside, listFiles } = require('./tools.cjs');
const { runAgent } = require('./agent.cjs');

// Project files reach the window through their own scheme, never through open file access.
protocol.registerSchemesAsPrivileged([{ scheme: 'heq-file', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);

let win = null;
let project = process.env.HEQ_PROJECT || path.join(app.getPath('documents'), 'HEQ Run', 'My first project');
let history = [];
let polling = null;

const send = (channel, payload) => win?.webContents.send(channel, payload);

async function status() {
  if (!hasToken()) return { signedIn: false };
  const me = await api('/api/auth/me').catch(() => null);
  if (!me?.ok) return { signedIn: false };
  const credits = await api('/api/credits').then((response) => response.json()).catch(() => ({}));
  return { signedIn: true, user: (await me.json()).user, usage: credits.usage, server: SERVER, motionReady: fs.existsSync(MOTION_DIR) };
}

function projectState() {
  fs.mkdirSync(project, { recursive: true });
  return { dir: project, name: path.basename(project), files: listFiles(project) };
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
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  // Development only: save a picture of the window and close, to check the layout without clicking.
  if (process.env.HEQ_CAPTURE) {
    win.webContents.once('did-finish-load', () =>
      setTimeout(async () => {
        fs.writeFileSync(process.env.HEQ_CAPTURE, (await win.webContents.capturePage()).toPNG());
        app.quit();
      }, 4000)
    );
  }
}

app.whenReady().then(() => {
  loadToken();
  protocol.handle('heq-file', (request) => {
    try {
      const relative = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '');
      return net.fetch(pathToFileURL(inside(project, relative)).toString());
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });

  ipcMain.handle('auth:status', status);

  // Signing in happens on the site, where the user already has an account.
  ipcMain.handle('auth:start', async () => {
    const response = await api('/api/desktop/start', { method: 'POST' });
    const { id, code } = await response.json();
    await shell.openExternal(`${SERVER}/desktop?code=${code}`);
    clearInterval(polling);
    const stop = Date.now() + 10 * 60 * 1000;
    polling = setInterval(async () => {
      if (Date.now() > stop) return clearInterval(polling);
      const result = await api(`/api/desktop/poll?id=${id}`).then((r) => r.json()).catch(() => ({}));
      if (result.token) {
        clearInterval(polling);
        saveToken(result.token);
        send('auth:changed', await status());
      }
    }, 2000);
    return { code };
  });

  ipcMain.handle('auth:signout', () => {
    clearToken();
    history = [];
    return { signedIn: false };
  });

  ipcMain.handle('project:get', projectState);
  ipcMain.handle('project:choose', async () => {
    const picked = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: project });
    if (!picked.canceled && picked.filePaths[0]) {
      project = picked.filePaths[0];
      history = [];
    }
    return projectState();
  });
  ipcMain.handle('project:reveal', (event, relative) => shell.showItemInFolder(inside(project, relative)));

  ipcMain.handle('agent:send', async (event, text) => {
    try {
      await runAgent(history, String(text).slice(0, 8000), project, (payload) => send('agent:event', payload));
      send('agent:event', { type: 'done', project: projectState() });
    } catch (error) {
      send('agent:event', { type: 'error', error: error.message, project: projectState() });
    }
  });
  ipcMain.handle('agent:reset', () => {
    history = [];
  });

  createWindow();
});

app.on('window-all-closed', () => app.quit());

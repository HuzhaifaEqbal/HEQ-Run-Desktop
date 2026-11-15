const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { Readable } = require('node:stream');
const { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } = require('electron');
const { SERVER, MOTION_DIR } = require('./config.cjs');
const { api, clearToken, hasToken, loadToken, saveToken } = require('./session.cjs');
const { inside, listFiles } = require('./tools.cjs');
const { runAgent } = require('./agent.cjs');
const { deleteChat, listChats, readChat, recentProjects, rememberProject, saveChat } = require('./history.cjs');
const { deleteRecipe, listRecipes, readRecipe, saveRecipe, userFolder } = require('./recipes.cjs');

// Project files reach the window through their own scheme, never through open file access.
// Development only: keep tests out of the real Documents folder.
if (process.env.HEQ_DOCUMENTS) app.setPath('documents', process.env.HEQ_DOCUMENTS);

protocol.registerSchemesAsPrivileged([{ scheme: 'heq-file', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);

let win = null;
let project = process.env.HEQ_PROJECT || path.join(app.getPath('documents'), 'HEQ Run', 'My first project');
let history = [];
// Each conversation has its own id, so the server can hold it to the plan's token limit.
let session = randomUUID();
const newConversation = () => {
  history = [];
  session = randomUUID();
};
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
  rememberProject(project);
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
        // HEQ_CAPTURE_SCRIPT clicks through the page first; HEQ_CAPTURE_WAIT gives it time to finish.
        if (process.env.HEQ_CAPTURE_SCRIPT) await win.webContents.executeJavaScript(process.env.HEQ_CAPTURE_SCRIPT).then((result) => result !== undefined && console.log('capture result:', result)).catch((error) => console.log('capture script:', error.message));
        await new Promise((resolve) => setTimeout(resolve, Number(process.env.HEQ_CAPTURE_WAIT) || 0));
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
    newConversation();
    return { signedIn: false };
  });

  ipcMain.handle('project:get', projectState);
  // History: the conversations of the open project, and the projects opened before.
  ipcMain.handle('chats:list', () => listChats(project));
  ipcMain.handle('chats:save', (event, steps) => saveChat(project, session, { history, steps }));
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
  // A finished website opens in the user's own browser; only pages, never programs.
  ipcMain.handle('project:openPage', (event, relative) => (/\.html?$/i.test(relative) ? shell.openPath(inside(project, relative)) : null));

  ipcMain.handle('credits:get', () => api('/api/credits').then((response) => response.json()).catch(() => null));
  ipcMain.handle('agent:models', () => api('/api/agent/models').then((response) => response.json()).catch(() => null));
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
  ipcMain.handle('agent:send', async (event, text, model, choice = {}) => {
    try {
      const options = { model: model === 'ultra' ? 'ultra' : 'lite', session, mode: choice.mode === 'auto' ? 'auto' : 'ask', recipe: choice.recipe ? readRecipe(choice.recipe) : null, skills: listRecipes() };
      await runAgent(history, String(text).slice(0, 8000), project, options, (payload) => send('agent:event', payload));
      send('agent:event', { type: 'done', project: projectState() });
    } catch (error) {
      send('agent:event', { type: 'error', error: error.message, project: projectState() });
    }
  });
  ipcMain.handle('agent:reset', newConversation);

  createWindow();
});

app.on('window-all-closed', () => app.quit());

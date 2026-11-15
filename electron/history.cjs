const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');

// Conversations live inside their project (.heq/chats), so a project folder carries its own history.
// The list of recent projects lives with the app.
const chatsDir = (project) => path.join(project, '.heq', 'chats');
const recentFile = () => path.join(app.getPath('userData'), 'recent-projects.json');
const safeId = (id) => String(id || '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 64);

function saveChat(project, id, { history, steps }) {
  const clean = safeId(id);
  if (!clean || !steps?.length) return;
  const first = steps.find((step) => step.kind === 'user');
  const file = path.join(chatsDir(project), `${clean}.json`);
  const before = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  fs.mkdirSync(chatsDir(project), { recursive: true });
  fs.writeFileSync(
    file,
    JSON.stringify({
      id: clean,
      title: String(first?.text || 'محادثة').replace(/\s+/g, ' ').slice(0, 80),
      created: before?.created || Date.now(),
      updated: Date.now(),
      history,
      steps: steps.slice(-400),
    })
  );
}

function listChats(project) {
  if (!fs.existsSync(chatsDir(project))) return [];
  return fs
    .readdirSync(chatsDir(project))
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      try {
        const chat = JSON.parse(fs.readFileSync(path.join(chatsDir(project), name), 'utf8'));
        return { id: chat.id, title: chat.title, updated: chat.updated, count: (chat.steps || []).filter((step) => step.kind === 'user').length };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.updated - a.updated);
}

function readChat(project, id) {
  const file = path.join(chatsDir(project), `${safeId(id)}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

function deleteChat(project, id) {
  fs.rmSync(path.join(chatsDir(project), `${safeId(id)}.json`), { force: true });
}

function recentProjects() {
  try {
    return JSON.parse(fs.readFileSync(recentFile(), 'utf8')).filter((item) => fs.existsSync(item.dir));
  } catch {
    return [];
  }
}

function rememberProject(dir) {
  const list = [{ dir, name: path.basename(dir), opened: Date.now() }, ...recentProjects().filter((item) => item.dir !== dir)].slice(0, 20);
  fs.mkdirSync(path.dirname(recentFile()), { recursive: true });
  fs.writeFileSync(recentFile(), JSON.stringify(list));
}

module.exports = { saveChat, listChats, readChat, deleteChat, recentProjects, rememberProject };

// Phone remote: when the user turns on "control from the phone" in Settings, this computer tells the HEQ Run server
// what Hajeen's agent is doing (the task, its steps, a permission or an email waiting) and waits for the phone's
// commands. The phone can hand over a task, stop the work, answer a permission, or send/cancel an email; each one is
// carried out here exactly as if the user had clicked it in the app. Off by default; the choice is kept on disk.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app } = require('electron');
const { api, hasToken } = require('./session.cjs');

const file = () => path.join(app.getPath('userData'), 'phone-remote.json');
const readEnabled = () => {
  try {
    return JSON.parse(fs.readFileSync(file(), 'utf8'))?.enabled === true;
  } catch {
    return false;
  }
};

let enabled = false;
let hooks = null; // { onTask, onStop, onPermission(id, action), onEmail(id, action), onChange(state) }
let status = null;
let permission = null; // { id, text }
let email = null; // { id, to, subject, body }
let online = false;
let loop = null;
let pushTimer = null;

const notify = () => hooks?.onChange?.({ enabled, online });

const postState = async () => {
  if (!enabled || !hasToken()) return;
  try {
    const response = await api('/api/remote/state', {
      method: 'POST',
      body: JSON.stringify({ device: os.hostname() || 'HEQ Run', status, permission, email }),
      signal: AbortSignal.timeout(10_000),
    });
    const was = online;
    online = response.ok;
    if (was !== online) notify();
  } catch {
    if (online) {
      online = false;
      notify();
    }
  }
};
// Changes come in bursts (a step, then a permission): they leave together, a moment later.
const pushState = () => {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void postState(), 300);
};

const handle = (command) => {
  if (!command || !hooks) return;
  if (command.type === 'task' && command.text) hooks.onTask(String(command.text));
  else if (command.type === 'stop') hooks.onStop();
  else if (command.type === 'permission' && command.id) hooks.onPermission(String(command.id), command.action);
  else if (command.type === 'email' && command.id) hooks.onEmail(String(command.id), command.action === 'send' ? 'send' : 'cancel');
};

// Waits for the phone's commands; the long wait also tells the server this computer is still here.
async function run() {
  await postState();
  while (enabled) {
    if (!hasToken()) {
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    try {
      const response = await api('/api/remote/inbox', { signal: AbortSignal.timeout(35_000) });
      if (!enabled) break;
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      if (!online) {
        online = true;
        notify();
      }
      for (const command of data.commands || []) handle(command);
      if (data.active === false) {
        // another computer took over, or the server restarted: claim it again, then a short pause before asking
        clearTimeout(pushTimer);
        await postState();
        await new Promise((r) => setTimeout(r, 2000));
      }
    } catch {
      if (!enabled) break;
      if (online) {
        online = false;
        notify();
      }
      await new Promise((r) => setTimeout(r, 5000));
      await postState();
    }
  }
  loop = null;
}

function setEnabled(on) {
  enabled = Boolean(on);
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify({ enabled }), 'utf8');
  } catch {
    // the switch still works for this session
  }
  if (enabled && !loop) loop = run();
  if (!enabled) {
    online = false;
    clearTimeout(pushTimer);
    if (hasToken()) void api('/api/remote/state', { method: 'POST', body: JSON.stringify({ enabled: false }) }).catch(() => {});
  }
  notify();
  return { enabled, online };
}

module.exports = {
  init(h) {
    hooks = h;
    enabled = readEnabled();
    if (enabled && !loop) loop = run();
  },
  state: () => ({ enabled, online }),
  setEnabled,
  // The agent's progress (the same update the live call hears).
  setStatus(update) {
    status = update || null;
    if (enabled) pushState();
  },
  setPermission(req) {
    permission = req ? { id: req.id, text: req.open ? `يفتح ${req.open.kindName}: ${req.open.label}` : `يشغّل: ${req.command}` } : null;
    if (enabled) pushState();
  },
  clearPermission(id) {
    if (permission?.id === id) permission = null;
    if (enabled) pushState();
  },
  setEmail(draft) {
    email = draft ? { id: draft.id, to: draft.to, subject: draft.subject, body: draft.body } : null;
    if (enabled) pushState();
  },
  clearEmail(id) {
    if (email?.id === id) email = null;
    if (enabled) pushState();
  },
};

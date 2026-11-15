const fs = require('node:fs');
const path = require('node:path');
const { app, safeStorage } = require('electron');
const { SERVER } = require('./config.cjs');

// The session token is kept encrypted by the operating system, never as plain text.
const file = () => path.join(app.getPath('userData'), 'session.bin');

let token = null;

function loadToken() {
  try {
    token = safeStorage.decryptString(fs.readFileSync(file()));
  } catch {
    token = null;
  }
  return token;
}

function saveToken(value) {
  token = value;
  fs.writeFileSync(file(), safeStorage.encryptString(value));
}

function clearToken() {
  token = null;
  fs.rmSync(file(), { force: true });
}

async function api(route, options = {}) {
  const response = await fetch(`${SERVER}${route}`, {
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof Buffer) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (response.status === 401 && token) clearToken();
  return response;
}

module.exports = { api, clearToken, loadToken, saveToken, hasToken: () => Boolean(token) };

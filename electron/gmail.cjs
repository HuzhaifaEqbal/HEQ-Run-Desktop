// Gmail for Hajeen: the user connects their Google account once (Google's own sign-in page in their browser),
// and the app talks to Gmail directly from this computer. Emails never pass through HEQ's server; the tokens are
// kept encrypted on this device (Electron safeStorage). Scopes: read mail, send mail, and the account's address.
// Sending always goes through a card the user approves (agent.cjs); this file only does what it is told.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');
const { app, shell, safeStorage } = require('electron');
const { api } = require('./session.cjs');

const SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.send'];
const tokenFile = () => path.join(app.getPath('userData'), 'gmail.bin');

// The OAuth client (a "Desktop app" client in the HEQ-Run Google Cloud project) comes from HEQ Run's server,
// so it can be set or changed there (GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET) without a new app version.
let clientCache = null;
async function oauthClient() {
  if (clientCache) return clientCache;
  const res = await api('/api/agent/gmail-config');
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.clientId) throw new Error('ربط Gmail غير مفعّل بعد على الخادم.');
  clientCache = { id: data.clientId, secret: data.clientSecret || '' };
  return clientCache;
}

function readTokens() {
  try {
    const raw = fs.readFileSync(tokenFile());
    return JSON.parse(safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8'));
  } catch {
    return null;
  }
}
function writeTokens(t) {
  const json = JSON.stringify(t);
  fs.mkdirSync(path.dirname(tokenFile()), { recursive: true });
  fs.writeFileSync(tokenFile(), safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(json) : Buffer.from(json, 'utf8'));
}

function status() {
  const t = readTokens();
  return t?.refresh_token ? { connected: true, email: t.email || '' } : { connected: false };
}

async function disconnect() {
  const t = readTokens();
  if (t?.refresh_token) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(t.refresh_token)}`, { method: 'POST' }).catch(() => {});
  try {
    fs.rmSync(tokenFile(), { force: true });
  } catch {}
  return { connected: false };
}

// Google's sign-in in the user's own browser, back to a one-time local address on this computer (PKCE).
async function connect() {
  const client = await oauthClient();
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const state = crypto.randomBytes(16).toString('hex');
  const server = http.createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const redirect = `http://127.0.0.1:${server.address().port}`;
  const done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('انتهى وقت ربط Gmail. حاول مرة ثانية.')), 5 * 60 * 1000);
    server.on('request', (req, res) => {
      const u = new URL(req.url, redirect);
      // The browser also asks for /favicon.ico and the like: only the redirect itself counts.
      if (u.pathname !== '/' || (!u.searchParams.has('code') && !u.searchParams.has('error'))) {
        res.writeHead(404);
        res.end();
        return;
      }
      const ok = u.searchParams.get('state') === state && u.searchParams.get('code');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        `<html dir="rtl"><body style="font-family:Segoe UI,sans-serif;background:#0b0b0d;color:#fff;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h2>${ok ? 'تم ربط Gmail بـ HEQ Run' : 'لم يكتمل الربط'}</h2><p style="color:#aaa">${ok ? 'فيك تسكّر هالصفحة وترجع للتطبيق.' : 'ارجع للتطبيق وحاول مرة ثانية.'}</p></div></body></html>`
      );
      clearTimeout(timer);
      if (ok) resolve(u.searchParams.get('code'));
      else reject(new Error(u.searchParams.get('error') === 'access_denied' ? 'ما وافقت على الربط.' : 'لم يكتمل ربط Gmail.'));
    });
  });
  const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  auth.search = new URLSearchParams({
    client_id: client.id,
    redirect_uri: redirect,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString();
  await shell.openExternal(auth.toString());
  try {
    const code = await done;
    const tok = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: client.id, client_secret: client.secret, redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: verifier }),
    }).then((r) => r.json());
    if (!tok.refresh_token) throw new Error(tok.error_description || 'لم يصل إذن دائم من Google.');
    const email = tok.id_token ? JSON.parse(Buffer.from(tok.id_token.split('.')[1], 'base64url').toString('utf8')).email : '';
    writeTokens({ refresh_token: tok.refresh_token, access_token: tok.access_token, expires_at: Date.now() + (tok.expires_in - 60) * 1000, email });
    return status();
  } finally {
    server.close();
  }
}

async function accessToken() {
  const t = readTokens();
  if (!t?.refresh_token) {
    const e = new Error('Gmail غير مربوط. اطلب من المستخدم يربطه من الإعدادات (قسم Gmail).');
    e.detail = 'gmail_not_connected';
    throw e;
  }
  if (t.access_token && Date.now() < t.expires_at) return t.access_token;
  const client = await oauthClient();
  const tok = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ refresh_token: t.refresh_token, client_id: client.id, client_secret: client.secret, grant_type: 'refresh_token' }),
  }).then((r) => r.json());
  if (!tok.access_token) {
    if (tok.error === 'invalid_grant') await disconnect();
    throw new Error('انتهى ربط Gmail. اطلب من المستخدم يربطه من جديد من الإعدادات.');
  }
  writeTokens({ ...t, access_token: tok.access_token, expires_at: Date.now() + (tok.expires_in - 60) * 1000 });
  return tok.access_token;
}

async function gmail(route, options = {}) {
  const token = await accessToken();
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${route}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Gmail: ${data?.error?.message || res.status}`);
  return data;
}

const header = (msg, name) => (msg.payload?.headers || []).find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
const decode = (b64) => Buffer.from(String(b64 || '').replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
function bodyText(part) {
  if (!part) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) return decode(part.body.data);
  for (const p of part.parts || []) {
    const t = bodyText(p);
    if (t) return t;
  }
  if (part.mimeType === 'text/html' && part.body?.data) return decode(part.body.data).replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+\n/g, '\n').replace(/[ \t]{2,}/g, ' ');
  return '';
}

async function search(query, max = 10) {
  const list = await gmail(`messages?${new URLSearchParams({ q: String(query || 'in:inbox'), maxResults: String(Math.max(1, Math.min(25, Number(max) || 10))) })}`);
  const items = [];
  for (const m of list.messages || []) {
    const msg = await gmail(`messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`);
    items.push({ id: m.id, from: header(msg, 'From'), to: header(msg, 'To'), subject: header(msg, 'Subject'), date: header(msg, 'Date'), snippet: msg.snippet || '', unread: (msg.labelIds || []).includes('UNREAD') });
  }
  return { query: query || 'in:inbox', count: items.length, messages: items };
}

async function read(id) {
  const msg = await gmail(`messages/${encodeURIComponent(String(id))}?format=full`);
  const text = bodyText(msg.payload).trim();
  return {
    id: msg.id,
    thread_id: msg.threadId,
    from: header(msg, 'From'),
    to: header(msg, 'To'),
    cc: header(msg, 'Cc'),
    subject: header(msg, 'Subject'),
    date: header(msg, 'Date'),
    message_id: header(msg, 'Message-ID'),
    body: text.length > 20000 ? `${text.slice(0, 20000)}\n[…]` : text,
  };
}

const encodeHeader = (v) => (/^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${Buffer.from(v, 'utf8').toString('base64')}?=`);
const cleanAddr = (v) => String(v || '').replace(/[\r\n]/g, ' ').trim();

// Sends exactly what the user approved in the card.
async function send({ to, cc, subject, body, reply_to_id }) {
  if (!cleanAddr(to)) throw new Error('لا يوجد مستلم.');
  let threadId;
  const extra = [];
  if (reply_to_id) {
    const orig = await read(reply_to_id).catch(() => null);
    if (orig) {
      threadId = orig.thread_id;
      if (orig.message_id) extra.push(`In-Reply-To: ${orig.message_id}`, `References: ${orig.message_id}`);
    }
  }
  const raw = buildRaw({ to, cc, subject, body, extra });
  const sent = await gmail('messages/send', { method: 'POST', body: JSON.stringify(threadId ? { raw, threadId } : { raw }) });
  return { sent: true, id: sent.id, to: cleanAddr(to), subject: cleanAddr(subject) };
}

// The message as Gmail wants it: UTF-8 headers and body, base64url.
function buildRaw({ to, cc, subject, body, extra = [] }) {
  const lines = [
    `To: ${encodeHeader(cleanAddr(to))}`,
    ...(cleanAddr(cc) ? [`Cc: ${encodeHeader(cleanAddr(cc))}`] : []),
    `Subject: ${encodeHeader(cleanAddr(subject))}`,
    ...extra,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(String(body || ''), 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n'),
  ];
  return Buffer.from(lines.join('\r\n'), 'utf8').toString('base64url');
}

module.exports = { status, connect, disconnect, search, read, send, buildRaw };

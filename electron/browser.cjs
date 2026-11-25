// Built-in Local Browser Controller for HEQ Run Desktop.
// Uses Electron's bundled Chromium (0 MB extra download, 100% local on the user's PC)
// in an isolated session (`persist:heq-browser`), visible so the user can watch and take control anytime.

const { BrowserWindow } = require('electron');

let browserWin = null;
let consoleLogs = [];
let networkErrors = [];
let lastSnapshotUrl = '';
let stateListener = () => undefined;
// While Hajeen drives the browser, the page shows a banner and Hajeen's marker travels to what it touches.
let agentActive = false;

// Injected into the page (isolated from its styles by an id prefix). The marker is the Hajeen orb with a wrench.
const PRESENCE_SCRIPT = `(() => {
  if (document.getElementById('heq-agent-overlay')) return true;
  const root = document.createElement('div');
  root.id = 'heq-agent-overlay';
  root.innerHTML = \`
    <style>
      #heq-agent-overlay{position:fixed;inset:0;pointer-events:none;z-index:2147483646;font-family:system-ui,'Segoe UI',Tahoma,sans-serif}
      #heq-agent-banner{position:fixed;top:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;direction:rtl;
        padding:8px 16px 8px 12px;border-radius:999px;background:rgba(12,12,16,.92);color:#fff;font-size:13px;font-weight:600;
        border:1px solid rgba(255,255,255,.16);box-shadow:0 12px 40px rgba(0,0,0,.45);backdrop-filter:blur(12px)}
      #heq-agent-banner i{width:8px;height:8px;border-radius:50%;background:#34d399;box-shadow:0 0 0 0 rgba(52,211,153,.7);animation:heqPulse 1.4s infinite}
      #heq-agent-banner small{font-weight:400;opacity:.65}
      #heq-agent-marker{position:fixed;left:-80px;top:-80px;width:46px;height:46px;transition:left .45s cubic-bezier(.3,1.4,.5,1),top .45s cubic-bezier(.3,1.4,.5,1);filter:drop-shadow(0 8px 18px rgba(0,0,0,.45))}
      #heq-agent-marker .orb{width:46px;height:46px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#d4d4d8 55%,#71717a);display:grid;place-items:center;animation:heqBob 1.6s ease-in-out infinite}
      #heq-agent-marker .orb svg{width:24px;height:24px;transform:rotate(-20deg);animation:heqTurn 1s ease-in-out infinite}
      #heq-agent-label{position:absolute;top:50px;left:50%;transform:translateX(-50%);white-space:nowrap;direction:rtl;padding:3px 10px;border-radius:999px;background:#0c0c10;color:#fff;font-size:11.5px;border:1px solid rgba(255,255,255,.18)}
      #heq-agent-ring{position:fixed;border:2px solid #34d399;border-radius:10px;box-shadow:0 0 0 4px rgba(52,211,153,.18);transition:all .35s ease;opacity:0}
      @keyframes heqPulse{70%{box-shadow:0 0 0 8px rgba(52,211,153,0)}100%{box-shadow:0 0 0 0 rgba(52,211,153,0)}}
      @keyframes heqBob{50%{transform:translateY(-4px)}}
      @keyframes heqTurn{50%{transform:rotate(15deg)}}
    </style>
    <div id="heq-agent-banner"><i></i>هجين يعمل على المتصفح <small>· يمكنك إيقافه من التطبيق</small></div>
    <div id="heq-agent-ring"></div>
    <div id="heq-agent-marker"><div class="orb"><svg viewBox="0 0 24 24" fill="none" stroke="#18181b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg></div><span id="heq-agent-label">جاهز</span></div>\`;
  document.documentElement.appendChild(root);
  return true;
})()`;

async function showPresence(wc, rect = null, label = '') {
  if (!agentActive || !wc || wc.isDestroyed()) return;
  try {
    await wc.executeJavaScript(PRESENCE_SCRIPT);
    await wc.executeJavaScript(`((rect, label) => {
      const m = document.getElementById('heq-agent-marker'), r = document.getElementById('heq-agent-ring'), l = document.getElementById('heq-agent-label');
      if (!m) return;
      if (label) l.textContent = label;
      if (rect) {
        m.style.left = Math.max(8, Math.min(innerWidth - 54, rect.x + rect.w / 2 - 23)) + 'px';
        m.style.top = Math.max(56, Math.min(innerHeight - 80, rect.y + rect.h / 2 - 23)) + 'px';
        Object.assign(r.style, { left: rect.x - 4 + 'px', top: rect.y - 4 + 'px', width: rect.w + 8 + 'px', height: rect.h + 8 + 'px', opacity: 1 });
      } else {
        m.style.left = innerWidth - 80 + 'px';
        m.style.top = '64px';
        r.style.opacity = 0;
      }
    })(${JSON.stringify(rect)}, ${JSON.stringify(label)})`);
  } catch {}
}

async function hidePresence(wc) {
  if (!wc || wc.isDestroyed()) return;
  try {
    await wc.executeJavaScript(`document.getElementById('heq-agent-overlay')?.remove(); true`);
  } catch {}
}

// Where an element is on screen (after scrolling it into view), for the marker to travel to before acting.
async function rectOf(wc, raw) {
  try {
    return await wc.executeJavaScript(`((raw) => {
      const el = /^\\d+$/.test(raw) ? document.querySelector('[data-heq-id="' + raw + '"]') : document.querySelector(raw);
      if (!el) return null;
      el.scrollIntoView({ behavior: 'instant', block: 'center' });
      const b = el.getBoundingClientRect();
      return { x: b.left, y: b.top, w: b.width, h: b.height };
    })(${JSON.stringify(String(raw))})`);
  } catch {
    return null;
  }
}

function setAgentActive(on) {
  agentActive = Boolean(on);
  if (browserWin && !browserWin.isDestroyed()) {
    const wc = browserWin.webContents;
    if (agentActive) showPresence(wc, null, 'يعمل…');
    else hidePresence(wc);
  }
  emitState();
}

const PAYMENT_OR_SENSITIVE_RE =
  /(checkout\.stripe\.com|paypal\.com\/checkout|pay\.google\.com|apple\.com\/apple-pay|\/checkout\b|\/billing\/pay|\/payment\b)/i;

function setBrowserStateListener(fn) {
  stateListener = typeof fn === 'function' ? fn : () => undefined;
}

function emitState(extra = {}) {
  if (!browserWin || browserWin.isDestroyed()) {
    stateListener({ open: false, url: '', title: '', loading: false, consoleCount: 0, ...extra });
    return;
  }
  const wc = browserWin.webContents;
  stateListener({
    open: true,
    url: wc.getURL() || lastSnapshotUrl || '',
    title: wc.getTitle() || '',
    loading: wc.isLoading(),
    consoleCount: consoleLogs.length + networkErrors.length,
    agentActive,
    ...extra,
  });
}

function isAllowedUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function ensureWindow(showNow = true) {
  if (browserWin && !browserWin.isDestroyed()) {
    if (showNow && !browserWin.isVisible()) browserWin.showInactive();
    return browserWin;
  }
  consoleLogs = [];
  networkErrors = [];
  browserWin = new BrowserWindow({
    width: 1220,
    height: 800,
    title: 'متصفح هجين — HEQ Run',
    backgroundColor: '#0b0b14',
    show: Boolean(showNow),
    webPreferences: {
      partition: 'persist:heq-browser',
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  browserWin.removeMenu();

  const wc = browserWin.webContents;
  // Right-click works in Hajeen's browser too, with "inspect element" for looking at the page.
  require('./contextMenu.cjs').attachContextMenu(wc, { allowInspect: true });
  wc.on('console-message', (event, level, message, line, sourceId) => {
    // level 2 = warning, level 3 = error
    if (level >= 2) {
      consoleLogs.push({
        level: level >= 3 ? 'error' : 'warn',
        message: String(message || '').slice(0, 400),
        source: sourceId ? `${sourceId}:${line}` : '',
        at: Date.now(),
      });
      if (consoleLogs.length > 60) consoleLogs.shift();
      emitState();
    }
  });

  wc.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    if (errorCode === -3) return; // aborted navigation
    networkErrors.push({
      url: validatedURL || '',
      error: `${errorDescription} (${errorCode})`,
      at: Date.now(),
    });
    if (networkErrors.length > 40) networkErrors.shift();
    emitState();
  });

  wc.on('did-start-loading', () => emitState({ loading: true }));
  wc.on('did-stop-loading', () => emitState({ loading: false }));
  // A new page drops the injected banner: put it back while Hajeen is still working.
  wc.on('did-finish-load', () => {
    if (agentActive) showPresence(wc, null, 'يعمل…');
  });
  wc.on('did-navigate', () => emitState());
  wc.on('did-navigate-in-page', () => emitState());
  browserWin.on('closed', () => {
    browserWin = null;
    emitState({ open: false });
  });

  return browserWin;
}

async function capturePreview() {
  if (!browserWin || browserWin.isDestroyed()) return null;
  try {
    // Hajeen's banner and marker are for the user; the picture Hajeen reads is the page alone.
    const wc = browserWin.webContents;
    await wc.executeJavaScript(`(() => { const o = document.getElementById('heq-agent-overlay'); if (o) o.style.visibility = 'hidden'; return true; })()`).catch(() => undefined);
    const img = await wc.capturePage();
    await wc.executeJavaScript(`(() => { const o = document.getElementById('heq-agent-overlay'); if (o) o.style.visibility = ''; return true; })()`).catch(() => undefined);
    const resized = img.getSize().width > 1100 ? img.resize({ width: 1100 }) : img;
    const jpeg = resized.toJPEG(78);
    const dataBase64 = jpeg.toString('base64');
    return {
      mimeType: 'image/jpeg',
      dataBase64,
      dataUrl: `data:image/jpeg;base64,${dataBase64}`,
    };
  } catch {
    return null;
  }
}

async function detectSensitiveGate(wc) {
  const url = wc.getURL() || '';
  if (PAYMENT_OR_SENSITIVE_RE.test(url)) {
    return {
      blocked: true,
      kind: 'payment',
      message: 'توقف هجين تلقائياً عند صفحة دفع مالي لحماية حسابك. أكمل الخطوة بنفسك في نافذة المتصفح ثم أخبر هجين بالمتابعة.',
    };
  }
  try {
    const hasCaptcha = await wc.executeJavaScript(`(() => {
      const sel = 'iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="turnstile"], .g-recaptcha, .h-captcha, .cf-turnstile';
      return Boolean(document.querySelector(sel));
    })()`);
    if (hasCaptcha) {
      return {
        blocked: true,
        kind: 'captcha',
        message: 'توجد شاشة تحقق بشرية (CAPTCHA) على هذه الصفحة. أكملها بنفسك في نافذة المتصفح ثم اطلب من هجين المتابعة.',
      };
    }
  } catch {}
  return { blocked: false };
}

async function waitForSettle(ms = 600) {
  await new Promise((r) => setTimeout(r, ms));
}

async function browserOpen({ url }) {
  const cleanUrl = String(url || '').trim();
  if (!isAllowedUrl(cleanUrl)) {
    throw new Error('يُسمح فقط بفتح روابط http:// أو https:// صالحة.');
  }
  const win = ensureWindow(true);
  consoleLogs = [];
  networkErrors = [];
  lastSnapshotUrl = cleanUrl;
  emitState({ url: cleanUrl, loading: true });

  try {
    await win.loadURL(cleanUrl);
  } catch (err) {
    // Allow partial loads to still report console/network errors cleanly
    if (!/ERR_ABORTED/i.test(String(err?.message || ''))) {
      throw new Error(`تعذر فتح الرابط ${cleanUrl}: ${err?.message || 'خطأ في التحميل'}`);
    }
  }
  await waitForSettle(700);
  const wc = win.webContents;
  const gate = await detectSensitiveGate(wc);
  await showPresence(wc, null, 'فتح الصفحة');
  const shot = await capturePreview();
  emitState({ screenshot: shot?.dataUrl || '', loading: false });

  const result = {
    url: wc.getURL(),
    title: wc.getTitle(),
    consoleErrors: consoleLogs.filter((l) => l.level === 'error').length,
    ...(gate.blocked ? { requiresUserAction: true, gateKind: gate.kind, notice: gate.message } : {}),
  };
  if (shot?.dataBase64) {
    result.pictures = [{ inlineData: { mimeType: shot.mimeType, data: shot.dataBase64 } }];
  }
  return result;
}

async function browserSnapshot() {
  const win = ensureWindow(true);
  const wc = win.webContents;
  const gate = await detectSensitiveGate(wc);
  await showPresence(wc, null, 'يقرأ الصفحة');

  const dom = await wc.executeJavaScript(`(() => {
    const interactive = Array.from(document.querySelectorAll('a, button, input, textarea, select, [role="button"], [role="link"], [role="tab"]'))
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        return rect.width > 2 && rect.height > 2 && style.visibility !== 'hidden' && style.display !== 'none';
      })
      .slice(0, 60);
    interactive.forEach((el, idx) => el.setAttribute('data-heq-id', String(idx + 1)));
    const elements = interactive.map((el, idx) => ({
      id: idx + 1,
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute('type') || undefined,
      role: el.getAttribute('role') || undefined,
      text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('value') || '').trim().slice(0, 90),
      href: el.tagName === 'A' ? (el.getAttribute('href') || '').slice(0, 120) : undefined,
    }));
    const bodyText = (document.body?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 2800);
    return {
      url: location.href,
      title: document.title,
      scrollY: Math.round(window.scrollY),
      scrollHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,
      elements,
      textPreview: bodyText,
    };
  })()`);

  const shot = await capturePreview();
  emitState({ url: dom.url, title: dom.title, screenshot: shot?.dataUrl || '' });

  const result = {
    ...dom,
    consoleErrors: consoleLogs.filter((l) => l.level === 'error').length,
    ...(gate.blocked ? { requiresUserAction: true, gateKind: gate.kind, notice: gate.message } : {}),
  };
  if (shot?.dataBase64) {
    result.pictures = [{ inlineData: { mimeType: shot.mimeType, data: shot.dataBase64 } }];
  }
  return result;
}

async function browserClick({ target }) {
  const win = ensureWindow(true);
  const wc = win.webContents;
  const gate = await detectSensitiveGate(wc);
  if (gate.blocked) return { requiresUserAction: true, gateKind: gate.kind, notice: gate.message };

  const raw = String(target ?? '').trim();
  if (!raw) throw new Error('يرجى تحديد رقم العنصر أو محدد CSS للنقر عليه.');

  // The marker travels to the element first, so the user sees what Hajeen is about to press.
  const rect = await rectOf(wc, raw);
  if (rect) {
    await showPresence(wc, rect, 'ينقر هنا');
    await waitForSettle(480);
  }

  const clicked = await wc.executeJavaScript(`((raw) => {
    const el = /^\\d+$/.test(raw)
      ? document.querySelector('[data-heq-id="' + raw + '"]')
      : document.querySelector(raw);
    if (!el) return { ok: false };
    el.scrollIntoView({ behavior: 'instant', block: 'center' });
    el.click();
    return { ok: true, tag: el.tagName.toLowerCase(), text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 80) };
  })(${JSON.stringify(raw)})`);

  if (!clicked?.ok) {
    throw new Error(`تعذر العثور على العنصر "${raw}" في الصفحة. استخدم browser_snapshot لتحديث الأرقام.`);
  }
  await waitForSettle(650);
  const shot = await capturePreview();
  emitState({ url: wc.getURL(), title: wc.getTitle(), screenshot: shot?.dataUrl || '' });

  const result = { clicked, url: wc.getURL(), title: wc.getTitle() };
  if (shot?.dataBase64) {
    result.pictures = [{ inlineData: { mimeType: shot.mimeType, data: shot.dataBase64 } }];
  }
  return result;
}

async function browserType({ target, text = '', submit = false }) {
  const win = ensureWindow(true);
  const wc = win.webContents;
  const gate = await detectSensitiveGate(wc);
  if (gate.blocked) return { requiresUserAction: true, gateKind: gate.kind, notice: gate.message };

  const raw = String(target ?? '').trim();
  if (!raw) throw new Error('يرجى تحديد رقم الحقل أو محدد CSS للكتابة فيه.');

  const rect = await rectOf(wc, raw);
  if (rect) {
    await showPresence(wc, rect, 'يكتب هنا');
    await waitForSettle(480);
  }

  const typed = await wc.executeJavaScript(`((raw, val, doSubmit) => {
    const el = /^\\d+$/.test(raw)
      ? document.querySelector('[data-heq-id="' + raw + '"]')
      : document.querySelector(raw);
    if (!el) return { ok: false };
    el.scrollIntoView({ behavior: 'instant', block: 'center' });
    el.focus();
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, val);
    else if ('value' in el) el.value = val;
    else el.textContent = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if (doSubmit) {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
      if (el.form && typeof el.form.requestSubmit === 'function') el.form.requestSubmit();
    }
    return { ok: true, tag: el.tagName.toLowerCase() };
  })(${JSON.stringify(raw)}, ${JSON.stringify(String(text))}, ${JSON.stringify(Boolean(submit))})`);

  if (!typed?.ok) {
    throw new Error(`تعذر العثور على حقل الإدخال "${raw}" في الصفحة.`);
  }
  await waitForSettle(submit ? 750 : 350);
  const shot = await capturePreview();
  emitState({ url: wc.getURL(), title: wc.getTitle(), screenshot: shot?.dataUrl || '' });

  const result = { typed: true, submitted: Boolean(submit), url: wc.getURL(), title: wc.getTitle() };
  if (shot?.dataBase64) {
    result.pictures = [{ inlineData: { mimeType: shot.mimeType, data: shot.dataBase64 } }];
  }
  return result;
}

async function browserScroll({ direction = 'down', amount = 650 }) {
  const win = ensureWindow(true);
  const wc = win.webContents;
  const px = Math.min(Math.max(Number(amount) || 650, 100), 3000);
  const pos = await wc.executeJavaScript(`((dir, delta) => {
    if (dir === 'top') window.scrollTo(0, 0);
    else if (dir === 'bottom') window.scrollTo(0, document.documentElement.scrollHeight);
    else if (dir === 'up') window.scrollBy(0, -delta);
    else window.scrollBy(0, delta);
    return { scrollY: Math.round(window.scrollY), scrollHeight: document.documentElement.scrollHeight };
  })(${JSON.stringify(String(direction || 'down'))}, ${px})`);
  await waitForSettle(350);
  const shot = await capturePreview();
  emitState({ url: wc.getURL(), title: wc.getTitle(), screenshot: shot?.dataUrl || '' });
  const result = { ...pos, url: wc.getURL() };
  if (shot?.dataBase64) {
    result.pictures = [{ inlineData: { mimeType: shot.mimeType, data: shot.dataBase64 } }];
  }
  return result;
}

async function browserConsole() {
  const url = browserWin && !browserWin.isDestroyed() ? browserWin.webContents.getURL() : '';
  return {
    url,
    consoleCount: consoleLogs.length,
    networkErrorCount: networkErrors.length,
    consoleLogs: consoleLogs.slice(-25),
    networkErrors: networkErrors.slice(-20),
  };
}

// The user points at a part of the page ("change this"): hover outlines elements, a click picks one,
// Esc cancels. Returns a stable selector, the element's text and a short HTML excerpt for Hajeen.
async function browserPick() {
  const win = ensureWindow(true);
  win.show();
  win.focus();
  const wc = win.webContents;
  if (!wc.getURL() || wc.getURL() === 'about:blank') throw new Error('افتح صفحة في المتصفح أولاً ثم حدّد العنصر.');
  const picked = await wc.executeJavaScript(`new Promise((resolve) => {
    document.getElementById('heq-pick')?.remove();
    const box = document.createElement('div');
    box.id = 'heq-pick';
    box.innerHTML = '<div id="heq-pick-hl"></div><div id="heq-pick-tip">اضغط على الجزء اللي بدك تعدّله · Esc للإلغاء</div>';
    const css = document.createElement('style');
    css.textContent = '#heq-pick-hl{position:fixed;pointer-events:none;z-index:2147483647;border:2px solid #38bdf8;background:rgba(56,189,248,.12);border-radius:6px;transition:all .08s}#heq-pick-tip{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;padding:8px 16px;border-radius:999px;background:#0c0c10;color:#fff;font:600 13px system-ui,Tahoma,sans-serif;direction:rtl;pointer-events:none;box-shadow:0 10px 30px rgba(0,0,0,.4)}';
    box.appendChild(css);
    document.documentElement.appendChild(box);
    const hl = box.querySelector('#heq-pick-hl');
    let current = null;
    const pathOf = (el) => {
      if (el.id) return '#' + CSS.escape(el.id);
      const parts = [];
      while (el && el.nodeType === 1 && el !== document.body && parts.length < 6) {
        let part = el.tagName.toLowerCase();
        const cls = [...el.classList].filter((c) => !/^(hover|active|focus)/.test(c)).slice(0, 2);
        if (cls.length) part += '.' + cls.map((c) => CSS.escape(c)).join('.');
        const sib = el.parentElement ? [...el.parentElement.children].filter((c) => c.tagName === el.tagName) : [];
        if (sib.length > 1) part += ':nth-of-type(' + (sib.indexOf(el) + 1) + ')';
        parts.unshift(part);
        if (el.parentElement?.id) { parts.unshift('#' + CSS.escape(el.parentElement.id)); break; }
        el = el.parentElement;
      }
      return parts.join(' > ');
    };
    const move = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || box.contains(el)) return;
      current = el;
      const b = el.getBoundingClientRect();
      Object.assign(hl.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
    };
    const done = (value) => {
      removeEventListener('mousemove', move, true);
      removeEventListener('click', click, true);
      removeEventListener('keydown', key, true);
      box.remove();
      resolve(value);
    };
    const click = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!current) return;
      const el = current;
      done({
        selector: pathOf(el),
        tag: el.tagName.toLowerCase(),
        text: (el.innerText || el.getAttribute('alt') || el.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim().slice(0, 160),
        html: el.outerHTML.replace(/\\s+/g, ' ').slice(0, 600),
        url: location.href,
      });
    };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); done(null); } };
    addEventListener('mousemove', move, true);
    addEventListener('click', click, true);
    addEventListener('keydown', key, true);
    setTimeout(() => done(null), 120000);
  })`, true);
  return picked ? { ok: true, ...picked } : { ok: false, cancelled: true };
}

function showBrowserWindow() {
  const win = ensureWindow(true);
  win.show();
  win.focus();
  emitState();
  return { open: true };
}

function closeBrowserWindow() {
  if (browserWin && !browserWin.isDestroyed()) browserWin.close();
  browserWin = null;
  emitState({ open: false });
  return { open: false };
}

module.exports = {
  setBrowserStateListener,
  browserOpen,
  browserSnapshot,
  browserClick,
  browserType,
  browserScroll,
  browserConsole,
  showBrowserWindow,
  closeBrowserWindow,
  browserPick,
  setAgentActive,
};

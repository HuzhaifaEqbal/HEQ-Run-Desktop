// Built-in Local Browser Controller for HEQ Run Desktop.
// Uses Electron's bundled Chromium (0 MB extra download, 100% local on the user's PC)
// in an isolated session (`persist:heq-browser`), visible so the user can watch and take control anytime.

const { BrowserWindow } = require('electron');

let browserWin = null;
let consoleLogs = [];
let networkErrors = [];
let lastSnapshotUrl = '';
let stateListener = () => undefined;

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
    const img = await browserWin.webContents.capturePage();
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
};

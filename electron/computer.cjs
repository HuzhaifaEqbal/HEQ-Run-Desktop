// Computer control: Hajeen sees the screen and uses the mouse and keyboard like a person would, so he can work
// inside any app (Notepad, a chat app, a web page). Windows only for now.
// - Seeing: a screenshot of the main screen, scaled down, sent to the model with its size.
// - Acting: one long-lived PowerShell process sends real input through Windows (SendInput), so every action is
//   quick and any text, Arabic included, types correctly.
// - Coordinates are on a 0-1000 grid over the picture (0,0 top-left, 1000,1000 bottom-right): the scale Gemini is
//   trained to point with. Pixel coordinates of a resized picture made its clicks land in the wrong place.
// - After a click, the new picture carries a red ring where the click landed, so the model can see if it hit.
// It runs only after the user allows it (once for a task, or always), and a "stop" bar stays on screen meanwhile.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { desktopCapturer, nativeImage, screen } = require('electron');

const SHOT_WIDTH = 1280;

const HELPER = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class HeqInput {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint n, INPUT[] inputs, int size);
  [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public InputUnion u; }
  [StructLayout(LayoutKind.Explicit)] public struct InputUnion { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] public struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Sequential)] public struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  static void Send(INPUT[] a) { SendInput((uint)a.Length, a, Marshal.SizeOf(typeof(INPUT))); }
  static INPUT Mouse(uint flags, uint data) { var i = new INPUT(); i.type = 0; i.u.mi.dwFlags = flags; i.u.mi.mouseData = data; return i; }
  static INPUT Key(ushort vk, ushort scan, uint flags) { var i = new INPUT(); i.type = 1; i.u.ki.wVk = vk; i.u.ki.wScan = scan; i.u.ki.dwFlags = flags; return i; }
  public static void Click(int x, int y, string button, int count) {
    SetCursorPos(x, y); System.Threading.Thread.Sleep(40);
    uint down = button == "right" ? 0x0008u : button == "middle" ? 0x0020u : 0x0002u;
    uint up = button == "right" ? 0x0010u : button == "middle" ? 0x0040u : 0x0004u;
    for (int c = 0; c < count; c++) { Send(new[] { Mouse(down, 0), Mouse(up, 0) }); System.Threading.Thread.Sleep(60); }
  }
  public static void Move(int x, int y) { SetCursorPos(x, y); }
  public static void Scroll(int x, int y, int notches) { SetCursorPos(x, y); System.Threading.Thread.Sleep(30); Send(new[] { Mouse(0x0800, unchecked((uint)(notches * 120))) }); }
  public static void Drag(int x1, int y1, int x2, int y2) {
    SetCursorPos(x1, y1); System.Threading.Thread.Sleep(40); Send(new[] { Mouse(0x0002, 0) });
    for (int s = 1; s <= 12; s++) { SetCursorPos(x1 + (x2 - x1) * s / 12, y1 + (y2 - y1) * s / 12); System.Threading.Thread.Sleep(15); }
    Send(new[] { Mouse(0x0004, 0) });
  }
  public static void Type(string text) {
    foreach (char ch in text) {
      if (ch == '\r') continue;
      if (ch == '\n') { Send(new[] { Key(0x0D, 0, 0), Key(0x0D, 0, 2) }); }
      else { Send(new[] { Key(0, ch, 4), Key(0, ch, 4 | 2) }); }
      System.Threading.Thread.Sleep(6);
    }
  }
  public static void Keys(ushort[] vks, bool[] extended) {
    for (int k = 0; k < vks.Length; k++) Send(new[] { Key(vks[k], 0, extended[k] ? 1u : 0u) });
    System.Threading.Thread.Sleep(30);
    for (int k = vks.Length - 1; k >= 0; k--) Send(new[] { Key(vks[k], 0, (extended[k] ? 1u : 0u) | 2u) });
  }
}
"@
[void][HeqInput]::SetProcessDPIAware()
[Console]::Out.WriteLine('READY')
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($line -eq $null) { break }
  try {
    $c = $line | ConvertFrom-Json
    switch ($c.op) {
      'click'  { [HeqInput]::Click([int]$c.x, [int]$c.y, [string]$c.button, [int]$c.count) }
      'move'   { [HeqInput]::Move([int]$c.x, [int]$c.y) }
      'scroll' { [HeqInput]::Scroll([int]$c.x, [int]$c.y, [int]$c.notches) }
      'drag'   { [HeqInput]::Drag([int]$c.x, [int]$c.y, [int]$c.x2, [int]$c.y2) }
      'type'   { [HeqInput]::Type([string]$c.text) }
      'paste'  {
        $old = $null; try { $old = Get-Clipboard -Raw } catch {}
        Set-Clipboard -Value ([string]$c.text)
        Start-Sleep -Milliseconds 60
        [HeqInput]::Keys([uint16[]]@(0x11, 0x56), [bool[]]@($false, $false))
        Start-Sleep -Milliseconds 250
        if ($old -ne $null -and $old -ne '') { Set-Clipboard -Value $old }
      }
      'keys'   { [HeqInput]::Keys([uint16[]]$c.vks, [bool[]]$c.ext) }
    }
    [Console]::Out.WriteLine('OK')
  } catch { [Console]::Out.WriteLine('ERR ' + $_.Exception.Message) }
}
`;

let helper = null;
let ready = null;
let queue = Promise.resolve();
let lineWaiters = [];

function startHelper() {
  if (helper && !helper.killed) return ready;
  // The script runs from a file, so stdin carries only the commands (one JSON line each).
  const file = path.join(os.tmpdir(), 'heq-run-input-helper.ps1');
  fs.writeFileSync(file, `[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)\n[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)\n${HELPER}`, 'utf8');
  helper = spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  helper.stdin.setDefaultEncoding('utf8');
  let buf = '';
  helper.stdout.setEncoding('utf8');
  helper.stdout.on('data', (chunk) => {
    buf += chunk;
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      const w = lineWaiters.shift();
      if (w) w(line);
    }
  });
  helper.on('exit', () => {
    helper = null;
    ready = null;
    lineWaiters.splice(0).forEach((w) => w('ERR helper stopped'));
  });
  ready = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('تعذّر تشغيل أداة التحكم بالجهاز.')), 20000);
    lineWaiters.push((line) => {
      clearTimeout(t);
      line === 'READY' ? resolve() : reject(new Error(line));
    });
  });
  return ready;
}

function send(cmd) {
  const run = async () => {
    if (process.platform !== 'win32') throw new Error('التحكم بالجهاز متاح على ويندوز حالياً.');
    await startHelper();
    const reply = await new Promise((resolve) => {
      lineWaiters.push(resolve);
      helper.stdin.write(`${JSON.stringify(cmd)}\n`);
    });
    if (reply !== 'OK') throw new Error(String(reply).replace(/^ERR\s*/, '') || 'تعذّر تنفيذ الحركة.');
  };
  queue = queue.then(run, run);
  return queue;
}

function stopHelper() {
  try {
    helper?.stdin.end();
    helper?.kill();
  } catch {}
  helper = null;
}

// The main screen, in physical pixels, and how screenshot pixels map onto it.
function screenInfo() {
  const d = screen.getPrimaryDisplay();
  const physW = Math.round(d.size.width * d.scaleFactor);
  const physH = Math.round(d.size.height * d.scaleFactor);
  const w = Math.min(SHOT_WIDTH, physW);
  const h = Math.round((physH * w) / physW);
  return { d, physW, physH, w, h };
}

const GRID = 1000;

// A red ring (with a dark outline, visible on any background) drawn into the picture at a 0-1000 point.
function markPicture(image, gx, gy) {
  const { width, height } = image.getSize();
  const buf = image.toBitmap(); // BGRA on Windows
  const cx = (gx / GRID) * width;
  const cy = (gy / GRID) * height;
  const paint = (r0, r1, b, g, r) => {
    for (let y = Math.max(0, Math.floor(cy - r1)); y <= Math.min(height - 1, Math.ceil(cy + r1)); y++) {
      for (let x = Math.max(0, Math.floor(cx - r1)); x <= Math.min(width - 1, Math.ceil(cx + r1)); x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < r0 || d > r1) continue;
        const i = (y * width + x) * 4;
        buf[i] = b;
        buf[i + 1] = g;
        buf[i + 2] = r;
        buf[i + 3] = 255;
      }
    }
  };
  paint(9, 15, 0, 0, 0); // dark outline
  paint(10.5, 13.5, 40, 40, 255); // red ring
  paint(0, 2.2, 40, 40, 255); // red centre dot
  return nativeImage.createFromBitmap(buf, { width, height });
}

async function screenshot(mark = null) {
  const { w, h } = screenInfo();
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: w, height: h } });
  const primary = sources.find((s) => String(s.display_id) === String(screen.getPrimaryDisplay().id)) || sources[0];
  if (!primary) throw new Error('تعذّر التقاط الشاشة.');
  let image = primary.thumbnail;
  if (mark) {
    try {
      image = markPicture(image, mark.x, mark.y);
    } catch {
      // the picture without the ring is still useful
    }
  }
  const jpg = image.toJPEG(72);
  return { width: w, height: h, data: jpg.toString('base64'), mimeType: 'image/jpeg' };
}

// 0-1000 grid point -> physical screen pixel.
const toScreen = (x, y) => {
  const { physW, physH } = screenInfo();
  const gx = Number(x);
  const gy = Number(y);
  if (!Number.isFinite(gx) || !Number.isFinite(gy) || gx < 0 || gy < 0 || gx > GRID || gy > GRID)
    throw new Error(`النقطة (${x}, ${y}) خارج الشاشة: الإحداثيات من 0 إلى 1000 على المحورين.`);
  return { x: Math.round((gx / GRID) * (physW - 1)), y: Math.round((gy / GRID) * (physH - 1)) };
};

const VK = {
  ctrl: 0x11, control: 0x11, shift: 0x10, alt: 0x12, win: 0x5b, windows: 0x5b, cmd: 0x5b, meta: 0x5b,
  enter: 0x0d, return: 0x0d, tab: 0x09, esc: 0x1b, escape: 0x1b, backspace: 0x08, delete: 0x2e, del: 0x2e, insert: 0x2d,
  space: 0x20, up: 0x26, down: 0x28, left: 0x25, right: 0x27, home: 0x24, end: 0x23, pageup: 0x21, pagedown: 0x22,
  capslock: 0x14, printscreen: 0x2c,
};
const EXTENDED = new Set([0x26, 0x28, 0x25, 0x27, 0x24, 0x23, 0x21, 0x22, 0x2e, 0x2d]);
function parseKeys(combo) {
  const parts = String(combo || '').toLowerCase().split('+').map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new Error('حدّد المفاتيح، مثل ctrl+s أو enter.');
  const vks = parts.map((p) => {
    if (VK[p]) return VK[p];
    if (/^f([1-9]|1[0-2])$/.test(p)) return 0x6f + Number(p.slice(1));
    if (/^[a-z0-9]$/.test(p)) return p.toUpperCase().charCodeAt(0);
    throw new Error(`مفتاح غير معروف: ${p}`);
  });
  return { vks, ext: vks.map((v) => EXTENDED.has(v)) };
}

// After every action Hajeen looks again, so he sees what his action did.
const settle = (ms) => new Promise((r) => setTimeout(r, ms));
const GRID_NOTE = 'Coordinates are on a 0-1000 grid over this picture on both axes (0,0 = top-left, 1000,1000 = bottom-right), not pixels.';
async function after(action, ms = 450, mark = null) {
  await settle(ms);
  const shot = await screenshot(mark);
  return {
    done: action,
    check: mark
      ? 'The red ring in this picture is exactly where you clicked. If it is not on the target, click again with corrected coordinates. Only continue when the picture shows the click worked.'
      : 'Look at this picture: only continue when it shows the action worked.',
    note: GRID_NOTE,
    pictures: [{ data: shot.data, mimeType: shot.mimeType }],
  };
}

const CONTROL_TOOLS = new Set(['screen_look', 'computer_click', 'computer_type', 'computer_key', 'computer_scroll', 'computer_drag']);

async function runControl(name, args) {
  if (name === 'screen_look') {
    const shot = await screenshot();
    return { note: GRID_NOTE, pictures: [{ data: shot.data, mimeType: shot.mimeType }] };
  }
  if (name === 'computer_click') {
    const p = toScreen(args.x, args.y);
    const button = ['left', 'right', 'middle'].includes(args.button) ? args.button : 'left';
    await send({ op: 'click', x: p.x, y: p.y, button, count: args.double ? 2 : 1 });
    return after(`click ${button}${args.double ? ' x2' : ''} at ${args.x},${args.y} (0-1000 grid)`, 450, { x: Number(args.x), y: Number(args.y) });
  }
  if (name === 'computer_type') {
    const text = String(args.text ?? '');
    if (!text) throw new Error('لا يوجد نص للكتابة.');
    if (text.length > 5000) throw new Error('النص طويل جداً (الحد 5000 حرف).');
    // Short plain text is typed key by key; anything longer, multi-line or not plain Latin is pasted (and the
    // user's clipboard put back), because some apps drop characters when mixed scripts are typed quickly.
    const plain = /^[\x20-\x7e]{1,40}$/.test(text);
    await send({ op: plain ? 'type' : 'paste', text });
    return after(`typed ${text.length} characters`);
  }
  if (name === 'computer_key') {
    const { vks, ext } = parseKeys(args.keys);
    await send({ op: 'keys', vks, ext });
    return after(`pressed ${args.keys}`, 600);
  }
  if (name === 'computer_scroll') {
    const p = toScreen(args.x, args.y);
    const amount = Math.max(1, Math.min(20, Number(args.amount) || 3));
    await send({ op: 'scroll', x: p.x, y: p.y, notches: args.direction === 'up' ? amount : -amount });
    return after(`scrolled ${args.direction === 'up' ? 'up' : 'down'} ${amount}`);
  }
  if (name === 'computer_drag') {
    const a = toScreen(args.from_x, args.from_y);
    const b = toScreen(args.to_x, args.to_y);
    await send({ op: 'drag', x: a.x, y: a.y, x2: b.x, y2: b.y });
    return after('dragged');
  }
  throw new Error(`أداة غير معروفة: ${name}`);
}

module.exports = { CONTROL_TOOLS, runControl, screenshot, stopHelper, parseKeys, __test: send };

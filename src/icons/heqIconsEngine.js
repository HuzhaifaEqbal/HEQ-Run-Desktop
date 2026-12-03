/**
 * HEQ Run Animated Icon Engine (heqIconsEngine.js)
 * Pure Canvas 2D engine — zero external libraries, zero images, zero external fonts.
 * Deterministic, frame-driven, transparent background, seamless 120-frame loop at 30 fps.
 *
 * Contract:
 *   export { ICONS, drawIcon, drawProp, drawWordmark };
 *
 *   // ICONS: [{ id, nameAr, nameEn }] for every icon id.
 *   drawIcon(ctx, id, state, frame, theme)      // standalone icon (512x512 space)
 *   drawProp(ctx, id, state, frame, theme)      // prop held/used by Hajeen (face circle: 206, 236, r=150)
 *   drawWordmark(ctx, text, mode, frame, theme) // geometric letterforms ('HEQ Run' | 'HEQ')
 *
 * Space: 512x512 units. Scaled by ctx.canvas.width / 512 inside save()/restore().
 * Frame: 0-119 seamless loop (4 s @ 30 fps). Frame 0 is complete and calm (reduced motion).
 * State: 'running' | 'done' | 'failed' | 'idle'
 * Theme: 'dark' (on #0B0B0D) | 'light' (on #F4F0E9)
 */

const TAU = Math.PI * 2;
const SW = 26;
const SW_MED = 20;
const SW_THIN = 16;

// Studio Palette
const INK = '#0A0809';
const CREAM = '#EBE7DE';
const GOLD = '#E8B53A';
const DEEP_GOLD = '#8A6413';
const FAIL_DARK = '#C45343';
const FAIL_LIGHT = '#A63D2F';

const ICONS = [
  { id: 'think', nameAr: 'تفكير', nameEn: 'Think' },
  { id: 'read', nameAr: 'قراءة', nameEn: 'Read' },
  { id: 'write', nameAr: 'كتابة', nameEn: 'Write' },
  { id: 'edit', nameAr: 'تعديل', nameEn: 'Edit' },
  { id: 'delete', nameAr: 'حذف', nameEn: 'Delete' },
  { id: 'move', nameAr: 'نقل', nameEn: 'Move' },
  { id: 'files', nameAr: 'ملفات', nameEn: 'Files' },
  { id: 'search', nameAr: 'بحث', nameEn: 'Search' },
  { id: 'terminal', nameAr: 'طرفية', nameEn: 'Terminal' },
  { id: 'web', nameAr: 'ويب', nameEn: 'Web' },
  { id: 'browser', nameAr: 'متصفح', nameEn: 'Browser' },
  { id: 'browser-click', nameAr: 'نقر المتصفح', nameEn: 'Browser Click' },
  { id: 'screen', nameAr: 'شاشة', nameEn: 'Screen' },
  { id: 'mouse', nameAr: 'فأرة', nameEn: 'Mouse' },
  { id: 'keyboard', nameAr: 'لوحة مفاتيح', nameEn: 'Keyboard' },
  { id: 'open', nameAr: 'فتح', nameEn: 'Open' },
  { id: 'mail', nameAr: 'بريد', nameEn: 'Mail' },
  { id: 'preview', nameAr: 'معاينة', nameEn: 'Preview' },
  { id: 'build', nameAr: 'بناء', nameEn: 'Build' },
  { id: 'script', nameAr: 'سيناريو', nameEn: 'Script' },
  { id: 'plan', nameAr: 'تخطيط', nameEn: 'Plan' },
  { id: 'import', nameAr: 'استيراد', nameEn: 'Import' },
  { id: 'audio', nameAr: 'صوت', nameEn: 'Audio' },
  { id: 'video-inspect', nameAr: 'فحص فيديو', nameEn: 'Video Inspect' },
  { id: 'cut', nameAr: 'قص', nameEn: 'Cut' },
  { id: 'compose', nameAr: 'تركيب', nameEn: 'Compose' },
  { id: 'check', nameAr: 'تحقق', nameEn: 'Check' },
  { id: 'render', nameAr: 'تصيير', nameEn: 'Render' },
  { id: 'skill', nameAr: 'مهارة', nameEn: 'Skill' },
  { id: 'publish', nameAr: 'نشر', nameEn: 'Publish' },
  { id: 'result-done', nameAr: 'مكتمل', nameEn: 'Done' },
  { id: 'result-failed', nameAr: 'فشل', nameEn: 'Failed' },
  { id: 'result-running', nameAr: 'جارٍ التنفيذ', nameEn: 'Running' },
  { id: 'result-waiting', nameAr: 'انتظار', nameEn: 'Waiting' },
  { id: 'result-skipped', nameAr: 'متخطى', nameEn: 'Skipped' },
];

// ============================================================================
// Math & Easing (Strictly Deterministic)
// ============================================================================

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t) {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t) {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function pingPong(t) {
  const u = ((t % 1) + 1) % 1;
  return u < 0.5 ? easeInOutCubic(u * 2) : easeInOutCubic((1 - u) * 2);
}

function periodicBump(t, center, halfWidth) {
  const diff = (((t - center + 0.5) % 1) + 1) % 1 - 0.5;
  const d = Math.abs(diff);
  if (d >= halfWidth) return 0;
  return easeInOutCubic(1 - d / halfWidth);
}

function normalizeFrame(frame) {
  if (typeof frame !== 'number' || !Number.isFinite(frame)) return 0;
  return ((frame % 120) + 120) % 120;
}

function getTiming(state, frame) {
  const f = normalizeFrame(frame);
  const t = f / 120;
  const isRunning = state === 'running';
  const isDone = state === 'done';
  const isFailed = state === 'failed';
  const isIdle = !isRunning && !isDone && !isFailed;
  const doneRaw = isDone ? clamp(f / 30, 0, 1) : 0;
  const doneU = isDone ? easeOutCubic(doneRaw) : 0;
  const failRaw = isFailed ? clamp(f / 30, 0, 1) : 0;
  const failShake = isFailed
    ? Math.sin(failRaw * Math.PI * 5) * Math.pow(1 - failRaw, 1.8) * 11
    : 0;
  const failSlump = isFailed ? easeInOutCubic(failRaw) : 0;
  return {
    f,
    t,
    state: isRunning ? 'running' : isDone ? 'done' : isFailed ? 'failed' : 'idle',
    isRunning,
    isDone,
    isFailed,
    isIdle,
    doneRaw,
    doneU,
    failRaw,
    failShake,
    failSlump,
  };
}

function getPalette(theme, state) {
  const isLight = theme === 'light';
  const main = isLight ? INK : CREAM;
  const fail = isLight ? FAIL_LIGHT : FAIL_DARK;
  const accent = state === 'failed' ? fail : GOLD;
  return {
    isLight,
    main,
    mainSoft: isLight ? 'rgba(10, 8, 9, 0.34)' : 'rgba(235, 231, 222, 0.36)',
    fill: isLight ? 'rgba(10, 8, 9, 0.06)' : 'rgba(235, 231, 222, 0.08)',
    fillStrong: isLight ? 'rgba(10, 8, 9, 0.12)' : 'rgba(235, 231, 222, 0.16)',
    highlight: isLight ? 'rgba(255, 255, 255, 0.58)' : 'rgba(235, 231, 222, 0.22)',
    gold: GOLD,
    goldDeep: DEEP_GOLD,
    goldFill: isLight ? 'rgba(232, 181, 58, 0.24)' : 'rgba(232, 181, 58, 0.18)',
    fail,
    failFill: isLight ? 'rgba(166, 61, 47, 0.12)' : 'rgba(196, 83, 67, 0.16)',
    accent,
    accentFill: state === 'failed'
      ? (isLight ? 'rgba(166, 61, 47, 0.14)' : 'rgba(196, 83, 67, 0.18)')
      : (isLight ? 'rgba(232, 181, 58, 0.24)' : 'rgba(232, 181, 58, 0.18)'),
  };
}

// ============================================================================
// Canvas Primitives
// ============================================================================

function setupStroke(ctx, color, width = SW) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function rrectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function dot(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
}

function softHighlightBar(ctx, x, y, w, h, p) {
  ctx.fillStyle = p.highlight;
  rrectPath(ctx, x, y, w, h, h * 0.5);
  ctx.fill();
}

function strokePolylineProgress(ctx, pts, progress) {
  const prog = clamp(progress, 0, 1);
  if (prog <= 0 || pts.length < 2) return;
  let total = 0;
  const segLens = [];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    const len = Math.hypot(dx, dy);
    segLens.push(len);
    total += len;
  }
  let remain = total * prog;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (remain >= len) {
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
      remain -= len;
    } else if (remain > 0) {
      const k = remain / len;
      ctx.lineTo(
        lerp(pts[i][0], pts[i + 1][0], k),
        lerp(pts[i][1], pts[i + 1][1], k)
      );
      break;
    }
  }
  ctx.stroke();
}

function drawFourPointStar(ctx, cx, cy, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function applyStateTransform(ctx, tm, opts) {
  const noTilt = opts && opts.noTilt;
  const cx = 256;
  const cy = 256;
  if (tm.isDone) {
    const wave = Math.sin(tm.doneRaw * Math.PI);
    const sc = 1 + 0.035 * wave;
    const dy = -5 * wave;
    ctx.translate(cx, cy + dy);
    ctx.scale(sc, sc);
    ctx.translate(-cx, -cy);
  } else if (tm.isFailed) {
    const dy = 6 * tm.failSlump;
    const rot = noTilt ? 0 : -0.055 * tm.failSlump;
    ctx.translate(cx + tm.failShake, cy + dy);
    ctx.rotate(rot);
    ctx.translate(-cx, -cy);
  }
}

// ============================================================================
// 35 Standalone Icon Drawers (512x512, safe box 64..448)
// ============================================================================

function drawIconThink(ctx, p, tm) {
  const t = tm.t;
  // Main bubble
  rrectPath(ctx, 84, 108, 344, 224, 112);
  ctx.fillStyle = p.fill;
  ctx.fill();
  softHighlightBar(ctx, 144, 134, 120, 14, p);
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 84, 108, 344, 224, 112);
  ctx.stroke();

  // Thought trail dots
  const trailPulse = tm.isRunning ? Math.sin(t * TAU) * 3 : 0;
  setupStroke(ctx, p.main, 22);
  ctx.fillStyle = p.fill;
  ctx.beginPath();
  ctx.arc(146, 384 + trailPulse * 0.5, 22, 0, TAU);
  ctx.fill();
  ctx.stroke();
  dot(ctx, 104, 424 + trailPulse, 13, p.main);

  // Three rising dots
  const xs = [184, 256, 328];
  const centers = [0.22, 0.46, 0.70];
  for (let i = 0; i < 3; i++) {
    const bump = tm.isRunning ? periodicBump(t, centers[i], 0.22) : 0;
    const doneLift = tm.isDone && i === 1 ? -6 * tm.doneU : 0;
    const dy = -26 * bump + doneLift;
    const r = 20 + 3.5 * bump;
    const isGold = tm.isRunning
      ? bump > 0.35
      : tm.isDone
      ? i === 1
      : i === 1;
    dot(ctx, xs[i], 220 + dy, r, isGold ? p.accent : p.main);
  }
}

function drawIconRead(ctx, p, tm) {
  const t = tm.t;
  const pageLift = tm.isRunning ? periodicBump(t, 0.72, 0.24) : 0;

  // Book fill
  ctx.beginPath();
  ctx.moveTo(256, 152);
  ctx.quadraticCurveTo(176, 128, 86, 148);
  ctx.lineTo(86, 366);
  ctx.quadraticCurveTo(176, 346, 256, 376);
  ctx.quadraticCurveTo(336, 346, 426, 366 - pageLift * 14);
  ctx.lineTo(426 - pageLift * 12, 148 - pageLift * 24);
  ctx.quadraticCurveTo(336, 128 - pageLift * 8, 256, 152);
  ctx.closePath();
  ctx.fillStyle = p.fill;
  ctx.fill();

  // Single soft highlight on left page
  softHighlightBar(ctx, 114, 168, 88, 12, p);

  // Book outer & spine strokes
  setupStroke(ctx, p.main, SW);
  ctx.beginPath();
  // Left page
  ctx.moveTo(256, 152);
  ctx.quadraticCurveTo(176, 128, 86, 148);
  ctx.lineTo(86, 366);
  ctx.quadraticCurveTo(176, 346, 256, 376);
  // Right page (edge lifts softly)
  ctx.quadraticCurveTo(336, 346, 426, 366 - pageLift * 14);
  ctx.lineTo(426 - pageLift * 12, 148 - pageLift * 24);
  ctx.quadraticCurveTo(336, 128 - pageLift * 8, 256, 152);
  ctx.stroke();

  // Center spine
  line(ctx, 256, 154, 256, 374);

  // Reading lines (3 left, 3 right), highlight one by one
  const activeIdx = tm.isRunning
    ? Math.floor(((t * 6) % 6))
    : tm.isDone
    ? 5
    : 0;
  const ys = [208, 258, 308];
  for (let i = 0; i < 3; i++) {
    // Left lines
    const hlL = tm.isRunning ? activeIdx === i : tm.isDone || i === 0;
    setupStroke(ctx, hlL ? p.accent : p.mainSoft, 18);
    line(ctx, 126, ys[i], 212, ys[i] + 4);

    // Right lines (shift slightly with page lift)
    const hlR = tm.isRunning ? activeIdx === i + 3 : tm.isDone;
    setupStroke(ctx, hlR ? p.accent : p.mainSoft, 18);
    const rxOff = -pageLift * (8 + i * 2);
    const ryOff = -pageLift * (14 - i * 2);
    line(ctx, 300, ys[i] + 4 + ryOff * 0.4, 384 + rxOff, ys[i] + ryOff);
  }
}

function drawIconWrite(ctx, p, tm) {
  const t = tm.t;
  // Sheet
  rrectPath(ctx, 90, 94, 248, 324, 30);
  ctx.fillStyle = p.fill;
  ctx.fill();
  softHighlightBar(ctx, 120, 120, 110, 12, p);
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 90, 94, 248, 324, 30);
  ctx.stroke();

  // Existing calm lines
  setupStroke(ctx, p.mainSoft, 18);
  line(ctx, 140, 174, 286, 174);
  line(ctx, 140, 232, 254, 232);

  // Growing gold written line
  let writeProg = 0.55;
  let penLift = 0;
  let wobble = 0;
  if (tm.isRunning) {
    if (t < 0.65) {
      writeProg = lerp(0.12, 1.0, easeInOutCubic(t / 0.65));
      wobble = Math.sin(t * TAU * 6) * 3.5;
    } else if (t < 0.82) {
      writeProg = 1.0;
      penLift = easeInOutCubic((t - 0.65) / 0.17) * 18;
    } else {
      const back = easeInOutCubic((t - 0.82) / 0.18);
      writeProg = lerp(1.0, 0.12, back);
      penLift = lerp(18, 0, back);
    }
  } else if (tm.isDone) {
    writeProg = lerp(0.55, 1.0, tm.doneU);
    penLift = 12 * tm.doneU;
  }

  const lineX0 = 140;
  const lineX1 = 290;
  const tipX = lerp(lineX0, lineX1, writeProg);
  const tipY = 298;

  setupStroke(ctx, p.accent, 20);
  line(ctx, lineX0, tipY, tipX, tipY);

  // Diagonal studio pen poised at (tipX, tipY)
  ctx.save();
  ctx.translate(tipX, tipY - penLift + wobble * 0.4);
  ctx.rotate(-0.78 + wobble * 0.012);
  // Gold conical tip
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(34, -18);
  ctx.lineTo(34, 18);
  ctx.closePath();
  ctx.fill();
  // Pen body
  rrectPath(ctx, 32, -22, 142, 44, 16);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  setupStroke(ctx, p.main, 22);
  rrectPath(ctx, 32, -22, 142, 44, 16);
  ctx.stroke();
  // Collar accent
  setupStroke(ctx, p.accent, 18);
  line(ctx, 36, -18, 36, 18);
  ctx.restore();
}

function drawIconEdit(ctx, p, tm) {
  const t = tm.t;
  // Document card
  rrectPath(ctx, 84, 96, 280, 320, 30);
  ctx.fillStyle = p.fill;
  ctx.fill();
  softHighlightBar(ctx, 114, 122, 108, 12, p);
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 84, 96, 280, 320, 30);
  ctx.stroke();

  // Minus diff row (top)
  setupStroke(ctx, p.mainSoft, 20);
  line(ctx, 126, 194, 162, 194);
  line(ctx, 194, 194, 314, 194);

  // Plus diff row (bottom) — rewrites & + glows gold
  const cycle = tm.isRunning ? pingPong(t) : tm.isDone ? 1 : 0.72;
  const plusPulse = tm.isRunning ? 0.5 + 0.5 * Math.sin(t * TAU) : 1;
  const plusColor = p.accent;

  // Soft gold badge behind +
  ctx.fillStyle = p.accentFill;
  ctx.beginPath();
  ctx.arc(144, 294, 32 + (tm.isRunning ? plusPulse * 5 : 0), 0, TAU);
  ctx.fill();

  // Plus symbol
  setupStroke(ctx, plusColor, 20);
  line(ctx, 126, 294, 162, 294);
  line(ctx, 144, 276, 144, 312);

  // Rewritten line
  const endX = lerp(218, 318, cycle);
  setupStroke(ctx, p.accent, 20);
  line(ctx, 194, 294, endX, 294);

  // Compact pen nib hovering at end of rewritten line
  ctx.save();
  ctx.translate(endX + 10, 286 - (tm.isRunning ? (1 - cycle) * 8 : 0));
  ctx.rotate(-0.82);
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(28, -14);
  ctx.lineTo(28, 14);
  ctx.closePath();
  ctx.fill();
  rrectPath(ctx, 26, -18, 112, 36, 14);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  setupStroke(ctx, p.main, 22);
  rrectPath(ctx, 26, -18, 112, 36, 14);
  ctx.stroke();
  ctx.restore();
}

function drawIconDelete(ctx, p, tm) {
  const t = tm.t;
  const lidOpen = tm.isRunning ? periodicBump(t, 0.45, 0.36) : 0;
  const sheetDrop = tm.isRunning ? periodicBump(t, 0.50, 0.28) : 0;

  // Small sheet slipping into bin when lid opens
  if (sheetDrop > 0.02 || tm.isIdle) {
    const sy = tm.isRunning ? lerp(116, 196, sheetDrop) : 138;
    const alpha = tm.isRunning ? clamp(1 - sheetDrop * 0.6, 0.35, 1) : 0.85;
    ctx.save();
    ctx.globalAlpha = alpha;
    rrectPath(ctx, 210, sy, 92, 80, 14);
    ctx.fillStyle = p.accentFill;
    ctx.fill();
    setupStroke(ctx, p.accent, 20);
    rrectPath(ctx, 210, sy, 92, 80, 14);
    ctx.stroke();
    ctx.restore();
  }

  // Bin body (tapered trapezoid)
  ctx.beginPath();
  ctx.moveTo(140, 204);
  ctx.lineTo(372, 204);
  ctx.lineTo(348, 412);
  ctx.quadraticCurveTo(346, 428, 326, 428);
  ctx.lineTo(186, 428);
  ctx.quadraticCurveTo(166, 428, 164, 412);
  ctx.closePath();
  ctx.fillStyle = p.fill;
  ctx.fill();
  setupStroke(ctx, p.main, SW);
  ctx.stroke();

  // Inner rib lines
  setupStroke(ctx, p.mainSoft, 20);
  line(ctx, 218, 256, 224, 376);
  line(ctx, 294, 256, 288, 376);

  // Hinged lid pivoting smoothly from right corner
  ctx.save();
  ctx.translate(384, 174);
  ctx.rotate(lidOpen * 0.46);
  ctx.translate(-384, -174);
  setupStroke(ctx, p.main, SW);
  line(ctx, 118, 174, 394, 174);
  // Lid handle (gold accent)
  setupStroke(ctx, tm.isDone ? p.accent : p.main, SW);
  ctx.beginPath();
  ctx.moveTo(212, 174);
  ctx.lineTo(212, 134);
  ctx.quadraticCurveTo(212, 116, 232, 116);
  ctx.lineTo(280, 116);
  ctx.quadraticCurveTo(300, 116, 300, 134);
  ctx.lineTo(300, 174);
  ctx.stroke();
  ctx.restore();
}

function drawIconMove(ctx, p, tm) {
  const t = tm.t;
  const shift = tm.isRunning ? pingPong(t) : tm.isDone ? 1 : 0;

  // Source sheet (lower-left)
  const sx = 86 + shift * 14;
  const sy = 190 - shift * 10;
  rrectPath(ctx, sx, sy, 184, 224, 26);
  ctx.fillStyle = p.fill;
  ctx.fill();
  softHighlightBar(ctx, sx + 26, sy + 24, 78, 12, p);
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, sx, sy, 184, 224, 26);
  ctx.stroke();
  setupStroke(ctx, p.mainSoft, 18);
  line(ctx, sx + 42, sy + 94, sx + 142, sy + 94);
  line(ctx, sx + 42, sy + 146, sx + 122, sy + 146);

  // Curved transfer arrow arcing upper-right
  const ax = shift * 16;
  const ay = -shift * 8;
  setupStroke(ctx, p.main, SW);
  ctx.beginPath();
  ctx.moveTo(234, 152);
  ctx.quadraticCurveTo(324, 92, 408 + ax, 178 + ay);
  ctx.stroke();

  // Arrowhead in gold
  const hx = 408 + ax;
  const hy = 178 + ay;
  setupStroke(ctx, p.accent, SW);
  ctx.beginPath();
  ctx.moveTo(hx - 54, hy - 6);
  ctx.lineTo(hx, hy);
  ctx.lineTo(hx - 6, hy - 54);
  ctx.stroke();

  // Traveling gold bead along the quadratic curve
  const u = tm.isRunning ? easeInOutCubic(t) : tm.isDone ? 1 : 0.5;
  const p0x = 234, p0y = 152;
  const p1x = 324, p1y = 92;
  const p2x = hx, p2y = hy;
  const inv = 1 - u;
  const bx = inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x;
  const by = inv * inv * p0y + 2 * inv * u * p1y + u * u * p2y;
  dot(ctx, bx, by, 19, p.accent);
}

function drawIconFiles(ctx, p, tm) {
  const t = tm.t;
  const slide = tm.isRunning ? pingPong(t) : tm.isDone ? 0.25 * tm.doneU : 0;

  // Back folder silhouette
  setupStroke(ctx, p.mainSoft, SW);
  ctx.beginPath();
  ctx.moveTo(116, 158);
  ctx.lineTo(116, 128);
  ctx.quadraticCurveTo(116, 108, 138, 108);
  ctx.lineTo(222, 108);
  ctx.lineTo(250, 140);
  ctx.lineTo(384, 140);
  ctx.quadraticCurveTo(408, 140, 408, 164);
  ctx.lineTo(408, 332);
  ctx.stroke();

  // Gold peeking document edge between folders
  ctx.save();
  ctx.translate(slide * 10, -slide * 10);
  rrectPath(ctx, 138, 166, 232, 60, 16);
  ctx.fillStyle = p.accentFill;
  ctx.fill();
  setupStroke(ctx, p.accent, 20);
  line(ctx, 166, 186, 336, 186);
  ctx.restore();

  // Front folder sliding out gently
  const dx = slide * 24;
  const dy = slide * 16;
  ctx.save();
  ctx.translate(dx, dy);
  ctx.beginPath();
  ctx.moveTo(86, 194);
  ctx.lineTo(86, 164);
  ctx.quadraticCurveTo(86, 144, 108, 144);
  ctx.lineTo(196, 144);
  ctx.lineTo(226, 178);
  ctx.lineTo(362, 178);
  ctx.quadraticCurveTo(386, 178, 386, 202);
  ctx.lineTo(386, 372);
  ctx.quadraticCurveTo(386, 396, 362, 396);
  ctx.lineTo(110, 396);
  ctx.quadraticCurveTo(86, 396, 86, 372);
  ctx.closePath();
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  softHighlightBar(ctx, 118, 208, 116, 12, p);
  setupStroke(ctx, p.main, SW);
  ctx.stroke();
  ctx.restore();
}

function drawIconSearch(ctx, p, tm) {
  const t = tm.t;
  const sweep = tm.isRunning ? Math.sin(t * TAU) : 0;
  const mx = 264 + sweep * 56;
  const my = 228 + Math.cos(t * TAU * 2) * (tm.isRunning ? 10 : 0);

  // Background text lines
  const ys = [166, 236, 306];
  for (let i = 0; i < 3; i++) {
    setupStroke(ctx, i === 1 ? p.accent : p.mainSoft, 20);
    line(ctx, 90, ys[i], i === 2 ? 256 : 332, ys[i]);
  }

  // Magnifier lens
  ctx.save();
  ctx.translate(mx, my);
  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, TAU);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  setupStroke(ctx, p.main, SW);
  ctx.stroke();

  // Gold glint arc inside lens
  setupStroke(ctx, p.accent, 20);
  ctx.beginPath();
  ctx.arc(0, 0, 56, -Math.PI * 0.78, -Math.PI * 0.34);
  ctx.stroke();

  // Handle
  setupStroke(ctx, p.main, SW + 4);
  line(ctx, 68, 68, 134, 134);
  ctx.restore();
}

function drawIconTerminal(ctx, p, tm) {
  const t = tm.t;
  // Window frame
  rrectPath(ctx, 78, 108, 356, 296, 34);
  ctx.fillStyle = p.fill;
  ctx.fill();
  softHighlightBar(ctx, 108, 126, 118, 10, p);
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 78, 108, 356, 296, 34);
  ctx.stroke();

  // Header divider & 2 window dots
  setupStroke(ctx, p.mainSoft, 18);
  line(ctx, 84, 182, 428, 182);
  dot(ctx, 128, 146, 11, p.main);
  dot(ctx, 168, 146, 11, p.accent);

  // Prompt chevron >
  setupStroke(ctx, tm.isDone ? p.accent : p.main, SW);
  ctx.beginPath();
  ctx.moveTo(132, 236);
  ctx.lineTo(182, 276);
  ctx.lineTo(132, 316);
  ctx.stroke();

  // Typed line segment + blinking gold cursor _
  let typed = 0.65;
  let blink = 1;
  if (tm.isRunning) {
    const step = Math.floor(t * 5) / 4;
    typed = t < 0.85 ? clamp(step, 0.15, 1) : lerp(1, 0.15, (t - 0.85) / 0.15);
    blink = Math.sin(t * TAU * 4) >= -0.15 ? 1 : 0.15;
  } else if (tm.isDone) {
    typed = 1;
    blink = 1;
  }

  const lineStart = 224;
  const lineEnd = lerp(244, 336, typed);
  setupStroke(ctx, p.main, 22);
  line(ctx, lineStart, 276, lineEnd, 276);

  // Underscore cursor in gold
  ctx.save();
  ctx.globalAlpha = blink;
  setupStroke(ctx, p.accent, 24);
  line(ctx, lineEnd + 22, 316, lineEnd + 58, 316);
  ctx.restore();
}

function drawIconWeb(ctx, p, tm) {
  const t = tm.t;
  const cx = 256;
  const cy = 256;
  const R = 164;

  // Globe base fill
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fillStyle = p.fill;
  ctx.fill();

  // Clip interior for clean meridians & latitudes
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.clip();

  // Rotating meridians (3 evenly spaced -> seamless 120-frame loop)
  const rot = tm.isRunning ? t * Math.PI : 0;
  for (let i = 0; i < 3; i++) {
    const phase = rot + (i * Math.PI) / 3;
    const rx = Math.cos(phase) * R;
    const isGold = i === 0;
    setupStroke(ctx, isGold ? p.accent : p.mainSoft, isGold ? 20 : 18);
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(4, Math.abs(rx)), R, 0, 0, TAU);
    ctx.stroke();
  }

  // Equator & latitude arcs
  setupStroke(ctx, p.main, 20);
  line(ctx, cx - R, cy, cx + R, cy);
  setupStroke(ctx, p.mainSoft, 18);
  ctx.beginPath();
  ctx.ellipse(cx, cy - 86, R * 0.92, 26, 0, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy + 86, R * 0.92, 26, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // Outer globe ring
  setupStroke(ctx, p.main, SW);
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.stroke();

  // Single subtle highlight arc
  setupStroke(ctx, p.highlight, 14);
  ctx.beginPath();
  ctx.arc(cx, cy, R - 26, -Math.PI * 0.78, -Math.PI * 0.45);
  ctx.stroke();
}

function drawIconBrowser(ctx, p, tm) {
  const t = tm.t;
  // Outer browser window
  rrectPath(ctx, 78, 96, 356, 320, 32);
  ctx.fillStyle = p.fill;
  ctx.fill();
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 78, 96, 356, 320, 32);
  ctx.stroke();

  // Top bar
  setupStroke(ctx, p.main, 20);
  line(ctx, 84, 174, 428, 174);
  dot(ctx, 126, 136, 11, p.main);
  dot(ctx, 162, 136, 11, p.mainSoft);
  // Gold URL pill
  setupStroke(ctx, p.accent, 18);
  line(ctx, 210, 136, 382, 136);

  // Clipped scrolling page viewport
  ctx.save();
  rrectPath(ctx, 96, 190, 320, 208, 16);
  ctx.clip();

  const tileH = 180;
  const scroll = tm.isRunning ? t * tileH : 0;
  for (let rep = -1; rep <= 2; rep++) {
    const baseY = 212 + rep * tileH - scroll;
    // Card block
    rrectPath(ctx, 122, baseY, 152, 62, 14);
    ctx.fillStyle = p.accentFill;
    ctx.fill();
    setupStroke(ctx, p.accent, 16);
    rrectPath(ctx, 122, baseY, 152, 62, 14);
    ctx.stroke();

    // Text lines
    setupStroke(ctx, p.mainSoft, 18);
    line(ctx, 122, baseY + 104, 346, baseY + 104);
    line(ctx, 122, baseY + 144, 286, baseY + 144);
  }

  // Subtle gold scrollbar thumb
  const thumbY = 210 + (tm.isRunning ? pingPong(t) * 110 : 12);
  setupStroke(ctx, p.accent, 12);
  line(ctx, 392, thumbY, 392, thumbY + 54);
  ctx.restore();
}

function drawIconBrowserClick(ctx, p, tm) {
  const t = tm.t;
  const press = tm.isRunning
    ? Math.max(periodicBump(t, 0.30, 0.16), periodicBump(t, 0.75, 0.16))
    : tm.isDone
    ? 0.25 * (1 - tm.doneU)
    : 0;
  const ripple = tm.isRunning
    ? (t >= 0.30 && t < 0.56 ? (t - 0.30) / 0.26 : t >= 0.75 && t < 1.0 ? (t - 0.75) / 0.25 : 0)
    : 0;

  // UI Button pill
  const btnY = 148 + press * 12;
  rrectPath(ctx, 84, btnY, 294, 134, 42);
  ctx.fillStyle = press > 0.25 || tm.isDone ? p.accentFill : p.fill;
  ctx.fill();
  softHighlightBar(ctx, 118, btnY + 20, 124, 12, p);
  setupStroke(ctx, press > 0.35 || tm.isDone ? p.accent : p.main, SW);
  rrectPath(ctx, 84, btnY, 294, 134, 42);
  ctx.stroke();

  // Inner label bar
  setupStroke(ctx, p.mainSoft, 20);
  line(ctx, 142, btnY + 67, 272, btnY + 67);

  // Click ripple arc
  if (ripple > 0.02 && ripple < 0.98) {
    ctx.save();
    ctx.globalAlpha = 1 - ripple;
    setupStroke(ctx, p.accent, 16);
    ctx.beginPath();
    ctx.arc(312, 250, 26 + ripple * 54, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
    ctx.restore();
  }

  // Geometric pointer cursor
  ctx.save();
  ctx.translate(306, 244 + press * 10);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(126, 62);
  ctx.lineTo(68, 82);
  ctx.lineTo(48, 140);
  ctx.closePath();
  ctx.fillStyle = p.accent;
  ctx.fill();
  setupStroke(ctx, p.main, 22);
  ctx.stroke();
  ctx.restore();
}

function drawIconScreen(ctx, p, tm) {
  const t = tm.t;
  // Monitor frame
  rrectPath(ctx, 78, 96, 356, 248, 30);
  ctx.fillStyle = p.fill;
  ctx.fill();
  softHighlightBar(ctx, 110, 118, 126, 12, p);
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 78, 96, 356, 248, 30);
  ctx.stroke();

  // Stand neck & base
  line(ctx, 256, 344, 256, 408);
  line(ctx, 174, 412, 338, 412);

  // Eye inside monitor: looks around & blinks
  const lookX = tm.isRunning ? Math.sin(t * TAU) * 26 : 0;
  const lookY = tm.isRunning ? Math.sin(t * TAU * 2) * 6 : 0;
  const blink = tm.isRunning ? periodicBump(t, 0.72, 0.08) : 0;
  const openH = lerp(52, 4, blink);

  // Eye contour
  setupStroke(ctx, p.main, 22);
  ctx.beginPath();
  ctx.moveTo(154, 220);
  ctx.quadraticCurveTo(256, 220 - openH * 1.45, 358, 220);
  ctx.quadraticCurveTo(256, 220 + openH * 1.45, 154, 220);
  ctx.closePath();
  ctx.stroke();

  // Gold iris & pupil (clipped to eye opening)
  if (openH > 8) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(154, 220);
    ctx.quadraticCurveTo(256, 220 - openH * 1.45, 358, 220);
    ctx.quadraticCurveTo(256, 220 + openH * 1.45, 154, 220);
    ctx.closePath();
    ctx.clip();
    dot(ctx, 256 + lookX, 220 + lookY, 34, p.accent);
    dot(ctx, 256 + lookX + 10, 220 + lookY - 10, 10, p.main);
    ctx.restore();
  }
}

function drawIconMouse(ctx, p, tm) {
  const t = tm.t;
  const press = tm.isRunning ? periodicBump(t, 0.35, 0.18) : 0;
  const ripple = tm.isRunning && t >= 0.32 && t < 0.78 ? (t - 0.32) / 0.46 : 0;

  // Ripple arcs radiating from left button
  if (ripple > 0.01) {
    ctx.save();
    ctx.globalAlpha = 1 - ripple;
    setupStroke(ctx, p.accent, 18);
    ctx.beginPath();
    ctx.arc(174, 146, 38 + ripple * 76, Math.PI * 0.95, Math.PI * 1.6);
    ctx.stroke();
    ctx.restore();
  }

  // Left button gold active fill
  ctx.save();
  rrectPath(ctx, 152, 98, 208, 318, 104);
  ctx.clip();
  ctx.fillStyle = p.fill;
  ctx.fillRect(152, 98, 208, 318);
  ctx.fillStyle = press > 0.1 || tm.isDone ? p.accent : p.accentFill;
  ctx.globalAlpha = tm.isRunning ? lerp(0.28, 0.92, press) : tm.isDone ? 0.85 : 0.4;
  ctx.fillRect(152, 98 + press * 8, 104, 132);
  ctx.restore();

  // Mouse outer shell
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 152, 98, 208, 318, 104);
  ctx.stroke();

  // Divider lines
  setupStroke(ctx, p.main, 20);
  line(ctx, 256, 102, 256, 228);
  line(ctx, 156, 228, 356, 228);

  // Scroll wheel in gold
  setupStroke(ctx, p.accent, 22);
  line(ctx, 256, 152 + press * 4, 256, 192 + press * 4);
}

function drawIconKeyboard(ctx, p, tm) {
  const t = tm.t;
  // 3 tactile keys (1 top-center, 2 bottom)
  const keys = [
    { x: 194, y: 112, phase: 0.22 },
    { x: 110, y: 266, phase: 0.50 },
    { x: 278, y: 266, phase: 0.78 },
  ];

  for (let i = 0; i < 3; i++) {
    const k = keys[i];
    const press = tm.isRunning ? periodicBump(t, k.phase, 0.18) : 0;
    const isActive = tm.isRunning ? press > 0.25 : tm.isDone ? i === 0 : i === 0;
    const dy = press * 14;

    // Tactile base shadow lip
    rrectPath(ctx, k.x, k.y + 18, 124, 114, 24);
    ctx.fillStyle = p.fillStrong;
    ctx.fill();

    // Keycap body
    rrectPath(ctx, k.x, k.y + dy, 124, 112, 24);
    ctx.fillStyle = isActive ? p.accentFill : p.fill;
    ctx.fill();
    setupStroke(ctx, isActive ? p.accent : p.main, SW);
    rrectPath(ctx, k.x, k.y + dy, 124, 112, 24);
    ctx.stroke();

    // Subtle tactile bar on keycap
    setupStroke(ctx, isActive ? p.accent : p.mainSoft, 16);
    line(ctx, k.x + 42, k.y + dy + 56, k.x + 82, k.y + dy + 56);
  }
}

function drawIconOpen(ctx, p, tm) {
  const t = tm.t;
  const open = tm.isRunning ? pingPong(t) : tm.isDone ? tm.doneU : 0.35;

  // Golden inner card rising slightly as lid opens
  const cardY = lerp(226, 138, open);
  rrectPath(ctx, 164, cardY, 184, 110, 20);
  ctx.fillStyle = p.accentFill;
  ctx.fill();
  setupStroke(ctx, p.accent, 22);
  rrectPath(ctx, 164, cardY, 184, 110, 20);
  ctx.stroke();

  // Box body
  rrectPath(ctx, 108, 212, 296, 198, 28);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  softHighlightBar(ctx, 138, 238, 112, 12, p);
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 108, 212, 296, 198, 28);
  ctx.stroke();

  // Left & right hinged flaps opening outward
  const ang = open * 0.72;
  setupStroke(ctx, p.main, SW);
  ctx.save();
  ctx.translate(108, 212);
  ctx.rotate(-ang);
  line(ctx, 0, 0, 134, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(404, 212);
  ctx.rotate(ang);
  line(ctx, 0, 0, -134, 0);
  ctx.restore();
}

function drawIconMail(ctx, p, tm) {
  const t = tm.t;
  const open = tm.isRunning ? pingPong(t) : tm.isDone ? 0.85 * tm.doneU : 0.25;

  // Inner letter peeking out when flap opens
  const letterY = lerp(218, 124, open);
  rrectPath(ctx, 136, letterY, 240, 174, 18);
  ctx.fillStyle = p.accentFill;
  ctx.fill();
  setupStroke(ctx, p.accent, 20);
  rrectPath(ctx, 136, letterY, 240, 174, 18);
  ctx.stroke();
  setupStroke(ctx, p.accent, 16);
  line(ctx, 184, letterY + 52, 328, letterY + 52);

  // Envelope body
  rrectPath(ctx, 82, 182, 348, 224, 28);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 82, 182, 348, 224, 28);
  ctx.stroke();

  // Inner bottom fold diagonals
  setupStroke(ctx, p.mainSoft, 18);
  line(ctx, 96, 392, 198, 302);
  line(ctx, 416, 392, 314, 302);

  // Animated top flap (apex swings between down=306 and up=96)
  const apexY = lerp(306, 98, open);
  setupStroke(ctx, p.main, SW);
  ctx.beginPath();
  ctx.moveTo(92, 190);
  ctx.lineTo(256, apexY);
  ctx.lineTo(420, 190);
  ctx.stroke();
}

function drawIconPreview(ctx, p, tm) {
  const t = tm.t;
  const shimX = tm.isRunning ? lerp(40, 480, easeInOutCubic(t)) : tm.isDone ? 256 : 196;

  // Browser frame (back-left)
  rrectPath(ctx, 78, 114, 276, 244, 26);
  ctx.fillStyle = p.fill;
  ctx.fill();

  // Shimmer clipped inside browser
  if (tm.isRunning || tm.isDone) {
    ctx.save();
    rrectPath(ctx, 78, 114, 276, 244, 26);
    ctx.clip();
    ctx.fillStyle = p.accentFill;
    ctx.beginPath();
    ctx.moveTo(shimX - 42, 100);
    ctx.lineTo(shimX + 14, 100);
    ctx.lineTo(shimX - 48, 370);
    ctx.lineTo(shimX - 104, 370);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 78, 114, 276, 244, 26);
  ctx.stroke();
  setupStroke(ctx, p.mainSoft, 18);
  line(ctx, 86, 174, 346, 174);
  dot(ctx, 120, 144, 9, p.accent);

  // Phone frame (front-right)
  rrectPath(ctx, 290, 178, 144, 236, 26);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();

  if (tm.isRunning || tm.isDone) {
    ctx.save();
    rrectPath(ctx, 290, 178, 144, 236, 26);
    ctx.clip();
    ctx.fillStyle = p.accentFill;
    ctx.beginPath();
    ctx.moveTo(shimX - 42, 160);
    ctx.lineTo(shimX + 14, 160);
    ctx.lineTo(shimX - 48, 430);
    ctx.lineTo(shimX - 104, 430);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 290, 178, 144, 236, 26);
  ctx.stroke();
  setupStroke(ctx, p.accent, 16);
  line(ctx, 338, 378, 386, 378);
}

function drawIconBuild(ctx, p, tm) {
  const t = tm.t;
  // Base left & right blocks
  const squash = tm.isRunning ? periodicBump(t, 0.54, 0.12) * 5 : 0;

  rrectPath(ctx, 90, 278 + squash, 152, 126 - squash, 22);
  ctx.fillStyle = p.fill;
  ctx.fill();
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 90, 278 + squash, 152, 126 - squash, 22);
  ctx.stroke();

  rrectPath(ctx, 270, 278 + squash, 152, 126 - squash, 22);
  ctx.fillStyle = p.fill;
  ctx.fill();
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 270, 278 + squash, 152, 126 - squash, 22);
  ctx.stroke();

  // Top gold block lifts smoothly and drops into place
  let dropY = 128;
  if (tm.isRunning) {
    if (t < 0.30) {
      dropY = lerp(128, 76, easeInOutCubic(t / 0.30));
    } else if (t < 0.56) {
      dropY = lerp(76, 134, easeOutCubic((t - 0.30) / 0.26));
    } else {
      dropY = lerp(134, 128, easeInOutCubic((t - 0.56) / 0.44));
    }
  } else if (tm.isDone) {
    dropY = lerp(104, 128, tm.doneU);
  }

  rrectPath(ctx, 180, dropY, 152, 126, 22);
  ctx.fillStyle = p.accentFill;
  ctx.fill();
  softHighlightBar(ctx, 206, dropY + 20, 68, 12, p);
  setupStroke(ctx, p.accent, SW);
  rrectPath(ctx, 180, dropY, 152, 126, 22);
  ctx.stroke();
}

function drawIconScript(ctx, p, tm) {
  const t = tm.t;
  // Script page
  rrectPath(ctx, 90, 96, 266, 324, 28);
  ctx.fillStyle = p.fill;
  ctx.fill();
  softHighlightBar(ctx, 118, 122, 100, 12, p);
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 90, 96, 266, 324, 28);
  ctx.stroke();

  // Lines appearing sequentially
  const ys = [194, 250, 306, 362];
  const lens = [166, 134, 174, 114];
  for (let i = 0; i < 4; i++) {
    let prog = 1;
    if (tm.isRunning) {
      const start = i * 0.16;
      const end = start + 0.22;
      if (t < 0.84) {
        prog = easeInOutCubic(clamp((t - start) / (end - start), 0, 1));
      } else {
        prog = lerp(1, i === 0 ? 1 : 0.2, easeInOutCubic((t - 0.84) / 0.16));
      }
    }
    const isHl = i === 0 || (tm.isRunning && prog > 0.1 && prog < 0.98) || tm.isDone;
    setupStroke(ctx, isHl && i === 0 ? p.accent : p.mainSoft, 18);
    if (prog > 0.05) {
      line(ctx, 138, ys[i], 138 + lens[i] * prog, ys[i]);
    }
  }

  // Speech mark badge upper-right (gold)
  const spScale = tm.isRunning ? 1 + 0.07 * Math.sin(t * TAU * 2) : 1;
  ctx.save();
  ctx.translate(366, 152);
  ctx.scale(spScale, spScale);
  rrectPath(ctx, -64, -52, 128, 92, 34);
  ctx.fillStyle = p.accentFill;
  ctx.fill();
  setupStroke(ctx, p.accent, 22);
  rrectPath(ctx, -64, -52, 128, 92, 34);
  ctx.stroke();
  // Tail
  ctx.beginPath();
  ctx.moveTo(-26, 40);
  ctx.lineTo(-44, 68);
  ctx.lineTo(4, 40);
  ctx.stroke();
  // Quote dots inside speech mark
  dot(ctx, -20, -6, 10, p.accent);
  dot(ctx, 20, -6, 10, p.accent);
  ctx.restore();
}

function drawIconPlan(ctx, p, tm) {
  const t = tm.t;
  // 3 Storyboard frames
  const xs = [74, 202, 330];
  const w = 108;
  const h = 166;
  const y = 128;

  for (let i = 0; i < 3; i++) {
    const glow = tm.isRunning
      ? periodicBump(t, 0.20 + i * 0.28, 0.22)
      : tm.isDone
      ? 1
      : i === 0
      ? 1
      : 0;
    const active = glow > 0.3;
    rrectPath(ctx, xs[i], y - glow * 8, w, h, 20);
    ctx.fillStyle = active ? p.accentFill : p.fill;
    ctx.fill();
    setupStroke(ctx, active ? p.accent : p.main, 22);
    rrectPath(ctx, xs[i], y - glow * 8, w, h, 20);
    ctx.stroke();

    // Tiny abstract frame content (horizon + dot)
    setupStroke(ctx, active ? p.accent : p.mainSoft, 14);
    line(ctx, xs[i] + 24, y - glow * 8 + 112, xs[i] + w - 24, y - glow * 8 + 112);
    dot(ctx, xs[i] + w * 0.5, y - glow * 8 + 62, 13, active ? p.accent : p.mainSoft);
  }

  // Timeline bar underneath + gliding gold playhead
  setupStroke(ctx, p.mainSoft, 20);
  line(ctx, 96, 368, 416, 368);
  const headX = tm.isRunning
    ? lerp(128, 384, pingPong(t))
    : tm.isDone
    ? 384
    : 128;
  setupStroke(ctx, p.accent, 20);
  line(ctx, 96, 368, headX, 368);
  dot(ctx, headX, 368, 18, p.accent);
}

function drawIconImport(ctx, p, tm) {
  const t = tm.t;
  // Arrow drops smoothly into tray (continuous wrap)
  let dropY = 0;
  let trayDip = 0;
  let alpha = 1;
  if (tm.isRunning) {
    if (t < 0.62) {
      dropY = lerp(-24, 38, easeInOutCubic(t / 0.62));
      trayDip = t > 0.45 ? periodicBump(t, 0.60, 0.14) * 8 : 0;
    } else if (t < 0.80) {
      const k = (t - 0.62) / 0.18;
      dropY = lerp(38, 52, k);
      alpha = 1 - k;
    } else {
      const k = (t - 0.80) / 0.20;
      dropY = lerp(-52, -24, easeOutCubic(k));
      alpha = k;
    }
  } else if (tm.isDone) {
    dropY = lerp(0, 26, tm.doneU);
  }

  // Downward gold arrow
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, dropY);
  setupStroke(ctx, p.accent, SW);
  line(ctx, 256, 98, 256, 286);
  ctx.beginPath();
  ctx.moveTo(184, 218);
  ctx.lineTo(256, 290);
  ctx.lineTo(328, 218);
  ctx.stroke();
  ctx.restore();

  // U-shaped receiving tray
  ctx.save();
  ctx.translate(0, trayDip);
  setupStroke(ctx, p.main, SW);
  ctx.beginPath();
  ctx.moveTo(96, 284);
  ctx.lineTo(96, 374);
  ctx.quadraticCurveTo(96, 404, 128, 404);
  ctx.lineTo(384, 404);
  ctx.quadraticCurveTo(416, 404, 416, 374);
  ctx.lineTo(416, 284);
  ctx.stroke();
  ctx.restore();
}

function drawIconAudio(ctx, p, tm) {
  const t = tm.t;
  const xs = [108, 182, 256, 330, 404];
  const baseH = [88, 174, 256, 174, 88];
  const freqs = [2, 3, 2, 3, 2];
  const phases = [0, 1.1, 2.2, 3.4, 4.5];

  for (let i = 0; i < 5; i++) {
    let h = baseH[i];
    if (tm.isRunning) {
      const wave = Math.sin(t * TAU * freqs[i] + phases[i]);
      const wave2 = Math.cos(t * TAU + i * 0.9);
      h = clamp(baseH[i] + (wave * 56 + wave2 * 24), 56, 320);
    } else if (tm.isDone) {
      h = lerp(baseH[i], i === 2 ? 220 : baseH[i] * 0.85, tm.doneU);
    }
    const isGold = i === 2 || (tm.isRunning && h > 215);
    setupStroke(ctx, isGold ? p.accent : p.main, SW + 2);
    line(ctx, xs[i], 256 - h * 0.5, xs[i], 256 + h * 0.5);
  }
}

function drawIconVideoInspect(ctx, p, tm) {
  const t = tm.t;
  // Film strip
  rrectPath(ctx, 74, 148, 364, 200, 20);
  ctx.fillStyle = p.fill;
  ctx.fill();

  // Sliding film frames & sprockets clipped inside strip
  ctx.save();
  rrectPath(ctx, 74, 148, 364, 200, 20);
  ctx.clip();

  const cellW = 122;
  const offset = tm.isRunning ? (t * cellW * 2) % cellW : 0;
  setupStroke(ctx, p.mainSoft, 18);
  for (let x = -cellW + offset; x < 520; x += cellW) {
    line(ctx, x, 152, x, 344);
    // Sprockets top & bottom
    dot(ctx, x + 36, 178, 8, p.mainSoft);
    dot(ctx, x + 86, 178, 8, p.mainSoft);
    dot(ctx, x + 36, 318, 8, p.mainSoft);
    dot(ctx, x + 86, 318, 8, p.mainSoft);
  }
  ctx.restore();

  // Film strip border
  setupStroke(ctx, p.main, SW - 2);
  rrectPath(ctx, 74, 148, 364, 200, 20);
  ctx.stroke();

  // Magnifier inspecting strip
  const lensX = 312;
  const lensY = 266;
  ctx.beginPath();
  ctx.arc(lensX, lensY, 76, 0, TAU);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  setupStroke(ctx, p.main, SW);
  ctx.stroke();

  // Gold glint arc inside magnifier
  const glintShift = tm.isRunning ? Math.sin(t * TAU) * 0.25 : 0;
  setupStroke(ctx, p.accent, 18);
  ctx.beginPath();
  ctx.arc(lensX, lensY, 44, -Math.PI * 0.78 + glintShift, -Math.PI * 0.32 + glintShift);
  ctx.stroke();

  // Handle
  setupStroke(ctx, p.main, SW + 2);
  line(ctx, lensX + 56, lensY + 56, lensX + 108, lensY + 108);
}

function drawIconCut(ctx, p, tm) {
  const t = tm.t;
  // Film strip across bottom half
  rrectPath(ctx, 78, 252, 356, 138, 18);
  ctx.fillStyle = p.fill;
  ctx.fill();
  setupStroke(ctx, p.mainSoft, 22);
  rrectPath(ctx, 78, 252, 356, 138, 18);
  ctx.stroke();

  // Dotted gold cut line across strip
  const snip = tm.isRunning
    ? Math.max(periodicBump(t, 0.28, 0.16), periodicBump(t, 0.74, 0.16))
    : tm.isDone
    ? 1
    : 0.2;
  setupStroke(ctx, p.accent, 16);
  line(ctx, 256, 268, 256, 298);
  line(ctx, 256, 336, 256, 372);

  // Scissors centered around pivot (256, 232)
  const openAng = lerp(0.52, 0.12, snip);
  ctx.save();
  ctx.translate(256, 232);

  // Blade 1 + Ring 1
  ctx.save();
  ctx.rotate(-openAng);
  setupStroke(ctx, p.main, SW);
  line(ctx, -64, 0, 128, 0);
  ctx.beginPath();
  ctx.arc(-100, -18, 36, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // Blade 2 + Ring 2
  ctx.save();
  ctx.rotate(openAng);
  setupStroke(ctx, p.main, SW);
  line(ctx, -64, 0, 128, 0);
  ctx.beginPath();
  ctx.arc(-100, 18, 36, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // Gold pivot pin
  dot(ctx, 0, 0, 17, p.accent);
  ctx.restore();
}

function drawIconCompose(ctx, p, tm) {
  const t = tm.t;
  const spread = tm.isRunning ? pingPong(t) : tm.isDone ? 0 : 0.32;
  const gap = lerp(52, 92, spread);
  const ys = [256 + gap, 256, 256 - gap];

  for (let i = 0; i < 3; i++) {
    const cy = ys[i];
    const isTop = i === 2;
    ctx.beginPath();
    ctx.moveTo(256, cy - 56);
    ctx.lineTo(410, cy);
    ctx.lineTo(256, cy + 56);
    ctx.lineTo(102, cy);
    ctx.closePath();
    ctx.fillStyle = isTop ? p.accentFill : p.fill;
    ctx.fill();
    setupStroke(ctx, isTop ? p.accent : p.main, SW - 2);
    ctx.stroke();
  }
}

function drawIconCheck(ctx, p, tm) {
  const t = tm.t;
  // Checklist frame
  rrectPath(ctx, 96, 86, 320, 340, 32);
  ctx.fillStyle = p.fill;
  ctx.fill();
  softHighlightBar(ctx, 126, 112, 118, 12, p);
  setupStroke(ctx, p.main, SW);
  rrectPath(ctx, 96, 86, 320, 340, 32);
  ctx.stroke();

  // 3 checklist rows
  const ys = [174, 256, 338];
  for (let i = 0; i < 3; i++) {
    let prog = i === 0 ? 1 : 0.0;
    if (tm.isRunning) {
      if (t < 0.78) {
        const s = i * 0.22;
        prog = easeOutCubic(clamp((t - s) / 0.20, 0, 1));
      } else {
        prog = lerp(1, i === 0 ? 1 : 0, easeInOutCubic((t - 0.78) / 0.22));
      }
    } else if (tm.isDone) {
      prog = easeOutCubic(clamp(tm.doneRaw * 1.4 - i * 0.2, 0, 1));
    } else if (tm.isIdle) {
      prog = i < 2 ? 1 : 0;
    }

    // Tick mark
    if (prog > 0.02) {
      setupStroke(ctx, p.accent, 20);
      strokePolylineProgress(
        ctx,
        [
          [142, ys[i] + 2],
          [164, ys[i] + 22],
          [198, ys[i] - 18],
        ],
        prog
      );
    } else {
      dot(ctx, 166, ys[i] + 2, 10, p.mainSoft);
    }

    // Row bar
    setupStroke(ctx, prog > 0.8 ? p.main : p.mainSoft, 20);
    line(ctx, 234, ys[i] + 2, 360, ys[i] + 2);
  }
}

function drawIconRender(ctx, p, tm) {
  const t = tm.t;
  const cx = 256;
  const cy = 256;

  // Outer progress track
  setupStroke(ctx, p.mainSoft, 20);
  ctx.beginPath();
  ctx.arc(cx, cy, 174, 0, TAU);
  ctx.stroke();

  // Gold progress arc filling
  const arcStart = -Math.PI / 2;
  const arcSweep = tm.isRunning
    ? lerp(0.2, 0.92, pingPong(t)) * TAU
    : tm.isDone
    ? tm.doneU * TAU
    : Math.PI * 1.25;
  const arcOffset = tm.isRunning ? t * TAU : 0;
  setupStroke(ctx, p.accent, 22);
  ctx.beginPath();
  ctx.arc(cx, cy, 174, arcStart + arcOffset, arcStart + arcOffset + arcSweep);
  ctx.stroke();

  // Rotating film reel
  const rot = tm.isRunning ? t * TAU : tm.isDone ? tm.doneU * 0.5 : 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  ctx.beginPath();
  ctx.arc(0, 0, 122, 0, TAU);
  ctx.fillStyle = p.fill;
  ctx.fill();
  setupStroke(ctx, p.main, SW);
  ctx.stroke();

  // 4 reel holes
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const hx = Math.cos(ang) * 66;
    const hy = Math.sin(ang) * 66;
    setupStroke(ctx, p.main, 18);
    ctx.beginPath();
    ctx.arc(hx, hy, 22, 0, TAU);
    ctx.stroke();
  }

  // Center gold hub
  dot(ctx, 0, 0, 20, p.accent);
  ctx.restore();
}

function drawIconSkill(ctx, p, tm) {
  const t = tm.t;
  const breathe = tm.isRunning ? 1 + 0.08 * Math.sin(t * TAU * 2) : 1;
  const rot = tm.isRunning ? Math.sin(t * TAU) * 0.14 : 0;

  // Main 4-point spark
  ctx.save();
  ctx.translate(244, 266);
  ctx.rotate(rot);
  ctx.scale(breathe, breathe);
  drawFourPointStar(ctx, 0, 0, 146, 42);
  ctx.fillStyle = p.accentFill;
  ctx.fill();
  setupStroke(ctx, p.accent, SW);
  ctx.stroke();
  dot(ctx, 0, 0, 18, p.accent);
  ctx.restore();

  // Upper-right satellite spark twinkling
  const s1 = tm.isRunning ? 0.55 + 0.55 * periodicBump(t, 0.30, 0.26) : 0.85;
  ctx.save();
  ctx.translate(382, 134);
  ctx.scale(s1, s1);
  drawFourPointStar(ctx, 0, 0, 52, 16);
  ctx.fillStyle = p.main;
  ctx.fill();
  ctx.restore();

  // Lower-left satellite spark twinkling
  const s2 = tm.isRunning ? 0.55 + 0.55 * periodicBump(t, 0.74, 0.26) : 0.75;
  ctx.save();
  ctx.translate(122, 386);
  ctx.scale(s2, s2);
  drawFourPointStar(ctx, 0, 0, 42, 13);
  ctx.fillStyle = p.accent;
  ctx.fill();
  ctx.restore();
}

function drawIconPublish(ctx, p, tm) {
  const t = tm.t;
  // Seamless loop trajectory: lifts up-right, banks, loops smoothly back to poised center
  let tx = 0;
  let ty = 0;
  let bank = 0;
  if (tm.isRunning) {
    tx = Math.sin(t * TAU) * 34;
    ty = -Math.sin(t * TAU) * 26 - (1 - Math.cos(t * TAU)) * 12;
    bank = Math.cos(t * TAU) * 0.12 - 0.12;
  } else if (tm.isDone) {
    tx = 16 * tm.doneU;
    ty = -16 * tm.doneU;
  }

  // Subtle contrail strokes behind plane
  const trailA = tm.isRunning ? 0.4 + 0.5 * (0.5 - 0.5 * Math.cos(t * TAU)) : 0.35;
  ctx.save();
  ctx.globalAlpha = trailA;
  setupStroke(ctx, p.accent, 16);
  line(ctx, 92, 404, 152, 356);
  line(ctx, 134, 426, 184, 386);
  ctx.restore();

  // Paper plane
  ctx.save();
  ctx.translate(256 + tx, 256 + ty);
  ctx.rotate(bank);

  ctx.beginPath();
  ctx.moveTo(154, -138); // nose
  ctx.lineTo(-152, -14); // left wingtip
  ctx.lineTo(-42, 34);   // inner fold
  ctx.lineTo(-8, 144);   // bottom wingtip
  ctx.closePath();
  ctx.fillStyle = p.fill;
  ctx.fill();
  setupStroke(ctx, p.main, SW);
  ctx.stroke();

  // Gold center crease fold
  setupStroke(ctx, p.accent, 22);
  line(ctx, 144, -128, -42, 34);
  ctx.restore();
}

// ============================================================================
// 5 Result Icons (used next to finished/active steps)
// ============================================================================

function drawIconResultDone(ctx, p, tm) {
  const cx = 256;
  const cy = 256;
  const R = 166;
  const pulse = tm.isRunning ? 1 + 0.03 * Math.sin(tm.t * TAU) : 1;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  ctx.translate(-cx, -cy);

  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fillStyle = p.goldFill;
  ctx.fill();
  setupStroke(ctx, tm.isFailed ? p.fail : p.gold, SW);
  ctx.stroke();

  // Checkmark draws itself smoothly over frames 0-30 on 'done'
  const prog = tm.isDone ? easeOutCubic(clamp(tm.f / 28, 0, 1)) : 1;
  setupStroke(ctx, tm.isFailed ? p.fail : p.gold, SW + 4);
  strokePolylineProgress(
    ctx,
    [
      [174, 260],
      [232, 318],
      [344, 198],
    ],
    prog
  );
  ctx.restore();
}

function drawIconResultFailed(ctx, p, tm) {
  const cx = 256;
  const cy = 256;
  const R = 166;

  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fillStyle = p.failFill;
  ctx.fill();
  setupStroke(ctx, p.fail, SW);
  ctx.stroke();

  // Soft cross inside
  setupStroke(ctx, p.fail, SW + 2);
  line(ctx, 194, 194, 318, 318);
  line(ctx, 318, 194, 194, 318);
}

function drawIconResultRunning(ctx, p, tm) {
  const cx = 256;
  const cy = 256;
  const orbitR = 114;

  // Faint orbit ring
  setupStroke(ctx, p.mainSoft, 14);
  ctx.beginPath();
  ctx.arc(cx, cy, orbitR, 0, TAU);
  ctx.stroke();

  // Three gold dots in calm orbit
  const baseAng = tm.isRunning ? tm.t * TAU : 0;
  for (let i = 0; i < 3; i++) {
    const ang = baseAng + (i * TAU) / 3 - Math.PI / 2;
    const x = cx + Math.cos(ang) * orbitR;
    const y = cy + Math.sin(ang) * orbitR;
    const r = 30 + (tm.isRunning ? Math.sin(tm.t * TAU * 2 + i * 2) * 3.5 : 0);
    dot(ctx, x, y, r, tm.isFailed ? p.fail : p.gold);
  }
}

function drawIconResultWaiting(ctx, p, tm) {
  const t = tm.t;
  const cx = 256;
  const cy = 256;

  // Sand flows from 0 -> 0.78, then hourglass flips smoothly 180 deg over 0.78 -> 1.0
  let drain = 0.35;
  let flipAng = 0;
  if (tm.isRunning) {
    if (t < 0.78) {
      drain = easeInOutCubic(t / 0.78);
    } else {
      drain = 1;
      flipAng = easeInOutCubic((t - 0.78) / 0.22) * Math.PI;
    }
  } else if (tm.isDone) {
    drain = 1;
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flipAng);
  ctx.translate(-cx, -cy);

  // Upper sand triangle (draining)
  const topAmt = 1 - drain;
  if (topAmt > 0.04) {
    const h = 76 * topAmt;
    const halfW = 68 * topAmt;
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(256, 244);
    ctx.lineTo(256 - halfW, 244 - h);
    ctx.lineTo(256 + halfW, 244 - h);
    ctx.closePath();
    ctx.fill();
  }

  // Lower sand pile (filling)
  if (drain > 0.04) {
    const h = 74 * drain;
    const halfW = 84 * Math.sqrt(drain);
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(256, 392 - h);
    ctx.lineTo(256 - halfW, 392);
    ctx.lineTo(256 + halfW, 392);
    ctx.closePath();
    ctx.fill();
  }

  // Falling sand stream while flowing
  if (tm.isRunning && flipAng < 0.02 && drain < 0.96) {
    setupStroke(ctx, p.accent, 14);
    line(ctx, 256, 256, 256, 384 - 74 * drain);
  } else if (tm.isIdle) {
    setupStroke(ctx, p.accent, 14);
    line(ctx, 256, 256, 256, 360);
  }

  // Glass silhouette
  setupStroke(ctx, p.main, SW - 2);
  ctx.beginPath();
  ctx.moveTo(156, 114);
  ctx.lineTo(356, 114);
  ctx.moveTo(156, 398);
  ctx.lineTo(356, 398);
  ctx.moveTo(176, 118);
  ctx.quadraticCurveTo(176, 214, 244, 256);
  ctx.quadraticCurveTo(176, 298, 176, 394);
  ctx.moveTo(336, 118);
  ctx.quadraticCurveTo(336, 214, 268, 256);
  ctx.quadraticCurveTo(336, 298, 336, 394);
  ctx.stroke();

  ctx.restore();
}

function drawIconResultSkipped(ctx, p) {
  const cx = 256;
  const cy = 256;
  const R = 166;

  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fillStyle = p.fill;
  ctx.fill();
  setupStroke(ctx, p.mainSoft, SW);
  ctx.stroke();

  // Diagonal slash, completely still
  setupStroke(ctx, p.main, SW);
  line(ctx, cx - 108, cy + 108, cx + 108, cy - 108);
}

// ============================================================================
// Drawer Registry
// ============================================================================

const DRAWERS = {
  think: drawIconThink,
  read: drawIconRead,
  write: drawIconWrite,
  edit: drawIconEdit,
  delete: drawIconDelete,
  move: drawIconMove,
  files: drawIconFiles,
  search: drawIconSearch,
  terminal: drawIconTerminal,
  web: drawIconWeb,
  browser: drawIconBrowser,
  'browser-click': drawIconBrowserClick,
  screen: drawIconScreen,
  mouse: drawIconMouse,
  keyboard: drawIconKeyboard,
  open: drawIconOpen,
  mail: drawIconMail,
  preview: drawIconPreview,
  build: drawIconBuild,
  script: drawIconScript,
  plan: drawIconPlan,
  import: drawIconImport,
  audio: drawIconAudio,
  'video-inspect': drawIconVideoInspect,
  cut: drawIconCut,
  compose: drawIconCompose,
  check: drawIconCheck,
  render: drawIconRender,
  skill: drawIconSkill,
  publish: drawIconPublish,
  'result-done': drawIconResultDone,
  'result-failed': drawIconResultFailed,
  'result-running': drawIconResultRunning,
  'result-waiting': drawIconResultWaiting,
  'result-skipped': drawIconResultSkipped,
};

// ============================================================================
// Custom Hajeen Prop Drawers (Hajeen face circle: cx=206, cy=236, r=150)
// Prop safe area: lower-right x 250-500, y 230-500 (overlap <= 40).
// Exception: 'audio' headphones band wraps around top & sides of circle.
// ============================================================================

function drawPropAudio(ctx, p, tm) {
  const t = tm.t;
  const cx = 206;
  const cy = 236;
  const pulse = tm.isRunning ? Math.sin(t * TAU * 3) : 0;

  // Headphones arch wrapping cleanly outside Hajeen's circle (r=150 -> arch r=168)
  setupStroke(ctx, p.main, 24);
  ctx.beginPath();
  ctx.arc(cx, cy, 168, Math.PI * 1.04, Math.PI * 1.96);
  ctx.stroke();

  // Inner soft cushion band accent
  setupStroke(ctx, p.accent, 10);
  ctx.beginPath();
  ctx.arc(cx, cy, 156, Math.PI * 1.28, Math.PI * 1.72);
  ctx.stroke();

  // Left ear cup (outer edge of circle at x ~ 42)
  rrectPath(ctx, 18, cy - 48, 46, 96, 22);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  setupStroke(ctx, p.main, 18);
  rrectPath(ctx, 18, cy - 48, 46, 96, 22);
  ctx.stroke();

  // Right ear cup (outer edge of circle at x ~ 368)
  rrectPath(ctx, 348, cy - 48, 46, 96, 22);
  ctx.fillStyle = p.accentFill;
  ctx.fill();
  setupStroke(ctx, p.main, 18);
  rrectPath(ctx, 348, cy - 48, 46, 96, 22);
  ctx.stroke();

  // Gold acoustic stripe on right cup
  setupStroke(ctx, p.accent, 14);
  line(ctx, 376, cy - 22, 376, cy + 22);

  // Pulsing gold sound wave arcs radiating to the right
  for (let i = 0; i < 2; i++) {
    const waveR = 44 + i * 28 + (tm.isRunning ? pulse * 6 : 0);
    const alpha = tm.isRunning
      ? clamp(0.45 + 0.55 * Math.sin(t * TAU * 2 - i * 1.1), 0.2, 1)
      : 0.7;
    ctx.save();
    ctx.globalAlpha = alpha;
    setupStroke(ctx, p.accent, 14);
    ctx.beginPath();
    ctx.arc(386, cy, waveR, -0.58, 0.58);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPropWrite(ctx, p, tm) {
  const t = tm.t;
  // Small tilted sheet resting in lower-right (x: 280..486, y: 340..488)
  ctx.save();
  ctx.translate(392, 424);
  ctx.rotate(-0.06);
  rrectPath(ctx, -88, -62, 176, 124, 18);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  setupStroke(ctx, p.main, 16);
  rrectPath(ctx, -88, -62, 176, 124, 18);
  ctx.stroke();

  setupStroke(ctx, p.mainSoft, 12);
  line(ctx, -56, -22, 52, -22);

  let prog = 0.65;
  let lift = 0;
  if (tm.isRunning) {
    if (t < 0.70) {
      prog = lerp(0.14, 1, easeInOutCubic(t / 0.70));
    } else {
      const k = (t - 0.70) / 0.30;
      prog = lerp(1, 0.14, easeInOutCubic(k));
      lift = Math.sin(k * Math.PI) * 12;
    }
  } else if (tm.isDone) {
    prog = lerp(0.65, 1, tm.doneU);
    lift = 8 * tm.doneU;
  }

  const tx = lerp(-56, 56, prog);
  setupStroke(ctx, p.accent, 14);
  line(ctx, -56, 18, tx, 18);

  // Diagonal pen held from upper-left with tip pointing lower-right (overlap <= 18 units)
  ctx.save();
  ctx.translate(tx, 16 - lift);
  ctx.rotate(-2.30 + (tm.isRunning ? Math.sin(t * TAU * 6) * 0.04 : 0));
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(24, -11);
  ctx.lineTo(24, 11);
  ctx.closePath();
  ctx.fill();
  rrectPath(ctx, 22, -14, 88, 28, 11);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  setupStroke(ctx, p.main, 16);
  rrectPath(ctx, 22, -14, 88, 28, 11);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawPropRead(ctx, p, tm) {
  const t = tm.t;
  const pageLift = tm.isRunning ? periodicBump(t, 0.72, 0.24) : 0;

  // Compact open book in lower-right foreground (x: 256..494, y: 312..480)
  ctx.save();
  ctx.translate(376, 404);
  ctx.rotate(-0.06);

  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.quadraticCurveTo(-56, -80, -112, -64);
  ctx.lineTo(-112, 68);
  ctx.quadraticCurveTo(-56, 52, 0, 74);
  ctx.quadraticCurveTo(56, 52, 112, 68 - pageLift * 10);
  ctx.lineTo(112 - pageLift * 8, -64 - pageLift * 18);
  ctx.quadraticCurveTo(56, -80 - pageLift * 6, 0, -64);
  ctx.closePath();
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  setupStroke(ctx, p.main, 16);
  ctx.stroke();
  line(ctx, 0, -62, 0, 72);

  // Highlighting reading lines
  const active = tm.isRunning ? Math.floor((t * 4) % 4) : tm.isDone ? 3 : 0;
  const ys = [-24, 18];
  for (let i = 0; i < 2; i++) {
    setupStroke(ctx, active === i || tm.isDone ? p.accent : p.mainSoft, 12);
    line(ctx, -84, ys[i], -26, ys[i] + 3);
    setupStroke(ctx, active === i + 2 || tm.isDone ? p.accent : p.mainSoft, 12);
    line(ctx, 26, ys[i] + 3 - pageLift * 6, 84 - pageLift * 6, ys[i] - pageLift * 10);
  }
  ctx.restore();
}

function drawPropSearch(ctx, p, tm) {
  const t = tm.t;
  // Magnifier raised beside Hajeen's right side (lens ~408, 306; handle down-left ~318, 446)
  const sweep = tm.isRunning ? Math.sin(t * TAU) : 0;
  const cx = 408 + sweep * 14;
  const cy = 312 + Math.cos(t * TAU * 2) * (tm.isRunning ? 8 : 0);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sweep * 0.08);

  // Handle angling down-left toward lower-right hand position
  setupStroke(ctx, p.main, 22);
  line(ctx, -46, 50, -96, 124);

  // Lens ring
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, TAU);
  ctx.fillStyle = p.fillStrong;
  ctx.fill();
  setupStroke(ctx, p.main, 18);
  ctx.stroke();

  // Gold glint inside lens
  setupStroke(ctx, p.accent, 14);
  ctx.beginPath();
  ctx.arc(0, 0, 42, -Math.PI * 0.78, -Math.PI * 0.30);
  ctx.stroke();
  ctx.restore();
}

const CUSTOM_PROPS = {
  audio: drawPropAudio,
  write: drawPropWrite,
  read: drawPropRead,
  search: drawPropSearch,
};

// Tailored lower-right prop framing (centered ~376..390, 372..386; max face overlap <= 38)
const PROP_FRAMES = {
  think: { cx: 382, cy: 360, scale: 0.54, rot: 0.04 },
  edit: { cx: 380, cy: 376, scale: 0.55, rot: -0.06 },
  delete: { cx: 382, cy: 378, scale: 0.54, rot: 0.05 },
  move: { cx: 380, cy: 374, scale: 0.54, rot: 0 },
  files: { cx: 380, cy: 380, scale: 0.55, rot: -0.05 },
  terminal: { cx: 382, cy: 378, scale: 0.54, rot: 0 },
  web: { cx: 382, cy: 376, scale: 0.54, rot: 0 },
  browser: { cx: 382, cy: 378, scale: 0.54, rot: 0 },
  'browser-click': { cx: 382, cy: 378, scale: 0.54, rot: 0 },
  screen: { cx: 382, cy: 376, scale: 0.54, rot: 0 },
  mouse: { cx: 386, cy: 380, scale: 0.54, rot: -0.10 },
  keyboard: { cx: 380, cy: 382, scale: 0.54, rot: -0.04 },
  open: { cx: 382, cy: 378, scale: 0.54, rot: 0.04 },
  mail: { cx: 382, cy: 380, scale: 0.54, rot: 0.06 },
  preview: { cx: 382, cy: 378, scale: 0.54, rot: 0 },
  build: { cx: 382, cy: 380, scale: 0.54, rot: 0 },
  script: { cx: 380, cy: 378, scale: 0.54, rot: -0.05 },
  plan: { cx: 382, cy: 380, scale: 0.54, rot: 0 },
  import: { cx: 382, cy: 378, scale: 0.54, rot: 0 },
  'video-inspect': { cx: 380, cy: 380, scale: 0.54, rot: 0 },
  cut: { cx: 380, cy: 376, scale: 0.55, rot: -0.08 },
  compose: { cx: 382, cy: 378, scale: 0.54, rot: 0 },
  check: { cx: 382, cy: 378, scale: 0.54, rot: -0.04 },
  render: { cx: 382, cy: 376, scale: 0.54, rot: 0 },
  skill: { cx: 382, cy: 370, scale: 0.54, rot: 0 },
  publish: { cx: 382, cy: 370, scale: 0.55, rot: -0.04 },
  'result-done': { cx: 392, cy: 386, scale: 0.50, rot: 0 },
  'result-failed': { cx: 392, cy: 386, scale: 0.50, rot: 0 },
  'result-running': { cx: 392, cy: 386, scale: 0.50, rot: 0 },
  'result-waiting': { cx: 392, cy: 386, scale: 0.50, rot: 0 },
  'result-skipped': { cx: 392, cy: 386, scale: 0.50, rot: 0 },
};

// ============================================================================
// Public Icon & Prop APIs
// ============================================================================

function drawIcon(ctx, id, state, frame, theme) {
  if (!ctx || !ctx.canvas) return;
  const drawer = DRAWERS[id];
  if (!drawer) return;

  const tm = getTiming(state || 'idle', frame);
  const p = getPalette(theme || 'dark', tm.state);
  const scale = ctx.canvas.width / 512;

  ctx.save();
  ctx.scale(scale, scale);
  applyStateTransform(ctx, tm, { noTilt: id.startsWith('result-') });
  drawer(ctx, p, tm);
  ctx.restore();
}

function drawProp(ctx, id, state, frame, theme) {
  if (!ctx || !ctx.canvas) return;
  const tm = getTiming(state || 'idle', frame);
  const p = getPalette(theme || 'dark', tm.state);
  const scale = ctx.canvas.width / 512;

  ctx.save();
  ctx.scale(scale, scale);

  const custom = CUSTOM_PROPS[id];
  if (custom) {
    if (tm.isDone) {
      const wave = Math.sin(tm.doneRaw * Math.PI);
      const ax = id === 'audio' ? 206 : 380;
      const ay = id === 'audio' ? 236 : 380;
      ctx.translate(ax, ay - 4 * wave);
      ctx.scale(1 + 0.03 * wave, 1 + 0.03 * wave);
      ctx.translate(-ax, -ay);
    } else if (tm.isFailed) {
      const ax = id === 'audio' ? 206 : 380;
      const ay = id === 'audio' ? 236 : 380;
      ctx.translate(ax + tm.failShake * 0.7, ay + 5 * tm.failSlump);
      if (id !== 'audio') ctx.rotate(-0.05 * tm.failSlump);
      ctx.translate(-ax, -ay);
    }
    custom(ctx, p, tm);
    ctx.restore();
    return;
  }

  const drawer = DRAWERS[id];
  if (!drawer) {
    ctx.restore();
    return;
  }

  const pf = PROP_FRAMES[id] || { cx: 382, cy: 378, scale: 0.54, rot: 0 };
  ctx.translate(pf.cx, pf.cy);
  ctx.rotate(pf.rot);
  ctx.scale(pf.scale, pf.scale);
  ctx.translate(-256, -256);

  applyStateTransform(ctx, tm, { noTilt: id.startsWith('result-') });
  drawer(ctx, p, tm);
  ctx.restore();
}

// ============================================================================
// Geometric Wordmark Engine (No External Fonts — Pure Vector Paths)
// ============================================================================

const GLYPHS = {
  H: {
    w: 72,
    draw(ctx) {
      ctx.beginPath();
      ctx.moveTo(10, 8);
      ctx.lineTo(10, 92);
      ctx.moveTo(62, 8);
      ctx.lineTo(62, 92);
      ctx.moveTo(10, 50);
      ctx.lineTo(62, 50);
      ctx.stroke();
    },
  },
  E: {
    w: 64,
    draw(ctx) {
      ctx.beginPath();
      ctx.moveTo(56, 8);
      ctx.lineTo(10, 8);
      ctx.lineTo(10, 92);
      ctx.lineTo(56, 92);
      ctx.moveTo(10, 50);
      ctx.lineTo(48, 50);
      ctx.stroke();
    },
  },
  Q: {
    w: 84,
    draw(ctx) {
      ctx.beginPath();
      ctx.ellipse(41, 50, 34, 42, 0, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(51, 67);
      ctx.lineTo(75, 95);
      ctx.stroke();
    },
  },
  R: {
    w: 68,
    draw(ctx) {
      ctx.beginPath();
      ctx.moveTo(10, 92);
      ctx.lineTo(10, 8);
      ctx.lineTo(37, 8);
      ctx.arc(37, 30.5, 22.5, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(10, 53);
      ctx.moveTo(35, 53);
      ctx.lineTo(59, 92);
      ctx.stroke();
    },
  },
  u: {
    w: 62,
    draw(ctx) {
      ctx.beginPath();
      ctx.moveTo(10, 34);
      ctx.lineTo(10, 69);
      ctx.arc(31, 69, 21, Math.PI, 0, true);
      ctx.lineTo(52, 34);
      ctx.moveTo(52, 69);
      ctx.lineTo(52, 92);
      ctx.stroke();
    },
  },
  n: {
    w: 62,
    draw(ctx) {
      ctx.beginPath();
      ctx.moveTo(10, 34);
      ctx.lineTo(10, 92);
      ctx.moveTo(10, 57);
      ctx.arc(31, 57, 21, Math.PI, 0, false);
      ctx.lineTo(52, 92);
      ctx.stroke();
    },
  },
};

function drawWordmark(ctx, text, mode, frame, theme) {
  if (!ctx || !ctx.canvas) return;
  const rawText = typeof text === 'string' && text.trim() ? text.trim() : 'HEQ Run';
  const words = rawText.split(/\s+/);
  const f = normalizeFrame(frame);
  const t = f / 120;
  const m = mode || 'still';
  const p = getPalette(theme || 'dark', 'idle');

  // Build glyph sequence with color tags ('Run' is gold, everything else main)
  const items = [];
  const letterGap = 20;
  const wordGap = 44;
  let totalW = 0;

  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    const word = words[wIdx];
    const isRun = word.toLowerCase() === 'run';
    if (wIdx > 0) totalW += wordGap;

    for (let cIdx = 0; cIdx < word.length; cIdx++) {
      const ch = word[cIdx];
      const glyph =
        GLYPHS[ch] ||
        GLYPHS[ch.toUpperCase()] ||
        GLYPHS[ch.toLowerCase()];
      if (!glyph) continue;
      if (cIdx > 0) totalW += letterGap;
      items.push({
        x: totalW,
        w: glyph.w,
        glyph,
        color: isRun ? p.gold : p.main,
      });
      totalW += glyph.w;
    }
  }

  if (items.length === 0 || totalW <= 0) return;

  // Fit inside 440 width (for shorter 'HEQ', keep comfortable optical proportion)
  const targetW = items.length <= 3 ? 350 : 440;
  const gScale = targetW / totalW;
  const renderedH = 100 * gScale;
  const startX = (512 - totalW * gScale) * 0.5;
  const startY = (512 - renderedH) * 0.5;

  const canvasScale = ctx.canvas.width / 512;
  ctx.save();
  ctx.scale(canvasScale, canvasScale);

  // Pulse mode breathes whole word slowly by 3% (seamless 120-frame loop)
  if (m === 'pulse') {
    const breathe = 1 + 0.03 * (0.5 - 0.5 * Math.cos(t * TAU));
    ctx.translate(256, 256);
    ctx.scale(breathe, breathe);
    ctx.translate(-256, -256);
  }

  const count = items.length;
  for (let i = 0; i < count; i++) {
    const item = items[i];
    let dy = 0;
    let alpha = 1;
    let localScale = 1;

    if (m === 'wave') {
      // Calm at frame 0, soft traveling wave across letters, seamless over 120 frames
      const phase = count > 1 ? 0.16 + (i / (count - 1)) * 0.56 : 0.5;
      const bump = periodicBump(t, phase, 0.22);
      dy = -22 * bump;
      localScale = 1 + 0.04 * bump;
    } else if (m === 'pop') {
      // Plays once over frames 0-40 with gentle overshoot, then holds
      const stagger = count > 1 ? (i * 18) / (count - 1) : 0;
      const u = clamp((f - stagger) / 22, 0, 1);
      const back = easeOutBack(u);
      dy = -62 * (1 - back);
      alpha = clamp(u * 2.8, 0, 1);
    }

    const gx = startX + item.x * gScale;
    const gcx = gx + item.w * gScale * 0.5;
    const gcy = startY + renderedH * 0.5;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(gcx, gcy + dy);
    ctx.scale(localScale * gScale, localScale * gScale);
    ctx.translate(-item.w * 0.5, -50);
    setupStroke(ctx, item.color, 20);
    item.glyph.draw(ctx);
    ctx.restore();
  }

  ctx.restore();
}

export { ICONS, drawIcon, drawProp, drawWordmark };

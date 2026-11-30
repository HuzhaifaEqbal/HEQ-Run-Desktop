// @ts-nocheck
// Welcome-screen scenes (web, video, terminal, code): a pure Canvas 2D engine generated with Gemini
// (brand file: HEQ Run Desktop — Welcome Scenes Engine). 1600x1200 space, 240-frame loops, transparent.
// Hajeen is not drawn here: getHajeenAnchor() says where the app puts its own orb.
'use strict';

const TOTAL_FRAMES = 240;
const W = 1600;
const H = 1200;

// -------------------------------------------------------------------------
// Math & Easing Helpers (pure, deterministic)
// -------------------------------------------------------------------------
function normFrame(frame) {
  return ((frame % TOTAL_FRAMES) + TOTAL_FRAMES) % TOTAL_FRAMES;
}

function clamp01(v) {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function seg(f, start, end) {
  if (end <= start) return f >= end ? 1 : 0;
  return clamp01((f - start) / (end - start));
}

function easeOutCubic(t) {
  t = clamp01(t);
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function easeInCubic(t) {
  t = clamp01(t);
  return t * t * t;
}

function easeInOutCubic(t) {
  t = clamp01(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t, s) {
  t = clamp01(t);
  const c1 = s !== undefined ? s : 1.45;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

function smoothstep(t) {
  t = clamp01(t);
  return t * t * (3 - 2 * t);
}

// Keyframe evaluator with eased interpolation & periodic breathing float
// Keys: array of [frame, x, y, scale] where first key is frame 0 and last is frame 240
function evalAnchorTrack(keys, f) {
  const t = f / TOTAL_FRAMES;
  let i = 0;
  for (; i < keys.length - 2; i++) {
    if (f < keys[i + 1][0]) break;
  }
  const k0 = keys[i];
  const k1 = keys[i + 1];
  const u = easeInOutCubic(seg(f, k0[0], k1[0]));
  const bx = Math.sin(t * Math.PI * 2 * 2) * 5;
  const by = Math.sin(t * Math.PI * 2 * 3) * 9;
  return {
    x: lerp(k0[1], k1[1], u) + bx,
    y: lerp(k0[2], k1[2], u) + by,
    scale: lerp(k0[3], k1[3], u)
  };
}

// -------------------------------------------------------------------------
// Color Helper (strictly transforms palette strings, no hardcoded #fff/#000)
// -------------------------------------------------------------------------
function withAlpha(color, alpha) {
  const a = clamp01(alpha);
  if (!color || typeof color !== 'string') return 'rgba(128,128,128,' + a.toFixed(4) + ')';
  const c = color.trim();
  if (c[0] === '#') {
    let r, g, b;
    if (c.length === 4) {
      r = parseInt(c[1] + c[1], 16);
      g = parseInt(c[2] + c[2], 16);
      b = parseInt(c[3] + c[3], 16);
    } else {
      r = parseInt(c.slice(1, 3), 16);
      g = parseInt(c.slice(3, 5), 16);
      b = parseInt(c.slice(5, 7), 16);
    }
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(4) + ')';
  }
  const m = c.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (m) {
    const baseA = m[4] !== undefined ? parseFloat(m[4]) : 1;
    return 'rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',' + (baseA * a).toFixed(4) + ')';
  }
  return c;
}

// -------------------------------------------------------------------------
// Geometry & Drawing Primitives
// -------------------------------------------------------------------------
function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function fillRoundRect(ctx, x, y, w, h, r, fillStyle) {
  if (w <= 0.5 || h <= 0.5) return;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function strokeRoundRect(ctx, x, y, w, h, r, strokeStyle, lineWidth) {
  if (w <= 0.5 || h <= 0.5) return;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawSoftGlow(ctx, x, y, radius, color, peakAlpha) {
  if (radius <= 1 || peakAlpha <= 0.001) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, withAlpha(color, peakAlpha));
  g.addColorStop(0.55, withAlpha(color, peakAlpha * 0.32));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawFourPointStar(ctx, cx, cy, rOuter, rInner, rot, fillStyle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const ang = (i * Math.PI) / 4;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

function drawCheckmark(ctx, cx, cy, size, color, lw, progress) {
  const p = clamp01(progress);
  if (p <= 0.01) return;
  const x0 = cx - size * 0.42;
  const y0 = cy + size * 0.04;
  const x1 = cx - size * 0.10;
  const y1 = cy + size * 0.36;
  const x2 = cx + size * 0.46;
  const y2 = cy - size * 0.34;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  if (p < 0.42) {
    const u = p / 0.42;
    ctx.lineTo(lerp(x0, x1, u), lerp(y0, y1, u));
  } else {
    const u = (p - 0.42) / 0.58;
    ctx.lineTo(x1, y1);
    ctx.lineTo(lerp(x1, x2, u), lerp(y1, y2, u));
  }
  ctx.stroke();
  ctx.restore();
}

function drawCross(ctx, cx, cy, size, color, lw, alpha) {
  if (alpha <= 0.01) return;
  const r = size * 0.36;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r);
  ctx.lineTo(cx + r, cy + r);
  ctx.moveTo(cx + r, cy - r);
  ctx.lineTo(cx - r, cy + r);
  ctx.stroke();
  ctx.restore();
}

// -------------------------------------------------------------------------
// HAJEEN ANCHOR TRACKS (1600 x 1200, exact loop at 0 and 240)
// -------------------------------------------------------------------------
const ANCHOR_TRACKS = {
  web: [
    [0,   310, 560, 1.00],
    [18,  430, 315, 0.96], // near nav bar
    [44,  430, 515, 1.00], // near hero block
    [72,  450, 625, 0.94], // near hero pill button
    [98,  465, 845, 0.95], // near card 1
    [120, 745, 765, 0.90], // gliding above card 2
    [142, 1020, 765, 0.92], // near card 3 landing
    [168, 1210, 725, 1.02], // watching sparkle ring
    [204, 380, 580, 1.00], // calm return
    [240, 310, 560, 1.00]
  ],
  video: [
    [0,   270, 665, 1.00], // resting beside waiting 5th clip
    [22,  295, 730, 0.96], // picking up 5th clip
    [48,  635, 675, 0.98], // arcing over toward timeline
    [74,  955, 815, 0.94], // dropping into slot 3
    [98,  680, 650, 0.96], // stepping back to watch playback
    [146, 620, 445, 1.00], // hovering beside phone watching sun & figure
    [188, 520, 490, 1.00], // calm hold
    [218, 340, 610, 1.00], // returning to start
    [240, 270, 665, 1.00]
  ],
  terminal: [
    [0,   300, 520, 1.00], // calm left float
    [45,  415, 420, 0.96], // watching rows 1-2
    [82,  425, 555, 0.98], // noticing row 3 error
    [106, 375, 585, 1.04], // gliding to greet the friendly bug
    [136, 335, 535, 1.02], // watching bug hop away happily
    [164, 420, 735, 0.96], // watching rows 4-6 finish
    [194, 390, 550, 1.02], // admiring green glow
    [222, 325, 525, 1.00], // calm return
    [240, 300, 520, 1.00]
  ],
  code: [
    [0,   295, 560, 1.00], // calm left float
    [34,  410, 465, 0.96], // beside top code panel diff
    [68,  410, 745, 0.96], // beside bottom code panel diff
    [92,  695, 585, 0.95], // picking up glowing puzzle piece
    [124, 945, 510, 0.98], // carrying across to architecture
    [148, 1185, 540, 0.94], // fitting piece into center gap
    [176, 980, 365, 1.02], // watching pulse & lit lines
    [212, 420, 520, 1.00], // calm return
    [240, 295, 560, 1.00]
  ]
};

function getHajeenAnchor(name, frame) {
  const f = normFrame(frame);
  const track = ANCHOR_TRACKS[name] || ANCHOR_TRACKS.web;
  return evalAnchorTrack(track, f);
}

// -------------------------------------------------------------------------
// SCENE 1: 'web' (accent '#A78BFA', soft violet)
// -------------------------------------------------------------------------
function drawWebScene(ctx, f, palette) {
  const bx = 540, by = 170, bw = 820, bh = 860, br = 26;
  const topH = 62;

  // Fade out inner content cleanly at the end of the loop (208..234)
  const contentFade = 1 - easeInOutCubic(seg(f, 208, 234));
  const contentScaleOut = lerp(1, 0.96, easeInOutCubic(seg(f, 208, 234)));

  // Soft ambient backdrop glow behind browser
  drawSoftGlow(ctx, bx + bw * 0.52, by + bh * 0.48, 520, palette.accent, 0.075);

  // Browser window shell (always present for seamless loop)
  fillRoundRect(ctx, bx, by, bw, bh, br, palette.soft);
  strokeRoundRect(ctx, bx, by, bw, bh, br, palette.line, 2.5);

  // Top bar divider
  ctx.beginPath();
  ctx.moveTo(bx + 1, by + topH);
  ctx.lineTo(bx + bw - 1, by + topH);
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 3 subtle window dots
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(bx + 34 + i * 24, by + topH * 0.5, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(palette.ink, i === 0 ? 0.28 : 0.16);
    ctx.fill();
  }

  // Centered address-bar pill
  fillRoundRect(ctx, bx + 220, by + 17, 380, 28, 14, palette.soft);
  strokeRoundRect(ctx, bx + 220, by + 17, 380, 28, 14, withAlpha(palette.line, 0.75), 1.5);
  fillRoundRect(ctx, bx + 240, by + 27, 130, 8, 4, withAlpha(palette.ink, 0.18));

  // Clip to browser viewport for inner blocks
  ctx.save();
  roundRectPath(ctx, bx + 2, by + topH + 2, bw - 4, bh - topH - 4, br - 2);
  ctx.clip();

  if (contentFade > 0.005) {
    ctx.globalAlpha *= contentFade;
    const cx = bx + bw * 0.5;
    const cy = by + topH + (bh - topH) * 0.5;
    ctx.translate(cx, cy);
    ctx.scale(contentScaleOut, contentScaleOut);
    ctx.translate(-cx, -cy);

    const padX = bx + 44;
    const innerW = bw - 88;

    // 1. Nav bar (frames 16..40)
    const navP = easeOutCubic(seg(f, 16, 40));
    if (navP > 0.005) {
      ctx.save();
      ctx.globalAlpha *= navP;
      const ny = by + topH + 30 + (1 - navP) * -22;
      fillRoundRect(ctx, padX, ny, innerW, 56, 16, palette.soft);
      strokeRoundRect(ctx, padX, ny, innerW, 56, 16, palette.line, 2);
      // Abstract logo circle
      ctx.beginPath();
      ctx.arc(padX + 30, ny + 28, 13, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(palette.accent, 0.85);
      ctx.fill();
      // 3 horizontal pill links
      for (let i = 0; i < 3; i++) {
        fillRoundRect(ctx, padX + innerW - 230 + i * 70, ny + 22, 52, 12, 6, withAlpha(palette.ink, 0.24));
      }
      ctx.restore();
    }

    // 2. Hero block (frames 42..72)
    const heroP = easeOutCubic(seg(f, 42, 72));
    const heroY = by + topH + 112;
    const heroH = 290;
    if (heroP > 0.005) {
      ctx.save();
      ctx.globalAlpha *= heroP;
      const dy = (1 - heroP) * 28;
      fillRoundRect(ctx, padX, heroY + dy, innerW, heroH, 20, palette.soft);
      strokeRoundRect(ctx, padX, heroY + dy, innerW, heroH, 20, palette.line, 2);

      // Left side abstract stacked title & body bars
      fillRoundRect(ctx, padX + 32, heroY + dy + 44, 240, 22, 11, withAlpha(palette.ink, 0.72));
      fillRoundRect(ctx, padX + 32, heroY + dy + 80, 190, 22, 11, withAlpha(palette.ink, 0.45));
      fillRoundRect(ctx, padX + 32, heroY + dy + 124, 255, 11, 5.5, withAlpha(palette.ink, 0.20));
      fillRoundRect(ctx, padX + 32, heroY + dy + 148, 215, 11, 5.5, withAlpha(palette.ink, 0.16));

      // Accent pill button (frames 66..88 with gentle overshoot)
      const btnP = seg(f, 66, 88);
      if (btnP > 0.005) {
        const btnScale = easeOutBack(btnP, 1.6);
        const btnX = padX + 32;
        const btnY = heroY + dy + 194;
        const btnW = 148;
        const btnH = 44;
        ctx.save();
        ctx.globalAlpha *= clamp01(btnP * 2);
        ctx.translate(btnX + btnW * 0.5, btnY + btnH * 0.5);
        ctx.scale(btnScale, btnScale);
        ctx.translate(-(btnX + btnW * 0.5), -(btnY + btnH * 0.5));
        drawSoftGlow(ctx, btnX + btnW * 0.5, btnY + btnH * 0.5, 90, palette.accent, 0.22);
        fillRoundRect(ctx, btnX, btnY, btnW, btnH, 22, palette.accent);
        fillRoundRect(ctx, btnX + 34, btnY + 17, 80, 10, 5, withAlpha(palette.ink, 0.22));
        ctx.restore();
      }

      // Right side geometric mountain + sun illustration frame
      const imgX = padX + innerW - 320;
      const imgY = heroY + dy + 28;
      const imgW = 290;
      const imgH = heroH - 56;
      fillRoundRect(ctx, imgX, imgY, imgW, imgH, 16, palette.soft);
      strokeRoundRect(ctx, imgX, imgY, imgW, imgH, 16, withAlpha(palette.line, 0.8), 1.8);

      ctx.save();
      roundRectPath(ctx, imgX + 1, imgY + 1, imgW - 2, imgH - 2, 15);
      ctx.clip();
      // Soft sun
      drawSoftGlow(ctx, imgX + 215, imgY + 66, 65, palette.accent, 0.30);
      ctx.beginPath();
      ctx.arc(imgX + 215, imgY + 66, 24, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(palette.accent, 0.78);
      ctx.fill();
      // Back mountain
      ctx.beginPath();
      ctx.moveTo(imgX + 95, imgY + imgH);
      ctx.lineTo(imgX + 195, imgY + 106);
      ctx.lineTo(imgX + imgW + 10, imgY + imgH);
      ctx.closePath();
      ctx.fillStyle = withAlpha(palette.ink, 0.14);
      ctx.fill();
      // Front mountain
      ctx.beginPath();
      ctx.moveTo(imgX - 10, imgY + imgH);
      ctx.lineTo(imgX + 108, imgY + 88);
      ctx.lineTo(imgX + 225, imgY + imgH);
      ctx.closePath();
      ctx.fillStyle = withAlpha(palette.ink, 0.24);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    // 3. Three small rounded cards popping in sequentially with light overshoot
    const cardStarts = [96, 118, 140];
    const cardGap = 24;
    const cardW = (innerW - cardGap * 2) / 3;
    const cardH = 266;
    const cardY = heroY + heroH + 34;

    for (let i = 0; i < 3; i++) {
      const rawP = seg(f, cardStarts[i], cardStarts[i] + 24);
      if (rawP <= 0.005) continue;
      const sc = easeOutBack(rawP, 1.55);
      const alpha = clamp01(rawP * 2.2);
      const cxCard = padX + i * (cardW + cardGap);
      const midX = cxCard + cardW * 0.5;
      const midY = cardY + cardH * 0.5;

      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.translate(midX, midY);
      ctx.scale(sc, sc);
      ctx.translate(-midX, -midY);

      fillRoundRect(ctx, cxCard, cardY, cardW, cardH, 18, palette.soft);
      strokeRoundRect(ctx, cxCard, cardY, cardW, cardH, 18, i === 2 ? withAlpha(palette.accent, 0.55) : palette.line, 2);

      // Mini thumbnail block
      fillRoundRect(ctx, cxCard + 18, cardY + 18, cardW - 36, 126, 12, i === 2 ? withAlpha(palette.accent, 0.16) : palette.soft);
      strokeRoundRect(ctx, cxCard + 18, cardY + 18, cardW - 36, 126, 12, withAlpha(palette.line, 0.65), 1.5);

      // Decorative abstract circle inside mini thumbnail
      ctx.beginPath();
      ctx.arc(cxCard + 48, cardY + 52, 13, 0, Math.PI * 2);
      ctx.fillStyle = i === 2 ? withAlpha(palette.accent, 0.72) : withAlpha(palette.ink, 0.18);
      ctx.fill();

      // Two short abstract bars
      fillRoundRect(ctx, cxCard + 18, cardY + 168, cardW - 56, 14, 7, withAlpha(palette.ink, 0.45));
      fillRoundRect(ctx, cxCard + 18, cardY + 198, cardW - 96, 11, 5.5, withAlpha(palette.ink, 0.20));
      ctx.restore();
    }

    // 4. Satisfying moment: soft sparkle ring where 3rd card clicks in (frames 158..194)
    const spP = seg(f, 158, 194);
    if (spP > 0.005 && spP < 0.995) {
      const spX = padX + 2 * (cardW + cardGap) + cardW * 0.5;
      const spY = cardY + cardH * 0.5;
      const ringEase = easeOutCubic(spP);
      const ringAlpha = Math.sin(spP * Math.PI);

      drawSoftGlow(ctx, spX, spY, 150 * ringEase + 40, palette.accent, 0.22 * ringAlpha);

      ctx.save();
      ctx.beginPath();
      ctx.arc(spX, spY, 34 + ringEase * 124, 0, Math.PI * 2);
      ctx.strokeStyle = withAlpha(palette.accent, 0.72 * ringAlpha);
      ctx.lineWidth = 2.5 * (1 - spP * 0.5);
      ctx.stroke();

      // 6 delicate 4-point star/dot particles
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + 0.35;
        const dist = 46 + ringEase * 116;
        const px = spX + Math.cos(ang) * dist;
        const py = spY + Math.sin(ang) * dist;
        const sz = (1 - spP * 0.45) * (k % 2 === 0 ? 11 : 6);
        if (k % 2 === 0) {
          drawFourPointStar(ctx, px, py, sz, sz * 0.32, ang, withAlpha(palette.accent, 0.85 * ringAlpha));
        } else {
          ctx.beginPath();
          ctx.arc(px, py, sz * 0.55, 0, Math.PI * 2);
          ctx.fillStyle = withAlpha(palette.accent, 0.75 * ringAlpha);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

// -------------------------------------------------------------------------
// SCENE 2: 'video' (accent '#FBBF24', warm amber)
// -------------------------------------------------------------------------
function drawVideoScene(ctx, f, palette) {
  // Phone geometry (tall vertical phone frame right of center)
  const px = 970, py = 120, pw = 360, ph = 660, pr = 46;
  const sx = px + 18, sy = py + 52, sw = pw - 36, sh = ph - 84, sr = 28;

  // Timeline geometry below phone
  const tx = 520, ty = 860, tw = 880, th = 140, tr = 24;
  const trackPad = 24;
  const clipGap = 16;
  const clipW = (tw - trackPad * 2 - clipGap * 4) / 5;
  const clipH = 74;
  const clipY = ty + (th - clipH) * 0.5;

  // Story phases:
  // 0..24: 5th clip rests on left
  // 24..74: Hajeen drags 5th clip in curved arc into slot 3 (index 2)
  // 74..102: calm amber burst on drop
  // 96..182: playhead sweeps left-to-right across all 5 clips; sun rises & figure steps
  // 198..236: soft reset back to exact frame 0
  const dragP = easeInOutCubic(seg(f, 24, 74));
  const dropBounce = f >= 74 && f < 96 ? easeOutBack(seg(f, 74, 90), 1.4) : 1;
  const resetP = easeInOutCubic(seg(f, 198, 236));
  const sweepRaw = easeInOutCubic(seg(f, 96, 182));
  const playProgress = sweepRaw * (1 - resetP);

  // Ambient warm glow behind phone
  drawSoftGlow(ctx, px + pw * 0.5, py + ph * 0.45, 420, palette.accent, 0.06 + playProgress * 0.08);

  // Phone outer shell
  fillRoundRect(ctx, px, py, pw, ph, pr, palette.soft);
  strokeRoundRect(ctx, px, py, pw, ph, pr, palette.line, 2.5);

  // Speaker pill at top
  fillRoundRect(ctx, px + pw * 0.5 - 36, py + 22, 72, 10, 5, withAlpha(palette.ink, 0.22));

  // Phone inner screen
  fillRoundRect(ctx, sx, sy, sw, sh, sr, palette.soft);
  strokeRoundRect(ctx, sx, sy, sw, sh, sr, withAlpha(palette.line, 0.8), 1.8);

  // Scene inside phone (clipped)
  ctx.save();
  roundRectPath(ctx, sx + 1, sy + 1, sw - 2, sh - 2, sr - 1);
  ctx.clip();

  // Sun rising along a gentle arc in sync with playhead
  const sunX = lerp(sx + 92, sx + sw - 92, playProgress);
  const sunY = lerp(sy + 310, sy + 128, Math.sin(playProgress * Math.PI * 0.65));
  drawSoftGlow(ctx, sunX, sunY, 120 + playProgress * 55, palette.accent, 0.20 + playProgress * 0.22);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  // Soft distant hill
  ctx.beginPath();
  ctx.moveTo(sx, sy + sh);
  ctx.lineTo(sx, sy + sh - 170);
  ctx.quadraticCurveTo(sx + sw * 0.62, sy + sh - 245, sx + sw, sy + sh - 155);
  ctx.lineTo(sx + sw, sy + sh);
  ctx.closePath();
  ctx.fillStyle = withAlpha(palette.ink, 0.08);
  ctx.fill();

  // Foreground curved hill line
  const hillBaseY = sy + sh - 135;
  ctx.beginPath();
  ctx.moveTo(sx, sy + sh);
  ctx.lineTo(sx, hillBaseY + 15);
  ctx.quadraticCurveTo(sx + sw * 0.45, hillBaseY - 58, sx + sw, hillBaseY + 12);
  ctx.lineTo(sx + sw, sy + sh);
  ctx.closePath();
  ctx.fillStyle = withAlpha(palette.ink, 0.14);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(sx, hillBaseY + 15);
  ctx.quadraticCurveTo(sx + sw * 0.45, hillBaseY - 58, sx + sw, hillBaseY + 12);
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Minimalist faceless figure stepping smoothly along the hill
  const figT = lerp(0.24, 0.72, playProgress);
  const figX = sx + sw * figT;
  // Quadratic Bezier Y on the hill at t = figT
  const invT = 1 - figT;
  const figGroundY = invT * invT * (hillBaseY + 15) + 2 * invT * figT * (hillBaseY - 58) + figT * figT * (hillBaseY + 12);
  const stepPhase = playProgress * Math.PI * 6;
  const bob = Math.abs(Math.sin(stepPhase)) * 5 * (playProgress > 0.01 && playProgress < 0.99 ? 1 : 0);
  const legSwing = Math.sin(stepPhase) * 12 * (playProgress > 0.01 && playProgress < 0.99 ? 1 : 0);

  ctx.save();
  ctx.translate(figX, figGroundY - bob);
  // Legs
  ctx.strokeStyle = withAlpha(palette.ink, 0.82);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -28);
  ctx.lineTo(-4 - legSwing, -2);
  ctx.moveTo(4, -28);
  ctx.lineTo(4 + legSwing, -2);
  ctx.stroke();
  // Rounded torso
  fillRoundRect(ctx, -11, -64, 22, 38, 10, withAlpha(palette.ink, 0.85));
  // Circle head (faceless)
  ctx.beginPath();
  ctx.arc(0, -78, 11.5, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(palette.ink, 0.9);
  ctx.fill();
  ctx.restore();

  ctx.restore(); // end phone screen clip

  // Timeline track below phone
  fillRoundRect(ctx, tx, ty, tw, th, tr, palette.soft);
  strokeRoundRect(ctx, tx, ty, tw, th, tr, palette.line, 2.5);

  // 4 fixed clip blocks + dashed empty slot at index 2
  for (let i = 0; i < 5; i++) {
    const cxClip = tx + trackPad + i * (clipW + clipGap);
    if (i === 2) {
      // Empty dashed gap slot
      ctx.save();
      ctx.setLineDash([8, 7]);
      strokeRoundRect(ctx, cxClip, clipY, clipW, clipH, 14, withAlpha(palette.accent, 0.55), 2);
      ctx.restore();
      continue;
    }
    fillRoundRect(ctx, cxClip, clipY, clipW, clipH, 14, palette.soft);
    strokeRoundRect(ctx, cxClip, clipY, clipW, clipH, 14, palette.line, 2);
    // Subtle waveform/bars inside clip
    fillRoundRect(ctx, cxClip + 16, clipY + 26, clipW - 32, 8, 4, withAlpha(palette.ink, 0.22));
    fillRoundRect(ctx, cxClip + 16, clipY + 42, (clipW - 32) * 0.62, 8, 4, withAlpha(palette.ink, 0.14));
  }

  // 5th clip block (warm amber) — starts waiting on left, dragged into slot 2, fades & returns on reset
  const startClipX = 215;
  const startClipY = 748;
  const targetClipX = tx + trackPad + 2 * (clipW + clipGap);
  const targetClipY = clipY;

  let c5x, c5y, c5Scale = 1, c5Alpha = 1;
  if (f < 198) {
    // Curved arc during drag
    const arcLift = Math.sin(dragP * Math.PI) * 130;
    c5x = lerp(startClipX, targetClipX, dragP);
    c5y = lerp(startClipY, targetClipY, dragP) - arcLift;
    c5Scale = f >= 74 && f < 96 ? lerp(1, dropBounce, 0.35) : 1;
  } else {
    // Soft fade out from slot and fade back in at start position for seamless loop
    const outA = 1 - easeInOutCubic(seg(f, 198, 218));
    const inA = easeInOutCubic(seg(f, 218, 238));
    if (f < 218) {
      c5x = targetClipX;
      c5y = targetClipY;
      c5Alpha = outA;
    } else {
      c5x = startClipX;
      c5y = startClipY;
      c5Alpha = inA;
    }
  }

  if (c5Alpha > 0.005) {
    ctx.save();
    ctx.globalAlpha *= c5Alpha;
    const midX = c5x + clipW * 0.5;
    const midY = c5y + clipH * 0.5;
    ctx.translate(midX, midY);
    ctx.scale(c5Scale, c5Scale);
    ctx.translate(-midX, -midY);
    drawSoftGlow(ctx, midX, midY, 85, palette.accent, 0.20);
    fillRoundRect(ctx, c5x, c5y, clipW, clipH, 14, withAlpha(palette.accent, 0.24));
    strokeRoundRect(ctx, c5x, c5y, clipW, clipH, 14, palette.accent, 2.5);
    fillRoundRect(ctx, c5x + 16, c5y + 26, clipW - 32, 8, 4, withAlpha(palette.accent, 0.85));
    fillRoundRect(ctx, c5x + 16, c5y + 42, (clipW - 32) * 0.58, 8, 4, withAlpha(palette.ink, 0.30));
    ctx.restore();
  }

  // Satisfying moment: calm amber burst on drop (frames 74..104)
  const burstP = seg(f, 74, 104);
  if (burstP > 0.005 && burstP < 0.995) {
    const bx = targetClipX + clipW * 0.5;
    const by = targetClipY + clipH * 0.5;
    const bEase = easeOutCubic(burstP);
    const bAlpha = Math.sin(burstP * Math.PI);

    drawSoftGlow(ctx, bx, by, 130 * bEase + 30, palette.accent, 0.24 * bAlpha);
    ctx.save();
    ctx.beginPath();
    ctx.arc(bx, by, 30 + bEase * 95, 0, Math.PI * 2);
    ctx.strokeStyle = withAlpha(palette.accent, 0.72 * bAlpha);
    ctx.lineWidth = 2.5 * (1 - burstP * 0.5);
    ctx.stroke();

    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const r0 = 36 + bEase * 68;
      const r1 = r0 + 14 * (1 - burstP * 0.5);
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(ang) * r0, by + Math.sin(ang) * r0);
      ctx.lineTo(bx + Math.cos(ang) * r1, by + Math.sin(ang) * r1);
      ctx.strokeStyle = withAlpha(palette.accent, 0.80 * bAlpha);
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  // Vertical playhead with rounded pill handle
  const playX = lerp(tx + trackPad, tx + tw - trackPad, playProgress);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(playX, ty - 16);
  ctx.lineTo(playX, ty + th + 12);
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  fillRoundRect(ctx, playX - 11, ty - 28, 22, 20, 8, palette.accent);
  ctx.restore();
}

// -------------------------------------------------------------------------
// SCENE 3: 'terminal' (accent '#34D399', fresh green)
// -------------------------------------------------------------------------
function drawFriendlyBug(ctx, x, y, walkCycle, alpha, palette) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);

  // Tiny moving legs (3 pairs)
  ctx.strokeStyle = withAlpha(palette.ink, 0.65);
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const swing = Math.sin(walkCycle + i * 1.4) * 4;
    ctx.beginPath();
    ctx.moveTo(i * 9, 8);
    ctx.lineTo(i * 11 + swing, 17);
    ctx.stroke();
  }

  // Rounded oval shell
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(palette.bad, 0.88);
  ctx.fill();
  ctx.strokeStyle = withAlpha(palette.ink, 0.25);
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Subtle shell spot
  ctx.beginPath();
  ctx.arc(5, -3, 3, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(palette.ink, 0.22);
  ctx.fill();

  // Small dot head (facing left)
  ctx.beginPath();
  ctx.arc(-18, 1, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(palette.ink, 0.78);
  ctx.fill();

  // Tiny curved antennae
  ctx.strokeStyle = withAlpha(palette.ink, 0.65);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-22, -4);
  ctx.quadraticCurveTo(-29, -13, -25, -16);
  ctx.moveTo(-20, -5);
  ctx.quadraticCurveTo(-24, -14, -19, -17);
  ctx.stroke();

  ctx.restore();
}

function drawTerminalScene(ctx, f, palette) {
  const tx = 530, ty = 200, tw = 840, th = 780, tr = 24;
  const topH = 58;

  const fadeOut = 1 - easeInOutCubic(seg(f, 210, 236));

  // Satisfying moment: soft green glow over & around the whole window (frames 176..218)
  const glowIn = easeOutCubic(seg(f, 176, 196));
  const glowOut = 1 - easeInOutCubic(seg(f, 204, 230));
  const winGlow = glowIn * glowOut;

  if (winGlow > 0.005) {
    drawSoftGlow(ctx, tx + tw * 0.5, ty + th * 0.5, 580, palette.accent, 0.22 * winGlow);
  }

  // Layered terminal window shell
  fillRoundRect(ctx, tx, ty, tw, th, tr, palette.soft);
  fillRoundRect(ctx, tx + 2, ty + topH, tw - 4, th - topH - 2, tr - 2, palette.soft);
  strokeRoundRect(
    ctx, tx, ty, tw, th, tr,
    winGlow > 0.01 ? withAlpha(palette.accent, lerp(0.22, 0.85, winGlow)) : palette.line,
    2.5
  );

  // Top bar divider
  ctx.beginPath();
  ctx.moveTo(tx + 1, ty + topH);
  ctx.lineTo(tx + tw - 1, ty + topH);
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 3 dots
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(tx + 34 + i * 24, ty + topH * 0.5, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(palette.ink, i === 0 ? 0.30 : 0.16);
    ctx.fill();
  }

  // 6 abstract terminal rows
  const rows = [
    { start: 10,  dur: 22, bars: [120, 190, 95] },
    { start: 34,  dur: 22, bars: [165, 130, 140] },
    { start: 58,  dur: 22, bars: [140, 210, 85], isBugRow: true },
    { start: 136, dur: 16, bars: [180, 145, 110] },
    { start: 152, dur: 16, bars: [125, 220, 90] },
    { start: 168, dur: 16, bars: [195, 155, 120] }
  ];

  const rowStartY = ty + topH + 74;
  const rowStepY = 104;
  const barStartX = tx + 86;
  const statusX = tx + tw - 70;

  ctx.save();
  ctx.globalAlpha *= fadeOut;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const ry = rowStartY + i * rowStepY;
    const p = easeOutCubic(seg(f, row.start, row.start + row.dur));
    if (p <= 0.005) continue;

    // Prompt triangle/dot
    ctx.beginPath();
    ctx.moveTo(tx + 46, ry - 7);
    ctx.lineTo(tx + 58, ry);
    ctx.lineTo(tx + 46, ry + 7);
    ctx.closePath();
    ctx.fillStyle = withAlpha(palette.accent, 0.78 * p);
    ctx.fill();

    // Abstract capsule bars typing left-to-right
    let curX = barStartX;
    const totalLen = row.bars[0] + row.bars[1] + row.bars[2] + 36;
    let remain = totalLen * p;

    for (let b = 0; b < row.bars.length; b++) {
      const bw = row.bars[b];
      const drawW = Math.max(0, Math.min(bw, remain));
      if (drawW > 2) {
        const tint = row.isBugRow && f >= 80 && f < 134
          ? withAlpha(palette.bad, b === 1 ? 0.42 : 0.24)
          : withAlpha(palette.ink, b === 0 ? 0.44 : b === 1 ? 0.26 : 0.18);
        fillRoundRect(ctx, curX, ry - 8, drawW, 16, 8, tint);
      }
      curX += bw + 18;
      remain -= (bw + 18);
    }

    // Status icon at right end of row
    const doneP = seg(f, row.start + row.dur - 4, row.start + row.dur + 10);
    if (doneP > 0.01) {
      if (row.isBugRow) {
        const fixP = easeInOutCubic(seg(f, 126, 140));
        if (fixP < 0.99) {
          drawCross(ctx, statusX, ry, 28, palette.bad, 3.2, clamp01(doneP) * (1 - fixP));
        }
        if (fixP > 0.01) {
          drawCheckmark(ctx, statusX, ry, 30, palette.ok, 3.2, fixP);
        }
      } else {
        drawCheckmark(ctx, statusX, ry, 30, palette.ok, 3.2, easeOutCubic(doneP));
      }
    }
  }

  // Soft inner green sheen during satisfying moment
  if (winGlow > 0.01) {
    fillRoundRect(ctx, tx + 2, ty + topH + 2, tw - 4, th - topH - 4, tr - 2, withAlpha(palette.accent, 0.08 * winGlow));
  }

  ctx.restore();

  // Friendly geometric bug emerging from row 3 (frames 80..146)
  const bugRowY = rowStartY + 2 * rowStepY;
  if (f >= 80 && f <= 150) {
    let bx, by, walkCycle = 0, bAlpha = 1;
    if (f < 108) {
      // Walks out from row 3 toward the left side of the terminal
      const wp = easeOutCubic(seg(f, 80, 108));
      bx = lerp(tx + 560, 445, wp);
      by = bugRowY + 4;
      walkCycle = wp * Math.PI * 10;
      bAlpha = clamp01(seg(f, 80, 86));
    } else {
      // Meets Hajeen and does 3 happy bouncy hops away to the left and fades out
      const hp = seg(f, 108, 148);
      bx = lerp(445, 190, easeInOutCubic(hp));
      const hopBounce = Math.abs(Math.sin(hp * Math.PI * 3)) * 44;
      by = bugRowY + 4 - hopBounce;
      walkCycle = hp * Math.PI * 8;
      bAlpha = 1 - easeInCubic(seg(f, 132, 148));
    }
    drawFriendlyBug(ctx, bx, by, walkCycle, bAlpha, palette);
  }
}

// -------------------------------------------------------------------------
// SCENE 4: 'code' (accent '#22D3EE', cool cyan)
// -------------------------------------------------------------------------
function drawPuzzlePiecePath(ctx, cx, cy, size) {
  const h = size * 0.5;
  const tab = size * 0.22;
  const neck = size * 0.14;
  const x0 = cx - h, y0 = cy - h;
  const x1 = cx + h, y1 = cy + h;

  ctx.beginPath();
  // Top edge with outward jigsaw tab
  ctx.moveTo(x0 + 12, y0);
  ctx.lineTo(cx - neck, y0);
  ctx.bezierCurveTo(cx - neck, y0 - tab * 1.15, cx + neck, y0 - tab * 1.15, cx + neck, y0);
  ctx.lineTo(x1 - 12, y0);
  ctx.quadraticCurveTo(x1, y0, x1, y0 + 12);

  // Right edge with outward jigsaw tab
  ctx.lineTo(x1, cy - neck);
  ctx.bezierCurveTo(x1 + tab * 1.15, cy - neck, x1 + tab * 1.15, cy + neck, x1, cy + neck);
  ctx.lineTo(x1, y1 - 12);
  ctx.quadraticCurveTo(x1, y1, x1 - 12, y1);

  // Bottom edge with inward notch
  ctx.lineTo(cx + neck, y1);
  ctx.bezierCurveTo(cx + neck, y1 - tab * 0.95, cx - neck, y1 - tab * 0.95, cx - neck, y1);
  ctx.lineTo(x0 + 12, y1);
  ctx.quadraticCurveTo(x0, y1, x0, y1 - 12);

  // Left edge with inward notch
  ctx.lineTo(x0, cy + neck);
  ctx.bezierCurveTo(x0 + tab * 0.95, cy + neck, x0 + tab * 0.95, cy - neck, x0, cy - neck);
  ctx.lineTo(x0, y0 + 12);
  ctx.quadraticCurveTo(x0, y0, x0 + 12, y0);
  ctx.closePath();
}

function drawCodeScene(ctx, f, palette) {
  const resetP = easeInOutCubic(seg(f, 206, 236));

  // Two stacked code panels on left of center (x: 520..880)
  const px = 520, pw = 360, ph = 300, pr = 22;
  const p1y = 260, p2y = 600;

  // Diff animation timings
  const diff1Out = easeInOutCubic(seg(f, 18, 42));
  const diff1In  = easeOutCubic(seg(f, 34, 58));
  const diff2Out = easeInOutCubic(seg(f, 52, 76));
  const diff2In  = easeOutCubic(seg(f, 68, 92));
  const settleTint = 1 - easeInOutCubic(seg(f, 96, 118));

  const panels = [
    {
      y: p1y,
      outP: diff1Out * (1 - resetP),
      inP: diff1In * (1 - resetP),
      rows: [
        { indent: 0,  w: 170, type: 'static' },
        { indent: 22, w: 195, type: 'out' },
        { indent: 22, w: 215, type: 'in' },
        { indent: 22, w: 150, type: 'static' },
        { indent: 0,  w: 120, type: 'static' }
      ]
    },
    {
      y: p2y,
      outP: diff2Out * (1 - resetP),
      inP: diff2In * (1 - resetP),
      rows: [
        { indent: 0,  w: 155, type: 'static' },
        { indent: 22, w: 180, type: 'static' },
        { indent: 22, w: 205, type: 'out' },
        { indent: 22, w: 225, type: 'in' },
        { indent: 0,  w: 135, type: 'static' }
      ]
    }
  ];

  for (let pIdx = 0; pIdx < panels.length; pIdx++) {
    const panel = panels[pIdx];
    fillRoundRect(ctx, px, panel.y, pw, ph, pr, palette.soft);
    strokeRoundRect(ctx, px, panel.y, pw, ph, pr, palette.line, 2.2);

    // Panel top subtle dots
    for (let d = 0; d < 3; d++) {
      ctx.beginPath();
      ctx.arc(px + 26 + d * 16, panel.y + 26, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(palette.ink, 0.20);
      ctx.fill();
    }

    // Clip inside panel for sliding diff bars
    ctx.save();
    roundRectPath(ctx, px + 4, panel.y + 44, pw - 8, ph - 50, pr - 4);
    ctx.clip();

    let slotY = panel.y + 70;
    for (let r = 0; r < panel.rows.length; r++) {
      const row = panel.rows[r];
      const baseX = px + 34 + row.indent;
      if (row.type === 'static') {
        fillRoundRect(ctx, baseX, slotY, row.w, 14, 7, withAlpha(palette.ink, 0.24));
        slotY += 44;
      } else if (row.type === 'out') {
        // Soft red tint & slide left out
        const alpha = 1 - panel.outP;
        if (alpha > 0.01) {
          const dx = -panel.outP * 90;
          const redMix = clamp01(panel.outP * 2.5);
          const col = redMix > 0.05 ? withAlpha(palette.bad, lerp(0.24, 0.65, redMix) * alpha) : withAlpha(palette.ink, 0.24 * alpha);
          fillRoundRect(ctx, baseX + dx, slotY, row.w, 14, 7, col);
        }
      } else if (row.type === 'in') {
        // Soft green tint & slide in from right, then settle to clean bar
        const alpha = panel.inP;
        if (alpha > 0.01) {
          const dx = (1 - panel.inP) * 90;
          const col = settleTint > 0.02
            ? withAlpha(palette.ok, 0.65 * settleTint * alpha)
            : withAlpha(palette.ink, 0.34 * alpha);
          fillRoundRect(ctx, baseX + dx, slotY, row.w, 14, 7, col);
          if (settleTint > 0.02 && settleTint < 0.99) {
            fillRoundRect(ctx, baseX + dx, slotY, row.w, 14, 7, withAlpha(palette.ink, 0.34 * (1 - settleTint) * alpha));
          }
        }
        slotY += 44;
      }
    }
    ctx.restore();
  }

  // Right side: 6-node architecture (center gap + 5 surrounding nodes)
  const cxArch = 1190, cyArch = 580;
  const nodes = [
    { x: cxArch,       y: cyArch - 245, w: 124, h: 68 }, // top
    { x: cxArch - 175, y: cyArch - 105, w: 112, h: 68 }, // top-left
    { x: cxArch + 175, y: cyArch - 105, w: 112, h: 68 }, // top-right
    { x: cxArch - 155, y: cyArch + 165, w: 118, h: 68 }, // bottom-left
    { x: cxArch + 155, y: cyArch + 165, w: 118, h: 68 }  // bottom-right
  ];

  // Satisfying pulse (frames 176..208)
  const pulseP = seg(f, 176, 208);
  const pulseWave = Math.sin(pulseP * Math.PI) * (1 - resetP);

  if (pulseWave > 0.005) {
    drawSoftGlow(ctx, cxArch, cyArch, 360 + pulseP * 80, palette.accent, 0.22 * pulseWave);
  }

  // Connecting lines from center to each node
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    // Base monochrome line
    ctx.beginPath();
    ctx.moveTo(cxArch, cyArch);
    ctx.lineTo(n.x, n.y);
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Sequential cyan light-up radiating outward after puzzle piece fits (frames 150..182)
    const lineStart = 150 + i * 5;
    const lineP = easeOutCubic(seg(f, lineStart, lineStart + 18)) * (1 - resetP);
    if (lineP > 0.01) {
      ctx.beginPath();
      ctx.moveTo(cxArch, cyArch);
      ctx.lineTo(lerp(cxArch, n.x, lineP), lerp(cyArch, n.y, lineP));
      ctx.strokeStyle = withAlpha(palette.accent, 0.82 + pulseWave * 0.18);
      ctx.lineWidth = 3 + pulseWave * 1.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  // Draw the 5 outer architecture nodes
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const litP = easeOutCubic(seg(f, 162 + i * 5, 174 + i * 5)) * (1 - resetP);
    const nx = n.x - n.w * 0.5;
    const ny = n.y - n.h * 0.5;

    if (pulseWave > 0.01) {
      drawSoftGlow(ctx, n.x, n.y, 75, palette.accent, 0.16 * pulseWave);
    }

    fillRoundRect(ctx, nx, ny, n.w, n.h, 16, palette.soft);
    strokeRoundRect(
      ctx, nx, ny, n.w, n.h, 16,
      litP > 0.01 ? withAlpha(palette.accent, lerp(0.22, 0.85, litP)) : palette.line,
      2.2 + pulseWave * 0.8
    );
    // Abstract inner pill bar
    fillRoundRect(ctx, nx + 20, n.y - 5, n.w - 40, 10, 5, litP > 0.01 ? withAlpha(palette.accent, 0.55 * litP) : withAlpha(palette.ink, 0.22));
  }

  // Central dashed empty puzzle-slot gap
  ctx.save();
  ctx.setLineDash([7, 6]);
  drawPuzzlePiecePath(ctx, cxArch, cyArch, 88);
  ctx.strokeStyle = withAlpha(palette.accent, 0.52);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Glowing cyan puzzle-piece block carried by Hajeen from code panels to center gap
  // Appears at frame 86..96, carried 96..148, clicks in with overshoot 148..162, fades out on reset 206..230
  const appearP = easeOutCubic(seg(f, 86, 98));
  const carryP = easeInOutCubic(seg(f, 96, 148));
  const fitOvershoot = f >= 148 && f < 166 ? easeOutBack(seg(f, 148, 164), 1.55) : 1;
  const pieceAlpha = appearP * (1 - easeInOutCubic(seg(f, 206, 232)));

  if (pieceAlpha > 0.005) {
    const startX = 740, startY = 580;
    const arcLift = Math.sin(carryP * Math.PI) * 95;
    const pxCur = lerp(startX, cxArch, carryP);
    const pyCur = lerp(startY, cyArch, carryP) - arcLift;
    const sc = lerp(0.86, 1.0, appearP) * (f >= 148 && f < 166 ? lerp(1, fitOvershoot, 0.35) : 1);

    ctx.save();
    ctx.globalAlpha *= pieceAlpha;
    ctx.translate(pxCur, pyCur);
    ctx.scale(sc, sc);
    ctx.translate(-pxCur, -pyCur);

    drawSoftGlow(ctx, pxCur, pyCur, 95 + pulseWave * 35, palette.accent, 0.26 + pulseWave * 0.18);
    drawPuzzlePiecePath(ctx, pxCur, pyCur, 88);
    ctx.fillStyle = withAlpha(palette.accent, 0.24 + pulseWave * 0.14);
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Small center dot on puzzle piece
    ctx.beginPath();
    ctx.arc(pxCur, pyCur, 7, 0, Math.PI * 2);
    ctx.fillStyle = palette.accent;
    ctx.fill();
    ctx.restore();
  }
}

// -------------------------------------------------------------------------
// PUBLIC ENGINE ENTRYPOINT
// -------------------------------------------------------------------------
function drawWelcomeScene(ctx, name, frame, palette) {
  if (!ctx || !ctx.canvas) return;
  const f = normFrame(frame);
  const pal = palette || {
    ink: '#F4F4F5',
    soft: 'rgba(255,255,255,0.10)',
    line: 'rgba(255,255,255,0.22)',
    accent: '#A78BFA',
    ok: '#34D399',
    bad: '#F87171'
  };

  ctx.save();
  ctx.scale(ctx.canvas.width / W, ctx.canvas.height / H);

  switch (name) {
    case 'web':
      drawWebScene(ctx, f, pal);
      break;
    case 'video':
      drawVideoScene(ctx, f, pal);
      break;
    case 'terminal':
      drawTerminalScene(ctx, f, pal);
      break;
    case 'code':
      drawCodeScene(ctx, f, pal);
      break;
    default:
      drawWebScene(ctx, f, pal);
      break;
  }

  ctx.restore();
}

export { drawWelcomeScene, getHajeenAnchor };

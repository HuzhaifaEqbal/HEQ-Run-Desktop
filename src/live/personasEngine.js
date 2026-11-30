// @ts-nocheck
// Hajeen's 30 personas (one per Gemini Live voice): a pure Canvas 2D engine generated with Gemini
// (brand file: HEQ Run — Hajeen Personas Engine). 512x512 space, 120-frame loops, transparent background.
// drawPersona(ctx, id, state 'idle'|'listening'|'speaking'|'thinking', frame, level 0..1, theme 'dark'|'light').
'use strict';

const PERSONAS = [
  { id: 'Zephyr',        nameAr: 'زفير',          nameEn: 'Zephyr',        traitAr: 'مشرق',        gender: 'female' },
  { id: 'Puck',          nameAr: 'بَك',           nameEn: 'Puck',          traitAr: 'مرح نشيط',    gender: 'male' },
  { id: 'Charon',        nameAr: 'شارون',         nameEn: 'Charon',        traitAr: 'هادئ واضح',   gender: 'male' },
  { id: 'Kore',          nameAr: 'كوري',          nameEn: 'Kore',          traitAr: 'حازم',        gender: 'female' },
  { id: 'Fenrir',        nameAr: 'فنرير',         nameEn: 'Fenrir',        traitAr: 'متحمس',       gender: 'male' },
  { id: 'Leda',          nameAr: 'ليدا',          nameEn: 'Leda',          traitAr: 'شابة حيوية',  gender: 'female' },
  { id: 'Orus',          nameAr: 'أوروس',         nameEn: 'Orus',          traitAr: 'رزين',        gender: 'male' },
  { id: 'Aoede',         nameAr: 'إيدي',          nameEn: 'Aoede',         traitAr: 'منسابة',      gender: 'female' },
  { id: 'Callirrhoe',    nameAr: 'كاليروي',       nameEn: 'Callirrhoe',    traitAr: 'مرتاحة',      gender: 'female' },
  { id: 'Autonoe',       nameAr: 'أوتونوي',       nameEn: 'Autonoe',       traitAr: 'مضيئة',       gender: 'female' },
  { id: 'Enceladus',     nameAr: 'إنسيلادوس',     nameEn: 'Enceladus',     traitAr: 'هامس دافئ',   gender: 'male' },
  { id: 'Iapetus',       nameAr: 'يابيتوس',       nameEn: 'Iapetus',       traitAr: 'واضح',        gender: 'male' },
  { id: 'Umbriel',       nameAr: 'أمبريل',        nameEn: 'Umbriel',       traitAr: 'هادئ لطيف',   gender: 'male' },
  { id: 'Algieba',       nameAr: 'الجبهة',        nameEn: 'Algieba',       traitAr: 'ناعم',        gender: 'male' },
  { id: 'Despina',       nameAr: 'ديسبينا',       nameEn: 'Despina',       traitAr: 'ناعمة',       gender: 'female' },
  { id: 'Erinome',       nameAr: 'إرينومي',       nameEn: 'Erinome',       traitAr: 'واضحة',       gender: 'female' },
  { id: 'Algenib',       nameAr: 'الجناح',        nameEn: 'Algenib',       traitAr: 'أجش عميق',    gender: 'male' },
  { id: 'Rasalgethi',    nameAr: 'رأس الجاثي',    nameEn: 'Rasalgethi',    traitAr: 'معلوماتي',    gender: 'male' },
  { id: 'Laomedeia',     nameAr: 'لاوميديا',      nameEn: 'Laomedeia',     traitAr: 'مبهجة',       gender: 'female' },
  { id: 'Achernar',      nameAr: 'آخر النهر',     nameEn: 'Achernar',      traitAr: 'ناعمة هادئة', gender: 'female' },
  { id: 'Alnilam',       nameAr: 'النظام',        nameEn: 'Alnilam',       traitAr: 'حازم',        gender: 'male' },
  { id: 'Schedar',       nameAr: 'الصدر',         nameEn: 'Schedar',       traitAr: 'متزن',        gender: 'male' },
  { id: 'Gacrux',        nameAr: 'غاكروكس',       nameEn: 'Gacrux',        traitAr: 'ناضجة',       gender: 'female' },
  { id: 'Pulcherrima',   nameAr: 'بولكريما',      nameEn: 'Pulcherrima',   traitAr: 'واثقة',       gender: 'female' },
  { id: 'Achird',        nameAr: 'أشيرد',         nameEn: 'Achird',        traitAr: 'ودود',        gender: 'male' },
  { id: 'Zubenelgenubi', nameAr: 'الزبانا',       nameEn: 'Zubenelgenubi', traitAr: 'عفوي',        gender: 'male' },
  { id: 'Vindemiatrix',  nameAr: 'فينديمياتريكس', nameEn: 'Vindemiatrix',  traitAr: 'لطيفة',       gender: 'female' },
  { id: 'Sadachbia',     nameAr: 'سعد الأخبية',   nameEn: 'Sadachbia',     traitAr: 'حيوي',        gender: 'male' },
  { id: 'Sadaltager',    nameAr: 'سعد التاجر',    nameEn: 'Sadaltager',    traitAr: 'متمكن',       gender: 'male' },
  { id: 'Sulafat',       nameAr: 'السلحفاة',      nameEn: 'Sulafat',       traitAr: 'دافئة',       gender: 'female' }
];

// Visual config per persona: distinct palette, silhouette, eye style, mouth capability
const SPECS = {
  Zephyr:        { c1: '#E0F7FF', c2: '#7DD3FC', c3: '#0284C7', glow: '#38BDF8', eye: '#0C4A6E', rim: '#FFFFFF', pale: true,  eyeType: 'bright',   mouth: false },
  Puck:          { c1: '#ECFCCB', c2: '#84CC16', c3: '#3F6212', glow: '#A3E635', eye: '#1A2E05', rim: '#F7FEE7', pale: false, eyeType: 'wide',     mouth: true  },
  Charon:        { c1: '#818CF8', c2: '#4338CA', c3: '#1E1B4B', glow: '#6366F1', eye: '#EEF2FF', rim: '#C7D2FE', pale: false, eyeType: 'hooded',   mouth: false },
  Kore:          { c1: '#7DD3FC', c2: '#2563EB', c3: '#172554', glow: '#3B82F6', eye: '#EFF6FF', rim: '#BAE6FD', pale: false, eyeType: 'crisp',    mouth: false },
  Fenrir:        { c1: '#FDE047', c2: '#F97316', c3: '#991B1B', glow: '#FB923C', eye: '#FFFBEB', rim: '#FEF08A', pale: false, eyeType: 'eager',    mouth: false },
  Leda:          { c1: '#A7F3D0', c2: '#10B981', c3: '#065F46', glow: '#34D399', eye: '#022C22', rim: '#ECFDF5', pale: false, eyeType: 'bright',   mouth: true  },
  Orus:          { c1: '#CBD5E1', c2: '#475569', c3: '#1E293B', glow: '#D97706', eye: '#F8FAFC', rim: '#FDE68A', pale: false, eyeType: 'steady',   mouth: false },
  Aoede:         { c1: '#CCFBF1', c2: '#14B8A6', c3: '#0F766E', glow: '#2DD4BF', eye: '#F0FDFA', rim: '#99F6E4', pale: false, eyeType: 'gentle',   mouth: false },
  Callirrhoe:    { c1: '#F5F3FF', c2: '#C7D2FE', c3: '#818CF8', glow: '#A5B4FC', eye: '#312E81', rim: '#FFFFFF', pale: true,  eyeType: 'relaxed',  mouth: false },
  Autonoe:       { c1: '#FEF9C3', c2: '#FACC15', c3: '#B45309', glow: '#FDE047', eye: '#451A03', rim: '#FFFBEB', pale: false, eyeType: 'bright',   mouth: false },
  Enceladus:     { c1: '#F0F9FF', c2: '#BAE6FD', c3: '#0369A1', glow: '#7DD3FC', eye: '#0C4A6E', rim: '#FFFFFF', pale: true,  eyeType: 'calm',     mouth: false },
  Iapetus:       { c1: '#F8FAFC', c2: '#CBD5E1', c3: '#0F172A', glow: '#94A3B8', eye: '#0F172A', rim: '#FFFFFF', pale: true,  eyeType: 'split',    mouth: false },
  Umbriel:       { c1: '#8B5CF6', c2: '#4C1D95', c3: '#1E1033', glow: '#A78BFA', eye: '#EDE9FE', rim: '#DDD6FE', pale: false, eyeType: 'calm',     mouth: false },
  Algieba:       { c1: '#FEF08A', c2: '#F59E0B', c3: '#92400E', glow: '#FBBF24', eye: '#451A03', rim: '#FEF9C3', pale: false, eyeType: 'gentle',   mouth: false },
  Despina:       { c1: '#FFF5F7', c2: '#FBCFE8', c3: '#99F6E4', glow: '#F9A8D4', eye: '#4A044E', rim: '#FFFFFF', pale: true,  eyeType: 'gentle',   mouth: false },
  Erinome:       { c1: '#F8FAFC', c2: '#BAE6FD', c3: '#38BDF8', glow: '#FDE68A', eye: '#0F172A', rim: '#FFFFFF', pale: true,  eyeType: 'clear',    mouth: false },
  Algenib:       { c1: '#57534E', c2: '#292524', c3: '#0C0A09', glow: '#EA580C', eye: '#FDBA74', rim: '#FB923C', pale: false, eyeType: 'deep',     mouth: false },
  Rasalgethi:    { c1: '#99F6E4', c2: '#0F766E', c3: '#134E4A', glow: '#2DD4BF', eye: '#F0FDFA', rim: '#CCFBF1', pale: false, eyeType: 'glasses',  mouth: false },
  Laomedeia:     { c1: '#FFE4E6', c2: '#FB7185', c3: '#BE123C', glow: '#FDA4AF', eye: '#4C0519', rim: '#FFF1F2', pale: false, eyeType: 'wide',     mouth: true  },
  Achernar:      { c1: '#ECFEFF', c2: '#A5F3FC', c3: '#0891B2', glow: '#22D3EE', eye: '#164E63', rim: '#FFFFFF', pale: true,  eyeType: 'relaxed',  mouth: false },
  Alnilam:       { c1: '#38BDF8', c2: '#1D4ED8', c3: '#0F172A', glow: '#60A5FA', eye: '#E0F2FE', rim: '#93C5FD', pale: false, eyeType: 'crisp',    mouth: false },
  Schedar:       { c1: '#99F6E4', c2: '#0D9488', c3: '#115E59', glow: '#5EEAD4', eye: '#F0FDFA', rim: '#CCFBF1', pale: false, eyeType: 'steady',   mouth: false },
  Gacrux:        { c1: '#FCA5A5', c2: '#B91C1C', c3: '#450A0A', glow: '#F59E0B', eye: '#FEF3C7', rim: '#FDE68A', pale: false, eyeType: 'almond',   mouth: false },
  Pulcherrima:   { c1: '#F5D0FE', c2: '#C026D3', c3: '#581C87', glow: '#E879F9', eye: '#FDF4FF', rim: '#FDE68A', pale: false, eyeType: 'regal',    mouth: false },
  Achird:        { c1: '#FFEDD5', c2: '#FB923C', c3: '#C2410C', glow: '#FDBA74', eye: '#431407', rim: '#FFF7ED', pale: false, eyeType: 'happy',    mouth: true  },
  Zubenelgenubi: { c1: '#BAE6FD', c2: '#0284C7', c3: '#0C4A6E', glow: '#38BDF8', eye: '#F0F9FF', rim: '#E0F2FE', pale: false, eyeType: 'wide',     mouth: true  },
  Vindemiatrix:  { c1: '#F3E8FF', c2: '#C084FC', c3: '#6B21A8', glow: '#D8B4FE', eye: '#3B0764', rim: '#FAF5FF', pale: true,  eyeType: 'gentle',   mouth: false },
  Sadachbia:     { c1: '#A5F3FC', c2: '#06B6D4', c3: '#155E75', glow: '#FACC15', eye: '#ECFEFF', rim: '#FEF08A', pale: false, eyeType: 'eager',    mouth: false },
  Sadaltager:    { c1: '#93C5FD', c2: '#1E40AF', c3: '#172554', glow: '#FBBF24', eye: '#FEF9C3', rim: '#FDE68A', pale: false, eyeType: 'steady',   mouth: false },
  Sulafat:       { c1: '#FFEDD5', c2: '#FDA4AF', c3: '#E11D48', glow: '#FB7185', eye: '#4C0519', rim: '#FFF1F2', pale: false, eyeType: 'gentle',   mouth: true  }
};

// -------------------------------------------------------------------------
// Helpers (pure, deterministic)
// -------------------------------------------------------------------------
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function withAlpha(hex, a) {
  const alpha = clamp(a, 0, 1);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha.toFixed(4) + ')';
}

function drawRadialGlow(ctx, x, y, r, hex, peakAlpha) {
  if (r <= 1 || peakAlpha <= 0.001) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, withAlpha(hex, peakAlpha));
  g.addColorStop(0.5, withAlpha(hex, peakAlpha * 0.35));
  g.addColorStop(1, withAlpha(hex, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawFourPointStar(ctx, x, y, rOut, rIn, rot, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = (i * Math.PI) / 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function drawHeartPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.85);
  ctx.bezierCurveTo(cx - s * 1.25, cy + s * 0.15, cx - s * 1.1, cy - s * 0.9, cx, cy - s * 0.25);
  ctx.bezierCurveTo(cx + s * 1.1, cy - s * 0.9, cx + s * 1.25, cy + s * 0.15, cx, cy + s * 0.85);
  ctx.closePath();
}

function orbGradient(ctx, cx, cy, r, spec, isLight) {
  const g = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.36, r * 0.08, cx, cy, r * 1.05);
  g.addColorStop(0, spec.c1);
  g.addColorStop(0.58, spec.c2);
  g.addColorStop(1, spec.c3);
  return g;
}

function applyRim(ctx, spec, isLight) {
  ctx.strokeStyle = isLight
    ? (spec.pale ? withAlpha(spec.c3, 0.55) : withAlpha(spec.c3, 0.38))
    : withAlpha(spec.rim, 0.55);
  ctx.lineWidth = isLight ? 3.5 : 3;
  ctx.stroke();
}

// -------------------------------------------------------------------------
// State Dynamics (120-frame seamless loop)
// -------------------------------------------------------------------------
function getBlinkFactor(f, id) {
  // Smooth deterministic blink; slower & dignified for Gacrux
  const start = id === 'Gacrux' ? 76 : 84;
  const dur = id === 'Gacrux' ? 18 : 10;
  if (f < start || f > start + dur) return 1;
  const u = (f - start) / dur;
  return 1 - Math.sin(u * Math.PI);
}

function drawStateBackEffects(ctx, state, tau, f, lvl, spec, isLight) {
  // Soft contact shadow on light theme for clear lift
  if (isLight) {
    drawRadialGlow(ctx, 256, 396, 130, '#18181B', spec.pale ? 0.14 : 0.11);
  }

  // Outer ambient aura
  const auraBase = isLight ? 0.18 : 0.28;
  const auraBoost = state === 'speaking' ? lvl * 0.22 : (state === 'listening' ? 0.08 : 0);
  const auraR = 215 + Math.sin(tau) * 10 + (state === 'speaking' ? lvl * 28 : 0);
  drawRadialGlow(ctx, 256, 256, auraR, spec.glow, auraBase + auraBoost);

  // Listening: 3 staggered concentric sonar rings pulsing outward smoothly
  if (state === 'listening') {
    for (let i = 0; i < 3; i++) {
      const p = ((f / 120) + i / 3) % 1;
      const rr = 148 + p * 98;
      const alpha = Math.sin(p * Math.PI) * (isLight ? 0.45 : 0.52);
      ctx.beginPath();
      ctx.arc(256, 256, rr, 0, Math.PI * 2);
      ctx.strokeStyle = withAlpha(spec.glow, alpha);
      ctx.lineWidth = 3.5 * (1 - p * 0.5);
      ctx.stroke();
    }
  }
}

function drawStateFrontEffects(ctx, state, tau, lvl, spec, isLight) {
  // Thinking: 3 small luminous orbiting dots revolving around upper silhouette
  if (state === 'thinking') {
    for (let i = 0; i < 3; i++) {
      const ang = tau + (i * Math.PI * 2) / 3;
      const dx = 256 + Math.cos(ang) * 110;
      const dy = 112 + Math.sin(ang) * 28;
      const depth = (Math.sin(ang) + 1) * 0.5; // 0..1
      const r = 6 + depth * 4.5;
      drawRadialGlow(ctx, dx, dy, r * 2.8, spec.glow, 0.45);
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fillStyle = isLight ? spec.c3 : spec.rim;
      ctx.fill();
    }
  }
}

// -------------------------------------------------------------------------
// Eyes & Mouth / Voice Core
// -------------------------------------------------------------------------
function drawEyesAndVoice(ctx, id, spec, state, f, tau, lvl, isLight) {
  const blink = state === 'idle' ? getBlinkFactor(f, id) : 1;
  const eyeOpen = state === 'listening' ? 1.18 : blink;
  const lookX = state === 'thinking' ? Math.sin(tau) * 14 : 0;
  const lookY = state === 'thinking' ? -16 : (state === 'listening' ? -4 : 0);
  const eyeScale = state === 'listening' ? 1.10 : 1;

  const spacing = id === 'Orus' ? 48 : (id === 'Leda' ? 38 : 44);
  const ey = (id === 'Aoede' ? 270 : 246) + lookY;
  const lx = 256 - spacing + lookX;
  const rx = 256 + spacing + lookX;

  // Speaking: mouthless ethereal voice core glow
  if (state === 'speaking' && !spec.mouth && lvl > 0.02) {
    drawRadialGlow(ctx, 256, ey + 44, 24 + lvl * 52, spec.rim, 0.25 + lvl * 0.55);
    ctx.beginPath();
    ctx.arc(256, ey + 44, 6 + lvl * 14, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(spec.rim, 0.45 + lvl * 0.45);
    ctx.fill();
  }

  // Draw pair of eyes
  const eyes = [
    { x: lx, side: -1 },
    { x: rx, side: 1 }
  ];

  for (let i = 0; i < 2; i++) {
    const ex = eyes[i].x;
    const side = eyes[i].side;
    let fillCol = spec.eye;
    if (spec.eyeType === 'split') {
      fillCol = side < 0 ? '#0F172A' : '#F8FAFC';
    }

    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(eyeScale, eyeScale);

    if (eyeOpen < 0.18) {
      // Closed calm blink arc
      ctx.beginPath();
      ctx.arc(0, 2, 13, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.strokeStyle = fillCol;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (spec.eyeType === 'hooded') {
      // Charon: calm half-closed hooded eyes
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 15 * eyeOpen, 0, 0, Math.PI * 2);
      ctx.fillStyle = fillCol;
      ctx.fill();
      // Soft upper lid cut
      ctx.beginPath();
      ctx.ellipse(0, -10, 17, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = spec.c2;
      ctx.fill();
    } else if (spec.eyeType === 'almond' || spec.eyeType === 'regal') {
      // Gacrux & Pulcherrima: wise almond eyes
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.quadraticCurveTo(0, -14 * eyeOpen, 15, 0);
      ctx.quadraticCurveTo(0, 14 * eyeOpen, -15, 0);
      ctx.closePath();
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(4, -3, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha('#FFFFFF', 0.85);
      ctx.fill();
    } else if (spec.eyeType === 'happy') {
      // Achird: warm friendly rounded eyes
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 14 * eyeOpen, 0, 0, Math.PI * 2);
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(4, -4, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    } else {
      // Clean friendly orb eyes
      const rw = spec.eyeType === 'wide' ? 14 : (spec.eyeType === 'crisp' ? 12 : 13);
      const rh = (spec.eyeType === 'wide' ? 17 : (spec.eyeType === 'relaxed' ? 11 : 15)) * eyeOpen;
      ctx.beginPath();
      ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      ctx.fillStyle = fillCol;
      ctx.fill();
      // Specular dot
      if (rh > 5) {
        ctx.beginPath();
        ctx.arc(rw * 0.28, -rh * 0.28, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha('#FFFFFF', spec.eyeType === 'split' && side > 0 ? 0.5 : 0.85);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Achird rosy cheeks + wide smile (always friendly, opens more when speaking)
  if (id === 'Achird') {
    drawRadialGlow(ctx, lx - 16, ey + 24, 24, '#FB7185', 0.55);
    drawRadialGlow(ctx, rx + 16, ey + 24, 24, '#FB7185', 0.55);
  }

  // Friendly mouth for characters that suit a mouth
  if (spec.mouth) {
    const mx = 256 + lookX * 0.5;
    const my = ey + 36;
    const open = state === 'speaking' ? lvl : 0;
    ctx.save();
    if (open > 0.08) {
      ctx.beginPath();
      ctx.ellipse(mx, my + 2, 14 + open * 10, 4 + open * 16, 0, 0, Math.PI * 2);
      ctx.fillStyle = spec.eye;
      ctx.fill();
    } else {
      ctx.beginPath();
      const w = id === 'Achird' ? 26 : 16;
      ctx.arc(mx, my - 4, w * 0.65, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.strokeStyle = spec.eye;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rasalgethi signature small round metallic glasses
  if (id === 'Rasalgethi') {
    const frameCol = isLight ? '#1E293B' : '#E2E8F0';
    ctx.save();
    ctx.strokeStyle = frameCol;
    ctx.lineWidth = 5;
    ctx.fillStyle = withAlpha('#FFFFFF', 0.14);
    // Left lens
    ctx.beginPath();
    ctx.arc(lx, ey, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Right lens
    ctx.beginPath();
    ctx.arc(rx, ey, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Bridge
    ctx.beginPath();
    ctx.moveTo(lx + 28, ey);
    ctx.quadraticCurveTo(256 + lookX, ey - 6, rx - 28, ey);
    ctx.stroke();
    // Diagonal lens glints
    ctx.strokeStyle = withAlpha('#FFFFFF', 0.55);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx - 13, ey - 10);
    ctx.lineTo(lx - 4, ey - 18);
    ctx.moveTo(rx - 13, ey - 10);
    ctx.lineTo(rx - 4, ey - 18);
    ctx.stroke();
    ctx.restore();
  }
}

// -------------------------------------------------------------------------
// Core Body & Signature Details for All 30 Personas
// -------------------------------------------------------------------------
function drawPersonaBody(ctx, id, spec, tau, lvl, isLight) {
  const cx = 256, cy = 256;
  const R = id === 'Leda' ? 128 : (id === 'Orus' ? 136 : 142);

  // --- BACK SIGNATURE ELEMENTS (drawn behind body) ---
  if (id === 'Algieba') {
    // 12 soft rounded sun rays
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tau * 0.25);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pulse = Math.sin(tau * 2 + i) * 5;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -(R + 24 + pulse), 16, 30, 0, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(spec.c2, isLight ? 0.85 : 0.78);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  } else if (id === 'Vindemiatrix') {
    // Symmetrical halo of 8 translucent flower petals
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(tau) * 0.08);
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i / 8) * Math.PI * 2);
      ctx.beginPath();
      ctx.ellipse(0, -(R + 22), 26, 36, 0, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(spec.c2, isLight ? 0.55 : 0.45);
      ctx.fill();
      ctx.strokeStyle = withAlpha(spec.c3, isLight ? 0.35 : 0.45);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (id === 'Orus') {
    // Back half of tilted planetary ring
    ctx.save();
    ctx.translate(cx, cy + 8);
    ctx.rotate(-0.26);
    ctx.beginPath();
    ctx.ellipse(0, 0, 212, 56, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = withAlpha('#F59E0B', isLight ? 0.85 : 0.75);
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.restore();
  } else if (id === 'Sadaltager') {
    // Stylized open-book-like geometric wing silhouette at base/sides
    ctx.save();
    ctx.fillStyle = withAlpha('#FBBF24', isLight ? 0.92 : 0.85);
    ctx.strokeStyle = withAlpha('#1E3A8A', 0.45);
    ctx.lineWidth = 3;
    // Left wing page
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy + 95);
    ctx.quadraticCurveTo(cx - 135, cy + 115, cx - 195, cy + 30);
    ctx.quadraticCurveTo(cx - 145, cy + 165, cx - 10, cy + 145);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Right wing page
    ctx.beginPath();
    ctx.moveTo(cx + 20, cy + 95);
    ctx.quadraticCurveTo(cx + 135, cy + 115, cx + 195, cy + 30);
    ctx.quadraticCurveTo(cx + 145, cy + 165, cx + 10, cy + 145);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (id === 'Achernar') {
    // Soft expanding concentric water ripple rings underneath
    for (let i = 0; i < 2; i++) {
      const p = ((tau / (Math.PI * 2)) + i * 0.5) % 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 128, 85 + p * 115, 22 + p * 26, 0, 0, Math.PI * 2);
      ctx.strokeStyle = withAlpha(spec.c3, Math.sin(p * Math.PI) * (isLight ? 0.65 : 0.55));
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  } else if (id === 'Schedar') {
    // Sleek glowing floating saucer/plate disc underneath
    const plateY = cy + 164 - Math.sin(tau) * 5;
    drawRadialGlow(ctx, cx, plateY, 85, spec.glow, 0.35);
    ctx.beginPath();
    ctx.ellipse(cx, plateY, 108, 22, 0, 0, Math.PI * 2);
    ctx.fillStyle = isLight ? '#0F766E' : '#5EEAD4';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, plateY - 4, 86, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha('#FFFFFF', 0.45);
    ctx.fill();
  }

  // --- MAIN BODY SILHOUETTE ---
  if (id === 'Kore') {
    // Crisp faceted octagonal gem-like orb
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = cx + Math.cos(a) * (R + 6);
      const py = cy + Math.sin(a) * (R + 6);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = orbGradient(ctx, cx, cy, R, spec, isLight);
    ctx.fill();
    applyRim(ctx, spec, isLight);
    // Inner gem bevel facet
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = cx + Math.cos(a) * (R * 0.72);
      const py = cy + Math.sin(a) * (R * 0.72);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = withAlpha('#FFFFFF', 0.35);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  } else if (id === 'Aoede') {
    // Graceful teardrop-shaped orb tapering upward-right with flowing tail glow
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 178 + Math.sin(tau) * 6);
    ctx.bezierCurveTo(cx + 145, cy - 60, cx + 152, cy + 145, cx, cy + 150);
    ctx.bezierCurveTo(cx - 152, cy + 145, cx - 135, cy - 50, cx + 12, cy - 178 + Math.sin(tau) * 6);
    ctx.closePath();
    ctx.fillStyle = orbGradient(ctx, cx, cy + 20, R, spec, isLight);
    ctx.fill();
    applyRim(ctx, spec, isLight);
    ctx.restore();
  } else if (id === 'Callirrhoe') {
    // Soft scalloped fluffy cloud-shaped orb
    const puffs = [
      [0, 0, 118], [-82, 18, 66], [82, 18, 66],
      [-56, -68, 64], [56, -68, 64], [0, -86, 62],
      [-46, 78, 58], [46, 78, 58]
    ];
    ctx.save();
    ctx.fillStyle = orbGradient(ctx, cx, cy, R + 16, spec, isLight);
    ctx.beginPath();
    for (let i = 0; i < puffs.length; i++) {
      ctx.moveTo(cx + puffs[i][0] + puffs[i][2], cy + puffs[i][1]);
      ctx.arc(cx + puffs[i][0], cy + puffs[i][1], puffs[i][2], 0, Math.PI * 2);
    }
    ctx.fill();
    if (isLight) {
      ctx.strokeStyle = withAlpha(spec.c3, 0.35);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  } else if (id === 'Algenib') {
    // Rugged volcanic basalt rocky rounded polygon with glowing lava cracks
    const pts = 11;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const jitter = ((i * 37) % 19) - 9; // deterministic rockiness
      const rr = R + jitter * 1.4;
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = orbGradient(ctx, cx, cy, R, spec, isLight);
    ctx.fill();
    ctx.strokeStyle = withAlpha('#EA580C', 0.65);
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Subtle glowing ember cracks
    const emberA = 0.55 + Math.sin(tau * 2) * 0.25 + lvl * 0.2;
    ctx.strokeStyle = withAlpha('#FB923C', emberA);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 105, cy + 55);
    ctx.lineTo(cx - 62, cy + 32);
    ctx.lineTo(cx - 42, cy + 68);
    ctx.moveTo(cx + 98, cy - 48);
    ctx.lineTo(cx + 64, cy - 22);
    ctx.lineTo(cx + 82, cy + 16);
    ctx.stroke();
    ctx.restore();
  } else if (id === 'Erinome') {
    // Clear translucent glass orb with glowing warm inner core
    ctx.save();
    const coreR = 52 + Math.sin(tau) * 6 + lvl * 14;
    drawRadialGlow(ctx, cx, cy + 10, coreR * 1.9, '#FDE047', 0.65);
    ctx.beginPath();
    ctx.arc(cx, cy + 10, coreR * 0.58, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF9C3';
    ctx.fill();

    // Glass shell
    const g = ctx.createRadialGradient(cx - 45, cy - 50, 15, cx, cy, R);
    g.addColorStop(0, withAlpha('#FFFFFF', isLight ? 0.55 : 0.35));
    g.addColorStop(0.7, withAlpha('#38BDF8', isLight ? 0.20 : 0.14));
    g.addColorStop(1, withAlpha('#0284C7', isLight ? 0.42 : 0.32));
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    applyRim(ctx, spec, isLight);

    // Crisp curved glass highlight reflection
    ctx.beginPath();
    ctx.arc(cx, cy, R - 18, Math.PI * 1.12, Math.PI * 1.48);
    ctx.strokeStyle = withAlpha('#FFFFFF', 0.85);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  } else {
    // Standard rounded friendly orb (Orus slightly wider)
    const rx = id === 'Orus' ? R * 1.08 : R;
    const ry = id === 'Orus' ? R * 0.94 : R;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = orbGradient(ctx, cx, cy, R, spec, isLight);
    ctx.fill();
    applyRim(ctx, spec, isLight);

    // Iapetus: clean curved two-tone Yin-Yang split
    if (id === 'Iapetus') {
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(cx, cy - R - 10);
      ctx.bezierCurveTo(cx + 55, cy - R * 0.4, cx - 55, cy + R * 0.4, cx, cy + R + 10);
      ctx.lineTo(cx + R + 20, cy + R + 10);
      ctx.lineTo(cx + R + 20, cy - R - 10);
      ctx.closePath();
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      applyRim(ctx, spec, isLight);
    }

    // Umbriel: glowing silver-lavender crescent moon shadow along right side
    if (id === 'Umbriel') {
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.arc(cx + 56, cy - 6, R * 0.92, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha('#0F0720', 0.58);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 42, cy - 6, R * 0.95, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.strokeStyle = withAlpha('#DDD6FE', 0.7);
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }

    // Despina: gliding pearl shimmer arc
    if (id === 'Despina') {
      ctx.save();
      ctx.clip();
      const sx = cx - 160 + ((tau / (Math.PI * 2)) * 320);
      ctx.beginPath();
      ctx.moveTo(sx, cy - R);
      ctx.lineTo(sx + 55, cy - R);
      ctx.lineTo(sx - 25, cy + R);
      ctx.lineTo(sx - 80, cy + R);
      ctx.closePath();
      ctx.fillStyle = withAlpha('#FFFFFF', 0.32);
      ctx.fill();
      ctx.restore();
    }

    // Sulafat: soft glowing rounded heart emblem in core
    if (id === 'Sulafat') {
      const hs = 30 + Math.sin(tau * 2) * 3 + lvl * 8;
      drawRadialGlow(ctx, cx, cy + 44, hs * 2.1, '#FFF1F2', 0.55);
      drawHeartPath(ctx, cx, cy + 44, hs);
      ctx.fillStyle = withAlpha('#FFF1F2', 0.85);
      ctx.fill();
    }

    // Soft top-left highlight sheen
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.34, cy - ry * 0.40, rx * 0.24, ry * 0.13, -0.55, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha('#FFFFFF', spec.pale ? 0.55 : 0.28);
    ctx.fill();
    ctx.restore();
  }

  // --- FRONT SIGNATURE DETAILS (drawn in front of body) ---
  if (id === 'Zephyr') {
    // Sweeping curved wind swirl ribbon
    ctx.save();
    ctx.strokeStyle = isLight ? withAlpha('#0284C7', 0.72) : withAlpha('#E0F2FE', 0.85);
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    const shift = Math.sin(tau) * 8;
    ctx.beginPath();
    ctx.moveTo(cx - 172, cy + 16 + shift);
    ctx.bezierCurveTo(cx - 90, cy - 68, cx + 65, cy - 115, cx + 158, cy - 58 - shift);
    ctx.bezierCurveTo(cx + 195, cy - 35, cx + 178, cy + 8, cx + 142, cy - 10 - shift);
    ctx.stroke();
    ctx.restore();
  } else if (id === 'Puck') {
    // Playful double tuft/cowlick popping on top
    const wag = Math.sin(tau * 2) * 0.12;
    ctx.save();
    ctx.translate(cx, cy - R + 6);
    ctx.rotate(wag);
    ctx.fillStyle = spec.c2;
    ctx.strokeStyle = spec.c3;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, 6);
    ctx.quadraticCurveTo(-28, -56, 8, -62);
    ctx.quadraticCurveTo(-4, -24, 10, -14);
    ctx.quadraticCurveTo(32, -48, 52, -32);
    ctx.quadraticCurveTo(26, -6, 20, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (id === 'Fenrir') {
    // Two pointed animated ear-flames flickering rhythmically
    const flick = Math.sin(tau * 3) * 8;
    const ears = [-1, 1];
    for (let i = 0; i < 2; i++) {
      const s = ears[i];
      ctx.save();
      ctx.translate(cx + s * 84, cy - 96);
      ctx.rotate(s * 0.25);
      ctx.beginPath();
      ctx.moveTo(-28, 22);
      ctx.quadraticCurveTo(-18, -32, s * 6 + flick * 0.4, -76 - Math.abs(flick));
      ctx.quadraticCurveTo(26, -24, 28, 22);
      ctx.closePath();
      ctx.fillStyle = '#F97316';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-14, 16);
      ctx.quadraticCurveTo(-6, -16, s * 4, -46);
      ctx.quadraticCurveTo(14, -14, 14, 16);
      ctx.closePath();
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
      ctx.restore();
    }
  } else if (id === 'Leda') {
    // Cute curved stem & sprouting bright green leaf on top
    const sway = Math.sin(tau) * 0.12;
    ctx.save();
    ctx.translate(cx, cy - R + 4);
    ctx.rotate(sway);
    ctx.strokeStyle = '#065F46';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(-6, -28, 8, -42);
    ctx.stroke();
    // Leaf
    ctx.beginPath();
    ctx.moveTo(6, -38);
    ctx.quadraticCurveTo(56, -72, 68, -22);
    ctx.quadraticCurveTo(32, -6, 6, -38);
    ctx.closePath();
    ctx.fillStyle = '#34D399';
    ctx.fill();
    ctx.strokeStyle = '#065F46';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  } else if (id === 'Orus') {
    // Front half of tilted planetary ring
    ctx.save();
    ctx.translate(cx, cy + 8);
    ctx.rotate(-0.26);
    ctx.beginPath();
    ctx.ellipse(0, 0, 212, 56, 0, 0, Math.PI);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 212, 56, 0, 0.08, Math.PI - 0.08);
    ctx.strokeStyle = withAlpha('#FEF3C7', 0.6);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  } else if (id === 'Autonoe') {
    // Gleaming 4-point star sparkle hovering at upper-right shoulder
    const sx = cx + 118, sy = cy - 114;
    const sc = 1 + Math.sin(tau * 2) * 0.16;
    drawRadialGlow(ctx, sx, sy, 52 * sc, '#FEF08A', 0.65);
    drawFourPointStar(ctx, sx, sy, 36 * sc, 11 * sc, Math.sin(tau) * 0.2, isLight ? '#D97706' : '#FFFBEB');
  } else if (id === 'Enceladus') {
    // Soft drifting translucent mist clouds curling around lower edge
    const drift = Math.sin(tau) * 14;
    ctx.save();
    const mistCol = isLight ? withAlpha('#0284C7', 0.22) : withAlpha('#E0F2FE', 0.34);
    ctx.fillStyle = mistCol;
    const puffs = [[-78 + drift, 126, 44], [-18 + drift * 0.6, 138, 52], [46 - drift * 0.7, 134, 48], [94 - drift, 120, 36]];
    ctx.beginPath();
    for (let i = 0; i < puffs.length; i++) {
      ctx.moveTo(cx + puffs[i][0] + puffs[i][2], cy + puffs[i][1]);
      ctx.arc(cx + puffs[i][0], cy + puffs[i][1], puffs[i][2], 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  } else if (id === 'Laomedeia') {
    // Two cute small bobbing mini-orb satellites bouncing in opposite phase
    const b1 = Math.sin(tau * 2) * 16;
    const b2 = Math.sin(tau * 2 + Math.PI) * 16;
    const sats = [[cx - 178, cy - 18 + b1, 24], [cx + 178, cy + 12 + b2, 20]];
    for (let i = 0; i < 2; i++) {
      drawRadialGlow(ctx, sats[i][0], sats[i][1], sats[i][2] * 2, spec.glow, 0.4);
      ctx.beginPath();
      ctx.arc(sats[i][0], sats[i][1], sats[i][2], 0, Math.PI * 2);
      ctx.fillStyle = spec.c2;
      ctx.fill();
      applyRim(ctx, spec, isLight);
    }
  } else if (id === 'Alnilam') {
    // Neat slanted belt of 3 bright glowing star dots across lower torso
    ctx.save();
    ctx.translate(cx, cy + 56);
    ctx.rotate(-0.18);
    ctx.beginPath();
    ctx.moveTo(-112, 0);
    ctx.lineTo(112, 0);
    ctx.strokeStyle = withAlpha('#93C5FD', 0.45);
    ctx.lineWidth = 4;
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      const dx = i * 44;
      drawRadialGlow(ctx, dx, 0, 22, '#E0F2FE', 0.75);
      ctx.beginPath();
      ctx.arc(dx, 0, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }
    ctx.restore();
  } else if (id === 'Pulcherrima') {
    // Sleek floating minimalist 3-peak crown of light
    const hover = Math.sin(tau) * 5;
    ctx.save();
    ctx.translate(cx, cy - R - 18 + hover);
    drawRadialGlow(ctx, 0, -14, 65, '#FDE047', 0.45);
    ctx.beginPath();
    ctx.moveTo(-48, 12);
    ctx.lineTo(-56, -26);
    ctx.lineTo(-22, -6);
    ctx.lineTo(0, -40);
    ctx.lineTo(22, -6);
    ctx.lineTo(56, -26);
    ctx.lineTo(48, 12);
    ctx.closePath();
    ctx.fillStyle = '#FBBF24';
    ctx.fill();
    ctx.strokeStyle = isLight ? '#92400E' : '#FEF9C3';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  } else if (id === 'Zubenelgenubi') {
    // Sleek sporty curved cap-like swoosh visor across upper forehead
    ctx.save();
    ctx.translate(cx, cy - 78);
    ctx.rotate(-0.14);
    ctx.beginPath();
    ctx.moveTo(-124, 10);
    ctx.quadraticCurveTo(0, -46, 148, 14);
    ctx.quadraticCurveTo(22, -4, -124, 10);
    ctx.closePath();
    ctx.fillStyle = isLight ? '#0369A1' : '#E0F2FE';
    ctx.fill();
    ctx.restore();
  } else if (id === 'Sadachbia') {
    // Dynamic curved trail of flickering tiny diamond sparks
    for (let i = 0; i < 6; i++) {
      const p = (i / 6);
      const ang = -0.8 + p * 2.4 + tau;
      const rr = R + 28 + Math.sin(tau * 2 + i) * 6;
      const sx = cx + Math.cos(ang) * rr;
      const sy = cy + Math.sin(ang) * rr;
      const sz = 7 + (1 - p) * 11;
      drawFourPointStar(ctx, sx, sy, sz, sz * 0.35, ang, i % 2 === 0 ? '#FACC15' : '#22D3EE');
    }
  }
}

// -------------------------------------------------------------------------
// PUBLIC ENGINE ENTRYPOINT
// -------------------------------------------------------------------------
function drawPersona(ctx, id, state, frame, level, theme) {
  if (!ctx || !ctx.canvas) return;

  const spec = SPECS[id] || SPECS.Charon;
  const st = (state === 'listening' || state === 'speaking' || state === 'thinking') ? state : 'idle';
  const f = ((Math.floor(frame || 0) % 120) + 120) % 120;
  const t = f / 120;
  const tau = t * Math.PI * 2;
  const lvl = st === 'speaking' ? clamp(Number(level) || 0, 0, 1) : 0;
  const isLight = theme === 'light';

  ctx.save();
  ctx.scale(ctx.canvas.width / 512, ctx.canvas.height / 512);

  // 1. Back effects (shadow, aura, listening sonar rings)
  drawStateBackEffects(ctx, st, tau, f, lvl, spec, isLight);

  // 2. Body transform (breathing, hover, speaking pulse, thinking tilt, Zubenelgenubi jaunty tilt)
  const hoverY = Math.sin(tau) * (id === 'Puck' ? 10 : 6);
  const breathe = 1 + Math.sin(tau) * 0.022 + (st === 'speaking' ? lvl * 0.065 : 0);
  const tilt = (id === 'Zubenelgenubi' ? -0.11 : 0) + (st === 'thinking' ? Math.sin(tau) * 0.06 : 0);

  ctx.save();
  ctx.translate(256, 256 + hoverY);
  ctx.rotate(tilt);
  ctx.scale(breathe, breathe);
  ctx.translate(-256, -256);

  drawPersonaBody(ctx, id, spec, tau, lvl, isLight);
  drawEyesAndVoice(ctx, id, spec, st, f, tau, lvl, isLight);

  ctx.restore();

  // 3. Front effects (thinking orbiting dots)
  drawStateFrontEffects(ctx, st, tau, lvl, spec, isLight);

  ctx.restore();
}
  
export { PERSONAS, drawPersona };

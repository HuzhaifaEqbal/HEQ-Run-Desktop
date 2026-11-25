---
name: تصميم-مواقع
title: تصميم مواقع متناسق
description: صفحة هبوط أو موقع بنظام تصميم واحد: مسافات، ألوان، خط، وأقسام نظيفة بدل كروت كثيرة غير متناسقة
---
# Skill: a consistent, professional web page

The usual failure: every section is a different card style, sizes and radii drift, too many glows and badges. The page looks generated. Fix it with ONE small design system and restraint.

## 1. Decide the system first (write it as CSS variables at the top)
- Colours: background, surface, text, muted text, ONE accent (+ its soft tint). At most one extra accent.
- Type scale (pick 5): 14 / 16 / 20 / 32 / 48–56 px. One font family (Arabic: IBM Plex Sans Arabic, Readex Pro, Tajawal, Cairo — pick one) and at most two weights for body, one for headings.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96 px. Section padding 96 px desktop / 56 px mobile.
- Radius: ONE value for cards/inputs (e.g. 14 px) and 999 px for pills. Never mix 8/12/16/20/24.
- Shadow: one soft shadow, or none (prefer borders on dark themes).
- Max content width 1120–1200 px, centred.

## 2. Structure: sections, not cards
- Hero: one headline (≤ 10 words), one sub-line, one primary button + one secondary link, one visual. No badge clutter.
- Use cards ONLY for genuinely repeated items (features, pricing tiers, testimonials). In one grid every card has the same size, padding, radius, border and icon style.
- Alternate rhythm: text + visual, then a 3-column grid, then a full-width band. Not card after card after card.
- One CTA style everywhere. Pricing: 3 tiers, the recommended one highlighted with the accent border only.
- Footer: simple, 3–4 columns of links, muted.

## 3. Details that make it look designed
- Align everything to the grid; equal gaps; text never touches card edges (≥ 20 px padding).
- Line length 55–75 characters; line-height 1.6–1.8 for Arabic body text.
- Icons from ONE set, one size, one stroke width.
- Effects (glass, glow, gradients): at most one, used in one place (e.g. hero visual). Not on every card.
- RTL: `dir="rtl"`, logical properties (margin-inline-start), numbers and Latin words left-to-right inside spans.
- Responsive: grids collapse to 1 column under 720 px; nothing overflows horizontally.

## 4. Check before showing
Open it with `preview_site` (a static page needs no server), then look: are all cards the same? one accent? consistent spacing? Fix, then present. Do not start servers or new work after the final summary.

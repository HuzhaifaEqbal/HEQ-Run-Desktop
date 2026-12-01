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

## 4. Depth: a finished site, not a sample
Restraint is about style, never about content. A thin page is the most common failure.
- A landing page has 7–10 sections (hero, value, services/features, how it works, showcase, proof, pricing/menu when it fits, FAQ, final call to action, footer). Each one has real content written for this business in the user's language. Never lorem ipsum or "Feature 1".
- Never invent prices, ratings, reviews or contact details: write samples and tell the user to replace them.
- Write every file completely: no "…" or "rest of the code". Split into `index.html`, `styles.css` and `script.js` (and more pages when asked).
- Make it work: a mobile menu, smooth anchors, a gentle reveal on scroll, hover and focus states, a FAQ accordion, and form validation with a success message.
- Images are the user's files or drawn with CSS/SVG. No broken links, no emoji icons.

## 5. Review before showing
1. `preview_site` returns a local `url`; open it with `browser_open`.
2. `browser_console`: fix every error.
3. `browser_snapshot` and `browser_scroll` through the whole page. Are all cards the same? Is there one accent? Is spacing consistent? Look for overflow, clipped text, broken images and dead links. Does it hold on a narrow screen?
4. Fix, look again, then present: what was built, what to replace, and one or two next ideas. Do not start servers or new work after the final summary.

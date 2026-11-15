---
name: دليل-المحرك
title: دليل محرك الفيديو
description: كل ما يقدر هجين يكتبه بملف الفيديو: المشاهد، الكاميرا، الكلمات، الصور، الأصوات والمؤثرات
---
# Engine guide: writing a video file by hand

When the user brings their own recordings and pictures, use compose_video instead of writing the file by hand: it does the layout, timing and camera for you (see the skill إعلان-بملفاتي). Write by hand only for small changes or videos without voices.

A video file is JSON in videos/<name>.json. The frame is 1080 × 1920 (vertical), 30 frames a second. All positions and sizes are in percent of the frame; all times are seconds.

## Top level
```json
{
  "look": "free",
  "fps": 30,
  "watermark": true,
  "direction": { "font": "cairo", "pace": "snappy", "palette": ["#0B1026", "#1B2450", "#FFFFFF", "#FACC15", "#38BDF8"] },
  "scenes": [ ... ]
}
```
- font: almarai, amiri, arefruqaa, cairo, changa, elmessiri, lalezar, marhey, reemkufi, tajawal.
- pace (how entrances ease): snappy, smooth, bouncy, slow.
- palette: background, second background, text, accent, second accent. Bars and glows use the accents.
- The watermark is set by the user's plan when rendering; whatever you write there is replaced.

## A scene
```json
{
  "kind": "free",
  "seconds": 12,
  "text": "",
  "transition": "flash",
  "background": { "from": "#2A1B5C", "to": "#1B3A7A", "angle": 160, "texture": "dots", "later": { "from": "#0F4C5C", "to": "#13706B" }, "vignette": true },
  "camera": { "from": 1, "to": 1, "x": 50, "y": 50, "keys": [], "blur": true, "parallax": true, "alive": true },
  "textInWorld": true,
  "elements": [ ... ],
  "voices": [ { "src": "assets/Launch/audio/01.mp3", "at": 0.2, "trim": 0.1 } ],
  "sfx": [ { "at": 0.15, "kind": "hit" } ]
}
```
- transition (how this scene arrives): flash, punch, zoom, push, rise, tilt, wipe, iris, split, diagonal, fade.
- background.texture: dots, lines, grid, paper, or "". later: colours reached by the end of the scene. vignette darkens the edges.
- textInWorld: true puts words in the world so the camera moves them too (the moving-camera style). Leave it out to keep words fixed on screen.
- voices: the user's recordings. at = second in this scene where the file starts; trim = seconds cut from the file's start; until = second in the file where it stops; volume 0–1.
- sfx: short effects made by the engine: hit, whoosh, whoosh-soft, tap, tick, pluck, pop, sweep, riser. volume defaults to 0.35; keep effects under the voice (0.1 for word ticks, 0.3–0.45 for camera hits).

## Camera
- Without keys the camera goes from zoom `from` to `to` across the scene, centred on x, y.
- keys: `{ "t": 1.2, "zoom": 1.7, "x": 30, "y": 45, "pan": -10, "r": -4, "ease": "hop" }`
  - t: second in the scene. zoom: 1 is the whole frame. x, y: the point the zoom centres on. pan: slides the world sideways in percent (stations). r: tilt in degrees (±3 to 6 looks good).
  - ease: hop (fast with a small overshoot, for jumps tied to a word), smooth (default), linear.
- blur: motion blur only while the camera moves fast. parallax: the background moves at about a third of the camera. alive: a slow sway and push so the camera is never fully still.
- Put a key about 0.1 s before the word it belongs to, and a second key at the same place 1–2 s later with zoom 2–4 % higher for a slow push while holding.

## Elements
Every element: `type`, `x`, `y` (centre, percent), `w`, `h` (percent), `color`, `opacity` (1), `rotate` (degrees), `round`, `stroke`, `size` (font px), `align` (start, center, end), `enter`, `at`, `dur`, `exit` (none, fade, left, right, up, down, scale), `exitAt`, `loop` (none, float, pulse, sway, spin). Optional `keys: [{ "t", "x", "y" }]` to travel.
- enter: pop (springs in with a small tilt), slam (lands from much bigger), scale, fade, left, right, up, down, spin, words (a caption word by word), wipe.
- word: `{ "type": "word", "text": "نزل!", "size": 190, "look": "glow", "enter": "pop", "at": 0.9, "dur": 0.3 }`
  - look: plain, shadow (white with a soft shadow), glow (accent colour, glowing), bar (each word on a coloured label, two colours alternating; barColor sets the first).
  - Vary sizes a lot (60 to 220) and tilt words slightly with rotate (−6 to 6).
  - Every word must be fully inside the frame when it appears (6 % margin). Latin names go in their own element without trailing punctuation.
- image: `{ "type": "image", "src": "assets/Launch/characters/sami-6.png", "fit": "contain", ... }`. Use fit contain for cut-out characters and logos; work out h from the picture's size: h = w × (height ÷ width) × 0.5625.
- video: `{ "type": "video", "src": "assets/Launch/app/l02-oases.mp4", "frame": "phone", "tilt": -18, "rate": 0.5, "trim": 0 }`. frame phone puts it in a tilted phone that settles into place; leave frame out for a plain rounded clip.
- tap: a finger tap, a ring that grows and fades: `{ "type": "tap", "x": 65, "y": 50, "w": 12, "color": "#FFFFFF", "at": 3.4 }`.
- progress: a bar filling 0 to 100 % with the number under it, between at and at + dur: `{ "type": "progress", "w": 70, "color": "#FACC15", "at": 0.6, "dur": 1.2 }`.
- rect, circle, ring, triangle, glow: shapes. glow is a soft light spot.
- character, prop, seal: the library's drawn characters and objects (only when the user wants drawn ones).

## Layout rules (nothing on top of anything)
- One line at a time: give every word element of a line `exitAt` = the second the next line starts (exit fade or scale). A line's words must never still be on screen while the next line is spoken.
- Fewer, bigger blocks: put a line's words in 1 to 3 word elements (for example the small lead-in, then the key word), not one element per word piled up.
- The camera magnifies the world: with `textInWorld`, a point at distance d (percent) from the camera's centre lands at d × zoom on screen. So for each line, keep its words and its speaker within 40 ÷ zoom percent of the camera's x and y for that line, and keep a word's width w at most 85 ÷ zoom.
- Words never sit on a character: put them above the head or beside the body, on the side facing the middle of the frame. Leave a gap of at least 3 percent between any two words or between a word and a picture.
- Characters never overlap each other: stations at least the character's width plus 8 percent apart (use pan for long worlds). Only one or two characters in view at a time.
- Screenshots and phones get their own station; words go above or below them, never across.
- Text height: a word element is about size × 1.35 px tall per line; long text wraps when it is wider than w. Keep big sizes (150+) for one or two words.
- Always run check_video before rendering and fix what it reports.

## Order and layers
Later elements draw on top. Put backgrounds and glows first, then characters, then words.

## Before rendering
- Read the file back after writing it, check every src exists in the project, and that times stay inside the scene.
- Tell the user what you could not do with the engine, if anything.

---
name: كاميرا
title: الكاميرا المتحركة
description: مشاهد قليلة طويلة، والكاميرا تقفز بين الشخصية والكلمات على إيقاع الكلام
---
# Recipe: the moving camera

Few shots, and the camera does the work. Built on the user's own production notes (HEQ Werdk ads, style "Tw01").

## Shape of the video
- 2 to 4 scenes only. Each scene is one continuous shot: problem, turn, result.
- About half the motion comes from the camera and half from entrances (characters and words springing in). Never all camera.
- Speech starts in the first second. The first line is the viewer's problem, not a brand name.

## How the engine works (read this before editing)
- Each scene has `camera`: `{ from, to, x, y, panFrom, panTo, keys }`. With `keys`, the camera eases from one key to the next:
  `keys: [{ t, zoom, x, y, pan }]`, where `t` is seconds inside the scene, `zoom` 1 is the full frame, `x`/`y` is the point the zoom centres on in percent of the frame (0–100), and `pan` slides the whole world sideways in percent.
- Set `textInWorld: true` on each scene in this style, so words sit in the world beside the characters and the camera moves them too. Without it, words stay fixed on screen.
- Elements have `x`, `y`, `w`, `h` in percent, `at` (seconds when they enter), `dur`, `enter` (`fade`, `left`, `right`, `up`, `down`, `scale`, `spin`), `exit`, `exitAt`, `loop` (`float`, `pulse`, `sway`, `spin`) and optional `keys: [{ t, x, y }]` to travel.

## Camera moves, tied to the words
For every spoken phrase, pick one move and put its key about 0.1 s before the phrase's first word appears (`at` of that word element):
1. Close and centred on the character's face: `zoom` 1.7–1.9, `x`/`y` on the head.
2. Hop back: `zoom` 0.9–1.0, the character small and the big word beside it.
3. Swing to the next element: change `x` by 25–40 and keep `zoom` near 1.2.
4. Pull out to show everything at the end of the scene: `zoom` 1.0, centred.
Keep the camera alive while holding: two keys at the same spot with `zoom` 2–4 % apart give a slow push.

## Stations (for journeys)
For a scene that tells steps (pray, stand up, work, try), lay the poses along a line with `pan` and move the camera from station to station, one station per spoken word or phrase.

## Words
- One idea per word element; big (size 150–190) for the key word, smaller for the rest.
- Every word must be fully inside the frame when it appears; leave 6 % margin on each side.
- Latin names inside Arabic text go in their own element, without trailing punctuation.

## Steps for Hajeen
1. Follow the normal workflow (idea → approved script → plan_video).
2. Read the video file, then for each scene write camera `keys` that follow the moves above and the `at` times of the words. Use edit_file for each scene's camera; do not rewrite unrelated parts.
3. Tell the user in one line per scene what the camera does, then render.
4. After the render, say which moments the user should watch closely (fast hops, words near the edges).

## Engine details
Read the engine guide skill (دليل-المحرك) for every field. Camera tilt (r), hop easing, motion blur (camera.blur), parallax, flash and punch transitions, word looks (glow, bar, shadow) and sound effects (sfx) are all available now.

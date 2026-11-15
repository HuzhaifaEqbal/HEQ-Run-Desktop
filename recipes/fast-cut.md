---
name: قطع-سريع
title: القطع السريع
description: لقطة لكل جملة، وانتقال مختلف كل مرة، وطاقة عالية
---
# Recipe: fast cuts

A cut on every spoken phrase. Built on the user's production notes (style "Ad04": 31 cuts in 42 seconds).

## Shape of the video
- One scene per phrase: 1 to 2.5 seconds each. A 30-second video has 12 to 20 scenes.
- Speech starts in the first second. The first line is the viewer's problem, not a brand name.
- Script lines stay short, one idea each, so each can carry one cut.

## Transitions
- Set `transition` on every scene and never use the same one twice in a row. Available: `zoom`, `push`, `rise`, `tilt`, `wipe`, `iris`, `split`, `diagonal`, `fade`.
- Save `iris` and `zoom` for strong moments; use `push`, `rise`, `wipe` for the flow.

## Rhythm of images
- Alternate the same character full body in one scene and close up in the next (camera `from`/`to` around 1.6 on the face) so the cut is felt.
- Change the background colours from scene to scene (`background.from` / `to`), staying inside the video's palette.

## Four text looks (pick per scene, do not repeat back to back)
1. Stack: two to four word elements stacked beside the character, the latest one in the accent colour.
2. Big: one or two large words (size 170–200) entering with `scale`.
3. Bar: words on tilted coloured labels: a `rect` with `rotate` −4 to 4 behind each word, entering `left` or `right`.
4. Slam: small words, then one huge last word entering with `scale` at the end of the phrase.
Every word appears at the moment it is spoken (`at` = its time in the scene).

## Steps for Hajeen
1. Follow the normal workflow (idea → approved script). Tell the user this style needs short lines and suggest splitting long ones.
2. Call plan_video, then read the video file and adjust: one scene per phrase, varied `transition`, alternating close-ups and text looks. Use edit_file per scene.
3. Render, then report the number of cuts and which moments are the strongest.

## Engine details
Read the engine guide skill (دليل-المحرك) for every field. Camera tilt (r), hop easing, motion blur (camera.blur), parallax, flash and punch transitions, word looks (glow, bar, shadow) and sound effects (sfx) are all available now.

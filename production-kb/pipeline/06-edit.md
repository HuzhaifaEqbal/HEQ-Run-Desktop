# 06 — Edit: building it in the engine (المونتاج)

Read the skill `دليل-المحرك` for every field. This file is the production layer on top of it.

## Build order
1. `compose_video` with the whole plan (lines, pictures, extras with `at_word`, glow/bar words, intro/outro). It places stations, times words, moves the camera, adds effects.
2. `check_video`, then read the JSON and refine by hand with `edit_file`, scene by scene:
   - camera keys from your shot table (close/hop/swing/push/pull, tilt per hold, `ease: hop` on jumps),
   - text blocks and looks you planned,
   - app clips at their exact in-points (`trim`) and moments synced to words,
   - silence moments, labels, flashes.

## Camera (scene `camera`)
- `blur: true, parallax: true, alive: true` on every scene in this style; `textInWorld: true`.
- Key ~0.1 s before the word (`t` = word time − 0.1). Hop ease for jumps, smooth for slow moves.
- Hold: a second key at the same spot 1–2 s later, zoom +2–4 %.
- A point d percent from the camera centre lands at d × zoom on screen: keep a shot's words and speaker within 40 ÷ zoom of the camera centre; word width ≤ 85 ÷ zoom.

## Text (word elements)
- 1–3 blocks per phrase: small lead-in + big key word (150–220) + maybe a bar for the rest.
- Looks: `glow` for the key word, `bar` for lists/names/CTA, `shadow` for normal words; colours from the palette (problem warm/red/orange, solution cyan/green, brand gold).
- Tilt −6…6, sizes vary a lot, never on a face, 6 % margin, `exitAt` = next line's start.
- Latin words (brand names) in their own element, no trailing punctuation (`recipes/latin-in-rtl.md`).

## App screens (video elements)
- `frame: "phone"`, tilt alternating (−18 / +8 / 0 for the hero moment), on its own station; captions above, never across the screen.
- `trim` = in-point from the contact sheet; `rate` 0.5–1 (slower reads better); sync key moments to words (`recipes/event-sync.md`).
- A tap element on the word that says "press"/«بتكبس» at the button's position.
- Crop phone status bars (recording dot) when the clip shows them (`recipes/cut-clips.md`).

## Transitions between scenes
Vary: flash, punch, rise, zoom, push, wipe. A white flash also marks a "wow" moment inside a scene (the compass turning green).

## Outro
Logo spins in, app name, a button with the real CTA ("حمّله من Google Play"), "الرابط بالوصف 👇", mascot if the brand has one. 3–3.5 s.

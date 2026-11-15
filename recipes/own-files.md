---
name: إعلان-بملفاتي
title: فيديو من أصواتي وشخصياتي
description: هجين بياخد ملفاتك (الصوتيات والشخصيات ولقطات التطبيق) وبيبني الفيديو منها بالضبط متل الوصف
---
# Skill: a video built from the user's own files

The user brings a full brief (script lines, who says each, which picture goes with which line) and their own files: one voice recording per line, cut-out character pictures, app screenshots or clips, a logo. Build exactly that. Never write a new script, never swap in drawn characters, never skip a file they listed.

## 1. Bring the files in and check them
1. If the files are outside the project, call import_files with the path the user gave. Work only from what it returns.
2. Compare what arrived with the brief: every recording, every picture, every clip. Report anything missing or extra by name, and ask before going on if something essential is missing.
3. Read the engine guide skill (دليل-المحرك).

## 2. Measure every voice line
For each recording call measure_audio with the exact line from the brief as `text`. You get its length, the spoken phrases and the second each word starts.
- If `matched` is false (a sigh, breath or hesitation confused the count), say which line, and that word times in it are estimates.
- Long silences: when a gap between phrases is over 0.45 s, plan to shorten it to about 0.24 s by placing the next line earlier. Never cut a word.

## 3. Lay out the timeline
- Speech starts within the first second after any intro.
- Place the lines one after another inside their scenes: each line's `voices` entry starts where the previous line's speech ended plus a short gap (0.15–0.25 s), using `trim` to skip silence at the start of the file (trim = speech.start − 0.1).
- A word's time in the scene = the line's `at` − its `trim` + the word's `s` from measure_audio.
- Scene length = the end of its last line's speech + 0.3 s.

## 4. Build the scenes (moving camera style by default)
- One scene per part of the brief, each one long shot with `textInWorld: true`, `camera.blur`, `camera.parallax`, `camera.alive`.
- Spread the stations across the world: each speaker's picture at its own spot (for example x 25 and x 75, or further with pan). Bring a character in with enter left, right or pop when they first speak.
- Camera: a key with ease hop about 0.1 s before each line, centred on whoever speaks; extra keys on the key words the brief names. Add a hit or whoosh in `sfx` at the same moment, and a tick (volume 0.1) on each word if the brief asks for it.
- Words: each word its own element at its spoken second, enter pop, with the look the brief asks for (glow for key words, bar, shadow, small for long sentences), slightly tilted.
- App screenshots as image elements with round corners; app clips as video with frame phone; a tap where the brief says a button is pressed.
- Intro or outro from the brief: words with slam and hit sounds, progress bars, a riser before a flash transition, the logo with enter spin.
- Transitions between scenes as the brief says (flash, punch, rise).

## 5. Show the plan, then build
Before writing the file, show the user a short table: scene, lines in it, seconds, what the camera does. In ask mode wait for approval.
Write the file, then call check_video. Fix every overlap and cut edge it lists and anything that looks crowded in its frames, check again, and repeat until it is clean (up to four rounds). Follow the layout rules in the engine guide: every line's words leave when the next line starts, words never sit on a character, characters never overlap. Then render.

## 6. After the render
Report scene by scene in a few lines. List plainly what only the user can check: word timing against the voice, the pauses, effect volume, and whether any word looks cut at the edges. Ask: good, or what to change.

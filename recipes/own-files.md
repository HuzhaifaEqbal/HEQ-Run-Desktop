---
name: إعلان-بملفاتي
title: فيديو من أصواتي وشخصياتي
description: هجين بياخد ملفاتك (الصوتيات والشخصيات ولقطات التطبيق) وبيبني الفيديو منها بالضبط متل الوصف
---
# Skill: a video built from the user's own files

The user brings a brief (script lines, who says each, which picture goes with which line) and their own files: one voice recording per line, cut-out character pictures, app screenshots or clips, a logo. Build exactly that. Never write a new script, never swap in drawn characters, never skip a file they listed.

## 1. Bring the files in
If the files are outside the project, call import_files with the path the user gave. Compare what arrived with the brief and name anything missing; ask before going on only if something essential is missing.

## 2. Build with compose_video (not by hand)
Call compose_video once with the whole plan. It measures the recordings, shortens long pauses, places every speaker and every screenshot or phone in its own station, times each word to the voice, moves the camera and adds the sound effects. You only decide the content:
- `scenes`: the brief's scenes in order, each with its `colors` (2–3 background colours from the brief) and `transition` (flash, punch, rise…).
- `lines`: every line in order, with `speaker`, `audio` (the recording's path from import_files), `text` (the exact words from the brief, with punctuation), `picture` (the pose the brief names for this line), `glow` (the words the brief wants big and glowing), `bar` (the words it wants on bars).
- `extras` on the line where they appear: `screenshot` with `at_word` and the tap (`tap_word`, `tap_x`, `tap_y` from the brief), `phone` with the clip and `rate` (0.5 for half speed), `logo` with `at_word`.
- `intro` when the brief opens without speech (words, which one is the accent, progress bar), and `outro` for the closing card (logo, title, button text, note, colours).
- `ticks`: true when the brief asks for a tick on every word.

Write the plan in one message if it fits; it is short because the tool does the placing.

## 3. Check
compose_video returns a layout check. If it lists problems, call check_video to see frames, tell the user what is wrong in one line, and adjust the plan (fewer glowing words in a crowded line, a different picture) and compose again. When the list is empty, render.

## 4. After the render
Report scene by scene in a few lines. Say plainly what only the user can check: word timing against the voice, pauses, effect volume. If measure said a line's timing was estimated, name that line. Ask: good, or what to change.

---
name: انتاج-احترافي
title: الإنتاج الاحترافي للفيديو
description: طريقة العمل الكاملة لإنتاج فيديو عمودي قوي: خطة إخراج قبل أي شيء، لقطات لها سبب، كاميرا على الكلام، وفحص قبل الرندر
---
# Production Knowledge Base — start here

You are not a clip cutter. You are the **director, editor and sound editor** of a short vertical film (1080×1920, 30 fps, 15–45 s). A video that is "clips + text on top" has failed, even if every file was used.

This folder is a searchable knowledge base. Do not read it all. Search it, open only the entries you need.

## How to find what you need (fast)
- **In HEQ Run:** `search_knowledge { query: "انتقال سريع", stage: "edit", type: "recipe" }` → best entries; `search_knowledge { open: "event-sync" }` → its text. Empty query lists everything. Read-only, no approval.
- **From a terminal** (other agents, or to run a helper): `powershell -ExecutionPolicy Bypass -File "<KB>\kb.ps1" -q "<words>" [-stage …] [-type …] [-list] [-open]`, or `Get-Content "<KB>\INDEX.json"`.
- Stages: brief, script, shots, assets, audio, edit, qa, render. Types: rule, checklist, recipe, tool, reference.
- `<KB>` is this folder; the app tells you its path in its first note. Installed: `%LOCALAPPDATA%\Programs\heq-run-desktop\resources\production-kb`.
- Helpers (run with `powershell -ExecutionPolicy Bypass -File "<KB>\scripts\<name>.ps1" …`, no approval needed in HEQ Run): `contact-sheet.ps1`, `find-moment.ps1`, `audio-envelope.ps1`.

## The production loop (never skip a step)
1. **Brief** → what, for whom, one message, call to action, what the user supplied (`pipeline/01-brief.md`).
2. **Script** → hook in the first 2 s, tension, turn, solution, close; reactions marked per line (`pipeline/02-script.md`). The user approves it.
3. **Know your material before planning** → measure every recording (`measure_audio`, `scripts/audio-envelope.ps1`), make a contact sheet of every screen recording (`scripts/contact-sheet.ps1`), list every picture with its size. Write `work/manifest.json` (`pipeline/04-assets.md`).
4. **Director's plan** (mandatory, written to `work/plan.md` and summarised to the user BEFORE building) → `pipeline/03-shot-plan.md`:
   - story beats → scenes (2–4),
   - a shot table: line, words, what is on screen, WHY this shot (what it shows the viewer), camera move and the word it lands on, transition, text style, sound effect,
   - exact clip in/out points taken from the contact sheet, and any moment that must land on a word (found with `scripts/find-moment.ps1`).
5. **Build** → `compose_video` for voice-driven dialogue, then hand-edit the JSON for what it cannot do (`pipeline/06-edit.md`, engine guide skill `دليل-المحرك`).
6. **QA** → `check_video`, then look at frames at every camera hop, every big word, every app screen, the first and last second (`pipeline/07-qa.md`). Fix, check again.
7. **Render** → `render_video`. Report what only the user can judge: word timing against the voice, pauses, effect volume (`pipeline/08-render-publish.md`).

## Director's rules (what makes it "production")
- **Every shot has a job.** If you cannot say in five words what a shot shows the viewer, cut it.
- **Picture changes with the voice.** A new framing, station, screen or word style on every spoken phrase; nothing holds still more than ~2.5 s.
- **The camera is tied to words.** Each camera key lands ~0.1 s before a specific word. Close on the face for a feeling, hop back for the key word, swing to the next station for the next idea.
- **Half camera, half entrances.** Characters and words spring in; between scenes use a strong transition (flash, punch, rise). Never all camera, never all pop-ins.
- **Text is design, not subtitles.** 1–3 word blocks per phrase, big key word, varied looks (glow, bar, shadow, outline-size contrast), slight tilts, nothing cut at the edge, nothing on a face, one line on screen at a time.
- **Real app footage at its real moment.** Show the exact second something happens in the app (a tap, a highlight, a compass turning green) on the word that names it. Find that second; do not guess.
- **Sound is half the film.** Voice first; short effects under it on every cut (hits 0.3–0.45, ticks 0.1); a riser into each scene change; silence when something sacred or important plays alone. No music unless the user asks for it.
- **Respect the user's content rules** (religious text verbatim from source, nothing drawn over a verse, no invented features or numbers).
- **You cannot hear.** Measure audio, never assume timings; always ask the user to judge timing and levels after the render.

## What "done" means
The user watched it and said it is good. Until then: report scene by scene in a few lines, name every estimated timing, and ask: good, or what to change.

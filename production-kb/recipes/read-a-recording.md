# Recipe: understand a long screen recording without watching it (فهم تسجيل شاشة طويل)

`inspect_video_file` gives at most 8 evenly spaced frames — fine to recognise a file, not enough to choose cuts.

1. Contact sheet, one frame every 1–2 s, each labelled with its second:
   `powershell -ExecutionPolicy Bypass -File "<KB>\scripts\contact-sheet.ps1" -Video "assets\x\rec1.mp4" -Step 2 -Out "work\sheets\rec1.png"`
   Then look at `work\sheets\rec1.png` (read_file / attach the image to yourself via check tools, or open it in the preview).
2. Write down segments: `0–5 s prayer screen`, `6–12 GPS button + toast`, `16–34 compass turning, green at ~25 s`, `32–37 phone control centre (drop)`.
3. Zoom in on a segment with a finer sheet: `-From 6 -To 12 -Step 0.5`.
4. Exact moments by colour: `recipes/event-sync.md`. Sound inside the clip: `scripts/audio-envelope.ps1`.
5. Record the chosen in/out and what each shows in `work/manifest.json`, then cut (`recipes/cut-clips.md`).

Drop: notification shade, control centre, recording indicators, mistakes, repeated parts.

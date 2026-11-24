# Recipe: a silence moment — the app's own sound plays alone (لحظة صمت: صوت التطبيق وحده)

Use for a recitation with ayah highlighting, an adhan, a notification sound — when the sound IS the proof.

1. Find where the sound starts and natural pauses:
   `powershell -ExecutionPolicy Bypass -File "<KB>\scripts\audio-envelope.ps1" -File "assets\x\r02.mp4" -Window 0.1`
   Voiced spans show the start (e.g. 3.7 s). Dips (level near 0–2) are safe cut points.
2. Choose 4–6 s from just before the start to a dip.
3. Extract it as its own audio file (the bundled ffmpeg has `volume` but no `afade`; fade with the engine's voice volume ramp or keep short silence at both ends):
   ```powershell
   & "$env:LOCALAPPDATA\Programs\heq-run-desktop\resources\motion\node_modules\@remotion\compositor-win32-x64-msvc\ffmpeg.exe" -v error -y -ss 3.5 -i assets\x\r02.mp4 -t 4.6 -vn -ac 1 -ar 48000 -af "volume=8" assets\x\recite.wav
   ```
   Phone screen recordings are often very quiet: raise gain (×5–×10) and tell the user to check for noise.
4. In the timeline: a gap after the line before it (no voice), the recitation file as a `voices` entry at the gap start, the phone FLAT (tilt 0), slightly bigger, camera still (one key, zoom ~1.0), a label under the phone with the source as written in the app (e.g. «سورة آل عمران • بصوت الشيخ مشاري العفاسي»).
5. Restart the clip so picture and sound match: a fresh phone element at the gap start with `trim` = the audio's start second in the clip.
6. No word elements, no sfx, no ticks during the gap. Nothing over the verses.

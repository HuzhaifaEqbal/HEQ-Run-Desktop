# Recipe: cut clean clips from recordings (قص المقاطع)

Bundled ffmpeg (engine): `%LOCALAPPDATA%\Programs\heq-run-desktop\resources\motion\node_modules\@remotion\compositor-win32-x64-msvc\ffmpeg.exe`.
It HAS: crop, scale, volume, silencedetect, concat, libx264, aac. It does NOT have: fps, drawtext, afade, tile, select, pad, whisper. Don't waste steps on missing filters.

```powershell
$ff = "$env:LOCALAPPDATA\Programs\heq-run-desktop\resources\motion\node_modules\@remotion\compositor-win32-x64-msvc\ffmpeg.exe"
# silent clip, status bar cropped (1080x2340 phone recording: drop the top 120 px)
& $ff -v error -y -ss 16 -i "assets\x\rec1.mp4" -t 18 -vf "crop=1080:2220:0:120" -c:v libx264 -crf 16 -preset veryfast -pix_fmt yuv420p -r 30 -an "assets\x\clips\q03.mp4"
# clip that keeps its sound (app audio)
& $ff -v error -y -ss 1 -i "assets\x\rec4.mp4" -t 35 -vf "crop=1080:2220:0:120" -c:v libx264 -crf 16 -preset veryfast -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k "assets\x\clips\r02.mp4"
```
- Re-encode (not `-c copy`) so the cut is frame-exact.
- `-ss` before `-i` = fast seek.
- PowerShell: build args as separate tokens; never splat a one-element array (`@a` with `"-an"` breaks into characters). Quote paths with spaces or Arabic letters.
- Name clips by role (`q01`…`q05` = qibla shots) and record them in the manifest.

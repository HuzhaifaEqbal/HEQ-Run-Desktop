# 04 — Assets: art, recordings, manifest (الأصول)

## Ask the user for (exact list, with what each is for)
- **Voice:** one file per line (`01.wav`…), or one long take per character with 1–2 s silence between lines in script order (then split it, see `recipes/split-long-take.md`). Retakes: say the line again right after and tell you which.
- **Character art:** one PNG per pose, transparent or pure green `#00FF00`, **9:16 portrait, ≥1500 px tall**, full body head to feet, phone screens blank, faceless if the user's rules say so. Generate the first pose, then use it as the reference for the rest (consistency).
- **Screen recordings:** as a document (never through WhatsApp, it compresses), highest resolution, dark mode if the app has one, Do Not Disturb on, floating buttons hidden, slow hand movements (speed is added in the edit). One long recording per feature is fine — you will cut it.
- **Logo** (PNG, transparent), brand colours, font.

The user should NOT have to rename files. You identify each file from its content (look at pictures, contact-sheet the videos, measure audio) and name it yourself.

## Check every file on arrival
- Pictures: size, orientation, background (transparent/green/other), does the pose match the brief? Landscape 1376×768 art leaves a ~650 px character: usable, but limit close-ups (zoom ≤ 1.4 on it) and tell the user to send 9:16 next time.
- Audio: `measure_audio` each line; flag a line whose phrase count does not match the script (timing will be estimated) and any MISSING line (build with estimated timing, tell the user exactly which line to record).
- Video: duration, resolution (phone recordings are often 1080×2340 — crop the status bar), whether it has audio.

## work/manifest.json (write it once, read it every time)
```json
{
  "voices": { "01": {"file": "assets/x/audio/01.wav", "speaker": "سامي", "text": "…", "seconds": 3.86, "phrases": 3, "estimated": false } },
  "art": { "sami-11": {"file": "assets/x/art/a1.jpg", "pose": "standing, suitcase, scratching head, confused", "w": 1376, "h": 768 } },
  "clips": { "q03": {"file": "assets/x/rec/Screen_1514.mp4", "in": 16.0, "out": 34.0, "shows": "qibla compass turning, green at 13.75–14.75 s of the cut", "audio": false } },
  "missing": ["08-recitation line 08 (Omar)"]
}
```

## Cutting clips from long recordings
See `recipes/cut-clips.md`. Re-encode (not stream copy) so cuts are frame-exact; 30 fps, H.264, yuv420p.

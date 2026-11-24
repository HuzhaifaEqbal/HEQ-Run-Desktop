# References: where to read more (المراجع)

Read only when a task needs it; prefer this KB and the engine guide first. Use `fetch_url` on the raw files.

| Topic | Source | Why |
|---|---|---|
| Remotion (the engine under HEQ Run) | github.com/remotion-dev/remotion, remotion.dev/docs | Sequences, audio, video, timing, rendering |
| Remotion agent skills | github.com/remotion-dev/skills (`skills/*/SKILL.md`) | Official best practices: captions, transitions, sequencing, Arabic text, audio, effects |
| Word timestamps | github.com/ggml-org/whisper.cpp | Local speech recognition with per-word times |
| Forced alignment | github.com/m-bain/whisperX | Align a known script to audio precisely |
| Shot/cut detection | github.com/Breakthrough/PySceneDetect | Find cuts in long footage automatically |
| Silence cutting | github.com/WyattBlue/auto-editor | Remove dead air, tighten pauses |
| FFmpeg | ffmpeg.org/ffmpeg-filters.html | Filter syntax (check what the bundled build has first) |

## Craft (principles, no need to fetch)
- Hook in 2 s; a problem the viewer lives; story over feature lists.
- Change the picture with every phrase; the camera follows meaning.
- Text is part of the design: hierarchy (one big word), contrast, rhythm.
- Sound design carries pace: hits on cuts, risers into changes, silence for emphasis.
- Real proof beats claims: show the exact app moment on the word that names it.

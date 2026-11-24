# 05 — Audio: voice, timing, effects (الصوت)

You cannot hear. Everything about sound is measured, then confirmed by the user's ears.

## Voice timing
1. `measure_audio` with the exact text of each line → phrases (start/end) and estimated word starts.
   - `matched: true` (phrase count = scripted phrases split at punctuation) → good timing.
   - `matched: false` → words spread over the voiced time; tell the user this line's captions are estimated.
2. Help the matcher: split the scripted text at real pauses (… ، ؟ !). A voiced reaction (sigh, laugh) at the start of a line is an extra phrase — treat it as its own phrase with no caption (`recipes/reaction-lines.md`).
3. Better than estimates: if word-level transcription is available (local whisper), use its word times (`recipes/word-timing-whisper.md`).

## Tightening pauses
Inside a line, any gap longer than ~0.45 s becomes ~0.22–0.25 s. Never cut speech. In the engine: place each phrase as its own `voices` entry (`at`, `trim`, `until`) so the gap disappears, or let `compose_video` do it.

## Effects (engine `sfx`: hit, whoosh, whoosh-soft, tap, tick, pluck, pop, sweep, riser)
- Every camera hop: `hit` (0.35–0.45) or `whoosh`/`whoosh-soft` (0.35–0.4) — alternate.
- Every word appearing: `tick` at 0.08–0.1 (optional, adds rhythm).
- Into every scene change: `riser` ~0.8 s before, 0.25.
- A tap on a screen: `tap` 0.3.
- None during a sacred or "silence" moment.
- Short digital effects only; no melody, no beat loop, no music unless the user asks.

## Silence moments (strong)
When the app's own sound is the proof (a recitation, an adhan, a notification), let it play alone 4–6 s: voice stops, no effects, camera still or a very slow push, a label under the phone naming the source. Cut its audio at a natural pause (`scripts/audio-envelope.ps1` shows the dips) with short fades. Quiet phone recordings may need a big gain (×5–×10) — tell the user to check for noise.

## Ask the user after the render
"Words on time? Pauses OK? Effects too loud/quiet? The app sound clear?"

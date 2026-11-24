# Recipe: exact word times from speech recognition (توقيت الكلمات بالتفريغ الصوتي)

`measure_audio` spreads words inside phrases by letter count — good, not exact. Real word timestamps make captions land perfectly and reveal missing or reworded lines.

Options, best first:
1. **Built-in local STT** of HEQ Run (when the app exposes word timestamps) — preferred, nothing leaves the PC.
2. **whisper.cpp** CLI with word timestamps: `whisper-cli -m ggml-base.bin -l ar -ml 1 -sow -oj -f line.wav` (`-ml 1 -sow` = one word per segment, `-oj` = JSON with start/end). Flags change between versions — run `whisper-cli --help` once and adapt. Convert to 16 kHz mono WAV first.
3. **whisperX** (Python) for forced alignment of a KNOWN script to audio — the most accurate when the text is fixed.

Then: map recognised words to the script words in order (the script spelling is what you show; the recogniser only gives times). If a scripted word is not found, keep the estimated time for it and say so. If whole lines are missing, tell the user which.

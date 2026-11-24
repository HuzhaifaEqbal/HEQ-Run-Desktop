# Recipe: one long voice take → one file per line (تقسيم تسجيل طويل)

When the user records all lines of a character in one file (in script order, 1–2 s silence between lines):
1. `scripts/audio-envelope.ps1 -File take.wav -Window 0.05 -MergeGap 0.6` → voiced spans. Gaps ≥ 0.8 s are line boundaries; shorter gaps are inside a line.
2. The number of spans should equal the number of lines. More spans → a retake or a reaction: ask the user, or keep the LAST complete take when the user said "I repeated line 5".
3. Cut each line with 0.15 s padding:
   `& $ff -v error -y -ss <start-0.15> -i take.wav -t <len+0.3> -ac 1 -ar 48000 audio\05.wav`
4. Report a table: file, start–end in the take, duration. Ask the user to confirm the order by ear.
5. If transcription is available, transcribe each cut and match it to the script text instead of trusting the order.

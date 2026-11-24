# Recipe: land an app moment exactly on a word (مزامنة لحظة من التطبيق مع كلمة)

Example: the qibla compass turns green («مواجه للقبلة») and the voice says «مواجه للقبلة» at the same instant. This is what makes footage feel produced instead of pasted.

## 1. Find the moment's second in the clip (do not guess)
```powershell
# what colours are in the compass area at a second where it is green?
powershell -ExecutionPolicy Bypass -File "<KB>\scripts\find-moment.ps1" -Video "assets\x\q03.mp4" -Region "0.1,0.17,0.9,0.47" -Pick 14.2
# then scan for that colour
powershell -ExecutionPolicy Bypass -File "<KB>\scripts\find-moment.ps1" -Video "assets\x\q03.mp4" -Color "#186048" -Tolerance 40 -Region "0.1,0.17,0.9,0.47" -From 7 -To 18 -Step 0.25
```
Output: spans like `13.75s -> 14.75s`. Choose the longest span (a short one may be a pass-through).
Region = left,top,right,bottom as fractions; take it from the contact sheet. Works for: a button turning gold, a toast appearing (bright cyan bar), a highlight moving, a progress bar filling.

## 2a. With compose_video (simplest)
On the phone extra: `"trim": <in-point>, "sync_second": E, "sync_word": "مواجه"`. The tool sets the clip speed so second E lands on that word, and adds a white flash and a hit there. Still add the hold (below) by hand if the line continues after the moment.

## 2b. By hand: make the clip arrive there on the word
Let `W` = the second (inside the scene) the word is spoken, `F` = the second the phone element appears, `E` = the event second in the clip, `T` = trim (where the clip starts).
- Natural speed: `T = E − (W − F)` (must be ≥ 0).
- If that is negative, slow down or speed up: `rate = (E − T) / (W − F)` with T = 0 (keep 0.5–1.8).
- Hold the moment: a second phone element at the same place from W, `trim = E`, `rate 0.4–0.5`, so the state stays on screen while the line finishes.

## 3. Sell it
A white flash (scene flash / a short white rect fading) and a `hit` on W, the word in `glow` with the state's colour (green), a slight camera pull-back.

## Verify
`check_video` with `seconds: [W − 0.2, W + 0.2]` (scene start + W): the state must be visible at W + 0.2.

# Recipe: Latin names inside Arabic text (الكلمات الإنجليزية داخل النص العربي)

Problem: a right-to-left row of word boxes shows "HEQ Werdk" as "Werdk HEQ", "Google Play" as "Play Google", and "Werdk." as ".Werdk".

- Put the Latin run in its OWN word element (`"text": "HEQ Werdk"`), no trailing punctuation (… . ، ؟).
- Mixed phrase («على Google Play»): two elements — «على» and «Google Play» — placed side by side (Arabic on the right).
- If your tool emits one box per word in an RTL row, reverse each run of consecutive Latin words before rendering.
- Check a frame where it appears; read it left to right.

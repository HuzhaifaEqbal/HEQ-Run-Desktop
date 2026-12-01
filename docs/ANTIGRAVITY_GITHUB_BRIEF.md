# Brief for Antigravity: update the HEQ-Run-Desktop GitHub texts to match the new HEQ Run website

Repository: `HuzhaifaEqbal/HEQ-Run-Desktop` (this folder). Edit **texts only**: `README.md`, the release notes of the latest release, and the repository's About box. The new website (folder `site/` in the HEQ-Run repo, going live at **heqrun.com**) is the source of truth for wording; the README must say the same things in the same tone.

## Rules

1. Change **only** `README.md` (and the release notes / About box on GitHub). Do not touch code, `package.json`, version numbers, build files or anything under `src/` or `electron/`.
2. Arabic first, then English, exactly like the current README (RTL `<div dir="rtl">` block, then an `#english` anchor).
3. No emoji anywhere (the current `⬇` in the download line goes too). Use plain words.
4. Short sentences, the user's point of view ("you"), no marketing filler ("revolutionary", "seamless", "100%").
5. Never invent features, numbers, prices or ratings. Everything below is real and shipped.
6. **Links:** the website is `https://heqrun.com` (the domain is being bought). Until the owner confirms it is live, write the link as `https://heqrun.com` and add the HTML comment `<!-- live after the domain move; old: https://heq-run-6hf7.onrender.com -->` next to it, so it can be checked before publishing. Download link stays `https://github.com/HuzhaifaEqbal/HEQ-Run-Desktop/releases/latest/download/HEQ-Run-Setup.exe`.
7. Version: the current release is **v0.4.4**. Write v0.4.4 in the texts; do not bump anything in code.

## What changed since the README was written (must be reflected)

- **Remove the "Performance Tiers" table entirely** (HEQ Pro / Hybrid / Lite no longer exist for users). There is one model, **HEQ Auto**; say it once, in one sentence: "هجين يختار العمق المناسب لكل مهمة لحاله" / "Hajeen picks the right depth for each task by itself."
- The execution modes stay (تخطيط / موافقة ذكية / تلقائي — Plan / Smart approval / Auto), described as in the app: "يكتب الخطة أولاً وينتظر موافقتك" / "يسألك قبل الخطوات الحساسة" / "ينفّذ المهمة كاملة وحده".
- The floating pulsing orb and the old voice-reply text are replaced by the **live call** (below).
- Sign-in: users sign in with their **HEQ Link** account (the browser opens, confirms, and returns to the app).

## README structure (both languages)

1. Centered icon `docs/icon.png`, title **HEQ Run**, one-line tagline, then the links row: Download for Windows · Website · English.
   - AR tagline: **هجين يشتغل على جهازك: يبني المواقع، يصنع فيديوهات لايت موشن، يحكي معك بالصوت، ويشتغل بتطبيقاتك وإيميلاتك.**
   - EN tagline: **Hajeen works on your computer: it builds websites, makes Light Motion videos, talks with you by voice, and works in your apps and email.**
2. Main screenshot (`docs/chat.png`, to be retaken — see Screenshots).
3. **What it is** — use the website's "about" text:
   - AR: «HEQ Run تطبيق على الكمبيوتر فيه هجين: بتحكيله شو بدك بكلماتك، وهو بيعمله. بيبني المواقع وبيوريك ياها، بيصنع فيديوهات لايت موشن وبيصدّرها على جهازك، بيفتح التطبيقات وبيكتب فيها، وبيحكي معك بالصوت وإنت شغّال. وكل خطوة حساسة بتستنى موافقتك.»
   - EN: "HEQ Run is a desktop app with Hajeen inside: tell it what you want in your own words, and it does it. It builds websites and shows them to you, makes Light Motion videos and renders them on your machine, opens apps and types in them, and talks with you by voice while you work. Every sensitive step waits for your OK."
   - The four numbers from the site, as a short line: 30 personas and voices · 100 Light Motion templates · videos up to 5 minutes rendered on your machine · Arabic and English.
4. **What it does** — five short parts, same order and titles as the site's cards:
   - **لايت موشن / Light Motion** — drop a video or voice clip; Hajeen transcribes it, picks the template that fits what you say, draws a moving world around it; review, change by chatting, render locally in 1080×1920.
   - **مواقع / Websites** — describe the site; Hajeen designs it, builds it and opens it in front of you as it goes; change it by chatting.
   - **مكالمة حية / Live call** — talk to it like a friend; it floats in a small window above every app, hears you, lets you interrupt, hands the work to the agent and tells you honestly what happened. 30 personas, each with its own look and voice (4 free, the rest on paid plans); it speaks in the persona's gender.
   - **على جهازك / Your computer** — opens your files, folders, apps and links; sees the screen, clicks and types in any app (Arabic included); reads your Gmail and drafts replies as a card you edit and send yourself. Always with permission: once, always, or no — and a red bar with a stop button is on screen while it controls the mouse and keyboard.
   - **كود وطرفية / Code** — reads your project, edits with clear diffs, runs commands and tests, fixes errors.
5. **Ready sites** — one paragraph: on heqrun.com there are sites Hajeen made, each with the request that makes one like it; copy it into HEQ Run. Link to the website.
6. **What's new in v0.4.4** — bullets (replace the v0.4.3 section):
   - Live call with Gemini Live: real-time voice, interrupt anytime, floating window above every app, 30 personas with their own drawings and voices.
   - Hajeen opens files, folders, apps and links, and controls the mouse and keyboard in any app, with permission and a stop bar.
   - Gmail: search and read your mail with permission; emails appear as a card with edit and send; nothing is sent without your click. Mail stays between your computer and Google.
   - Permissions in Settings (open, mouse and keyboard, read email) and in the floating window during a call, also by voice.
   - New look: Hajeen's face starts the message box (tap to call), one settings button, a persona picker you swipe through, settings with an icon sidebar, an account menu with your photo, flat side panels, a project panel with your chats and files, a welcome screen of moving starters including "drop a video".
   - Honest voice: the call only says something is done after the agent confirms it; failures are said plainly.
7. **Getting started** — keep the 4 steps, with "sign in with your HEQ Link account" in step 3 and the SmartScreen note in step 2.
8. **Privacy** — keep the local-first points; add: "Gmail access is optional, asked once, and can be disconnected in Settings; emails never pass through HEQ's servers."
9. **Requirements** — Windows 10 or 11 (64-bit), about 1 GB free, internet for Hajeen, a HEQ Link account.
10. **Support** — Issues link, unchanged.
11. Footer: `© HEQ · HEQ Run`.

## Release notes for v0.4.4 (GitHub release body)

Use section 6 above as the body, Arabic first then English, under the title **HEQ Run v0.4.4**.

## Repository About box

- Description (one line, English): `Hajeen works on your computer: websites, Light Motion videos, live voice, your apps and email. Windows.`
- Website: `https://heqrun.com`
- Topics: `ai-agent`, `desktop-app`, `electron`, `arabic`, `voice-assistant`, `motion-graphics`, `website-builder`, `windows`

## Screenshots to retake (the owner takes them; you only update the file names in the README)

Keep the same file names under `docs/` so the README needs no path changes, except where noted:
- `docs/chat.png` — the welcome screen (the moving starters) with both side panels open.
- `docs/menu.png` — the account menu with the icon rows.
- `docs/skills-menu.png` — the settings button menu (persona, voice typing, mode, skills).
- `docs/skills-page.png` — Settings, Permissions section.
- `docs/sign-in.png` — unchanged.
- New: `docs/live-call.png` — the floating Hajeen window during a call. Add it under the Live call part.
- New: `docs/personas.png` — the persona picker. Add it under the Live call part.

When done, list every line you changed so the owner can review before pushing.

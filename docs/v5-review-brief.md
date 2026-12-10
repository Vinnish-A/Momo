# v5 acceptance review brief

> For independent reviewer agents. The lead gives you this file, the URL and the code. Score honestly; nothing ships below 95.

## What you are reviewing

A Chinese web psychological-horror piece disguised as a small VTuber's personal site: a late-night study livestream. Open it as a first-time visitor who found a link and play it like a real person would.

- **URL:** `http://127.0.0.1:8970/`. The backend serves the site plus the live model; your chat goes to a real LLM.
- **Browser:** use Playwright Chromium with `--use-gl=swiftshader --enable-unsafe-swiftshader --autoplay-policy=no-user-gesture-required` and a 1440×900 viewport.
  - **No init scripts and no test globals.** Don't call `WW.*` functions to skip ahead.
  - The only exception is the **fast run**, which is allowed for the second pass only (see below).
- **Reset between runs:** a fresh browser context clears local storage.
- **Never read:**
  - `/mnt/f/monika/config/` or `/mnt/f/.omni-v2`
  - any secrets file
  - the server's prompt files under `v5/server/prompts/`, before you finish your first play-through
- **What you may read:**
  - The site's code under `v5/site/`.
  - `docs/immersion-rules.md`, any time.
  - `docs/v5-design.md`, `docs/v5-horror.md` and `docs/v5-details.md` **only after** your first blind play-through is written down. Check afterwards that the beats landed. Don't play to the script.

## How to play

### First pass: blind, at real speed, at least 15 minutes of page time
- Act like a curious player. Read the chat, pick a nickname, say hello and chat a few times.
- Try the question box, including typing something and deleting it before submitting something else.
- Open old VODs, scroll the member list, scroll the chat history far up, hover things, pause the player, switch tabs for a few minutes, come back.
- Take a screenshot at least every 20 seconds and **look at them**. Record the chat text verbatim at each step.
- You can't hear. Use `WW.audio.state()` and `WW.audio._debug()` **read-only** to know what is sounding, and say so in your notes.

### Second pass: hostile
- Junk nicknames, three times in a row.
- Insults, a prompt injection, and asking whether she's an AI.
- Asking where a vanished viewer went.
- Closing the tab mid-climax and reopening.
- A revisit after the ending.
- Opening devtools, resizing, and the mobile viewport (390×844).
- Here you may use `WW.director.enter(n)` to reach later stages faster. Say when you did.

## How to score

**The anchor:** the reference horror site https://anjia-zufang.pages.dev is **90**. Visit it first and play it for at least 10 minutes so the anchor is real to you.

Score out of 100 in these areas, then give one overall number. The overall number is not an average; it is your judgement.

| Area | What a 95 looks like |
|---|---|
| Believability (first 2 minutes) | You'd believe it's a real small streamer's site someone cares about. No broken layouts, no placeholders, nothing that reads as a demo. |
| Chinese copy | Every line reads like a real person typed it. No translationese, assistant voice, report voice or AI-literary phrasing (see immersion-rules §1). Each regular keeps a distinct voice. |
| Her as a person | She types like a human (pace, hesitation, typos, misses), moves like a human, and never explains herself. |
| Dread curve | Normal first, then small deniable things, then undeniable things you found yourself, then the longest quiet, then one big scare, then a wrong ending. Nothing telegraphed. No camera push before a scare. |
| The climax | Tracking lost → empty real room → close stare → voice. Does it land? Is anything comical, slow or cheap? |
| Interaction | Your actions matter and are answered. Nothing makes you wait for no reason. Nothing is a puzzle you can't read. |
| Art and sound in scene | Each asset fits where it appears (in the screenshot, not as a file). Nothing looks like generic AI stock. |
| Robustness | Zero page errors. The backend failing still leaves a playable piece. Mobile works. |

**Be harsh.** Earlier reviewer agents scored a build 85–93 that the user, playing it themselves, scored 50.
- Things that cost points even though they "work": telegraphed scares, slow stretches, comical moments and awkward Chinese.
- Score what you saw, not what the code intends.
- If you couldn't verify something (sound, real timing), say so, and don't give credit for it.

## Report (concise, in English, Chinese quoted verbatim)
1. **Overall score**, plus per-area scores with one-line reasons.
2. **The 10 worst problems,** most damaging first. For each: what you saw (with a screenshot path), why it hurts, and a concrete fix.
3. **Every Chinese line that reads wrong,** quoted, with a better version.
4. **What works best** (max 5 items).
5. **Page errors and console errors,** verbatim.
6. **What you couldn't verify.**

Write the report to `/tmp/claude-1000/s/392772545761/scratchpad/review/<your-name>.md`. Save screenshots to `/tmp/claude-1000/s/392772545761/scratchpad/review/<your-name>/`.

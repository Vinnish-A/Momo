---
name: llm-backend-direction
description: after the v4 rejection (2026-12-08) the user suspects the theme limits us; backend LLM is DeepSeek v4.1 flash; player input may go to it
metadata:
  node_type: memory
  type: project
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-08T08:05:26.167Z
---

On 2026-12-08, after calling the v4 build "almost comical", the user said they suspect the problem is the theme and our ability: inside the DDLC/piano-teacher frame there is limited room. Their backend can connect another agent: **DeepSeek v4.1 flash**.

They asked to gather material first: other scary websites, common psychological-horror material, and Monika material (e.g. the Hugging Face dataset edgeinfinity/MAICA_ds_basis). They said "允许一切", which I read as answering my questions: sending the player's input to the backend is OK, and every source is fair game.

The theme was open until the decision below. Research is in /mnt/f/monika/research/.

**Why:** v1–v4 were all rejected as not scary; see [[horror-quality-bar]] and [[no-padding-waits]].

**How to apply:** the site's promise "你填的内容只保存在你自己的浏览器里，不会上传" must change if the LLM is used. Never put the DeepSeek key in frontend code. Use the LLM in fixed, short slots under a script, not free chat. Don't build until the user picks a direction from the research.

**Decided 2026-12-08:** original characters (no Monika/DDLC). The haunting never stops the player leaving; it only plays sounds, sends notifications and changes the tab title in the background, and closing the page stops everything. I proposed Momo "常联系" (an AI service that replies to family for you) in docs/outline.md, awaiting the user's review.

**Later on 2026-12-08:** the user rejected the Chinese real-world setting (常联系). They want an anime-girl protagonist "长得像 monika，但是不是" and declared the art is no longer Monika. I declined to make a Monika lookalike (a renamed existing character is still that character; players recognise her and the "Just Monika" meme returns; Team Salvato bans AI depictions of their characters). I offered an original anime girl who keeps the qualities the user likes but has a different look. The v1–v4 M老师 art was generated to look like Monika, so it needs replacing. The frame is undecided: an original piano teacher, or an AI-companion/VTuber girl played live by the LLM.

**Chosen 2026-12-08:** Momo = an original VTuber study livestream (3D VRM via three-vrm, not video generation; no piano). Design is in docs/design.md and docs/horror.md (horror wins on conflict). Voice = local CosyVoice3 in ~/tts plus the browser's mechanical speechSynthesis at key moments. The user supplied their own DeepSeek relay; it is stored in config/secrets.toml (see [[project-secrets-location]]) and loaded by mogents.config.load_llm_config(). That relay's key has no access to any MiniMax video model.

**Voice decided later on 2026-12-08:** every line that contains the player's name is natural TTS, generated in the background as soon as the name is confirmed. Don't use the 'syllables stitched from a voice pack' idea. The browser's mechanical voice is only for reading the player's own words back at key moments. The current plan is docs/plan-final.md.

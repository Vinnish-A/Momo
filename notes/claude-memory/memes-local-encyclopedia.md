---
name: memes-local-encyclopedia
description: Meme handling — local 梗百科 + web-search fallback + learned meme cache; retribution is content-agnostic 复读 (not per-meme imagery)
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T17:35:35.116Z
---

**Detection**
1. Local 梗百科 first: site/data/memes.json, read by js/memes.js.
2. No local hit → the backend searches the player's line. Baidu/360 suggestion lists, about 0.5 s, free.
3. The snippets go to the same single DeepSeek turn call, which judges meme vs ordinary chat.
4. 2026-12-09: that call must also return the meme span (which characters are the meme) and a rough meaning. A deeper search runs only for suspicious lines, with a daily cap.

**Learned memes (2026-12-09, user-approved)**
- Confirmed memes go into a server-side 梗积累 cache: the meme phrase and meaning only, never the player's message or name.
- The admin panel lists them; one click adds an entry to memes.json, so recognition improves over time.

**Library rules**
- Count internet-reaction slang as 烂梗 too: 绷, 急了, 麻了, yyds, 绝绝子. Exclude literal uses (腿麻了, 着急了, 绷带).
- Short ordinary phrases must not false-match.
- No send interval or slow mode.

**Retribution (2026-12-09)**
This replaces the old 梗小鬼退散 / 恶心谁呢 ladder. The user rejected per-meme or per-character imagery: most memes (牛逼, 灭建国是谁, 滚木辣条) have no image. The punishment works on the form of memeing, through 复读 / 学舌:
- **1st:** the room goes silent; she pencils the meme on the paper character by character and circles it.
- **2nd:** the chat parrots it, identical and evenly spaced, until the screen fills; then everything is retracted at once with an eraser sound, leaving only his line.
- **3rd:** his name flashes into the meme; she says 「{name} {meme}」 in a flat TTS voice; later it turns up in the mute mutter.
- **Question memes (X是谁):** she answers 「是你」 or his name, and everyone asks it in unison, then retracts.
- The omen-character effects survive only as a rare bonus.

**Passer-by NPCs**
- They meme and get 现世报: she answers literally, they are taken, their name goes grey, they flash as a 牌位, and a room photo later comes from their account.
- The player can warn them in time; the regulars' agent judges sincerity.
- If the player joins in (+1), he is marked.

**Who may meme:** she can use a meme lightly. The regulars never join a joke at her expense. Follow the current cast and act cards in Monet. The player, and the passer-by who takes the punishment, are the targets. Nobody explains a meme.

**How to apply:** route meme work through this pipeline. Agents pick who, when and how from a whitelisted action palette; code validates and plays every action with its paired sound.

Related: [[horror-quality-bar]], [[lore-canon]], [[ending-c-help]]

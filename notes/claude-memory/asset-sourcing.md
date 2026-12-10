---
name: asset-sourcing
description: "How v5 assets are sourced (2026-12-08): APIs first, then found CC material or Claude-made (composed/synthesized/drawn), local models only for what's left; lab server paused"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-08T09:52:48.250Z
---

On 2026-12-08, after the lab server's GPU 0 turned out to be hung, the user decided:

- "那就先不用服务器进行, 所有素材能用 api 的用 api, 用不了的本地部署多次生成". The server is paused; 5.4 GB of Anima files are left in /mnt/sda/xzh/monika-gen. See [[ailab-image-server]].
- "音乐你也可以到网络上找能用的现成的, 我们不用于商用 / 还有音效". Found material is fine under CC0, CC-BY, CC-BY-NC, the Pixabay or Mixkit licenses, or the BBC RemArc licence. Avoid anything famous enough to be recognized.
- "你自己也可以编写, 不强求素材都是生成的, 而是充分发挥你的能力". Claude may compose music in code, synthesize sounds, and draw SVG/canvas art itself.

**Why:** the user cares about the result, not about every asset being AI-generated, and wants Claude's own skills used.

**How to apply:**
- Images: MiniMax-H3-Image works on the China key (~13 s at 1K; turn prompt enhancement off, or it invents names and text) and so does GPT Image 2. Run a local model only when the APIs refuse or can't control the output, for example gore or depth-matched rooms.
- Voice: MiniMax TTS speech-2.8 plus voice design (327 system voices, many Mandarin).
- Music: the MiniMax music API returns 410 for new users. Claude composes the playlist itself in code and renders it through free sample libraries. A found-CC comparison set lives in art/v5/audio/candidates/music/.
- SFX: real recordings found online for rain, pen, pages, chair, cup and keys (art/v5/audio/candidates/sfx/). Claude synthesizes room tone, the 50 Hz lamp hum, electrical buzz, chimes and pings.
- Every batch still goes through generate many, auto-filter, then the picker page. See [[no-padding-waits]] and [[design-every-detail]].

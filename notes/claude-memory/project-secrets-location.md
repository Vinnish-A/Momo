---
name: project-secrets-location
description: "all API settings this project uses live in config/secrets.toml (repo root) (user's rule, 2026-12-08), read by Mogents/mogents/config.py"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-08T08:08:53.603Z
---

All API configuration this project uses goes in `config/secrets.toml (repo root)`: `[image]` (GPT Image base_url, api_keys, model) , `[llm]` (DeepSeek base_url, api_key, model) and `[minimax]` (China site api.minimaxi.com; H3 video needs /v2/video_generation). `Mogents/mogents/config.py` reads it at runtime (`load_secrets()`, `load_llm_config()`).

**Why:** on 2026-12-08 I first wrote the user's DeepSeek relay into /mnt/f/.omni-v2/config.toml next to the image keys. The user corrected me: "我们用的配置都写在我们这个 monika 文件夹下". I moved it and reverted the .omni-v2 file to how it was.

**How to apply:** add any new key to secrets.toml, not to another project's config. Never put it under site/ (served over HTTP), never print or log values, and never put it in frontend code. Reviewer and play-test agents must not read config/. /mnt/f is NTFS, so chmod 600 has no effect there. The .omni-v2 config belongs to other projects (scholar, expert, Vizora); don't edit it.

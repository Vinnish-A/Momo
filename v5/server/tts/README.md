# Her voice: local TTS service

Fun-CosyVoice3-0.5B (Apache-2.0) does zero-shot TTS from one fixed prompt voice. The prompt is `voice/her_prompt.wav`, a MiniMax-designed synthetic voice (`d3_close`), not a real person. The choice is explained in `art/v5/audio/voice/notes.md`.

## Start

```bash
cd v5/server/tts
./run.sh            # foreground
./run.sh --bg       # background; log in tts.log, pid in tts.pid
until curl -sf 127.0.0.1:8971/health | grep -q '"ready":true'; do sleep 1; done
kill $(cat tts.pid) # stop
```

- **Python:** it runs with `~/tts/venv/bin/python`. Set `TTS_PY` to use a different one.
- **Start-up:** the server answers at once, and `/health` says `ready:false` while the model loads. Loading takes 12–40 s, depending on how busy the CPU is. During that time `/tts` returns 503 with `Retry-After`.
- **VRAM:** about 3.9 GB reserved, and about 4.1–4.3 GB while synthesizing.

## API

`POST /tts` with a JSON body:

```json
{"text": "阿北", "reading": "a1 bei3", "style": "call", "format": "mp3"}
```

- **`style: "call"`:** the nickname on its own, softly, followed by a soft out-breath.
  - The server cleans the name, then sends `<name>……` to the model.
  - The best of 3 candidates is kept.
- **`style: "soft"`:** a short free line in the same voice, such as `……你还在吗` or `阿北……你还在吗`.
  - Up to 60 characters. Her punctuation is kept.
  - The best of 2 candidates is kept.
- **`reading`:** optional pinyin with tone numbers, one syllable per Han character in order. Use `_` to skip a character, and end a syllable with `!` to force it.
  - `乐乐` + `yue4 yue4` is read as yuè yuè, and `乐乐` + `le4 le4` as lè lè.
  - `银行卡` + `_ hang2 _` sets only the middle character.
  - The model uses pinyin inpainting tokens (`[y][uè]`) only where the reading differs from the character's usual reading. Those tokens cost a little naturalness.
  - Raw pinyin markup such as `[m][ō][m][ō]` replaces the whole name. ARPAbet (`[K][IY1]`) is refused, because it makes the model babble.
- **`format`:** `mp3` (default; 44.1 kHz, 96 kbps, mono) or `wav` (24 kHz, 16-bit).
- **`n`:** optional dev setting, 1–8. It overrides how many candidates are drawn. The fallback clips used 8.

The response is `audio/mpeg` or `audio/wav`, with these headers:

| Header | Meaning |
|---|---|
| `X-TTS-Cache` | `miss`, `hit`, or `joined` (shared an identical in-flight job) |
| `X-TTS-Ms` | GPU time for this request |
| `X-TTS-Wait-Ms` | Time spent queued behind other jobs |
| `X-TTS-Text` | The shaped text the model actually got (URL-encoded) |
| `X-TTS-Dur` | Clip length in seconds |
| `X-TTS-Pick` | Which candidate was chosen, and its score |
| `X-TTS-Warn` | Warnings, e.g. a reading that doesn't match the name length |

Error responses are JSON:

| Status | When |
|---|---|
| 400 | Bad style or format |
| 422 | The text is empty after clean-up, e.g. a nickname made only of emoji |
| 503 | The model is still loading, the GPU is busy for more than 60 s, or a CUDA error/OOM happened twice. Use the fallback clips. |

Other endpoints:

- `GET /health` returns JSON: ready, device, VRAM, cache size, queue, median synthesis time, scorer.
- `GET /reading?text=乐乐` lists each Han character's pinyin readings and flags polyphonic ones. It's a helper for choosing `reading`.

## How nicknames are read (textproc.py)

| Input | Sent to the model | Why |
|---|---|---|
| `阿北` | `阿北……` | `……` gives a soft, slightly rising, lingering call. `。` sits flat, and `？` comes out mixed. |
| `小鱼233` | `小鱼二三三……` | Digits are read one by one, the way people read IDs. |
| `Kiki`, `Luna`, `Leo` | unchanged | The model reads English names well. |
| `KIKI` | `Kiki` | ALL-CAPS with a vowel is read as a word. Vowel-less caps (`QWQ`) are spelled out. |
| `momo`, `xiaoyu`, `abei`, `qingqing` | `茉茉`, `小雨`, `阿北`, `青青` | Pinyin typed without tones is mapped to common name characters, which gives natural tones. Tone-1 pinyin tokens were tried and sounded flat; whisper heard 校約. |
| `みー` | `ミー` | Hiragana becomes katakana, which is how CosyVoice3 reads Japanese. |
| `★阿北★`, `🐱猫猫` | `阿北`, `猫猫` | Symbols and emoji are dropped. |

## Pipeline

1. **Model call.** `inference_zero_shot` runs with the cached prompt features: speech tokens, mel and speaker embedding are computed once at start-up. The model's own text frontend is off (`text_frontend=False`), because textproc does the normalisation. Seeds are deterministic (sha1 of the shaped text plus the candidate index), so the same name always gives the same clip.
2. **Candidate scoring.** Each candidate gets UTMOS22 (naturalness) + 2 × CAM++ cosine to her prompt (timbre), minus penalties:
   - too short or too long for the syllable count
   - a pause over 250 ms inside a name (a stray syllable or mouth noise)
   - near silence
3. **Post-processing (`post.py`):**
   - high-pass at 70 Hz
   - trim, keeping breaths. For `call`, anything after a pause over 0.35 s is cut.
   - for `call`: an out-breath, made from noise shaped by the last vowel's LPC envelope, at −27 dB against the voice and lasting about 0.45 s
   - +2 dB low shelf at 180 Hz (mic proximity)
   - 2nd-order low-pass at 9 kHz
   - small-room reverb at about 10 % wet (RT60 0.28 s, dark)
   - normalise to −20 LUFS, with a peak guard at −3 dBFS
   - fades, plus 50 ms of digital silence at each end
4. **Cache.** Results are kept in an in-memory LRU of 512 entries, keyed by (text, reading, style, format, n). Nicknames are not written to disk.

## Concurrency

- HTTP handlers run in a thread pool, so many clients can connect at once. One lock serialises GPU work.
- Identical in-flight requests share one job.
- A request waits up to 60 s for the GPU (`TTS_LOCK_TIMEOUT`), then gets a 503.

## Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `TTS_HOST` | `127.0.0.1` | Bind address |
| `TTS_PORT` | `8971` | Port |
| `TTS_FP16` | `0` | fp16 was no faster and used more VRAM in tests |
| `TTS_CANDIDATES_CALL` | `3` | Candidates drawn for `call` |
| `TTS_CANDIDATES_SOFT` | `2` | Candidates drawn for `soft` |
| `TTS_MOS` | `1` | `0` drops the UTMOS scorer and keeps the heuristics, saving about 0.2 GB |
| `TTS_CACHE_MAX` | `512` | LRU cache size |
| `TTS_MODEL_DIR`, `TTS_COSY_DIR`, `TTS_VOICE_DIR` | | Model, CosyVoice repo and voice folders |

## Integration notes for the backend

- **Proxying:** proxy `/api/tts` to `http://127.0.0.1:8971/tts`. Pass the JSON body through and return the bytes and `Content-Type`.
- **Request early.** Ask for the name lines as soon as the nickname is fixed, as `v5-design.md` §五 says. One `call` takes 4–9 s on a busy machine (three candidates). Five different names queued at once took 35 s in total.
- **Fallbacks:** if `/health` isn't ready or `/tts` fails, use `site/audio/voice/fallback_call.mp3` (「喂……」) or `fallback_still.mp3` (「……你还在吗」).
- **Files:**
  - `voice/voice.json` holds the prompt, the per-style speed, the reverb mix and the breath level.
  - The prompt sources are in `art/v5/audio/voice/candidates/d3_close/`.

# v5 build contract: files, owners, interfaces

Everyone building v5 reads this file plus:
- `docs/v5-bible.md`: names, dates and facts. Use them exactly.
- `docs/v5-design.md` and `docs/v5-horror.md`: what happens and why. The horror doc wins on conflict.
- `docs/v5-details.md`: per-element behaviour.
- `docs/immersion-rules.md`: mandatory before writing any Chinese or making any art.

## 0. Ground rules

- **Static site** lives in `v5/site/`.
  - No bundler. Native ES modules plus one import map. three.js 0.172 and three-vrm 3.6.1 are already in `v5/site/vendor/`.
  - Import map, verbatim in every page that needs 3D:
    ```html
    <script type="importmap">{"imports":{"three":"./vendor/three/three.module.js","three/addons/":"./vendor/three/addons/","@pixiv/three-vrm":"./vendor/three-vrm/three-vrm.module.js"}}</script>
    ```
- **Global namespace** is `window.WW`. Modules attach their API there: `WW.ui`, `WW.rig`, `WW.audio`, `WW.bus`, `WW.store`, `WW.director` and so on.
  - `js/core/bus.js` is a tiny event bus: `WW.bus.on(evt, fn)`, `WW.bus.off`, `WW.bus.emit(evt, payload)`. It is already written; see section 2.
- **Dev server.** `python3 -m http.server 8958 --bind 127.0.0.1` from `v5/` is already running, so the site is at `http://127.0.0.1:8958/site/`. The real backend will later serve `v5/site` at `/` and the API at `/api/*`. Use relative URLs only (`./data/x.json`, `./api/turn`), never absolute ones.
- **Secrets.**
  - Never read `/mnt/f/monika/config/`.
  - No keys and no prompts in the frontend.
  - The frontend talks only to `./api/*`.
- **Never in the site:**
  - fake OS dialogs
  - clipboard access
  - camera or microphone
  - anything that blocks leaving
  - real platform names or logos (no Bilibili, Twitch or Douyin look)
  - real streamer names
  - Monika or DDLC references
- **Test without help.** Load every page you touch with no init script and no test globals, and make sure there are no page errors (`page.on('pageerror')`). The test harness has masked missing globals before.
- **Chinese copy** reads as a real person typed it. Follow immersion-rules §1, and never use 不是…而是….
- **Every asset gets a JSON sidecar** next to the source in `art/v5/...` with its prompt, seed and source URL or licence. The licence also goes in `v5/site/CREDITS.md`.
- **Ownership.** Each file has one owner, listed below. Don't edit someone else's file. If you need a change there, say so in your final report.

## 1. File map and owners

| Path | Owner | What |
|---|---|---|
| `index.html`, `css/site.css`, `js/ui/*.js`, `img/ui/*` | **UI agent** | The whole page shell and every visible component (section 3) |
| `js/stage/*.js`, `dev/rig-test.html`, `dev/render.html` | **Rig agent** | 3D girl, room compositing, rain, action library (section 4) |
| `js/audio.js`, `audio/sfx/*`, `data/sfx.json` | **Sound agent** | Sound engine and every non-music sound (section 5) |
| `audio/music/*`, `data/music.json` | **Music agent** | Playlists for now and the old eras, processed (section 6) |
| `img/room/*`, `img/real/*`, `img/eye/*`, `img/fanart/*` | **Art agent** | Room drawings, real-camera photo, eye frames, fan art (section 7) |
| `data/chat/*.json`, `data/her.json`, `data/members.json` | **Content agent A** | Live chat content (section 8) |
| `data/vods.json`, `data/site.json`, `data/qa.json` | **Content agent B** | VODs, pages, Q&A (section 8) |
| `audio/voice/*`, `../server/tts/*` | **Voice agent** | Her voice: local CosyVoice3 service plus fallback clips |
| `js/core/*`, `js/director.js`, `js/style.js`, `js/api.js`, `js/main.js`, `js/nickname.js`, `data/name-rules.json`, `../server/*` (except tts) | **Lead** (me) | Story engine, backend, integration |

## 2. Core (lead): provided

- `js/core/bus.js` provides `WW.bus`.
- `js/core/store.js` provides `WW.store.get(key, def)`, `.set(key, val)` and `.clear()`. It wraps `localStorage` under the prefix `ww5:`.
- `js/core/clock.js` provides:
  - `WW.clock.today()`, a local Date at midnight
  - `WW.clock.dayDate(n)`, the Date of day n per bible §2
  - `WW.clock.fmtDate(d)`, e.g. `12月8日`
  - `WW.clock.fmtDur(sec)`, e.g. `3:52:10`
  - `WW.clock.streamStart`, a ms timestamp
- `js/main.js` boots everything in order: `store → ui → stage → audio → director`.

## 3. UI agent: page shell and components

An original, warm, hand-made personal VTuber site. It must not look like any real platform. First impression: a real fan-run study streamer's site that someone cares about. Desktop first at 1280–1920 wide, with a reasonable portrait-mobile layout (chat under the player).

**Layout**
- **Top bar**
  - Site name (`#site-name`, changeable) with a small red live dot.
  - Nav: 直播 / 回放 / 提问箱 / 会员 / 关于.
  - Bell button 「开播提醒」 on the right.
- **Main row**
  - Player box, 16:9, `#player`. The stage module mounts into `#stage-host`, a child of `#player` that fills it. UI overlays sit above the stage.
  - Chat panel on the right, about 340 px.
- **Below the player**
  - Stream info bar:
    - title 「陪你自习 · 第 1,031 天 · 今天也一起加油」
    - tags 学习 · 陪伴 · 不露脸
    - follow button and 「1.2 万关注」
    - like heart with count
    - points 「积分 120」 with a redeem menu
  - Sections: 往期回放 (grid of cards), 会员 (list), 提问箱 (entry card 「匿名提问，她会在直播里回答」), 粉丝作品 (strip).
- **Pages** (hash router: `#/`, `#/about`, `#/faq`, `#/schedule`, `#/fanart`, `#/privacy`, `#/members`, `#/vods`)
  - Content comes from `data/site.json`. Until it exists, use clearly marked placeholder data in `js/ui/placeholder.js`, deleted later.
  - On non-live pages the live player shrinks into a mini player at bottom-right. Move the same `#player` element; don't make a copy. The stage listens for `ui:resize`.
- **Footer**
  - 「本站为个人站点。」
  - Link 隐私说明, whose page says: 「你发的弹幕和提问会发送到服务器，用来生成主播的回复。」
  - A 「清除本站在浏览器里保存的数据」 button on the privacy page, which emits `ui:clearData`.
- **Bottom notice bar:** 「本站用浏览器本地存储记住你的昵称和观看进度」 with a 〔知道了〕 button.

**Player overlays** (all methods on `WW.ui.live`)
- `setBadge({day, start})`
  - Top-left: 「● LIVE　陪你自习 · 第 1,031 天」 plus the uptime counting up from `start` (ms timestamp, shown as `1:47:12`).
- `setCount(n)`: top-right viewer count.
- `setPomodoro({mode:'focus'|'break', endsAt})`: bottom-left 「专注 18:42」 / 「休息 04:10」, counting down. Emit `pomodoro:end` at zero.
- `setMic(on)`: corner icon 「麦克风已静音」 / an open mic with no text.
- `setSticky(lines)`
  - Bottom-right sticky note in a handwriting font.
  - `lines` is `[{text, checked:null|false|true}]`. `null` means a plain line, which later holds the player's sentence in her hand.
  - The change is instant, with no animation.
  - Font: a Chinese handwriting webfont under OFL (e.g. Long Cang). Subset it to GB2312 level 1 plus ASCII so arbitrary player text renders. Put it in `fonts/`.
- `setMusic({title, idx, total, loop, ended})`
  - Thin bar at the bottom: 「正在播放：下雨的周二 · 寞寞的歌单 3/8」.
  - A loop icon lights when `loop` is set; `ended` shows 「播放列表已结束」.
- `trackingLost(on)`: small centred text 「面部追踪丢失」 in an original "streaming software" style.
- `controls`, on hover:
  - pause, volume, quality (原画/超清/流畅), web-fullscreen, fullscreen, PiP
  - latency text 「延迟 1.8s」 via `setLatency(text)`
  - settings toggles: 「音乐」 and 「雨声」
  - Each control emits `player:*` events.
- `paused(on)` shows 「已暂停」; resume shows 「已回到直播」.
- `banner.show({text, ok, no})` / `banner.hide()`: a notification banner that slides from the top of the player and covers her eyes. It emits `banner:ok` / `banner:no`. Return its DOMRect via `banner.rect()`.
- `cover(kind)`: an instant full-frame layer above the stage. `kind` is one of `'none'`, `'realcam'` (the image is set by the stage), `'endcard'` or `'offline'`.
- `endcard.show({durText, next})`
  - 「直播已结束 · 本次直播 3 小时 59 分」
  - next-stream line 「明晚 21:00 · 主播：xxx」

**Chat panel** (`WW.ui.chat`)
- Pinned line: 「主播不开麦哦，有事打字～」.
- Header 「在线观众（4）」: click opens the online list. `WW.ui.viewers.set([{name, avatar, level, color, state:'watching'|'grey'}])` and `setState(name, state)`. Clicking a name opens the member card.
- `push(msg)` returns an id. `msg` is `{user, text, kind, time, color, badge, avatar, self}`, where `kind` is one of `viewer`, `her`, `self`, `system` (grey line), `qbox` (「（提问箱）问：…」 styled), `gift`, `recall` (「芝士焗饭 撤回了一条消息」) or `deleted`.
  - Own messages (`self:true`) have a distinct, easily recognised style, and so does a VOD replay line marked `self`.
  - Her messages carry a 主播 tag.
  - Mentions of the player's name are highlighted.
  - Time stamps use the player's clock.
  - Keep auto-scroll unless the user has scrolled up; then show 「有新消息」.
- `replace(id, msg)` and `remove(id)`.
- `prependHistory(msgs)`
  - Infinite scroll upward with date separators (今天 / 昨天 / 12月1日 / 2025年…).
  - The source is a callback `WW.ui.chat.historyProvider = async (beforeCursor) => ({msgs, cursor})`.
- `typing(on, who)`: the 「寞寞正在输入…」 row above the input.
- `notice(text)`: a local-only grey notice for rate limits and the like.
- Input
  - Placeholder 「说点什么吧」, 40-character counter, Enter sends.
  - The UI emits `chat:focus`, `chat:input {value}` and `chat:send {text}`, and clears the box after `chat:send`. All validation lives in the director.
  - `setInput({enabled, placeholder})`.
- Nickname dialog
  - `WW.ui.nick.open({placeholder, presets})` returns a promise. The dialog is 「给自己取个名字吧」 with a 3/12 counter and 6 avatar presets: cat, umbrella, lamp, hot cocoa, star and chair (the chair matches her room's chair).
  - Input attributes: `name="nickname" autocomplete="nickname"`.
  - The UI emits `nick:input {value}` and `nick:submit {value, avatar}`. The director answers with `WW.ui.nick.result({ok, text, level, category})`.
    - Level 1: red text plus a shake.
    - Level 2: her voice, and the placeholder becomes 「你的名字」.
    - Level 3: the bleeding-eye takeover (docs/v5-nickname.md §二). It is a hard cut. The eye frames are `img/eye/eye_open.jpg`, `eye_closed.jpg` and `eye_bleed_1..3.jpg`. The blood drip that runs over the dialog border is drawn in code. The line types out at about 4 characters per second.
  - Button text 「检查中…」 while the director checks.
  - `WW.ui.nick.close()`.
- Emote panel: 8 her emotes from `img/emotes/*.png`, with placeholders until they exist. A like heart. A gift button: a free 「热可可」 every 5 minutes watched.

**Below-player components**
- `WW.ui.vods.set(list)` and `add(vod, {top, badge})`. A card shows: thumbnail `img/thumbs/<id>.jpg` (placeholder until it exists), title, date, duration, play count.
- `WW.ui.members.set(list)` and `add(m)`. A row shows: avatar, name, fan badge, joined date, state.
  - Hovering a row emits `member:hover {name, rect}`.
  - Opening one emits `member:open`, and the card popover shows: joined date, watch time (ticking live, e.g. 「观看 2 年 41 天 03:12:55」), last message, first message.
- **VOD player modal**, `WW.ui.vodPlayer.open(vod)`
  - The modal is large and opaque and covers the live player, leaving a gap at one edge. `WW.ui.modalGapRect()` returns the visible strip of `#player` as a DOMRect.
  - Inside: a stage host `#vod-stage` (the stage module mounts a second instance there), a replay chat column, and controls: play/pause, a scrubber with a hover preview tooltip (`vod:preview {id, t}`; the director returns an image URL through `vodPlayer.setPreview(url)`), speeds 0.5/1/1.5/2, volume, chat-replay toggle, fullscreen.
  - Time comes from the UI's own clock, starting at 0. It emits `vod:time {id, t, rate}` each second, plus `vod:seek`, `vod:close` and `vod:play/pause`. The replay chat is filled by the director via `vodPlayer.pushChat(msg)`.
  - Description and timestamped comments sit below.
- **Question-box modal**, `WW.ui.qbox.open()`
  - 0/100 counter and the note 「提交后会在直播中回答，提交后不能撤回」.
  - It emits `qbox:draft {value}` on every input change, `qbox:submit {text}` and `qbox:close`.
  - Queue text via `qbox.setQueue(n)`: 「前面还有 2 个问题」.
  - It lists answered history from `data/qa.json`.
- Scroll: on scroll the UI emits `ui:scroll {playerRect}` (the visible part of `#player`). `modal:open {kind}` and `modal:close` fire for every modal.
- Small things:
  - `WW.ui.toast(text)`.
  - `WW.ui.setSiteName(s)`, which changes the top bar, footer and document title base.
  - `WW.ui.setFavicon(url)`.
  - `WW.ui.setTitle(s)`.
- Icons and avatars: simple flat SVGs made by you in `img/ui/`, consistent in style.
  - Viewers: 夜航 (paper plane at night), 芝士焗饭 (gratin dish), 小满 (wheat ear), 27 (plain grey circle with "27").
  - Old visitors: one simple icon each (lemon, orange soda, pomelo for 阿柚, goose, wind, and so on). 在吗 uses the default grey person.
  - Her avatar is a placeholder until rig renders exist.

## 4. Rig agent: 3D girl, room and action library

Files: `js/stage/stage.js` (exports `createStage(host, opts)`), `js/stage/rig.js`, `js/stage/actions.js`, `js/stage/rain.js`.

**Composition, back to front**
1. Room drawing `img/room/room_<lighting>.jpg`, 16:9. The art agent delivers these. Until then use the blockout at `/tmp/claude-1000/s/392772545761/scratchpad/blockout/empty_169.png`, copied to `img/room/_blockout.png`.
2. A rain canvas clipped to the window rectangle: animated streaks and drops, plus an occasional distant lightning flash that brightens the window for about 150 ms. Thunder is a sound event a few seconds later.
3. The transparent three.js canvas holding the VRM.
4. A lightweight foreground overlay for steam from the mug (CSS/canvas wisps), the phone lighting up, and a cool glow from the side monitor that pulses when chat arrives (`stage.monitorFlash()`).

**Camera and scene.** Copy these numbers from `v5/dev/blockout.html`:
- Stream camera: position (0, 1.52, 1.55), lookAt (0, 1.27, 0), FOV 30, 16:9. She stands at the origin, but only the upper body shows.
- Desk top at y = 1.0, front edge z = 0.75, centre z = 0.39, width 2.2, depth 0.72.
- Add an **invisible depth-only occluder** box for the desk (`colorWrite: false`, rendered first). Her body below the desk surface is then hidden and the drawn desk shows through.
- Lighting:
  - a warm lamp key from the viewer's right, behind the monitor at about (0.24, 1.44, -0.12), pointing at the notebook
  - a cool fill from the side monitor at her left (viewer's right, about (0.6, 1.25, -0.08))
  - a faint cool rim from the window at the viewer's left
- Lighting presets `night`, `dusk` and `day` match the three room drawings.
- Shots (hard cuts only, never tweened):
  - `stream`
  - `close`: face fills the frame, centred, slightly closer than natural, for the climax
  - `empty`: her hidden, for the end card and the empty chair

**Behaviour.** A procedural, never-looping idle per horror §4.2:
- Writing with a pen held in the right hand (a small 3D pen parented to the right hand bone).
- Stopping to think, pen to chin.
- Turning pages, sipping from the mug, tucking hair, looking out of the window.
- Irregular blinks (2–6 s, occasional doubles, a slight left/right offset).
- Breathing.
- Spring-bone hair always on.
- The order and intervals are random every time.
- The pomodoro break gives a stretch and an eye rub, but she never leaves the chair.

**Action library** in `js/stage/actions.js`. These are named, authored clips that the director or the LLM can request. Target 40+ clips.
- Each clip: name, group, duration, interruptible flag, `llm:true/false`, and a one-line Chinese description (the backend shows these to the model).
- Groups:
  - **write:** write, write_fast, think_pen_chin, erase, underline, page_turn, page_back, cap_pen, tap_pen
  - **drink:** sip, blow_cocoa, hold_mug
  - **body:** stretch, neck_stretch, rub_eyes, yawn_cover, shoulder_roll, sit_back, lean_in, chin_rest, hair_tuck, hair_fiddle
  - **attention:** glance_monitor, read_monitor, glance_camera (gaze level 1: about one second at the lens, then back), look_window, look_window_long, look_phone
  - **chat:** type_short, type_long, type_hesitate (start, stop, start), nod, nod_double, tilt_head, small_laugh (shoulders), cover_mouth_laugh, wave_small, shake_head, hands_together (thanks), finger_heart, shrug, jolt (startled by thunder), pout, sleepy_sway
- Expressions: neutral, happy, relaxed, surprised, sad, sleepy (half-lid via blink weight). The weight is capped at 0.5; she smiles at 30 %.
- Director-only, never offered to the LLM:
  - stare (gaze 2: still, no blink, pen hand keeps writing)
  - stare_silent (gaze 3: same, and emits `pen:off` while the hand still moves)
  - peek
  - freeze, slump, snap_close, real_eye
  - cursor glance

**API.** `createStage(host, {lighting, background, mode:'live'|'vod', speed})` resolves to a `stage` with:
- `stage.play(name, opts)`, a Promise. Clips queue with priority; `opts.now` interrupts.
- `stage.actions()` returns the list with metadata.
- `stage.idle(on)`.
- `stage.gaze(target, {hold, blink})`, where `target` is `'desk'|'monitor'|'camera'|'window'|{x,y}` in client px.
- `stage.expression(name, w, ms)`.
- `stage.typing(on)`: hands to the hidden keyboard on the desk, with typing motion, emitting `key` ticks.
- `stage.peek(rect, {ms})` and `stage.unpeek()`
  - Given a DOMRect (viewport px) of the part of the player that is still visible, move her (neck tilt a little beyond human range, body slide, camera offset are all allowed) so that her eyes land inside it and look out at the viewer.
  - The move takes about 1 s, with no bounce and no expression change.
  - Cases: banner (head drops about 15 px so the eyes clear the banner's lower edge), scroll strip (she slides into the top strip and looks up from below), modal gap (one eye in the gap).
- `stage.cursorGlance(clientX, clientY)`: eyes flick to the point, then back.
- `stage.freeze()`, `stage.slump()` (head drops forward, shoulders sag, arms fall below the desk, hair physics keeps going) and `stage.recover()`.
- `stage.shot(name)`.
- `stage.realEye(ms)`: swap the iris texture for a real-eye texture for `ms`. Keep the model's eye and iris source textures and UV notes in [Motions](https://github.com/Vinnish-A/Motions); the lead makes the real version. Until then use a placeholder.
- `stage.pause(bool)`: freeze the frame. The director may still move her head while the frame is paused.
- `stage.setLighting(name)`, `stage.setSpeed(k)`, `stage.setVisible(bool)`, `stage.monitorFlash()`, `stage.phoneLight()`, `stage.lightning()`.
- `stage.on(evt, fn)`. Events: `pen` {on}, `page`, `sip`, `cupdown`, `chair`, `key`, `stretch`, `thunder`. The sound engine uses these, so pen sound follows the hand.
- `stage.eyeScreenPos()` returns both eyes' client px.
- `stage.snapshot()` returns a PNG data URL.
- When the tab is hidden, rendering stops; on return the state jumps, with no catch-up animation. Listen for `ui:resize`. Cap at 30 fps when in the mini player and 24 fps for a second VOD instance.

**Dev pages**
- `dev/rig-test.html`: buttons for every clip and API call.
- `dev/render.html`: renders posed stills at 1280×720 or 1920×1080 with a given lighting, background, pose and expression, plus head-crop renders. These are later used for thumbnails, her avatar, emotes and VOD hover previews.

**Deliver:** the files above, screenshots of the key poses in context, and a short report.

## 5. Sound agent

`js/audio.js` exposes `WW.audio`, built on Web Audio. It starts on the first user gesture; until then the player shows a small 「点击开启声音」 chip, which the UI provides via `WW.ui.live.soundChip(show)`.

- `audio.ambience(on)`: three rain layers (distant, drops on the window, gutter) on seamless loops, plus room tone and lamp hum (100 Hz). Occasional thunder is triggered by `stage.lightning()`.
- `audio.music`: `play(idx)`, `next()`, `loop(on)`, `rate(r)` (pitch follows, like tape), `stopAfterCurrent()` which emits `music:ended`, `current()` returning `{title, idx, total}`, and `setEnabled(b)`.
- `audio.sfx(name, opts)` for one-shots: page, erase, cup_down, chair (3), key bursts, ping (chat), gift, bell (pomodoro), drip (the eye), thunder (3).
- `audio.pen(on)`: a writing loop with natural variation. `audio.typing(on)` the same for keys.
- `audio.muffle(on)`: low-pass when a modal is open.
- `audio.cut('silence')`: true digital zero, room tone and hum included. `audio.cut('realroom')`: rough, close phone-mic rain plus a faint electrical hum. `audio.cut('restore')`.
- `audio.voice(urlOrBuffer)` returns `{ended: Promise, analyser}`.
- `audio.vod({music:'guitar'|'synth'|'piano', age})`: plays an old-era track plus rain inside the VOD player, degrading with age (mono, band-limited, more hiss). It ducks the live mix.
- `audio.setRain(b)`.
- Mix: rain loudest, music one step below, small actions one step below that, pings about level with the music. There is never horror scoring, stingers or drones.
- Sources:
  - found recordings in `art/v5/audio/candidates/sfx/` (see its `manifest.json`)
  - synthesized sounds in `art/v5/audio/sfx/synth/`
  - `tools/sound/synth.py`
  - Pick each sound by how it sounds *in the scene*. Trim, fade 5 ms, normalise. Make the loops seamless.
- Output: `audio/sfx/*.mp3` (or ogg plus mp3) and `data/sfx.json`, with credits.

## 6. Music agent

- **Now playlist:** 8 tracks plus 2 break tracks. The rendered candidates are in `art/v5/audio/music/composed/`, from `tools/music/lofi.py` and `songs.py`.
  - Pick one version of each by fit, using analysis rather than ears. Check loudness, spectral balance, the ending, and any clipping.
  - Process them to a consistent level and give each a clean ending.
- **Era playlists:**
  - Two years ago: 6 acoustic-guitar lo-fi tracks.
  - One year ago: 6 synth lo-fi tracks.
  - Compose them with the same engine. Her motif `MOTIF_EB` from `songs.py` recurs, transformed, in at least 2 tracks per era.
  - Make degraded "old recording" versions: guitar = mono, 11–16 kHz band-limited, more hiss and wow; synth = lighter degradation.
- **Titles** are hers, in Chinese, in the style of the existing ones.
- **Output:** `audio/music/now/*.mp3`, `audio/music/guitar/*.mp3`, `audio/music/synth/*.mp3`, and `data/music.json` with id, title, era, duration and file.

## 7. Art agent

Flat cel-shaded visual-novel style (immersion-rules §3). Nothing realistic except the realistic items listed below.

- **Room drawings**, 16:9, at least 1536×864, ideally 1920×1080.
  - `img/room/room_night.jpg` (live), `room_dusk.jpg` and `room_day.jpg` (VODs).
  - Same layout as the blockout render: `/tmp/claude-1000/s/392772545761/scratchpad/blockout/empty_169.png`, with her in `girl_169.png`.
  - Contents: rainy window on the viewer's left with a curtain; shelf and cork board top-right; an empty chair centre (she will sit in front of it); a desk across the bottom with an open notebook centre, textbook stack, mug and phone; a second monitor at the viewer's right turned towards her; a desk lamp behind it.
  - Keep the desk's far edge where the blockout has it, so the 3D occluder lines up.
  - Leave the window glass simple and dark-blue so the code rain reads on top. Deliver the window glass rectangle in px in the JSON sidecar.
- **Real camera photo**, `img/real/realcam.jpg`: the same room, same layout, as a dim, grainy, slightly wide webcam frame at night. Empty chair, lamp on, rain on the window. Make it as an edit of the night drawing so the layout matches. Deliver a few, pick the most convincing, and say why.
- **Eye frames** for the nickname dialog, `img/eye/`:
  - `eye_open.jpg`: a real human eye close-up, horizontal, dim, slight grain, staring straight at the camera.
  - `eye_closed.jpg` and `eye_bleed_1..3.jpg` (a thin dark red line seeping from the lower lid, then a drop forming).
  - All of them are edits of the same frame, so they align to the pixel.
- **Fan art**, `img/fanart/fa1..fa6.jpg`: six drawings of her (brown long hair, brown eyes, loose white tee) in clearly different amateur styles. For example: crayon doodle, soft watercolour, pixel art, manga-pen sketch, chibi sticker, digital painting.
  - Each is signed in `data/site.json` by a viewer or old-visitor name. Content agent B decides who drew which.
  - A seventh, `fa7.jpg`, by 在吗: the empty chair at her desk. Nothing else.
- Judge every candidate inside the page. Composite it into a screenshot of the site where it will be used before you pick.

## 8. Content agents (Chinese)

All copy must follow immersion-rules §1. Her lines are typed chat in her current era-D style (bible §4). Viewers follow bible §3.

**Agent A**
- `data/chat/scrollback.json`
  - `today`: about 2 hours of chat before the player arrived, as `{t: seconds since stream start, user, text, kind}`, about 150–250 lines with uneven density. Viewers come and go; she replies sometimes; there are recalls, check-ins and +1s.
  - `past`: segments from earlier streams, `[{day, label, lines:[{time:'21:14', user, text, kind}]}]`. Each old visitor (bible §5) gets a segment from their visit: they enter with their first line, chat a little, and end on their last line. 在吗's segment is the earliest and holds only 「在吗」. Order them newest to oldest.
- `data/chat/chatter.json`
  - Scripted viewer timelines for stages 1–3 (`stage1: [{after: s, user, text}]`, etc.).
  - Per-viewer pools of 30+ lines each, for filler.
  - Welcome lines for a newcomer.
  - Reaction lines for special intents: asking whether she is AI, prompt injection, insults (2nd time), asking about a vanished viewer, saying bye.
  - The pointer lines: 芝士焗饭 mentions the question box; 芝士焗饭 tells the player 「回放里有个跟你同名的w」 as a fallback nudge.
  - Each regular's last line before going silent in stage 4. These are ordinary lines, not ominous.
- `data/her.json`: her pre-written lines, used when the LLM fails or for fixed beats:
  - greet (to a newcomer's first message): 10+
  - generic replies: 30+
  - what am I writing: 5+
  - AI question: 3
  - injection: `["？"]`
  - bye: 「拜拜～明天见」
  - pomodoro break and back: 5 each
  - gift thanks template `{name}`
  - follow thanks
  - typo-correction format
  - deleted-question answers by category (yesno / why / when / where / who / what / other), 3+ each. These are short, plausible and never restate the question.
  - stage-4 lines
  - end-of-stream last-line rule
- `data/members.json`: every member (regulars plus bible §5), with joined day, level, first and last message, last-message day and avatar key.

**Agent B**
- `data/vods.json`: the 13 fixed VODs (bible §6). Each has:
  - id, day, title, lighting, durSec, plays, desc
  - era, music
  - comments `[{at:'12:40', user, text}]`
  - replay: dense lines for the first 60 s plus a filler pool, in that era's voices and her era style
  - `preview` overrides, e.g. d1029 at 2:13:05 → `empty`
  - `allowSameName` (true for all except d0001)
- `data/qa.json`: about 20 answered questions, with the hidden ones from bible §7 mixed in.
- `data/site.json`:
  - about, FAQ (design §8), schedule, contact
  - fan-art captions and credits
  - privacy text, footer, the bottom notice
  - nickname placeholders, all UI strings, quality labels
  - redeem items (喝口水 100 / 伸个懒腰 200 / 点一首白噪音 150 / 看镜头 3 秒 300)
  - emote names

## 9. Acceptance

Every agent tests its own part in a real headless browser with no init script, looks at its screenshots, and reports honestly what is weak. The lead integrates. Independent reviewers then play the whole thing; they must score it ≥ 95 against the anchor anjia-zufang.pages.dev = 90.

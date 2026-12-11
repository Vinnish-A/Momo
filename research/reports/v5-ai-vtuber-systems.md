# v5 research: how AI VTuber systems let an LLM drive the body and the stream

Date: 2026-12-08. Sources were read from each repo's current default branch (fetched via raw.githubusercontent / gh api), plus the official docs and papers named below. Excerpts are verbatim unless marked "paraphrase".
Scope: our girl (VRM, three.js + @pixiv/three-vrm), mic muted, replies by typing, DeepSeek in the backend. The fixed constraints in `docs/v5-design.md` §2/§7 and `docs/v5-horror.md` §4 still hold: the agent may only pick gaze tiers 0 and 1, replies are 2–20 characters, code adds typos, and she does not answer every message. This report proposes a vocabulary and schema that fit inside those rules.

---

## 0. Takeaways for our build (read this if nothing else)

1. **Every shipping project keeps the LLM-facing vocabulary small.** ChatVRM uses 5 emotions, AITuberKit 6 emotions plus 10 motions, my-neuro 6 Chinese emotion tags, Open-LLM-VTuber 7–8 keys folded onto about 4 real expressions, airi 9, and KawAIi 7. Amica's 14 comes with a persona prompt that tells the model to "vividly express these fluctuations", and the result over-emotes. Our 60-odd clips should therefore not all go into the prompt. Give the LLM **about 16 reaction gestures, 6 study activities and about 12 faces**. Code expands each pick into the concrete clip sequence (glance → hands to keyboard → type → enter → nod → pen back).
2. **Idle behaviour is code, not LLM.** Amica Life, my-neuro's `idle-action-scheduler` and kimjammer/Neuro all run idle motion from a timer plus a weighted random pick, using cooldowns and a "don't repeat the last N" window. The LLM only sets a slow-moving **state bias** (activity, energy) that tilts the weights. my-neuro's per-utterance "motion director" LLM, which emits keyframes, costs an extra roughly 900-token call. We don't need it.
3. **"Not every time" has to be enforced by code as well as the prompt.** AITuberKit's prompt says motions are "only used when they fit, not every time". my-neuro's scheduler has `avoid_repeat_window: 4` and per-action cooldowns of 10–18 s. airi turned expression weights down to 0.7 because the face "smiles too much" (issue #590). Ours are already capped at about 0.3.
4. **Inline tags vs JSON.** Streaming voice projects use inline tags (`[happy]`, `<开心>`, `[motion:wave]`, `<|ACT {...}|>`) so that each tag fires at its exact spot in the speech. We don't stream; we generate the whole line and fake the typing. **One JSON object per beat** is the better fit (`response_format: json_object`, validated against whitelists on the server). Inline tags would only help if she ever speaks long multi-sentence lines.
5. **Chat restraint patterns worth copying:**
   - my-neuro **MoodChat**: each ignored proactive line costs 10 mood points, and lower mood means a longer interval, down to silence.
   - AITuberKit **continuation workflow**: after 3 empty polls she raises a new topic; after 6 she says one "going quiet" line and then does nothing.
   - airi **ticking**: the model may return `{"messages": []}` to stay silent.
   - Neuro SDK **`silent` / `reply: never|maybe|always`**: context can be added without forcing a reply.
   - aituber-onair **summarise instead of answering**: greetings and first-timers are folded into one line.
   - my-neuro **smart-barrage**: a 15 s window, at most 3 picks from at most 30 messages.
6. **Interruptions:** cancel the in-flight task and keep only what the user actually saw ("heard"). Open-LLM-VTuber writes `heard + "..."` plus `[Interrupted by user]` into memory. Amica uses a stream epoch counter that drops stale TTS jobs. For us that is a `beat_epoch`: the director bumps it, and any DeepSeek result carrying an old epoch is thrown away.
7. **Emotion of viewer input** is almost never classified by these projects. They classify *the character's own* output (OLV, ChatVRM, AITuberKit, my-neuro tags; Zerolan and KawAIi with a separate classifier on the reply). The only real input classifier is aituber-onair's comment-intelligence, which labels risk and intent: hostile_feedback, harassment, baiting, demoralizing, plus a reply-depth score. Put a small viewer-emotion and intent block into the same DeepSeek call, behind a deterministic code pre-pass (crisis keywords, junk, laughter tokens). A separate classifier adds latency and the off-the-shelf ones are English.
8. **Gifts:** nobody runs per-viewer image generation live. AI-Vtuber uses keyword → API/template, plus check-in copy tiers by visit count. Every gift idea in §4 is short text or a few enum parameters that fill a pre-made template, about 20–60 output tokens.

---

## 1. Open-LLM-VTuber (github.com/Open-LLM-VTuber/Open-LLM-VTuber, 15.2k★)

### 1.1 Emotion tags → Live2D expressions
- The prompt is injected from `prompts/utils/live2d_expression_prompt.txt` ([link](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/prompts/utils/live2d_expression_prompt.txt)):
  ```
  ## Expressions
  In your response, use the keywords provided below to express facial expressions or perform actions with your Live2D body.
  Here are all the expression keywords you can use. Use them regularly:
  - [<insert_emomap_keys>]
  ...
  "Hi! [expression1] Nice to meet you!"
  "[expression2] That's a great question! [expression3] Let me explain..."
  Note: you are only allowed to use the keywords explicity listed above.
  ```
- The vocabulary comes from `emotionMap` in `model_dict.json` ([link](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/model_dict.json)). In the default model, 8 keywords land on 4 expression indices:
  `"neutral": 0, "anger": 2, "disgust": 2, "fear": 1, "joy": 3, "smirk": 3, "sadness": 1, "surprise": 3`.
  The keys are Ekman's six emotions plus neutral and smirk, the same label set as the j-hartmann DistilRoBERTa classifier (§5). Docs: "Multiple emotions can be mapped to the same expression index or name" ([docs](https://docs.llmvtuber.com/en/docs/user-guide/live2d)).
- Parsing happens per sentence. The output pipeline is a stack of decorators ([transformers.py](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/src/open_llm_vtuber/agent/transformers.py)): `sentence_divider` → `actions_extractor` → `display_processor` → `tts_filter`.
  ```python
  expressions = live2d_model.extract_emotion(sentence.text)
  if expressions:
      actions.expressions = expressions
  yield sentence, actions
  ```
  `extract_emotion` scans for `[key]` substrings in order and returns a list of expression indices ([live2d_model.py](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/src/open_llm_vtuber/live2d_model.py)). `remove_emotion_keywords` strips the tags before TTS.
- The output type is `SentenceOutput(display_text, tts_text, actions)`, with `Actions(expressions, pictures, sounds)` ([output_types.py](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/src/open_llm_vtuber/agent/output_types.py)). **Motions are not LLM-driven.** `tapMotions` fire on mouse hit areas, and `idleMotionGroupName` plays random idle motions ("Idle motions are the basic animations that the model plays randomly when there's no interaction", per the docs).

### 1.2 Agent interface
[agent_interface.py](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/src/open_llm_vtuber/agent/agents/agent_interface.py):
```python
class AgentInterface(ABC):
    async def chat(self, input_data: BaseInput) -> AsyncIterator[BaseOutput]: ...
    def handle_interrupt(self, heard_response: str) -> None: ...
    def set_memory_from_history(self, conf_uid: str, history_uid: str) -> None: ...
```
Built-in agents: `basic_memory_agent`, `mem0_llm`, `letta_agent`, `hume_ai` (audio-native). Agents are swappable, and the rest of the pipeline only sees a stream of outputs.

### 1.3 Interruptions
- The frontend VAD detects the user speaking and sends `{"type":"control","text":"interrupt"}`. The client replies with `interrupt-signal` carrying the text already heard ([websocket_handler.py](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/src/open_llm_vtuber/websocket_handler.py)).
- The server calls `task.cancel()` on the per-client conversation task, then `agent.handle_interrupt(heard_response)` ([conversation_handler.py](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/src/open_llm_vtuber/conversations/conversation_handler.py)).
- Memory is rewritten to what was actually heard ([basic_memory_agent.py](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/src/open_llm_vtuber/agent/agents/basic_memory_agent.py)):
  ```python
  self._memory[-1]["content"] = heard_response + "..."
  self._memory.append({"role": interrupt_role, "content": "[Interrupted by user]"})
  # system prompt gets: "If you received `[interrupted by user]` signal, you were interrupted."
  ```

### 1.4 Concurrent input
- **One task per client**, stored in `current_conversation_tasks[client_uid]`. Group mode keys the task by `group_id`, and a new group conversation only starts if the previous one is `done()`.
- **Group conversation** ([group_conversation.py](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/src/open_llm_vtuber/conversations/group_conversation.py)) puts the AI members in a `group_queue` and gives each a turn. `memory_index[uid]` records what each member has already seen, so each one only receives the new messages since its last turn. The group prompt says: "Try to vary between short and long responses to allow others to interact."
- **Live chat / proxy** ([proxy_message_queue.py](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/src/open_llm_vtuber/proxy_message_queue.py)) is a single-flight FIFO:
  ```python
  if not self._conversation_active and self.has_pending_messages():
      queue_item = self.message_queue.popleft()
      self._conversation_active = True
  ```
  The Bilibili client forwards each danmaku straight into this queue ([bilibili_live.py](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/src/open_llm_vtuber/live/bilibili_live.py)). There is no selection, so a busy room builds a backlog. That is a known weakness.
- **Proactive speech:** the frontend sends `ai-speak-signal` after `idleSecondsToSpeak` (default 5 s, feature off by default; [proactive-speak-context.tsx](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber-Web/blob/main/src/renderer/src/context/proactive-speak-context.tsx)). The server uses the prompt "Please say something that would be engaging and appropriate for the current context." and tags the turn `{"proactive_speak": True, "skip_memory": True, "skip_history": True}`. Proactive filler therefore never pollutes memory. **Worth copying:** our ambient beats should not enter the conversation memory either.
- The live prompt ([live_prompt.txt](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/blob/main/prompts/utils/live_prompt.txt)) is generic ("Engage with viewers directly and enthusiastically…"). That tone is the opposite of a quiet study stream.

---

## 2. Other projects: how actions and expressions get chosen

### 2.0 Summary table

| Project | Body | How actions/expressions are chosen | Vocabulary | Anti-repetition |
|---|---|---|---|---|
| Open-LLM-VTuber | Live2D | Inline `[joy]` tags, mapped per sentence | 7–8 keys → ~4 expressions; motions not LLM-driven | Random idle motion group |
| ChatVRM (pixiv, archived) | VRM | Inline `[happy]` at sentence start; previous tag carries forward | 5 (neutral/happy/angry/sad/relaxed) | Carry-forward means no tag per sentence is needed |
| Amica (Arbius/semperai) | VRM | Inline tags; idle animations chosen at random by "Amica Life"; external API `animation` command | 14 emotions | Random VRMA, never the same twice in a row; 25% "do nothing" per idle cycle |
| AITuberKit (tegnike) | VRM + Live2D | Inline `[happy]` plus `[motion:wave]` | 6 emotions + 10 poses | Prompt: motions "only when they fit, not every time" |
| aituber-onair | VRM/Live2D/SVG | Inline `[happy]` | 5 | Comment-side dedupe via `markAnswered()` |
| my-neuro | Live2D + VRM | Inline `<开心>` tags → random file from that emotion's list; optional second-LLM "motion director" emitting FACS keyframes; code idle scheduler | 6 Chinese emotions (+ numbered motions) | Per-action cooldown, `avoid_repeat_window: 4`, 7–19 s random interval |
| ZerolanLiveRobot | Live2D | **Separate LLM call** classifies the reply's sentiment to pick a TTS reference voice | One label per TTS prompt file | n/a |
| AI-Vtuber (Ikaros-521 / Luna) | Live2D/VTS/UE | **Keyword → hotkey** table on chat or reply text; gift → hotkey | User-defined | `single_sentence_trigger_once: true` |
| kimjammer/Neuro | VTube Studio | Hotkeys fired by a human from the control panel; LLM drives no body | — | — |
| Neuro-sama (Vedal) | Live2D → Unity → 3D | Undisclosed. The public game SDK uses **registered actions with JSON schema** | — | — |
| airi (moeru-ai, 52k★) | VRM/Live2D/MMD/Spine | Inline special tokens `<|ACT {"expression":…}|>`, `<|ACT {"motion":…}|>`, `<|DELAY n|>` | 9 emotions → motion names + VRM expressions | Weights lowered to 0.7 (#590); procedural idle (MAGIC) |
| KawAIi (Univ. Bari 2024) | VSeeFace | **Separate DistilRoBERTa classifier** on the reply → PyAutoGUI keypress | 7 (Ekman + neutral) | Idle animation as default |
| AIVTuber (ponlponl123) | VTS | Audio-driven mouth only; deprecated | — | — |
| OPEN-AVATAR (Unity) | VRM | **JSON field** `{"emotion","state","action"}` from the LLM | 5 emotions | Auto-return to idle |
| waifu-llm-vrm (Godot) | VRM | **Function API** `play_animation(name)`, `set_expression(name, w)` | Whatever the model has | — |

### 2.1 ChatVRM (github.com/pixiv/ChatVRM, MIT, archived)
- System prompt ([systemPromptConstants.ts](https://github.com/pixiv/ChatVRM/blob/main/src/features/constants/systemPromptConstants.ts)):
  ```
  感情の種類には通常を示す"neutral"、喜びを示す"happy",怒りを示す"angry",悲しみを示す"sad",安らぎを示す"relaxed"の5つがあります。
  会話文の書式は以下の通りです。
  [{neutral|happy|angry|sad|relaxed}]{会話文}
  [neutral]こんにちは。[happy]元気だった？
  ```
- Parsing ([messages.ts](https://github.com/pixiv/ChatVRM/blob/main/src/features/messages/messages.ts)) splits on `。．！？\n` and takes the first `[tag]` of each sentence; **otherwise `prevExpression` carries forward**. The emotion also selects a TTS talk style.
- **Practical VRM detail** ([expressionController.ts](https://github.com/pixiv/ChatVRM/blob/main/src/features/emoteController/expressionController.ts)): auto-blink is **disabled while a non-neutral emotion is on**, because a happy blendshape closes the eyes and fights the blink. Lip-sync weight drops from ×0.5 to ×0.25 while an emotion is active. We need the same arbitration between expression, blink and visemes. Amica copies this code verbatim.

### 2.2 Amica (github.com/semperai/amica, MIT)
- Emotions ([messages.ts](https://github.com/semperai/amica/blob/master/src/features/chat/messages.ts)): `["neutral","happy","angry","sad","relaxed","Surprised","Shy","Jealous","Bored","Serious","Suspicious","Victory","Sleep","Love"]`. The capitalised names are custom VRM expressions, matched case-insensitively. Parsing is the same as ChatVRM (first tag per sentence, carry-forward).
- The default system prompt pushes over-emoting ([config.ts](https://github.com/semperai/amica/blob/master/src/utils/config.ts)): "Use the following fourteen emotion tags to vividly express these fluctuations…". This is a cautionary example.
- **Amica Life** is the idle loop ([amicaLife.ts](https://github.com/semperai/amica/blob/master/src/features/amicaLife/amicaLife.ts), [eventHandler.ts](https://github.com/semperai/amica/blob/master/src/features/amicaLife/eventHandler.ts)):
  - Defaults: `time_before_idle_sec: 20`, `min_time_interval_sec: 10`, `max_time_interval_sec: 20`, `time_to_sleep_sec: 90`.
  - Events cycle through a queue: `"VRMA"` (random animation), `"Subconcious"` (LLM writes a private diary entry compressed to 240 chars), and `"IdleTextPrompts"` (a canned prompt such as `"**sighs** It's so quiet here."`).
  - `if (Math.random() <= 0.25)` → do nothing this cycle.
  - Random animation, never the same twice in a row:
    ```ts
    do { randomAnimation = animationList[Math.floor(Math.random()*animationList.length)];
    } while (basename(randomAnimation) === previousAnimation);
    ```
  - After 90 s idle it inserts a `Sleep` event and stops. A user message wakes it.
- **Interruption** ([chat.ts](https://github.com/semperai/amica/blob/master/src/features/chat/chat.ts)): `interrupt() { this.currentStreamIdx++ }`. TTS and speak jobs check `if (ttsJob.streamIdx !== this.currentStreamIdx) skip`. **This epoch pattern is cheap and robust.**
- The external API accepts `{type:"animation", data:"<file>.vrma"}`, so outside agents can play a clip directly.

### 2.3 AITuberKit (github.com/tegnike/aituber-kit)
- Default preset ([preset1.txt](https://github.com/tegnike/aituber-kit/blob/main/public/presets/preset1.txt)):
  ```
  利用可能な感情は以下の通りです。 neutral / happy / angry / sad / relaxed / surprised
  感情タグの書式: [{感情名}]{会話文}
  利用可能なモーションは以下の通りです。
  - think: 考え中、悩んでいる   - cheer: 応援、喜び、やったー   - cross: 拒否、ダメ、バツ
  - mouth_cover: 驚き   - crossed_arms: 自信、不満   - bow: お辞儀、感謝、謝罪
  - shrug: お手上げ   - shy: 照れ   - wave: 手を振る、挨拶   - clap: 拍手、称賛
  モーションタグの書式: [motion:{モーション名}]
  感情タグと併用可能です。モーションは会話の内容に合った場面でのみ使い、毎回使う必要はありません。
  [happy][motion:cheer]テスト満点だったの？すごいじゃん！
  ```
  That is 6 emotions plus 10 poses, each pose with a short "when" gloss. Poses are stored as JSON (`public/poses/*.json`, converted from VRMA by `scripts/vrma_to_json.py`).
- Tag extraction ([tagExtractors.ts](https://github.com/tegnike/aituber-kit/blob/main/src/features/chat/speechPipeline/tagExtractors.ts)): the emotion must be a **leading** `[...]` on the sentence, and the motion is `/^\s*\[motion:([^\]\s]+)\]/i`.
- **YouTube conversation workflow** ([youtubeWorkflow.ts](https://github.com/tegnike/aituber-kit/blob/main/src/lib/mastra/youtubeWorkflow.ts)) is a decision tree run on each poll (`youtubeCommentInterval` default **10 s**):
  ```
  evaluateState → [shouldContinue] buildContinuation
                → [hasComments] selectBestComment (LLM picks ONE comment)
                → [noComments, count > sleepThreshold] doNothing
                → [count == newTopicThreshold(3)] generateNewTopic
                → [count == sleepThreshold(6)] buildSleep   (once)
                → default buildContinueNoComment
  ```
  Prompts ([defaultPrompts.ts](https://github.com/tegnike/aituber-kit/blob/main/src/lib/mastra/defaultPrompts.ts)): `DEFAULT_PROMPT_SELECT_COMMENT` says to "prefer the comment most relevant to the flow, easy to answer and likely to widen the conversation, and favour new perspectives over repeats". `DEFAULT_PROMPT_EVALUATE` returns `{"answer":"true|false","reason":…}`, meaning "should the streamer keep talking, or is it the viewers' turn?". `DEFAULT_PROMPT_SLEEP` produces one "waiting quietly while working" line.
- Idle mode ([idleTypes.ts](https://github.com/tegnike/aituber-kit/blob/main/src/features/idle/idleTypes.ts)) plays pre-written phrases (each with an emotion), sequentially or at random, every 10–300 s (default 30 s), with optional time-of-day greetings and optional AI-generated phrases.

### 2.4 aituber-onair (github.com/shinshin86/aituber-onair, MIT)
- Inline tags parsed by `/\[([a-z]+)\]/i`, 5 emotions ([emotionParser.ts](https://github.com/shinshin86/aituber-onair/blob/main/packages/chat/src/utils/emotionParser.ts)).
- The **comment-intelligence** package ([README](https://github.com/shinshin86/aituber-onair/blob/main/packages/comment-intelligence/README.md)) is a pre-LLM comment layer:
  - Rule scoring flags prompt injection, spam, repetition, URLs, hostile_feedback, harassment, baiting and demoralizing comments.
  - "Greetings and first-time viewer comments are summarized", so the LLM gets "first-time viewers are here" rather than one reply per greeting.
  - `markAnswered(id)` deprioritises answered comments, and a short-lived viewer safety memory skips a viewer after an injection attempt.
  - An optional `responsePlan` gives `depth: one_liner | quick | thoughtful`, plus `needsAttention`, `pointsOutError` and `notifyModerator` (the last for "signs of self-harm", stalking, doxxing).

### 2.5 my-neuro (github.com/morettt/my-neuro, MIT, Chinese, 1.5k★)
- **Inline Chinese angle-bracket tags.** `parseEmotionTagsWithPosition` uses the pattern `/<([^>]+)>/g` and records each tag's character position in the cleaned text. The tag fires when TTS playback reaches that position ([emotion-motion-mapper.js](https://github.com/morettt/my-neuro/blob/main/live-2d/js/ui/emotion-motion-mapper.js)).
- Vocabulary per character ([emotion_actions.json](https://github.com/morettt/my-neuro/blob/main/live-2d/emotion_actions.json)): `"开心","生气","难过","惊讶","害羞","俏皮"` plus numbered `"动作1…动作10"`. Each maps to a **list** of motion files, and playback picks one at random (`motionFiles[Math.floor(Math.random()*motionFiles.length)]`). VRM mapping: `'开心':'happy','生气':'angry','难过':'sad','惊讶':'surprised','害羞':'relaxed','俏皮':'happy'`.
- **Explicit motion directives:** bracketed stage directions in Chinese, such as `（歪头）` or `【眨右眼】`, are detected by keyword (`'眨','点头','摇头','歪头','低头','抬头','前倾','后仰','看向','脸红'…`) and turned into motions ([motion-directives.js](https://github.com/morettt/my-neuro/blob/main/live-2d/js/ai/motion-directives.js)).
- **Motion director** (optional, [motion-director.js](https://github.com/morettt/my-neuro/blob/main/live-2d/js/ai/motion-director.js)) runs two parallel LLM calls per utterance, a "body choreographer" and a "facial choreographer". Each returns 6–10 NDJSON keyframes:
  ```
  'Format: {"at":0.2,"x":2,"y":-4,"z":3,"t":700,"h":300,"r":1300}.'
  'Use y posture and held poses more than alternating left-right sway.'
  'Use one strong emotion event, then weaker sustain/decay frames.'
  'Do not repeat the same strong AU combination on every frame.'
  ```
  It runs at `temperature 0.25`, `max_tokens 900`, and for DeepSeek it sets `thinking: {type:'disabled'}`. Too heavy for us, but the rules ("one strong event then decay", "held poses over sway") are good animation guidance.
- **Idle-action scheduler** ([idle-action-scheduler.js](https://github.com/morettt/my-neuro/blob/main/live-2d/js/avatar/live2d/idle-action-scheduler.js)) is the best reference for our code-side idle:
  ```js
  // 非周期的小动作（点头/歪头/侧目/重心转移/前倾/后撤/叹气/慢眨眼），按 VAD 状态 + 风格权重挑选，带防重复窗口，说话立即打断。
  { id: 'slow_nod', base: 1.0, affinity: { valence: 0.3, arousal: 0.2 }, cooldownSec: 14, ... }
  { id: 'glance_side', base: 0.9, affinity: { arousal: 0.4 }, directional: true, cooldownSec: 10, ... }
  DEFAULT_OPTIONS = { avoid_repeat_window: 4, min_interval_seconds: 7, max_interval_seconds: 19, ... }
  ```
  Score = base + valence·v + arousal·a + dominance·d. It records `{id, direction}` in a recent window and has per-action cooldowns. Speech interrupts it and pushes the next action back.
- **MoodChat**, the proactive-talk throttle ([MoodChatModule.js](https://github.com/morettt/my-neuro/blob/main/live-2d/js/ai/MoodChatModule.js), [config](https://github.com/morettt/my-neuro/blob/main/live-2d/plugins/built-in/mood-chat/plugin_config.json)):
  - Mood runs 0–100 and starts at 80.
  - Intervals: excited (≥90) every 5 s, normal (≥80) every 30 s, low (≥60) every 120 s, below 60 silent.
  - A user reply adds 5. **No reply within 10 s of a proactive line subtracts 10.** Mood drifts back toward 80 by 1 per minute.
  - In practice: two ignored lines move her from 30 s to 120 s, and two more make her silent. **This is the cleanest "don't hog the chat" mechanism found.**
  - Trigger prompt: `[System: Ignore this message. Please proactively continue the conversation based on context naturally. Output the response directly.]`
- Danmaku handling:
  - `barrage-manager.js` is a FIFO with `isProcessing` single-flight. A real user's voice input calls `clearNormalQueue()` to drop the danmaku backlog ([link](https://github.com/morettt/my-neuro/blob/main/live-2d/js/live/barrage-manager.js)).
  - The community **smart-barrage** plugin ([index.js](https://github.com/morettt/my-neuro/blob/main/live-2d/plugins/community/smart-barrage/index.js)) defaults to `windowSeconds 15`, `maxRespond 3`, `maxBufferSize 30` and a `#` prefix that bypasses filtering:
    ```
    你是一个直播间AI主播的助手，负责筛选值得主播回复的弹幕。
    以下是直播间最近 15 秒内的弹幕，请从中挑选最多 3 条最值得回复的。
    优先选：有实质内容的提问、有趣的评论、值得互动的话题。
    忽略：刷屏、无意义的"哈哈哈"、纯表情、重复的问题。
    如果整批都没有值得回复的，返回空数组。
    只返回选中的序号，JSON数组格式，例如 [1,3] 或 []
    ```
    The selected messages are merged into one turn: `[直播弹幕] 观众们说：\n- A：…\n- B：…`.

### 2.6 ZerolanLiveRobot (github.com/AkagawaTsurunaki/ZerolanLiveRobot, MIT)
- **Separate classifier call on the bot's own reply** to choose a TTS reference prompt ([agent/api.py](https://github.com/AkagawaTsurunaki/ZerolanLiveRobot/blob/main/agent/api.py)):
  ```python
  system_template = "你的任务：你现在是一个情感分析助手，你将要对所给的文句进行情感分析，你必须从以下情感标签中挑选一个作为答案 {sentiments}。\n输出格式：必须仅返回情感标签内容，不要输出多余内容。"
  ```
  The labels are the names of the TTS prompt files. The fallback order is: first label found in the response, then a "Normal/默认" label, then the first label.
- `sentiment_score` (−1…1) and `memory_score` are further LLM calls that decide whether a turn is saved to memory: `0.3·history_room + 0.2·sentiment + 0.2·filtered + 0.1·memory_value > 0.5`.
- Danmaku selection: `select_max_long_one()` picks **the longest danmaku** in the buffer, every 5 s. The call is currently commented out in `bot.py`, and every danmaku goes straight to the LLM as `你收到了一条弹幕，用户"X"说：…` ([bilibili.py](https://github.com/AkagawaTsurunaki/ZerolanLiveRobot/blob/main/services/live_stream/bilibili.py)).

### 2.7 AI-Vtuber (github.com/Ikaros-521/AI-Vtuber, "Luna AI", GPL-3.0, 4.7k★)
All of this is configuration, in [config.json](https://github.com/Ikaros-521/AI-Vtuber/blob/main/config.json).
- **Actions via keyword → hotkey** (`key_mapping`), for example `{"keywords":["开心","愉快","快乐",…],"gift":["辣条"],"keys":["x"]}`. Matches can come from danmaku, from the reply text, or from both (`"type":"弹幕+回复"`). `key_single_sentence_trigger_once: true` lets one sentence trigger only one action. This is the low-tech version of a separate classifier.
- **Queue, forgetting and priority** (`filter`):
  - `comment_forget_duration: 1.0, comment_forget_reserve_num: 1`: in each 1 s window, keep only the newest comment and forget the rest.
  - Gift forgetting is 5.0 s / keep 1, entrance 5.0 s / keep 2.
  - `message_queue_max_len: 50`, `max_len: 80` chars.
  - `priority_mapping`: copywriting 1, idle_time_task 10, comment/gift/entrance 20, talk 30, reread_top_priority 999.
- **Idle task** (`idle_time_task`): after `idle_time_min 30` to `idle_time_max 60` s with no new messages, it plays a local audio clip, a scripted line, or an LLM prompt such as "请给我简单地讲一个笑话…控制在100字以内".
- **Viewer-facing generated things:**
  - `integral` check-in points with copy tiered by visit count, e.g. `"entrance_num_interval": "4-29"` → "欢迎{username}，今天是您看我的{entrance_num}天，我很开心".
  - `custom_cmd`: keyword → external API → template, for example "天蝎座今日运势" (horoscope), "讲个笑话", "情话", "疯狂星期四".
  - `sd`: Stable Diffusion drawing via the trigger "画画：".
  - `choose_song`: 点歌.
  - Templated `thanks` lines for entrance, gift and follow.
- `before_prompt: "请简要回复:"` is prepended to every comment.

### 2.8 "AIVTuber" (github.com/ponlponl123/-Prototype-AIVTuber)
Deprecated (2023). ChatGPT plus TTS, with mouth movement driven by a desktop-audio VTube Studio plugin. No LLM-chosen actions. Listed only to close the item.

### 2.9 Neuro-sama (Vedal), public descriptions
- Vedal does not disclose the architecture ("Vedal has declined to share how her speech model works", per Wu & Lingel 2025, cited on [Wikipedia](https://en.wikipedia.org/wiki/Neuro-sama)).
- What is public:
  - LLM plus TTS, with low latency.
  - Filtered output is **replaced by the word "filtered"** rather than silently dropped.
  - "There are of course many filters in place… there currently needs to be a human there to moderate" ([Vice](https://www.vice.com/en/article/this-virtual-twitch-streamer-is-controlled-entirely-by-ai)).
  - The first avatar was the free Live2D Hiyori, chosen because it was "much easier for an AI to control"; later models are in Unity and then 3D.
- **The Neuro game SDK is the concrete public artefact** ([SPECIFICATION.md](https://github.com/VedalAI/neuro-sdk/blob/main/API/SPECIFICATION.md)). It shows how Vedal exposes actions to the model:
  - `actions/register`: each action has `name`, `description` ("**This information will be directly received by Neuro**") and a JSON-schema for its parameters.
  - `context` with `silent: true`: "added to Neuro's context without prompting her to respond to it. If `false`, Neuro _might_ respond … unless she is busy talking to someone else or to chat."
  - Dialogue lines carry `reply: "never" | "maybe" | "always"`.
  - `actions/force` has `query`, `state`, `ephemeral_context`, and `priority: low|medium|high|critical` ("`critical` will interrupt her speech… Use with caution"). Its `silent` option means she "picks an action without saying anything out loud".
  - A failed action makes Neuro retry the force.
  - **Takeaways for us:** the never/maybe/always reply knob, silent context, and priority levels for interrupts.
- An open recreation, [kimjammer/Neuro](https://github.com/kimjammer/Neuro) (2.1k★):
  - Keeps the **10 most recent** chat messages, then injects them all at once when nobody is talking.
  - `prompt_now()` returns false while anyone is speaking or thinking ([prompter.py](https://github.com/kimjammer/Neuro/blob/master/prompter.py)).
  - Prompts unprompted after `PATIENCE = 60` s of silence.
  - VTube Studio hotkeys are fired by a human, not the LLM.

### 2.10 Kizuna-style
Kizuna AI and the first wave of "virtual YouTubers" were human performers (voice plus motion capture), not LLMs. This is general knowledge and was not re-verified this session. The lesson that carries over: hand-authored performance reads as alive, so our authored clip library matters more than how clever the selector is.

### 2.11 airi (github.com/moeru-ai/airi, MIT, 52k★, "Neuro-sama at home")
- **Inline special tokens** streamed with the text and parsed by a marker parser that understands `<|` … `|>` ([llm-marker-parser.ts](https://github.com/moeru-ai/airi/blob/main/packages/core-agent/src/runtime/llm-marker-parser.ts)). The prompt is built per model from the enabled controls ([live2d-act.ts](https://github.com/moeru-ai/airi/blob/main/packages/stage-ui/src/constants/prompts/live2d-act.ts)):
  ```
  Set a timed expression with this format: <|ACT {"expression":{"name":"happy","duration":3}}|>
  Restore the model expression with this format: <|ACT {"expression":null}|>
  Play a motion with this format: <|ACT {"motion":"wave.motion3.json"}|>
  ```
  `<|DELAY n|>` inserts a pause in seconds ([delay.ts](https://github.com/moeru-ai/airi/blob/main/packages/pipelines-audio/src/llm-streaming-control/parsers/delay.ts)).
- Emotions ([emotions.ts](https://github.com/moeru-ai/airi/blob/main/packages/stage-ui/src/constants/emotions.ts)): happy, sad, angry, think, surprised, awkward, question, curious, neutral. Each maps to a motion name (`Happy`, `Think`, … neutral→`Idle`) and to a VRM expression (awkward→neutral; question and curious→think).
- VRM expression presets ([expression.ts](https://github.com/moeru-ai/airi/blob/main/packages/stage-ui-three/src/composables/vrm/expression.ts)) blend a preset with a viseme, with per-emotion blend times. Surprised blends fastest (0.15 s), neutral slowest (0.6 s):
  ```ts
  // Using slightly lower values (0.7–0.8) for primary expressions to
  // prevent the "too raw / smiles too much" problem reported in #590.
  ['happy', { expression: [{ name: 'happy', value: 0.7, duration: 0.3 }, { name: 'aa', value: 0.2 }], blendDuration: 0.4 }],
  ```
  `setEmotionWithResetAfter(name, ms)` decays back to neutral.
- **Choosing to stay silent.** The ticking system for chat bots ([system-ticking-v1.velin.md](https://github.com/moeru-ai/airi/blob/main/integrations/telegram-bot/src/prompts/system-ticking-v1.velin.md)) ticks every minute:
  ```
  would you like to participate in the conversation about the topic? ...
  Feel free to ignore by just sending an empty array within a object with key "messages" (i.e. { "messages": [] }).
  ```
  Other actions are `continue`, `break` and `sleep`, each returned with a `reason`.
- Idle motion: the "MAGIC" package fits VAR / AR-HMM models on recorded motion to generate endless, non-repeating procedural idle, with crossfades between profiles ([README](https://github.com/moeru-ai/airi/blob/main/packages/motion-driver-magic/README.md)). It is a heavier alternative to authored idle variants.

### 2.12 KawAIi (Amato, De Carolis et al., Univ. Bari, CEUR Vol-3660, 2024)
"Can an AI-driven VTuber engage People?" ([pdf](https://ceur-ws.org/Vol-3660/paper21.pdf)):
- Vicuna-7B generates the reply. "DistilRoBERTa-base fine-tuned to recognize the six basic emotions, along with a neutral category… anger, disgust, fear, joy, neutrality, sadness, and surprise" ([j-hartmann model](https://huggingface.co/j-hartmann/emotion-english-distilroberta-base)) classifies **the reply**.
- PyAutoGUI presses the matching VSeeFace hotkey, and "an idle animation is set in VSeeFace as a default expression".

### 2.13 VRM + LLM, smaller projects
- [OPEN-AVATAR](https://github.com/timesbye/OPEN-AVATAR) (Unity) takes JSON from the LLM, e.g. `{"emotion":"Thinking","state":…,"action":"analyze_input"}`. Emotions are Neutral, Thinking, Happy, Warning and Comforting; it auto-returns to idle.
- [waifu-llm-vrm](https://github.com/waifuai/waifu-llm-vrm) (Godot) exposes function-style `play_animation("Wave")` and `set_expression("Happy", 0.8)`.
- Assets: Amica ships `loadMixamoAnimation.ts` plus `mixamoVRMRigMap.ts`, which retarget Mixamo FBX to VRM in the browser ([dir](https://github.com/semperai/amica/tree/master/src/lib/VRMAnimation)). AITuberKit converts VRMA to pose JSON. Both are useful for building our clip library: author in Blender or VRM Posing Desktop, export VRMA, play with `@pixiv/three-vrm-animation`.

---

## 3. Chat handling in AI streams: patterns and numbers

| Concern | What projects do | Numbers seen |
|---|---|---|
| **Queueing** | Single-flight FIFO (OLV proxy queue, my-neuro barrage-manager); or batch the last N (kimjammer: 10); or time-window batches (smart-barrage 15 s; AI-Vtuber forget windows) | AI-Vtuber keeps 1 comment per 1 s window, queue max 50; smart-barrage buffer 30 |
| **Choosing which to answer** | LLM picks the best one (AITuberKit `selectBestComment`); LLM returns indices (smart-barrage, ≤3); longest message (Zerolan); rules plus safety memory, with first-timers summarised (onair); `#` prefix or direct address always passes | — |
| **Reply rate** | Poll interval (AITuberKit 10 s); one turn at a time; "say something" only after silence | — |
| **Idle when quiet** | Escalation: continue topic → new topic (3 empty polls) → one "going quiet" line (6) → do nothing (AITuberKit). Amica: random animation or diary or canned line every 10–20 s, sleep at 90 s. AI-Vtuber: idle task after 30–60 s. kimjammer: prompt after 60 s | AITuberKit thresholds 3/6 polls × 10 s |
| **Not dominating** | MoodChat backoff on ignored lines (my-neuro); `{"messages":[]}` allowed (airi); `silent` context and `reply: maybe` (Neuro SDK); proactive turns kept out of memory (OLV); group prompt "vary between short and long responses to allow others to interact" (OLV) | −10 mood per ignored line; 5/30/120 s/never |
| **Multiple viewers** | Per-member memory index (OLV group); merge several picks into one turn `观众们说：- A… - B…` (smart-barrage); summarise greetings (onair); dedupe answered (onair `markAnswered`) | — |
| **Interrupts** | Cancel the task and keep only the heard text (OLV); epoch counter drops stale jobs (Amica); user input clears the danmaku backlog (my-neuro); priority levels (Neuro SDK) | — |

### 3.1 Recommended policy for our site (one real viewer plus four scripted regulars)

- **One call in flight per session.** Player messages that arrive mid-generation are coalesced into the next beat, kimjammer style, rather than cancelling. The director can bump `beat_epoch` (Amica style) to discard a stale beat when a horror moment starts.
- **Priority order:**
  1. Director-forced beats.
  2. The player's first message.
  3. Player messages that address her (`@寞寞`, a question mark, 主播/你).
  4. Other player messages.
  5. Question-box items.
  6. Scripted-viewer chatter, which never gets a direct reply more than once per 2 min.
- **Restraint budget, enforced in code (the LLM only proposes):**
  - Her text lines make up ≤ 25% of visible chat lines over a rolling 2 min.
  - At least 15 s between her lines unless she is answering a direct question.
  - Never two lines of hers back-to-back without another line in between.
  - `react_only` (nod or smile, no text) counts as acknowledgement and is free. Use it for about one in three player messages that aren't questions. This matches v5-horror's rule that she "doesn't answer every message".
  - She sometimes answers a message from 30 s ago: keep a `reply_to` id, and allow ids from up to about 45 s back.
- **Proactive lines** get a MoodChat-style backoff:
  - Start eligible at 90 s of player silence, and only at a natural seam (pomodoro end, page turn, the player returning from another tab).
  - An ignored proactive line doubles the next wait; two ignored lines mean no proactive talk until the player speaks.
  - Proactive beats are skipped from memory (OLV style).
- **Quiet is not empty.** Per the "no padding waits" memory, idle must still change something visible. That means code-driven micro-actions, scripted-viewer chatter generated in batches every ~20 s (already in the design), the pomodoro running, and the rain. Don't call the LLM just to fill silence.

---

## 4. Viewer-facing "gifts / creations" for a cosy late-night study stream

**Grounding.**
- Chinese study streams centre on daily check-ins (`今日打卡`), desk-cam focus, white noise, and viewers who drift in and out ([bjnews](https://www.bjnews.com.cn/detail/161595160015055.html)).
- AI-Vtuber already shows the cheap mechanics: copy tiered by visit count, keyword → API → template (horoscope, jokes), and a "画画：" trigger.
- Neuro's art and singing segments are pre-produced or offline. Nobody generates per-viewer images live.

**Rules for ours.**
- Generation must take under 3 s. The LLM returns only enum picks and short strings (≤ 12 Chinese characters per field).
- Code fills a pre-made SVG, HTML or canvas template, rendered in her handwriting font.
- Code supplies every number: streak days, minutes, countdowns.
- Copy follows `docs/immersion-rules.md`: concrete and practical, no aphorisms, no "poems". A fortune that says "宜：先做第3题" beats one that sounds like literature.
- At most one unsolicited gift per session. Otherwise gifts are given on request or at a milestone.
- She performs the gift with a clip (§6, group G) while the template renders.

| # | Gift | What the viewer sees | LLM output (params) | Template / code |
|---|---|---|---|---|
| 1 | 打卡章 check-in stamp | Stamp card with today's stamp | `motif` ∈ {猫爪, 月亮, 雨滴, 台灯, 星星}, `line` ≤ 10 chars | Visit/streak count from code; stamp clip |
| 2 | 今日签 fortune slip | Folded paper slip | `level` ∈ {大吉, 中吉, 小吉, 末吉}, `yi` ≤ 8 chars, `ji` ≤ 8 chars, tied to their subject | Paper slip SVG |
| 3 | 番茄钟冠名 pomodoro dedication | Widget reads "这一轮：陪 {名字} 背单词" | `task` ≤ 8 chars, taken from their messages | Changes the live pomodoro widget |
| 4 | 三条小计划 mini plan | Sticky note with 3 checkbox lines and times | `items[3]` ≤ 12 chars each, `minutes[3]` | Times summed by code; sticky template |
| 5 | 显示器便利贴 note on her monitor | A sticky appears on her side monitor in the room and stays | `text` ≤ 10 chars | Persistent world change (the director may reuse the slot later) |
| 6 | 单词卡 vocab card | Flashcard: word, gloss, one example | `word`, `gloss` ≤ 10, `example` ≤ 24 (validated against a word list) | Flip-card component |
| 7 | 一句口诀 one-line tip | Margin note with a formula or mnemonic | `subject` enum, `tip` ≤ 20 | Notebook-margin template |
| 8 | 热饮 a drink "for you" | Mug icon with a label (the reverse of the existing free 热可可 gift) | `drink` ∈ {热可可, 麦茶, 柚子茶, 热牛奶, 姜茶}, `sugar` 0–3, `mug` colour enum | Mug SVG; her blow_cup clip |
| 9 | 小涂鸦 margin doodle | Small sketch assembled from parts | `subject` ∈ {猫, 伞, 台灯, 月亮, 小人, 杯子}, `mood` ∈ {睡, 笑, 认真}, `prop` enum, `caption` ≤ 6 | Composited SVG parts; doodle_small clip |
| 10 | 白噪音点单 ambient pick | Music bar: "正在播放：雨声＋翻书声 · 给 {名字}" | `mix` weights over {雨, 壁炉, 键盘, 咖啡馆, 翻书} | Audio layer mix |
| 11 | 学习小票 study receipt | Thermal-receipt style: items, minutes, total, "找零：早点睡" | `items[≤3]` ≤ 8 chars, `footer` ≤ 10 | Minutes from code |
| 12 | 倒计时贴 exam countdown | Sticky: "距 {考试} 还有 N 天" | `exam` ≤ 8, `date` (parsed) | N computed by code |
| 13 | 今日一题 one quiz item | Multiple-choice card; she reacts to the answer in chat | `q` ≤ 30, `options[3]`, `answer` idx | Interactive; correctness checked by code |
| 14 | 书签 bookmark | Collectible bookmark with colour, date and a plain line | `color` enum, `line` ≤ 12 | Kept in a "my bookmarks" drawer |
| 15 | 小纸条 folded note | Click to unfold; one line that mentions something concrete they said | `line` ≤ 16, `ref` = memory id | Uses the memory field |
| 16 | 座位牌 seat card | A numbered seat on the study-room seat map | `seat_name` ≤ 4 chars | Seat grid UI |
| 17 | 粉丝牌名 fan-badge name | The badge next to their name gets a 2–4 char title | `badge` ≤ 4 chars (filtered) | Badge component; see `docs/v5-nickname.md` |
| 18 | 窗上写字 letter on the fogged window | She draws their initial on the misted window behind her | `glyph` (1 char, from their nickname) | Fog shader with text mask |
| 19 | 早睡提醒 bedtime nudge | "{名字} 一点了，该睡了" at the time they set | `time` (parsed) | Local timer; can tie into the notification layer |
| 20 | 晚安卡 goodnight card | When they leave: minutes studied, the rain, one plain line | `line` ≤ 12 | Minutes from code; wave_small clip |
| 21 | 专属表情 personal emote | One of her 8 emotes with their name stamped on it | `emote` ∈ her 8 (点头, 喝水, 晚安, 比心, 摸鱼, 加油, 困, 哭哭) | Sticker overlay |
| 22 | 推荐一首 one song | Song card from a curated list only | `song_id` from the list | No hallucinated titles |

Gifts that persist are the strongest. The monitor sticky, the fogged-window letter, bookmarks, receipts and seat cards all change her room or the page and stay changed. They also give the director slots to twist later, in line with the bible (the sticky note in her handwriting). The agent must not know that.

---

## 5. Emotion recognition of viewer input

| Project | What gets labelled | Labels | Where |
|---|---|---|---|
| Open-LLM-VTuber | Character's reply | neutral, anger, disgust, fear, joy, smirk, sadness, surprise (model-defined) | Main LLM, inline tags |
| ChatVRM / AITuberKit | Character's reply | neutral, happy, angry, sad, relaxed (+ surprised) | Main LLM, inline tags |
| Amica | Character's reply | 14 (above) | Main LLM, inline tags |
| my-neuro | Character's reply; plus her mood 0–100 | 开心, 生气, 难过, 惊讶, 害羞, 俏皮; mood score | Main LLM tags; **separate LLM call** for the mood score |
| airi | Character's reply | happy, sad, angry, think, surprised, awkward, question, curious, neutral | Main LLM, `<|ACT|>` tokens |
| ZerolanLiveRobot | Character's reply (for TTS voice); sentiment −1…1 of input for memory | TTS prompt names; float | **Separate LLM call** |
| KawAIi | Character's reply | anger, disgust, fear, joy, neutral, sadness, surprise | **Separate classifier** (DistilRoBERTa) |
| aituber-onair | **Viewer comments** | risk categories (prompt_injection, spam, repetition, url, hostile_feedback, harassment, baiting, demoralizing), `depth` one_liner/quick/thoughtful, `needsAttention`, `notifyModerator` | Rules by default; optional external LLM |
| AI-Vtuber | Text keywords (input or reply) | User-defined keyword groups | Keyword match |

**Recommendation for us**
- **Same DeepSeek call, a small closed label set for the viewer**, returned in a `read` block (schema in §7). Labels:
  `neutral · happy · proud · tired · stressed · down · annoyed · playful · curious · warm · hostile`
  plus an intent:
  `greet · checkin · progress · ask_her · ask_study · share · request_gift · compliment · tease · vent · goodbye · meta_ai · spam`.
  That is 11 emotions and 13 intents, each a single token or so. It costs no extra latency.
- **A deterministic pre-pass in code runs before the call.** It reuses the style analyser the mimicry engine already has: laughter tokens (`哈`×n, `hhh`, `233`, `笑死`, `w`), `？？？`, emoji, length, repeated text (spam), junk-name patterns, and **crisis keywords**. A crisis hit pauses the story through the existing safety path and never depends on the LLM. The pre-pass sends hints (`laugh: 4`, `qmarks: 3`) so the model doesn't have to infer them.
- Map viewer state to her default reaction in code. The LLM can override.

| Viewer state | Her default | Speak? |
|---|---|---|
| progress / proud | `proud` or `warm_smile` + `clap_silent` or `thumbs_up` | maybe (short) |
| tired | `sleepy` + `rub_eyes` (or `yawn_cover`, ≤ 1 per 10 min) | maybe |
| stressed / down | `concerned` + `fist_pump_small` | yes, one concrete line |
| playful / tease | `pout` or `amused` + `facepalm_soft` / `shh_finger` | maybe |
| curious / ask_her | `curious` + `tilt_curious` or `pen_to_chin` | yes |
| greet / checkin | `soft_smile` + `wave_small` or `glance_camera` (first time only) | first time yes, later react_only |
| hostile | `neutral_focus`, no gesture | **skip**; don't amplify (onair pattern) |
| meta_ai ("你是AI吗") | `neutral_focus` + `shrug_small` | per script (pre-written line) |
| spam | none | skip |

---

## 6. Proposed action vocabulary for our girl

### 6.1 Layering model (how clips combine)
- **Base loop** (one at a time): posture plus hands. It loops until replaced, and code switches it from the LLM's `activity`.
- **One-shot** (uses hands): interrupts the base and returns to it. It is queued if the hands are busy, so she can't sip while typing.
- **Overlay** (head, neck, eyes, shoulders only): additive on top of any base or one-shot.
- **Face**: blendshape channel (§6.3), independent of the above.
- Each clip carries `hands: none|R|L|both`, `cooldown_s`, `family`, `variants: 2–3`, and `mirror: bool`. At runtime code adds speed ×0.9–1.1 and amplitude ×0.85–1.1.
- **Who picks.** `code` = automatic (idle scheduler or reply sequence). `llm` = exposed in the prompt. `both` = the scheduler uses it and the LLM may request it. `dir` = director only, never shown to the LLM.
- **Prompt exposure:** each beat lists only the 16 reaction gestures (groups D and E, marked llm or both), the 6 activities, and about 12 faces, plus the last 5 actions played. Code owns the rest.

Durations below are authoring targets.

**A. Base loops: study states (8)**

| id | 中文 | Looks like | Dur | Pick when |
|---|---|---|---|---|
| `write_notes` | 写笔记 | Head down, small pen strokes, pauses at line ends | loop (8–20 s cycles) | Default focus state; return here after any interruption |
| `write_think` | 边想边写 | A few strokes, pen stops, light taps, resumes | loop | `activity: problem` (working a hard question); after a thoughtful reply |
| `read_book` | 看书 | Both hands on the book, eyes scanning lines, slow head drift | loop | `activity: reading`; calmer energy |
| `read_finger` | 指着读 | Left index finger slides under the lines | loop | Memorising vocab or dense text (`activity: memorise`) |
| `chin_rest_read` | 托腮看 | Cheek in left palm, right hand idly turning the pen | loop (exit after 20–60 s) | Low energy, late (after ~1 am), relaxed chat mood |
| `type_notes` | 打字整理 | Both hands on keyboard, irregular bursts | loop | `activity: typing` (organising notes); long replies |
| `scroll_monitor` | 看副屏 | Right hand on mouse, small scroll flicks, eyes on side screen | loop (≤ 30 s) | Reading chat history, looking something up |
| `hold_cup_rest` | 捧杯发呆 | Both hands round the mug at the chest, eyes on desk or window | loop (15–40 s) | Pomodoro break; reaction to a "down" viewer before replying |

**B. Study micro-actions: one-shots (12)**

| id | 中文 | Looks like | Dur | Who | Pick when |
|---|---|---|---|---|---|
| `page_turn` | 翻页 | Lifts the corner, turns, smooths the page flat | 1.8 s | code | Every 1–2 min while reading or writing |
| `page_flip_back` | 往回翻 | Flips back 2–3 pages, scans, flips forward | 4 s | both | Checking something; a viewer asks "刚才那个是什么" |
| `pen_to_chin` | 笔抵下巴 | Pen end at chin, eyes up-left | 2.5–4 s | both | Thinking; before answering a real question (named in v5-horror) |
| `pen_tap` | 笔点本子 | Three light taps on the page | 1.5 s | code | Rhythm filler; waiting on the timer |
| `erase_fix` | 擦掉重写 | Eraser swipe, brushes crumbs, rewrites | 3.5 s | both | She got something wrong; pairs with her `*到` typo-fix line |
| `underline_ruler` | 尺子划线 | Places the ruler, draws a line | 3 s | code | Found a key point |
| `highlight_swipe` | 荧光笔 | Uncaps the highlighter, swipes, recaps | 2.5 s | code | Variant of the above |
| `tick_todo` | 打勾 | Reaches to the sticky note, ticks a box | 2.5 s | both / dir | A goal is done; **the ☑ 等你来 moment is director-triggered** |
| `write_sticky` | 写便利贴 | Writes on a small sticky, sticks it to the monitor edge | 4 s | both | Writing herself a reminder; gift #5 |
| `click_pen` | 按笔 | Two clicks | 0.8 s | code | Transition into writing |
| `tidy_papers` | 理纸 | Taps the paper stack straight on the desk | 2 s | code | End of a section or pomodoro |
| `swap_book` | 换书 | Closes the book, sets it aside, pulls a workbook over | 4 s | both | Changing subject ("刷两套题"); `activity` switch |

**C. Drink and body care (10)**

| id | 中文 | Looks like | Dur | Who | Pick when |
|---|---|---|---|---|---|
| `sip_cup` | 喝一口 | Lifts the mug, small sip, sets it down | 3 s | both | Every few minutes; after a long reply; a viewer mentions a drink |
| `blow_cup` | 吹一吹 | Blows on the hot drink, then sips | 4 s | both | Fresh cup; gift #8 |
| `check_cup` | 看杯底 | Tilts the mug, looks in, tiny pout | 2.5 s | code | Cup empty (before a scripted "刚去倒水了") |
| `stretch_up` | 伸懒腰 | Arms overhead, leans back, exhales | 4 s | code / llm | Pomodoro end (code); a viewer says they finished |
| `neck_roll` | 转脖子 | Slow roll left and right | 3 s | code | Long stretch of focus |
| `rub_eyes` | 揉眼睛 | Knuckle rubs one eye | 2 s | both | Late; viewer says 困 |
| `yawn_cover` | 捂嘴哈欠 | Hand over mouth, eyes squeeze | 3 s | both | Contagious yawn when a viewer says 困 (cooldown 10 min) |
| `tuck_hair` | 别头发 | Tucks a strand behind the ear | 1.8 s | both | Filler; small shy beat |
| `pull_sleeves` | 缩袖子 | Pulls sleeves over her hands, rubs them | 2.5 s | code | Cold, rain getting heavier |
| `settle_in` | 坐正 | Sits up, shrugs shoulders, resettles | 2 s | both | "Back to work" after chatting |

**D. Gaze and attention: overlays, tiers 0–1 only (8)**

| id | 中文 | Looks like | Dur | Who | Pick when |
|---|---|---|---|---|---|
| `glance_monitor` | 瞟副屏 | Eyes and a small head turn to the side screen, then back | 1.5 s | code | Any new chat line (auto; a missed glance reads as "didn't see it") |
| `read_monitor` | 看弹幕 | Head to the monitor, holds, eyes scan | 2–4 s | both | Before replying; long message |
| `lean_monitor` | 凑近看 | Leans toward the monitor, slight squint | 2.5 s | llm | Long, odd or funny message |
| `look_window` | 看窗外 | Head to the window, holds | 3–5 s | both | Thinking; rain changes; daydream. **Code logs every play** (v5-horror: "不再看窗外" later becomes a signal) |
| `look_window_long` | 望雨发呆 | Chin on hand, looking out the window | 6–10 s | llm | Low or melancholy moment; ≤ 1 per 10 min |
| `eyes_up_think` | 抬眼想 | Eyes up-left, lips pressed | 1.5 s | both | Recalling; before answering |
| `glance_camera` | 抬眼看镜头 (tier 1) | Eyes up to the lens about 1 s, back down | 1.2 s | llm | Newcomer's first message, membership, gift thanks; ≤ 1 per 2 min |
| `look_down_desk` | 低头回去 | Gaze back to the page | 0.6 s | code | Closing any glance |

**E. Reactions to chat (17)**

| id | 中文 | Looks like | Dur | Pick when |
|---|---|---|---|---|
| `nod_small` | 点头 | One small nod | 0.7 s | Acknowledge, agree, "嗯嗯"; default after sending a reply |
| `nod_double` | 连点头 | Two quick nods | 1 s | Keen agreement, "好耶" |
| `tilt_curious` | 歪头 | 8–12° tilt, holds | 1.5 s | Puzzled or curious; a viewer types "？" |
| `shake_soft` | 轻摇头 | Small "no" | 1 s | "不用不用"; gentle disagreement |
| `laugh_silent` | 憋笑 | Shoulders shake, hand near mouth, eyes squint | 2 s | A joke; laughter in chat |
| `cover_smile` | 捂嘴笑 | Hand briefly covers her smile | 1.5 s | Shy amusement; mild compliment |
| `hide_book` | 书挡脸 | Lifts the book over her lower face, eyes over the top | 2.5 s | Embarrassed by a compliment; cooldown 10 min |
| `wave_small` | 小挥手 | Small wave at chest height | 1.5 s | Greeting a newcomer; 晚安/goodbye; not for every arrival |
| `fist_pump_small` | 小握拳 | Small "加油" fist at the chest | 1.2 s | Viewer has an exam or is stressed |
| `thumbs_up` | 点赞 | Thumb up, low, brief | 1.2 s | Viewer finished a goal |
| `clap_silent` | 无声鼓掌 | Fingertip claps without sound (study-room manners) | 1.5 s | Celebrating progress |
| `shh_finger` | 嘘 | Finger to lips, small smile | 1.5 s | Chat gets noisy; playful "this is a study room" |
| `point_monitor` | 指副屏 | Points at the side screen ("this one") | 1.2 s | "看到了"; referring to a message |
| `facepalm_soft` | 扶额 | Fingertips to forehead, small sigh | 2 s | Teased; her own slip |
| `shrug_small` | 耸肩 | Small shrug | 1 s | "不知道诶"; meta questions |
| `startle_small` | 吓一跳 | Small shoulder jump plus blink | 0.8 s | Sudden gift or chat burst; ≤ 1 per session, normal phase only |
| `pout_turn` | 鼓嘴扭头 | Puffs cheek, turns head 10° away, turns back | 1.8 s | Playful "哼" at a tease |

**F. Typing a reply: code sequence around every reply (5)**

| id | 中文 | Looks like | Dur | Pick when |
|---|---|---|---|---|
| `hands_to_keyboard` | 放笔打字 | Sets the pen down, slides both hands to the keyboard | 1.2 s | Auto prelude to any text reply |
| `type_reply` | 打字 | Bursts at 4–6 chars/s with micro-pauses | `typing_ms` | Auto; length from the reply |
| `type_hesitate` | 打了又删 | Types, stops, backspace burst, resumes | 2–4 s | When the beat sets `hesitate: true`; drives the "正在输入" flicker |
| `press_enter` | 回车 | Slightly firm Enter press | 0.6 s | Auto, end of reply |
| `hands_to_pen` | 拿回笔 | Picks the pen back up | 1 s | Auto, back to base |

**G. Making things for viewers (5)**

| id | 中文 | Looks like | Dur | Pick when |
|---|---|---|---|---|
| `write_card` | 写小卡片 | Takes a small card, writes carefully, blows on the ink | 5–6 s | Any written gift (#2, 4, 6, 7, 11, 14, 15, 20) |
| `show_camera` | 举给你看 | Holds the paper up to the lens 2 s, lowers it (includes a tier-1 glance) | 3 s | Presenting a gift or her notes |
| `stamp_card` | 盖章 | Inks the stamp, presses | 2 s | Gift #1 |
| `doodle_small` | 画小画 | Small strokes in the margin, tilts her head to judge it | 4–6 s | Gift #9 |
| `fold_note` | 折纸条 | Folds the note into a small square | 3 s | Gifts #2 and #15 |

**H. Breaks and pomodoro (3)**

| id | 中文 | Looks like | Dur | Who | Pick when |
|---|---|---|---|---|---|
| `tap_timer` | 按计时器 | Reaches to the desk timer, taps it | 1.5 s | code | Pomodoro start or end |
| `check_phone` | 看手机 | Picks up the phone, thumbs it, puts it down | 4 s | code / llm | **Break only**. A viewer joking "主播摸鱼" makes it a running gag |
| `snack_bite` | 吃饼干 | Small bite, brushes off crumbs | 3 s | both | Break; a viewer mentions 夜宵 |

The agent-visible library is 68 clips (A 8 + B 12 + C 10 + D 8 + E 17 + F 5 + G 5 + H 3). In practice the LLM sees about 16 of them per beat.

**Director-only: never in the LLM vocabulary (10)**

| id | What | Notes |
|---|---|---|
| `stare_t2` | Tier 2: stops writing, faces the lens, no blink 4–8 s, hand keeps writing | Act 3 and later |
| `stare_t3` | Tier 3: as above, but the pen sound stops while the hand still moves | Act 3 and later |
| `peek_banner` | Head dips ~12 px so her eyes clear the notification banner | Act 2, once |
| `peek_scroll` | Slides into the visible strip when the page is scrolled | Act 3 |
| `peek_modal` | One eye in the gap beside a modal | Act 3 |
| `cursor_glance` | Eyes follow the mouse cursor | Twice per session |
| `freeze` / `slump` | Tracking lost: bones freeze, then drop; hair physics keeps running | Climax |
| `snap_close` | Face snaps back to centre on a closer camera | Climax |
| `glance_offscreen` | Turns as if she heard something off-frame | Withheld so the horror budget stays clean |
| `rest_head_on_arms` | Head down on folded arms | **Withheld.** It would foreshadow `slump`, and v5-horror bans setup motions |

### 6.2 Anti-repetition rules (code)
- Per-clip `cooldown_s`: 10–18 s for nods and tilts (my-neuro values), 60–120 s for sips and page turns, 10 min for yawns, hide_book and window_long.
- Family cooldown: e.g. at most one "hand covers face" (cover_smile, hide_book, yawn_cover) per 3 min.
- Recency window: never replay any of the last 4 clips (`avoid_repeat_window: 4`). Directional clips record `{id, side}` and alternate sides.
- 2–3 authored takes per clip, picked at random (my-neuro picks a random file per emotion), plus mirror, speed and amplitude jitter.
- **Default is no gesture.** The prompt tells the model that `null` is normal. Code downgrades the LLM's gesture to `null` whenever the cooldown or budget says so. Target: no gesture on about 60% of beats, and a nod on most of the rest.
- The idle scheduler runs on a random interval of 7–19 s during focus (my-neuro), uses weights biased by `activity` and `energy`, and is suspended while she types.
- The prompt includes `recent: ["sip_cup","nod_small",…]` and the line "不要重复最近做过的动作".

### 6.3 Expression vocabulary (agent caps at weight 0.35)
VRM presets available: `neutral, happy, angry, sad, relaxed, surprised`, visemes `aa ih ou ee oh`, `blink`/`blinkLeft`/`blinkRight`, and `lookUp/Down/Left/Right`. If the final model lacks them, add the custom blendshapes `browUp`, `browDown`, `cheekBlush`, `mouthPout` and `eyelidHalf` in VRoid or Blender.

| name | 中文 | Recipe (weights) | Hold | Use |
|---|---|---|---|---|
| `neutral_focus` | 专注 | neutral; eyelidHalf 0.1 | — | Default |
| `soft_smile` | 浅笑 | happy 0.22 | 2–3 s | Friendly reply |
| `warm_smile` | 笑 | happy 0.32 + relaxed 0.12 | 2–3 s | Thanks; regulars; good news |
| `amused` | 憋笑 | happy 0.25 + eyelidHalf 0.2, mouth closed | 1.5–2.5 s | Jokes, teasing |
| `curious` | 好奇 | surprised 0.12 + browUp 0.3 | 1.5 s | Questions |
| `surprised_small` | 小惊讶 | surprised 0.3 (blend 0.15 s) | 0.8 s | Unexpected news; gifts |
| `thinking` | 想事情 | browDown 0.2 + lips pressed; eyes up | 2–3 s | Hard question; with pen_to_chin |
| `sleepy` | 困 | relaxed 0.3 + eyelidHalf 0.35 | 3–5 s | Late; tired viewer |
| `shy` | 害羞 | happy 0.18 + cheekBlush 0.5; gaze down | 2 s | Compliments |
| `concerned` | 担心 | sad 0.22 + browUp 0.3 | 2–3 s | Stressed or down viewer |
| `pout` | 小鼓嘴 | angry 0.1 + mouthPout 0.3 | 1.5 s | Playful tease |
| `proud` | 得意 | happy 0.25; chin up 3° (bone) | 2 s | Viewer's or her own small win |

- Director-only faces: `blank` (all zero, blink off), `real_eye` (texture swap), and anything above 0.35.
- Arbitration (ChatVRM / Amica):
  - While happy or shy is above 0.2, scale auto-blink down so the closed-eye shapes don't stack.
  - While an expression is active, scale visemes to about 0.5 (she rarely "speaks", but this matters for the climax voice).
  - Decay to `neutral_focus` over 0.6 s after `hold`, as airi's `setEmotionWithResetAfter` does.

---

## 7. Recommended JSON schema for one beat

A superset of the current `/api/turn` output in `docs/v5-design.md` §7. Fields keep their names where they already exist (`reply`, `typing_ms`, `gaze`, `expression`, `gesture`, `viewers`, `options`, `memory`). New: `read`, `speak`, `reply_to`, `hesitate`, `activity`, `gift`.

```json
{
  "read": {
    "target": "m42",
    "emotion": "tired",
    "intent": "progress",
    "intensity": 2
  },
  "speak": "reply",
  "reply_to": "m42",
  "reply": "三章也太多了 先看完第一章再说",
  "typing_ms": 3200,
  "hesitate": false,
  "gaze": "monitor",
  "expression": { "name": "concerned", "weight": 0.25 },
  "gesture": "fist_pump_small",
  "activity": null,
  "gift": null,
  "viewers": [{ "name": "小满", "text": "我也还剩两章" }],
  "options": [],
  "memory": "今晚要看三章"
}
```

**Fields and validation (server side; unknown values are dropped, over-long values truncated).**
- `read.target`: id of the message being answered, from the last 10. `null` on ambient beats.
- `read.emotion` ∈ the 11 viewer emotions in §5.
- `read.intent` ∈ the 13 intents in §5.
- `read.intensity`: integer 0–3.
- `speak` ∈ `reply | react_only | skip`. This is the "whether to join chat" decision, the Neuro SDK `reply: always/maybe/never` idea turned into an output.
  - `react_only`: face plus gesture, no text.
  - `skip`: nothing visible, apart from the automatic `glance_monitor`.
  - **Code may downgrade `reply` to `react_only`** when the restraint budget (§3.1) is spent, and the model is told this can happen.
- `reply_to`: may point up to ~45 s back (the "replies to a 30 s old message" behaviour).
- `reply`: 2–20 characters, per v5-horror; empty unless `speak` is `reply`. Code then applies typos, mimicry rewrite and the assistant-voice blacklist.
- `typing_ms`: optional hint. Code recomputes it from the length at 4–6 chars/s and keeps the larger value.
- `hesitate`: plays `type_hesitate`, making the "正在输入" indicator flicker on and off.
- `gaze` ∈ `desk | monitor | window | camera_glance`. `camera_glance` is tier 1, rate-limited to ≤ 1 per 2 min. Tiers 2–4 don't exist in this enum.
- `expression.name` ∈ the 12 faces in §6.3; `weight` is clamped to ≤ 0.35.
- `gesture`: one of the ~16 llm-exposed ids, or `null`. Exactly one gesture; code builds the full sequence around it, e.g. `glance_monitor → hands_to_keyboard → type_reply → press_enter → fist_pump_small → hands_to_pen`.
- `activity` ∈ `writing | problem | reading | memorise | typing | break | null`. This is the slow state bias: it switches the base loop and re-weights the idle scheduler. Allowed at most once per 3 min.
- `gift`: `null` or `{ "type": "<one of §4>", "params": { … } }`. Each type has its own param whitelist. Allowed only when `read.intent == request_gift` or the director opens a milestone slot.
- `viewers`, `options`, `memory`: unchanged from the design doc.

**Beat types**: the director sets the instruction, and the model never knows the plot.
- `viewer_msg`: a player message, with the coalesced batch if several arrived.
- `ambient`: a seam with no input. The model returns `speak: skip|react_only` most of the time. **Excluded from memory**, like OLV's proactive turns.
- `npc_batch`: generates 2–3 scripted-viewer lines; `speak` must be `skip`.
- `gift`: fills the gift params; the reply is the short handing-over line.
- `qbox`: answers a question-box item, per the design doc.

**Prompt snippet for the action part** (fixed prefix, cache-friendly). It must contain the word "json" and an example, per DeepSeek JSON mode:
```
只输出一个 json 对象，格式见示例。
speak 三选一：reply（打字回一句）、react_only（只做表情或动作，不打字）、skip（不理）。
大多数时候选 react_only 或 skip；有人直接问你、或者新观众第一次说话，才 reply。
gesture 从下面选一个，或者 null。null 很正常，大部分时候都是 null。
不要重复 recent 里的动作。
nod_small 点头 | nod_double 连点头 | tilt_curious 歪头 | shake_soft 轻摇头 | laugh_silent 憋笑 | cover_smile 捂嘴笑 |
wave_small 小挥手 | fist_pump_small 小握拳加油 | thumbs_up 点赞 | clap_silent 无声鼓掌 | shh_finger 嘘 |
point_monitor 指副屏 | facepalm_soft 扶额 | shrug_small 耸肩 | pen_to_chin 笔抵下巴想 | sip_cup 喝一口
```
(Rotate 2–3 of the lower-frequency gestures in or out per act. The list stays about 16 long.)

**DeepSeek call notes**
- JSON mode: `response_format: {"type":"json_object"}`. The prompt must contain "json" plus an example. Set `max_tokens` with headroom (the beat above is about 150–200 tokens; use 300). Content can come back as **only spaces** even with `finish_reason: stop`, so treat blank content as a failure and fall back to the pre-written beat ([docs](https://api-docs.deepseek.com/guides/json_mode)).
- Keep thinking disabled, as the design doc and my-neuro's motion director both do.
- Optional: strict function calling (beta base URL `https://api.deepseek.com/beta`, `strict: true`). It supports `enum` and `anyOf`, and requires every property to be `required` with `additionalProperties: false` ([docs](https://api-docs.deepseek.com/guides/tool_calls)). That would enforce the clip enums at decode time. With about 16 gestures and 12 faces the token cost is fine, but beta stability is unknown. Server-side whitelisting, as already planned, covers the same ground.

---

## 8. Source index
- Open-LLM-VTuber: <https://github.com/Open-LLM-VTuber/Open-LLM-VTuber> · docs <https://docs.llmvtuber.com/en/docs/user-guide/live2d> · web <https://github.com/Open-LLM-VTuber/Open-LLM-VTuber-Web>
- ChatVRM: <https://github.com/pixiv/ChatVRM>
- Amica: <https://github.com/semperai/amica>
- AITuberKit: <https://github.com/tegnike/aituber-kit>
- aituber-onair: <https://github.com/shinshin86/aituber-onair>
- my-neuro: <https://github.com/morettt/my-neuro>
- ZerolanLiveRobot: <https://github.com/AkagawaTsurunaki/ZerolanLiveRobot>
- AI-Vtuber / Luna: <https://github.com/Ikaros-521/AI-Vtuber>
- AIVTuber prototype: <https://github.com/ponlponl123/-Prototype-AIVTuber>
- kimjammer/Neuro: <https://github.com/kimjammer/Neuro>
- Neuro SDK: <https://github.com/VedalAI/neuro-sdk/blob/main/API/SPECIFICATION.md> · Neuro-sama: <https://en.wikipedia.org/wiki/Neuro-sama> · <https://www.vice.com/en/article/this-virtual-twitch-streamer-is-controlled-entirely-by-ai>
- airi: <https://github.com/moeru-ai/airi>
- KawAIi paper: <https://ceur-ws.org/Vol-3660/paper21.pdf> · classifier <https://huggingface.co/j-hartmann/emotion-english-distilroberta-base>
- OPEN-AVATAR: <https://github.com/timesbye/OPEN-AVATAR> · waifu-llm-vrm: <https://github.com/waifuai/waifu-llm-vrm>
- Study-stream culture: <https://www.bjnews.com.cn/detail/161595160015055.html>
- DeepSeek: <https://api-docs.deepseek.com/guides/json_mode> · <https://api-docs.deepseek.com/guides/tool_calls>

Not verified this session: Neuro-sama internals (undisclosed), and Kizuna AI production details (general knowledge). I didn't find any Chinese-language viewer-emotion classifier in these projects.

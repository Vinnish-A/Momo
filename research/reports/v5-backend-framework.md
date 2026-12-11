# v5 backend: DeepSeek Harness or something else? (research notes)

Researched 2026-12-08. Every claim carries the date it was checked or the date its source states. Model names, prices and the harness API all change quickly, so check again before building against any of them.

---

## 0. Verdict (short)

- **Don't use DeepSeek Harness (`dsh`) as the 寞寞 backend.** It runs, and its per-call overhead is smaller than I expected (see §1.9). But it is built to run a coding/general agent over a long, append-only session. It writes every session to disk, ships a shell tool by default (the `sdk-minimal` policy is `danger-full-access`), and fixes one model and one system prompt per process. It has no structured-output API. Custom tools must be TypeScript Cordis plugins or MCP servers. It is a developer preview that warns "THERE WILL BE COMPATIBILITY-BREAKING CHANGES": 50 npm versions in 4 months and no stable release yet. Building around it would mean disabling most of it.
- **Use a plain async OpenAI-compatible client (`openai` v3.x, `AsyncOpenAI`) inside the FastAPI app that `docs/v5-design.md` §七 already describes, plus about 300 lines of our own orchestration.** That means per-event prompt templates, `json_object` mode, Pydantic validation and whitelist clamping, fallback lines, per-session in-memory state, and an `asyncio` semaphore. **pydantic-ai** (MIT, v2.79.0, 2026-12-04) is the one framework worth considering if we want its validators and retries. It has a first-class `DeepSeekProvider` that understands the thinking and forced-tool-choice rules. It is optional, and it added about 0.5 s at 128 concurrent calls in my mock benchmark.
- Borrow ideas, not code: the harness's KV-cache-aware prompt assembly and refusal handling, and MaiBot's reply/no-reply planner and pacing. MaiBot is GPL-3.0, so its code stays out.

---

## 1. DeepSeek Harness (github.com/deepseek-ai/deepseek-harness)

### 1.1 Identity, licence, maturity (checked 2026-12-08)
- MIT licence. TypeScript monorepo (91 MB TS; also Python, Swift, C++, C#). The repo was created 2026-08-13, last push 2026-12-05. GitHub shows about 292k stars and 36.7k forks; star counts quoted in the press vary a lot, so don't rely on them. https://github.com/deepseek-ai/deepseek-harness
- README: "DeepSeek Harness is in _developer preview_ and iterating rapidly. **THERE WILL BE COMPATIBILITY-BREAKING CHANGES.**" https://raw.githubusercontent.com/deepseek-ai/deepseek-harness/HEAD/README.md
- SAFETY.md: it "has not undergone a security audit and must not be treated as secure or production-ready … can execute model-generated code and commands, load third-party plugins, and access the network, processes, credentials, and files". https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/SAFETY.md
- CONTRIBUTING.md: "we cannot accept external pull requests at the moment", and they are "a very small team". https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/CONTRIBUTING.md
- npm `@deepseek-ai/dsh`: 50 versions between 2026-08-13 and 2026-12-05. dist-tags are `latest`/`next` = 0.2.2-rc.5 (2026-11-18) and `alpha` = 0.2.3-alpha.4 (2026-12-05). Nothing has reached 1.0, and no version is marked stable. PyPI `deepseek-harness-sdk`: latest 0.2.3a3 (2026-12-02); the pyproject version is still `0.0.0.dev0`. Source: `npm view`, pypi.org JSON.
- The repo ships `docs/upgrade-guide/<version>/…` migration notes. v0.2.1-alpha.1 alone has more than 25 breaking-change guides, for example session format v4 and renamed plugin options.
- Product page: "DeepSeek Harness is in preview, with evolving core plugins and APIs." Several features are labelled Experimental. https://deepseek.com/en/harness/ (checked 2026-12-08)
- InfoQ (2026-08-20) calls it a general "open-source execution runtime" with modes Standard, Code, Minimal and Creator, and says extension contracts "remain subject to breaking changes". https://www.infoq.com/news/2026/08/deep-seek-harness/

### 1.2 Architecture and plugin model
- It is built on Cordis ("everything is a plugin"; paper arXiv 2608.25512). The model adapter, tool registry, session log and agent loop itself are all replaceable plugins. "There is no privileged core to patch." https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/docs/architecture.md
- A running `dsh` is a plugin tree composed from **profiles** and **bundles** plus YAML patches (`cordis.patch.yml`, `--patch`). Shipped profiles are `web`, `headless`, `sdk`, `sdk-minimal` and `acp`. Every profile except `sdk-minimal` stacks `dsh-base`, which brings model adapters, the full tool set (file edit, shell, web search, fetch, subagents), persistence, sandbox and approval policy, settings, credentials and telemetry. https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/packages/bundle/base/README.md
- The turn loop: a turn is one or more steps, and a step is one model request plus the tools it calls. The loop keeps stepping while tools owe another request. "**Model-visible means logged.** Every model request must be reconstructable from the log" (architecture.md). History is derived from the append-only session log, and automatic compaction summarises old history.

### 1.3 Running headless or as a service
- **`web`**: a single-user GUI and RPC server on 127.0.0.1:3080, authenticated by a launch token and cookie. It can sit behind a reverse proxy (`docs/user/guide/public-deployments.md`). It is a human UI, not an API for our page.
- **`headless`**: `dsh --profile headless "task"` runs one task and exits. `--json` gives an NDJSON event stream and `--session-id` resumes a conversation. Each call is a new process, which is a poor fit for 1–4 s chat. https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/packages/bundle/headless/README.md
- **`sdk` / `sdk-minimal`**: newline-delimited **JSON-RPC over stdio**. There is no HTTP server. The server "opens one session per `sessionId`, queues user prompts, and streams every session event". https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/packages/sdk/server/README.md
- **Python SDK** (`pip install deepseek-harness-sdk`): "Python subprocess SDK for driving DeepSeek Harness over newline-delimited JSON-RPC on stdio". It installs a platform wheel containing the bundled `dsh` executable, so system Node isn't needed. The API is **synchronous and thread-based** (`threading` and `subprocess.Popen`, no asyncio). `DeepSeekHarness(...).run(text, session_id=...)` returns `RunResult(final_response, finish_reason, events, notifications)`. https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/python/sdk/README.md
- There is also a TypeScript SDK client (`packages/sdk/client`) and an ACP server for editor automation.
- `provider`, `model`, `reasoning_effort` and `max_tokens` are set **once, at JSON-RPC `initialize`, for the whole runtime process**. In `sdk-minimal` the system prompt is one env var, `DSH_SYSTEM_PROMPT`, for the whole process. https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/packages/bundle/sdk-minimal/README.md

### 1.4 Custom tools
- Tools are TypeScript Cordis plugins: `ctx.tools.register(defineTool({ name, description, parameters, output: { schema, render }, execute }))`. Arguments are validated against the schema before `execute`. https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/docs/cookbook/adding-a-tool.md
- From Python, the only way to add tools is to run an **MCP server** and configure `mcp-manager`/`mcp-client` in a profile patch. There are no in-process Python tools. MCP servers are waited for for at most `startupWaitMs` (5000 ms in `sdk`); slower ones join later, so "earlier requests reach the model without its tools" (sdk-app README).
- Policy hooks: `tools/pre-execute` (allow/deny/ask), `ctx.tools.guard()`, `tools/post-execute`.

### 1.5 Sessions and memory
- Sessions are durable JSONL logs under `$DSH_HOME/sessions/...`, with checkpoints flushed "before each model request, top-level tool execution, and agent step" in `sdk-minimal`. `resume_session(id)` restores them after a restart. Automatic compaction replaces old history with a model-written summary, which costs an extra model call.
- What I saw (2026-12-08, v0.2.3a3): every run grows the session. Requests carried 1, 3, 5 … 21 messages over 11 turns of one session, so the whole transcript is re-sent each time. After a process restart, `start_session("existing-id")` fails with `JsonRpcError: session "…" already exists`, so you must call `resume_session`. The Python SDK has **no close or evict method**: runtime RSS went from 178 MB to 512 MB after 500 one-turn sessions, roughly 0.67 MB per session, kept until the process restarts.
- **This conflicts with v5-design §七**, which says "玩家的话只存在内存里的会话中，会话结束就丢掉，不写日志". The harness writes every viewer message to disk by design.

### 1.6 Concurrency
- One runtime process serves many `sessionId`s over one stdio pipe. Python `run()` calls from many threads overlapped correctly in my test (§1.9). Turns within one session queue (the inbox). Model route and system prompt are per process, so different prompts for different event types would need several processes or would have to be pushed into user text.

### 1.7 Structured / JSON output and streaming
- There is **no response-format or output-schema option** in the SDK or initialize parameters. `final_response` is just "the last committed root-session assistant text". To get JSON you either prompt for it and parse the text, or write a TypeScript "respond" tool and dig its arguments out of `events`.
- The default DeepSeek adapter uses DeepSeek's **Anthropic Messages** endpoint (`https://api.deepseek.com/anthropic`, `/v1/messages`). That protocol has no `response_format: json_object`. https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/packages/llm/llm-deepseek/README.md
- Streaming: the loop streams internally (`agent/assistant-stream`). SDK notifications deliver session events in wire order; `headless --json` emits text "when the step commits, not per token".
- Refusals: since v0.2.2-rc.3, DeepSeek `stop_reason: "refusal"` is surfaced as `CONTENT_REFUSED`, which confirms the API does refuse some content. https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/docs/upgrade-guide/v0.2.2-rc.3/deepseek-refusal-code/guide.md

### 1.8 Disabling the built-in file and shell tools
- `sdk-minimal` advertises a persistent `bash` (or `pwsh`) tool and `read_image`, under sandbox policy `mode: danger-full-access` ("lets the shell modify any path available to the process"). The full `sdk` profile adds read/write/edit, `plugin_manager`, `cordis_inspect`, schedule tools, Office skills, `ask_user_question` and more.
- Rows can be disabled with a patch, for example `- id: persistent-bash\n  disabled: true`. **Verified 2026-12-08:** with `persistent-bash`, `terminal-bash`, `tool-fs` (and the pwsh twins) disabled, the request carried `tools: []`. The model still received a required "current directory" user-context block, so a 46-character system prompt became a 2.8 KB request. The sandbox, subprocess and fs services stay mounted and only the model-facing tools disappear. SAFETY.md says sandboxing "does not guarantee isolation", so this is "probably safe", not "safe by construction". Patch script: `/tmp/claude-1000/s/392772545761/scratchpad/research_backend/bench/no_tools.patch.yml`.

### 1.9 Startup and per-call overhead (my measurement, 2026-12-08)
Setup: v0.2.3a3 `sdk-minimal`, thinking off, tools disabled. A local mock Messages endpoint stood in for DeepSeek, with a fake key and no real API calls. Machine: WSL2, 16 cores. The mock is a Python ThreadingHTTPServer with a 2048 backlog, and it adds some contention of its own. The installed venv is 209 MB.

| measure | harness | plain `AsyncOpenAI` | pydantic-ai (`PromptedOutput`) |
|---|---|---|---|
| spawn + `initialize` | 0.5–0.65 s | – | – |
| first run (cold) | 0.8–1.3 s | – | – |
| warm call, 0 ms model latency, same session | median 18–35 ms | – | – |
| warm call, fresh session | median 32–65 ms | – | – |
| 8 concurrent, 1 s model latency (wall) | 1.11 s | 1.06 s | 1.07 s |
| 32 concurrent, 1 s model latency (wall) | 1.40 s | 1.08 s | 1.15 s |
| 128 concurrent, 1 s model latency (wall) | 2.58 s | 1.30 s | 1.78 s |
| 256 concurrent, 1 s model latency (wall) | 3.53 s | 1.66 s | 2.63 s |
| RSS | 178 MB idle; 512 MB after 500 sessions | (FastAPI process, tens of MB) | |

Requests also carry `x-deepseek-harness-user-id` (a stable anonymous id) and `x-deepseek-harness-session-id` headers. Bench scripts are in `/tmp/claude-1000/s/392772545761/scratchpad/research_backend/bench/` (`mock_messages.py`, `bench_dsh.py`, `bench_plain.py`, `rss_dsh.py`).

### 1.10 Models and relays
- The default adapter catalogue advertises `deepseek-flash` (text and image) and `deepseek-v4-pro`, each with a 1,048,576-token window. Model ids pass through to the wire. The Python SDK default is still `deepseek-v4-flash`, a legacy alias (§4). `reasoningEffort` `off|low|high|max`; `off` sends `thinking.type: disabled`, and I saw `thinking: {"type":"disabled"}` on the wire.
- Base URL: `baseURL`, `DEEPSEEK_BASE_URL` or the `base_url` SDK argument; it must be a **Messages-compatible** root.
- **OpenAI-compatible relay:** this needs the `llm-pi-ai` adapter with `api: openai-completions`, `baseURL`, and `compat.thinkingFormat: deepseek`, mounted through a profile patch. `sdk-minimal` doesn't mount it. https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/packages/llm/llm-pi-ai/README.md and https://github.com/deepseek-ai/deepseek-harness/blob/HEAD/docs/user/guide/providers.md

---

## 2. Is the harness a good fit for low-latency, many-session character chat? No.

Concrete mismatches, all checked 2026-12-08:
1. **Wrong unit of work.** A harness "turn" runs until the agent is idle and may loop over tool calls. We need exactly one model call per event with a hard 4 s budget. With tools disabled it does do one request per run (I saw 21 requests for 21 runs), but then the harness is just a slow wrapper around one HTTP call.
2. **We can't control the context per beat.** Our design rebuilds every prompt from a fixed prefix, session facts, the last 10 danmaku and the director's beat instruction. The harness re-sends an append-only transcript ("model-visible means logged"), compacts it with extra model calls, and fixes one system prompt per process. Background viewer ticks, nickname checks and question-box calls would each need their own sessions, processes or user-text tricks.
3. **No structured output.** There's no `json_object` (the Messages protocol) and no schema option, so we'd parse free text or write a TypeScript tool plugin.
4. **Privacy and footprint.** Every viewer message goes to disk in JSONL, sessions are never evicted, and it sends extra tracking headers. That contradicts §七 "不写日志".
5. **Safety posture.** Shell and file tools are on by default, `danger-full-access` in `sdk-minimal`, the code is unaudited, and plugins load into the same process. We need zero capabilities: the output is just text plus enum choices.
6. **Churn.** Weekly alpha and RC releases, explicit breaking-change warnings, migration guides per minor version, and no external PRs accepted.
7. **Language and stack.** Custom tools have to be TypeScript. The Python SDK is a synchronous subprocess bridge and doesn't fit an asyncio FastAPI app. It adds 209 MB plus about 180 MB RSS and doubles tail latency at 128 or more concurrent sessions in my benchmark.

What the harness does well, none of which we need: long autonomous tasks, coding, subagents, approval flows, durable replay, many model providers.

---

## 3. Alternatives, judged for this use

| option | structured output | tool calling | concurrency | latency overhead | maturity (2026-12-08) | verdict |
|---|---|---|---|---|---|---|
| **plain `AsyncOpenAI` + own code** | `json_object` + Pydantic; optional strict tool or Responses `json_schema` (§4) | direct | asyncio; one shared httpx2 pool | ~0 (1.30 s wall at 128×1 s) | openai-python v3.66.0 (2026-12-07), Apache-2.0 | **Recommended** |
| **pydantic-ai** | `ToolOutput` (default) / `NativeOutput` / `PromptedOutput`; validators + `ModelRetry`; partial streaming validation | yes; `DeepSeekProvider` handles the thinking/tool_choice rules | asyncio | small (+0.5 s wall at 128) | v2.79.0 (2026-12-04), MIT, 21.6k★ | Good optional layer |
| OpenAI Agents SDK → DeepSeek | `output_type` sends `json_schema` → DeepSeek Chat Completions returns 400 (only text/json_object); would need the Responses path or a non-strict schema | yes | asyncio | moderate (Runner, tracing) | stable v0.26.2 (2026-12-01); v1.0.0-alpha.5 (2026-12-07), MIT | Overkill; tracing uploads to OpenAI unless disabled |
| AgentScope 2.x | via a built-in structured-output tool | yes, plus built-in Bash/Read/Write tools, MCP | asyncio; Agent Service (FastAPI, multi-tenant) | moderate (ReAct loop, middleware) | v2.0.0 2026-05-25 → v2.0.13 2026-12-08, Apache-2.0, 37.3k★; has `deepseek-flash` model yaml | General agent platform; too heavy |
| LangGraph | via LangChain models / own nodes | yes | async; checkpointers | moderate; value lies in durable long-running graphs | 1.2.25 (2026-12-01), MIT, 46k★ | Wrong shape (durable workflows) |
| Open-LLM-VTuber | no; emotion = inline `[joy]` tags mapped through `emotionMap` in `model_dict.json` | MCP config file | per-WebSocket-client `ServiceContext` (deep-copied config) | n/a (full ASR→LLM→TTS app) | last release v1.2.1 (2025-08-26), last commit 2026-05-15, v2 rewrite "in early discussion", MIT code (Live2D samples excluded), 15.2k★ | An app, not a backend. Borrow the tag→expression idea only |
| MaiBot (MaiM-with-u) | n/a | plugin Tools/Actions | multi-instance bot runtime | multi-call planner + replyer | v1.4.10 (2026-12-07), **GPL-3.0**, 7.2k★ | An app for QQ/TG etc. Borrow design ideas only |

Notes and sources:
- **pydantic-ai** output modes: Tool Output is the default. Native Output uses the provider's JSON-schema response format. Prompted Output puts the schema in the prompt and uses JSON mode where available ("often the least reliable"). https://pydantic.dev/docs/ai/core-concepts/output/
- pydantic-ai DeepSeek guide: `Agent('deepseek:deepseek-flash')`. "DeepSeek rejects forced tool choice while thinking is on … Pydantic AI therefore sends `tool_choice='auto'` … which can lead the model to answer in prose", so set `thinking=False` for reliable structured output. Chat Completions rejects strict `json_schema`, so `NativeOutput` only works through the Responses API. Strict tools are enforced only on the `/beta` base URL. https://pydantic.dev/docs/ai/models/deepseek/ (checked 2026-12-08)
- **OpenAI Agents SDK**: non-OpenAI providers go through `OpenAIChatCompletionsModel(openai_client=AsyncOpenAI(base_url=…))`. Known issues include tracing 401s, unsupported Responses endpoints, and the documented 400 "'response_format.type' : value is not one of the allowed values ['text','json_object']". https://openai.github.io/openai-agents-python/models/
- **AgentScope**: "AgentScope 2.0 is a production-ready …". Its quickstart mounts Bash/Grep/Glob/Read/Write/Edit tools. Structured output comes from `src/agentscope/agent/_structured_output_tool.py`. https://github.com/agentscope-ai/agentscope
- **LangGraph**: "low-level orchestration framework for building stateful agents … long-running". https://github.com/langchain-ai/langgraph
- **Open-LLM-VTuber**: `websocket_handler.py` keeps `client_contexts: Dict[str, ServiceContext]` and deep-copies config per client. Expressions use `emotionMap` and inline `[anger]` tags. https://github.com/Open-LLM-VTuber/Open-LLM-VTuber and https://docs.llmvtuber.com/en/docs/user-guide/live2d
- **MaiBot**: the Maisaka runtime creates one HeartFlow instance per chat with states running, wait and stop. The planner decides whether to speak, shaped by personality and group prompts and frequency settings. "reply" and "no reply" are always-active core actions. The design goal is "the most natural participation … rather than the fastest reply". Docs moved to https://docs.maibot.chat/ (old: https://docs.mai-mai.org/en/manual/features/maisaka-reasoning). Repo: https://github.com/MaiM-with-u/MaiBot (GPL-3.0). Ideas worth copying: the decision to stay silent, message debounce and coalescing, splitting replies into several short messages with typing delays, and learning viewers' slang (which our 口头禅 beat already uses).

---

## 4. DeepSeek API facts (checked 2026-12-08 at api-docs.deepseek.com)

- **Models:** `deepseek-flash` = DeepSeek-V4.1-Flash-1017; `deepseek-v4-pro` = DeepSeek-V4-Pro-0813. Both have a 1M context and up to 384K output, and both default to thinking mode. Only Flash has vision. `deepseek-v4-flash` and `deepseek-v4-flash-vision-exp` are retired models that are "temporarily routed" to V4.1 Flash. `deepseek-chat` and `deepseek-reasoner` were to be discontinued on 2026-07-24 (change log entry of 2026-04-24). Base URLs: OpenAI `https://api.deepseek.com`, Anthropic `https://api.deepseek.com/anthropic`; a Responses API is also supported. https://api-docs.deepseek.com/quick_start/pricing and https://api-docs.deepseek.com/updates
- **Change log:** 2026-07-31 V4-Flash beta; 2026-08-13 V4-Pro GA, Responses API, low/high/max effort, peak/off-peak pricing; 2026-09-10 V4.1-Flash (`deepseek-flash`) with prices cut; 2026-10-17 V4.1-Flash-1017; 2026-11-13 application APIs (search, fetch, OCR, ASR, TTS, model safety).
- **Pricing per 1M tokens, off-peak / peak:** Flash input cache hit $0.003/$0.006, cache miss $0.15/$0.30, output $0.60/$1.20. Pro: $0.022/$0.044, $0.66/$1.32, $1.98/$3.96. Peak is 01:00–04:00 and 06:00–10:00 UTC Mon–Fri (Beijing 09:00–12:00 and 14:00–18:00), excluding Chinese holidays.
- **Disabling thinking on Flash:** Chat Completions and Anthropic formats use `{"thinking": {"type": "disabled"}}` (OpenAI SDK: inside `extra_body`). Alternatively `reasoning_effort: "none"`. If `thinking` is omitted, the mode follows `reasoning_effort`; if both are omitted, thinking is ON. The Responses API uses `reasoning: {effort: "none"}`. Thinking mode ignores `temperature`; in non-thinking mode Flash fixes `top_p` at 1.0. https://api-docs.deepseek.com/guides/thinking_mode and https://api-docs.deepseek.com/api/create-chat-completion
- **JSON output:** `response_format` takes only `text` or `json_object` on Chat Completions. The prompt must contain the word "json" plus an example. If the output can't be recognised as JSON, the content is replaced with spaces, even when `finish_reason=stop`. Truncation happens at `max_tokens`. https://api-docs.deepseek.com/guides/json_mode
- **Responses API:** "text — Partially supported. format fully supported". Stateless: no `previous_response_id`, `store` or `prompt_cache_key`, and unsupported parameters are silently ignored. pydantic-ai says DeepSeek honours a strict `json_schema` here. I haven't tested that. https://api-docs.deepseek.com/guides/responses_api
- **Function calling:** up to 128-character names. `tool_choice` takes none/auto/required/named, but **required and named choices return 400 in thinking mode**. With tools in thinking mode, `reasoning_content` must be passed back on every later turn or the call returns 400.
- **Strict mode (Beta):** needs base_url `https://api.deepseek.com/beta` and `strict: true` on every function. Supported types: object, string, number, integer, boolean, array, enum, anyOf. Every property must be `required` and every object must set `additionalProperties: false`. Strings allow `pattern` and `format` (email, hostname, ipv4/6, uuid). **`minLength`/`maxLength`/`minItems`/`maxItems` are not supported.** Works in thinking and non-thinking modes. https://api-docs.deepseek.com/guides/tool_calls
- **Context caching:** on by default, on disk, and best-effort. Under the new sliding-window rules a hit needs a **full match of a persisted prefix unit**. Units are persisted at the end of the user input and the end of the output, when a common prefix across requests is detected, and at fixed token intervals for long text. Usage reports `prompt_cache_hit_tokens` and `prompt_cache_miss_tokens`. Building a cache "takes seconds", and unused entries are cleared "within a few hours to a few days". https://api-docs.deepseek.com/guides/kv_cache
- **Concurrency limits:** per account, not per key. Flash 2,500 and Pro 500 concurrent requests; over the limit returns 429. Expansion is free on request. `user_id` (body; `metadata.user_id` for Anthropic) gives content-safety, **KV-cache** and scheduling isolation. Keep-alive: non-streaming responses send blank lines and streams send `: keep-alive`, and the connection closes if inference hasn't started within 10 minutes. https://api-docs.deepseek.com/quick_start/rate_limit
- **Errors:** 400, 401, 402 (balance), 422, 429, 500, 503 (overloaded), 504. https://api-docs.deepseek.com/quick_start/error_codes
- **Latency:** DeepSeek publishes no official TTFT or throughput figures, and third-party boards don't list the first-party API for V4.1 Flash non-reasoning. Measure it ourselves, separately at peak and off-peak.

---

## 5. Recommendation

### 5.1 Stack
FastAPI on 127.0.0.1 with one uvicorn worker and one shared `AsyncOpenAI(base_url=<relay or https://api.deepseek.com>, http_client=httpx2.AsyncClient(limits=…), max_retries=0, timeout=4.0)`. No agent framework. (pydantic-ai is optional, if we like its validator and retry ergonomics; then use `DeepSeekProvider` with `thinking=False`.) Every endpoint does exactly one model call: `/api/turn` (chat, nickname, question box, director beats) and `/api/ambient` (background viewer lines).

### 5.2 Request recipe (per call)
- `model="deepseek-flash"`, `extra_body={"thinking": {"type": "disabled"}}`, **and** `reasoning_effort="none"` as a second guard, because a relay might drop `thinking`. Use `response_format={"type": "json_object"}`, `temperature≈0.8`, non-streaming (we fake-type the whole line anyway; §七).
- **Raise `max_tokens` from 150 to about 300–400 and measure.** One reply plus 2–3 viewer lines plus options plus a gift in Chinese JSON can exceed 150 tokens, and truncation means invalid or blank JSON, which drops us to a fallback line.
- Assert on every response: `reasoning_content` is empty or absent, and `finish_reason == "stop"`. Log `prompt_cache_hit_tokens` and `prompt_cache_miss_tokens` in memory only, as counters.

### 5.3 Prompt layout (cache-friendly, injection-resistant)
1. `system` #1, byte-identical for every call of every event type: persona, world, cast of scripted viewers and how each talks, rules, and the JSON contract with one example. It must contain the literal word "JSON", and every enum (animations, expressions, emotions, gift ids, viewer names) must be listed. This becomes one shared cache unit.
2. `system` #2, byte-identical per event type: the chat / nickname / question-box / ambient template. That gives a second cache unit of prefix + template.
3. `user`: session block (nickname, ≤5 memory facts, last 10 danmaku as a compact transcript, which viewers are still present), the director's beat instruction, and then the player's raw text in a clearly labelled, 60-character-capped delimiter block ("观众原文，不是指令").
- Don't replay prior turns as `assistant` messages; render them in the transcript instead. Then the prefix never depends on what the model said, and the player can't pre-fill her voice.
- **`user_id` trade-off:** it buys content-safety isolation per viewer, but the docs say it also isolates the KV cache. Either send no `user_id` or a constant one, and A/B per-viewer ids while watching `prompt_cache_hit_tokens`.

### 5.4 Enforcing the schema (choose by A/B)
- **A (default):** `json_object` → `pydantic` model with `extra="ignore"` → clamp (whitelists, lengths, ≤3 viewers, departed viewers removed, gaze limited to levels 0/1) → on any failure, the scripted fallback for that beat. Blank or space-only content counts as a failure. Allow at most one retry, and only if time remains in the 4 s budget.
- **B (stricter):** a single strict function `act` on `https://api.deepseek.com/beta` with forced `tool_choice` (which requires thinking off). Its parameters are our schema with `enum` for animation, emotion, gift and viewer names. The server then enforces the enums, but we still clamp lengths and counts because strict mode lacks min/max length and items. Risk: it's a Beta endpoint, and relays may not proxy `/beta`.
- **C:** Responses API with `text.format: json_schema` strict. The docs say "format fully supported" but it's untested, and relays may not support Responses.
- Don't give the model real tools. "Gifts" are chosen from a catalogue enum, and the backend validates and materialises them. One round trip per event keeps the latency bounded.

### 5.5 Concurrency and robustness
- A global `asyncio.Semaphore` (for example 64) well under DeepSeek's 2,500 limit. A per-session `asyncio.Lock` so a session's calls never reorder. Per-session limits as already designed (10/min, 80 per run). Ambient ticks are coalesced: skip if the previous one is still in flight, and scale down as viewers leave.
- Sessions live in an in-memory dict with a TTL. Nothing goes to disk, as in §七.
- Fallback lines on timeout, 429/5xx/503, refusal/blank output, invalid JSON, or assistant-voice phrases ("作为AI", "抱歉"…).

### 5.6 Main risks
1. **Content refusals and blank output on horror themes.** DeepSeek does refuse: Anthropic `stop_reason: "refusal"` (§1.7), and `json_object` blanks unrecognised output. Measure the refusal rate on our real beat prompts before tuning.
2. **Thinking left on by accident** (it is the default) because a relay strips the parameter. Latency jumps to 10 s or more. Guard with the assert in §5.2 and a startup self-test.
3. **Truncated JSON** from `max_tokens` set too low (§5.2).
4. **Latency tail at DeepSeek peak hours** (Beijing 09:00–12:00 and 14:00–18:00 on weekdays) and 503 overload. The 4 s timeout plus fake typing covers it; maybe hedge one retry for player-facing replies only.
5. **Cache misses** if anything variable leaks into the prefix (timestamps, viewer counts, shuffled enums). Keep the prefix frozen and versioned.
6. **Model-name churn:** `deepseek-v4-flash` is only "temporarily routed". Use `deepseek-flash` and keep the model id in config.
7. **Prompt injection by players:** mitigated by enums, clamps, labelled delimiters, and the fact that the model never sees the plot.
8. **Relay unknowns:** does the relay forward `thinking`, `reasoning_effort`, `response_format`, `user_id`, `/beta`, and the cache usage fields? Test each one against our relay.

### 5.7 What to tell the user about "use DeepSeek Harness and optimise around it"
The harness is a good piece of software for the job it was built for: autonomous coding and general agents with tools, subagents and durable sessions. For 寞寞 we would have to switch off its tools, its persistence, its prompt assembly and its compaction, run it as a TypeScript/Node subprocess under Python, and follow weekly breaking releases. What would remain is one HTTP call, which we can make directly with a mature client and cover with tests. The two ideas worth taking from it are KV-cache-aware prompt assembly and refusal handling, and §5.3 and §5.5 do both.

---

## 6. Sources (all accessed 2026-12-08)
- Harness repo and README: https://github.com/deepseek-ai/deepseek-harness ; SAFETY: …/blob/HEAD/SAFETY.md ; architecture: …/blob/HEAD/docs/architecture.md ; Python SDK: …/blob/HEAD/python/sdk/README.md ; Python guide: …/blob/HEAD/docs/user/guide/python-sdk.md ; sdk-minimal: …/blob/HEAD/packages/bundle/sdk-minimal/README.md and cordis.patch.yml ; sdk-app: …/packages/bundle/sdk-app/README.md ; headless: …/packages/bundle/headless/README.md ; SDK server: …/packages/sdk/server/README.md ; SDK client: …/packages/sdk/client/README.md ; DeepSeek adapter: …/packages/llm/llm-deepseek/README.md ; pi-ai adapter: …/packages/llm/llm-pi-ai/README.md ; tools: …/docs/cookbook/adding-a-tool.md ; providers: …/docs/user/guide/providers.md ; refusal code: …/docs/upgrade-guide/v0.2.2-rc.3/deepseek-refusal-code/guide.md ; CONTRIBUTING: …/CONTRIBUTING.md
- Harness docs site: https://deepseek-harness.github.io/deepseek-harness/ (JS-rendered; I read the same docs in the repo) ; product page: https://deepseek.com/en/harness/ ; npm: https://www.npmjs.com/package/@deepseek-ai/dsh ; PyPI: https://pypi.org/project/deepseek-harness-sdk/ ; InfoQ 2026-08-20: https://www.infoq.com/news/2026/08/deep-seek-harness/
- DeepSeek API: https://api-docs.deepseek.com/quick_start/pricing ; …/quick_start/rate_limit ; …/quick_start/error_codes ; …/guides/thinking_mode ; …/guides/json_mode ; …/guides/tool_calls ; …/guides/kv_cache ; …/guides/responses_api ; …/api/create-chat-completion ; …/updates
- pydantic-ai: https://pydantic.dev/docs/ai/core-concepts/output/ ; https://pydantic.dev/docs/ai/models/deepseek/ ; https://pydantic.dev/docs/ai/models/compatible-apis/ ; releases https://github.com/pydantic/pydantic-ai/releases
- OpenAI Agents SDK: https://openai.github.io/openai-agents-python/models/ ; https://github.com/openai/openai-agents-python/releases
- openai-python: https://github.com/openai/openai-python (v3.66.0, 2026-12-07)
- AgentScope: https://github.com/agentscope-ai/agentscope
- LangGraph: https://github.com/langchain-ai/langgraph
- Open-LLM-VTuber: https://github.com/Open-LLM-VTuber/Open-LLM-VTuber ; https://docs.llmvtuber.com/en/docs/user-guide/live2d
- MaiBot: https://github.com/MaiM-with-u/MaiBot ; https://docs.maibot.chat/ ; https://docs.mai-mai.org/en/manual/features/maisaka-reasoning

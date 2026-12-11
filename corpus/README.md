# Momo Language Corpus v1

把既有梗百科、用户提供的 604 条资料和 D01–D60 定型文整理成可追溯、可复核、可重复导出的语言语料。稳定 ID 连接单梗、网络用语、普通术语、模板、语境用法和来源记录。

## 已收录的内容

| 内容 | 数量与处理 |
| --- | --- |
| 既有词条 | 2,131 个；完整保存原运行时对象及顺序 |
| 既有样例 | 5,758 条，标为 regression，保留各自 own_rule / fuzzy 任务口径 |
| 既有反例 | 2,670 条，单独保存默认游戏不触发任务 |
| Gemini 原始资料 | 开篇 4 项和 001–600，共 604 项；694 条实体映射 |
| 新知识实体 | 377 个；83 meme、128 slang、69 ordinary、76 mixed、21 discourse_pattern |
| 定型文来源 | D01–D60 共 60 项，拆成 94 个有序模板和 15 个话语模式 |
| 目录正反例 | 226 条；用于训练与结构检查 |
| 变体父样本 | 4 条人工编写、独立复核的 train 样本 |
| 独立语义评估 | 96 条新编测试，覆盖 12 类任务；逐条复核文本、语境、身份和原文跨度 |
| 关系 | 110 条，记录明确的用法关联与易混边界 |

新知识实体的类别描述概念范围；样本的 `expected.decision` 描述这一条发言的实际用法。同一个词可以在不同语境中是字面表达、普通网络用语、引用或玩梗。旧 `runtime.kind` 保留既有游戏约定。

## 文件与权威来源

| 路径 | 作用 |
| --- | --- |
| `manifest.json` | 显式列出输入路径、版本、输出位置与固定语义契约 |
| `schema/records.schema.json` | 每类记录的 JSON Schema；跨文件规则由验证器检查 |
| `entries/legacy.jsonl` | 稳定知识字段和完整 `runtime` 兼容载荷 |
| `entries/imported.jsonl` | 人工整理的新实体；不会直接变成游戏触发规则 |
| `sources/`、`imports/` | 原始资料、来源状态、逐行原始主张和实体映射 |
| `templates/catalog.json` | literal / slot 有序骨架、槽位长度、锚点、关联实体和正反例 |
| `patterns/catalog.json` | 必须结合语境判断的话语模式 |
| `examples/` | 旧回归样例和独立编写的训练父样本 |
| `eval/challenge.jsonl` | 独立语义金标，仅用于评估 |
| `relations/catalog.json` | 关系图；共享作品、词面或来源组不自动推导同义 |
| `lexicon/variants.json` | 有来源定位的少量音形变体规则及既有拼音表引用 |
| `synthetic/recipes.json` | 确定性合成配置；产物初始为 pending |
| `reviews/` | 逐项交叉复核账本、修订结论和验证结果 |

原始来源与人工整理的解释分别保存。`same_as` 表示来源概念与目标实体身份一致，`covered_by` 表示目标条目覆盖来源中的指定部分，`related_to` 保留关联而不宣称覆盖。复合来源条目允许映射到多个实体。

`review.status=reviewed` 表示结构、映射或语义标注已复核。`source.verification` 单独记录证据状态：旧库为 inherited，用户资料中的词源、年代、热度和人物说法为 unverified。原始资料完整保留，来源冲突写入对应 review.notes。

## 离线检查与构建

使用 Python 3.10+ 和支持 `Intl.Segmenter`、Unicode 属性转义及 `node:test` 的现代 Node.js；本次以 Python 3.12、Node.js 24 执行。脚本只使用标准库。

```bash
python3 tools/content/corpus_import_legacy.py --check
python3 tools/content/corpus_import_gemini.py --check
python3 tools/content/corpus_import_templates.py --check
node tools/content/corpus_validate.js
node --test tools/content/corpus_tests.js
node tools/content/corpus_build.js
node tools/content/corpus_build.js --check
node tools/content/memes_validate.js
```

构建输出到已忽略的 `.corpus-build/`。`--check` 比较已生成文件与当前输入，不写入。构建报告记录各输出 SHA-256、实际导出数及兼容层是否与快照逐字节一致。

| 输出 | 内容 |
| --- | --- |
| `legacy/memes.json` | 按旧顺序、键顺序、缩进和尾换行规则还原的完整旧库 |
| `legacy/meme_negatives.json`、`legacy/memes_tests.json` | 旧反例与专项测试的字节一致副本 |
| `agent/knowledge.jsonl` | 已复核或继承的知识条目，以及已复核模板和话语模式 |
| `agent/source-items.jsonl`、`sources.json` | 完整来源证据与其审阅、核验状态 |
| `agent/relations.json` | 已复核且端点可导出的关系 |
| `local/template-index.json` | 已复核模板的候选正则、锚点与索引契约 |
| `training/examples.jsonl` | 仅 reviewed train 样本；不包含旧 regression 或 dev/test |

默认构建只写 `.corpus-build/`。现有前端、Agent 调用、游戏规则和管理台继续使用原路径。要接入新知识或候选索引，可以单独消费上述输出并为具体调用场景增加验收。

## 维护与再生成

后台 `memelearn.py::promote()` 追加新词条后：

```bash
python3 tools/content/corpus_import_legacy.py --sync
python3 tools/content/corpus_import_legacy.py --check
node tools/content/corpus_validate.js
node tools/content/corpus_build.js
```

同步保留已有知识编辑和样本标注，吸收追加条目，并记录快照哈希与同步历史。原规则修改、删除或重排需要显式合并；脚本会指出冲突。导入器支持后台实际使用的无尾换行 JSON 序列化。

Gemini 导入器只刷新来源证据，保留人工维护的实体映射。模板生成器中的 `TEMPLATES`、`PATTERNS` 和来源项备注是这批模板的可重复编写定义；修改后运行 `python3 tools/content/corpus_import_templates.py`，一起提交三个数据产物和模板审计表。涉及关联 ID 时同步修改关系目录，并重新验证。

## 标注、合成与评估

详细规则见 [ANNOTATION.md](ANNOTATION.md)，生成和独立复核流程见 [SYNTHESIS.md](SYNTHESIS.md)。

```bash
node tools/content/corpus_synthetic.js
node tools/content/corpus_synthetic.js --check
node tools/content/corpus_llm.js jobs 100
node tools/content/corpus_evaluate.js --inputs
node tools/content/corpus_evaluate.js --score .corpus-build/eval/predictions.jsonl
```

评估输入导出只含 ID、原文和上下文。评分分别报告身份识别、最终用法、弃答率、普通表达误判为梗的比例，以及带覆盖率的跨度评分。候选模板命中不等于最终语义判断。此次交付执行了离线数据检查和工具测试，未运行游戏、线上 Agent 或模型识别评测。

## 已知边界

- 所有模板匹配都返回 candidate。8 个困难反例仍与对应骨架词面相符，目录已显式要求查看上下文，验证器会列出这些提示。
- 归一化按 grapheme 执行 NFKC、小写并去除空白、标点和零宽字符。槽位长度在归一化码点上计算，返回的 span 始终索引原文码点。
- D07 的姓名和年龄保存为一个 identity 槽，避免标点删除后伪造分界。末尾开放槽可能包含后续句子的内容，消费端可结合句界和语境缩小候选。
- 96 条评估衡量已知概念的新表达和新语境，采用明确的目标实体 ID；它不是未见实体泛化评测，也不进行全库同义 ID 自动归并。
- 来源词源核验状态与标注复核状态独立；不能把来源中的“最火”“首创”“某人所说”等描述直接当成已核实事实。

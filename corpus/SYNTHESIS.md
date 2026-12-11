# 合成候选、独立复核与评估

## 确定性变体

```bash
node tools/content/corpus_synthetic.js
node tools/content/corpus_synthetic.js --check
```

配置位于 `synthetic/recipes.json`。输入只取 reviewed train 父样本，生成空格、零宽字符、ASCII 全角以及 `lexicon/variants.json` 中适用的音形变体。同一个输入、seed 和规则产生稳定 ID；每条词典变体记录具体 rule ID。

产物为 `.corpus-build/synthetic/variants.jsonl`，初始 review.status 全部 pending。变体保留父 group 和 split，修改文本后清空旧跨度，按 text + context 排除与评估集重合的输入。复制的 expected 只是待审建议；谐音替换和标点变化不能保证语义不变。

## LLM 任务导出

```bash
node tools/content/corpus_llm.js jobs 100
```

产物为 `.corpus-build/llm/jobs.jsonl`。每项任务包含稳定 job_id、父样本和目标概念；涉及模板时附带骨架和槽位约束。目录反例也包含其被排除的候选概念。可以交给选定模型或独立 subagent 生成自然改写、困难反例和语境对照。

工具本身不调用模型、不读密钥；现有游戏 Agent 的提示和配置不参与该流程。实际生成任务应记录真实 generator 身份和运行批次。

外部生成结果每行一个对象：

```json
{"job_id":"复制任务中的job_id","candidates":[{"text":"雷霆嘎巴，这张练习纸又开始绕圈了。","context":[],"annotations":[],"expected":{"entity_ids":["leiting"],"decision":"meme","task":"generated-context"}}]}
```

提交前按任务中的概念范围编写结果；不要把示例中的固定文本用于所有任务。每项任务的候选数受到 max_outputs 限制。annotations 可以暂留空；提供跨度时必须符合原文码点契约。

```bash
node tools/content/corpus_llm.js ingest \
  .corpus-build/llm/jobs.jsonl \
  .corpus-build/llm/responses.jsonl \
  generator-run-20261210
```

结果写入 `.corpus-build/llm/pending.jsonl`。导入器检查任务和父样本是否对应当前数据、字段和 ID 是否有效、跨度是否正确、候选是否重复或与评估输入重合；group、split、ID、生成来源和 pending 状态统一由工具赋值。

## 独立复核

评审者逐条阅读原文、上下文、目标身份和跨度。接受时说明语义与边界成立的理由；拒绝时写出错误。需要修改文本或标签的记录先修正候选文件，再重新复核。

评审文件每行一条：

```json
{"candidate_id":"复制待审候选ID","decision":"accept","notes":"已核对完整语境、目标实体、用法及原文跨度。"}
```

`decision` 支持 accept / reject，要求每个候选恰有一项决定：

```bash
node tools/content/corpus_llm.js review \
  .corpus-build/llm/pending.jsonl \
  .corpus-build/llm/decisions.jsonl \
  reviewer-run-20261210
```

机械变体也可以作为第一个文件传入。结果写到 `.corpus-build/llm/reviewed.jsonl`，其中接受项为 reviewed，拒绝项为 rejected。工具检查生成者和复核者的署名不同；实际独立评审仍由协作流程保证。

将接受项整理到新的 `corpus/examples/*.jsonl` 文件，并在 manifest.paths.examples 显式登记；保留 parent_id 指向已存在的父样本。随后执行全库验证和构建。默认训练导出只接纳 reviewed train 记录，pending / rejected 和评估数据不会进入训练输出。

## 独立评估

```bash
node tools/content/corpus_evaluate.js --inputs
```

生成 `.corpus-build/eval/inputs.jsonl`，仅包含 id、text、context。用模型或识别器处理这些输入，输出每行一个预测：

```json
{"id":"challenge_001","entity_ids":[],"decision":"literal"}
```

每个测试 ID 必须有一条预测。明确弃答用 `decision="abstain"`、空 entity_ids、空 annotations；annotations 字段也可以省略。其余决策沿用标注契约。

```bash
node tools/content/corpus_evaluate.js --score .corpus-build/eval/predictions.jsonl
```

评分包含精确实体集合准确率、实体 micro precision / recall / F1、用法决策准确率、弃答率、gold 为 literal / slang / mention 的样本上误判为 meme 的比例和按任务分类的结果（ambiguous / unknown 不计入该比例分母）。跨度评分同时比较原文跨度、实体和 usage，并报告提供了 annotations 的样本覆盖率。分母为零时返回 null。

这批 96 条输入是已知概念的新例句和语境对照，未混入目录正反例、旧运行时样例或合成父样本。实体、语义决策和跨度三个维度分别评分；目录正例全部匹配只说明骨架自洽。工具测试里的手工评分夹具只用于检查计算公式，不作为模型效果报告。

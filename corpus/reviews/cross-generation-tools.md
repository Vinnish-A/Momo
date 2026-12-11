# 离线生成与评估工具独立交叉复核

复核者：`legacy_audit`。日期：2026-12-10。代码作者：`root`。

覆盖 `tools/content/corpus_llm.js`、`corpus_synthetic.js`、`corpus_evaluate.js`，并对 `corpus/examples/variant-seeds.jsonl` 的四条训练父样本逐句审阅。此次检查使用本地 Node/Python 数据脚本和内存夹具，没有启动游戏、后端服务，也没有调用联网模型。

## 发现与修复闭环

| 项目 | 首轮发现 | 作者修复 | 独立回查结果 |
| --- | --- | --- | --- |
| 合成候选与评估集碰撞 | `generate` 只从 train 取父样本；词典替换仍可能把不同的 train 文本变成已存在的 test 文本及 context。配方的 `exclude_evaluation` 未在生成阶段落实。 | 生成后以 `inputKey(text, context)` 查询 heldout 输入，命中时跳过。 | 用独立夹具将“周五”替换成 heldout 的“周四”，输出为空。正式 477 条候选与 96 条评估输入的归一化键没有碰撞。 |
| abstain 的计分口径 | `decision: abstain` 携带完整实体/跨度时仍可获得 entity/span F1 为 1，同时报告 abstention_rate 为 1，与显式弃答要求不一致。 | 弃答要求实体集合和给出的标注数组均为空。 | 非空实体和非空标注分别被拒绝；空弃答为 0 TP，并按金标实体数计 FN。 |
| 单父样本的多个词典规则 | 首版只选第一个适用词典规则，无法同时产出“硕的道理”和 `shuodedaoli`。 | 遍历所有适用规则，使用 `lexicon:<rule.id>` 记录变换与生成身份。 | 五个现有规则均产生一条可追溯候选，规则 ID 与父样本匹配。 |
| 蓝瘦父样本文义 | “我存了一晚的解题草稿忘了保存”内部语义冲突。 | 改为“我写了一晚的解题草稿忘了保存”。 | 文义闭环；目标跨度仍为 `[0,4)`。 |

## LLM 作业与审核边界

逐段审阅了作业生成、响应导入、候选检查和审核路径。父样本限定为 `train` 且 `reviewed`；作业包含当前父文本、context、目标身份和对应概念。导入时检查父样本是否发生变化，拒绝重复作业、超过上限的候选、不支持的响应字段、未知实体和错误原文跨度。模型响应只能填写内容字段，身份、父样本、group、split 和生成来源由工具赋值。

通过独立内存夹具完成一次合法响应导入，确认状态为 `pending`。生成者本人审核同一候选被拒绝，另一审核身份接受后转为 `reviewed`。另将现有评估样本的完整 text、context、标注和标签放入合法作业响应，导入明确拒绝 heldout 输入碰撞。

最终训练导出另有 `reviewed train` 白名单。机械变体和 LLM 候选在独立审核前保持 pending；生成标签是提案，工具没有声称词典替换自动保持语义。审核后的记录仍须按文档显式纳入 corpus 源清单。

## 评分器检查

使用当前全部 96 条评估记录构造完全正确的预测，结果为实体 micro-F1、用法决策准确率、span/entity/usage micro-F1 均为 1，标注覆盖率为 1。这是对评分器的闭环校验，不代表任何识别器获得该成绩。

另外验证了缺失预测、重复预测 ID、带非空负载的弃答均报错；合法空弃答按漏检计算，不会被静默丢弃。实体身份与最终用法决策分别计分；只有预测显式提供 `annotations` 才计入跨度统计，并报告标注覆盖率。标注匹配使用原文 Unicode 码点半开区间，以及实体 ID 和 usage 的组合；零分母返回 `null`。

## 四条父样本逐项语义复核

| 父样本 | 原文目标跨度 | 语义结论 | 泄漏检查 |
| --- | --- | --- | --- |
| `seed_variant_leiting` | `[0,4)`：雷霆嘎巴 | 对错题编开场白的玩笑中使用固定口头禅，meme 标签成立。 | 与全部 heldout 输入无碰撞。 |
| `seed_variant_shuodedaoli` | `[0,4)`：说的道理 | context 明确要求接空耳梗，避免把普通“说的道理”误作梗。 | 与全部 heldout 输入无碰撞。 |
| `seed_variant_gunmu` | `[8,12)`：奖励滚木 | 给失败午睡发荒诞奖励，目标实体和戏谑功能明确。 | 与全部 heldout 输入无碰撞。 |
| `seed_variant_lanshou` | `[0,4)`：蓝瘦香菇 | 草稿未保存后使用刻意谐音词形表达失落，meme 标签成立。 | 与全部 heldout 输入无碰撞。 |

四条父样本的 schema、实体引用、原文切片、train 划分和分组均通过；与其余已加载例句没有同 text/context 的归一化重复。审核者是 root，独立复核结论记录于本报告，没有替换作者记录。

## 五条词典变体实际产出

| 规则 | 父样本 | 生成后的目标写法 |
| --- | --- | --- |
| `leiting_homophone` | `seed_variant_leiting` | 雷亭嘎巴 |
| `shuodedaoli_homophone` | `seed_variant_shuodedaoli` | 硕的道理 |
| `shuodedaoli_pinyin` | `seed_variant_shuodedaoli` | shuodedaoli |
| `gunmu_homophone` | `seed_variant_gunmu` | 奖励棍木 |
| `lanshou_spacing` | `seed_variant_lanshou` | 蓝瘦 香菇 |

全部 477 条正式候选均为 train、pending，继承真实父样本的 group；生成 ID 没有重复。编辑后的候选标注数组全部清空，没有沿用旧 offset。最后执行完整 corpus validator，通过所有结构、引用、跨度、分组和 heldout 隔离约束。

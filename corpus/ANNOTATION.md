# 标注契约

## 记录粒度

`entry` 描述一个知识身份。`template` 描述可替换槽位的有序表达。`pattern` 描述需要语境的话语风格或交互模式。一个来源编号可以包含多个身份；共享标题不意味着它们可互换。

原始来源的 `origin_claim`、`usage_claim` 或 `structure_claim` 保留原文。知识解释应说明词义、用法和边界；来源有冲突时记录冲突，不凭印象选择一个历史版本。

## 当前发言的用法

| 标签 | 标注条件 |
| --- | --- |
| `meme` | 语境支持明确的桥段借用、接梗、戏仿或刻意变形 |
| `slang` | 网络词汇在当前发言中承担常规夸赞、情绪、告别等功能 |
| `literal` | 数字、名称、字符串、动作或概念按字面使用 |
| `mention` | 正在讨论词形、出处、字幕、台词或定义 |
| `ambiguous` | 已有候选身份，语境不足以决定当前意图 |
| `unknown` | 缺少已知传播身份或知识对应；不据此宣称发现新梗 |

逐 span 的 `usage` 还可叠加 `quotation`、`parody`、`continuation`。引号本身不能决定 mention 或 meme：词典解释中的引句是 mention，拿台词接龙逗人的引句可以是 meme + quotation。

混合句分别标注每一处用法。整体 `expected.decision` 优先表达实际使用：有明确 meme 使用时为 meme；只有 slang 使用和 mention 时为 slang；全部为词形讨论时为 mention。不确定样本保留 ambiguous，避免代替说话者推断动机。

日常使用的 YYDS、xswl、awsl、emo、666、233、520、886 等按上下文标注 slang、literal 或 meme；旧运行时是否触发与这一语义标签分别保存。

## 身份与跨度

`expected.entity_ids` 保存此次识别任务的目标身份集合，优先使用适合当前片段的最具体实体。完整模板通常选模板 ID，短词或片段选择知识条目；跨消息接梗可以选择 pattern ID。目标采用精确 ID 评分，不把同作品、同源或关联实体自动算作等价。

字面排除样本可以在 `annotations.entity_ids` 中保留待排除的同形候选，并将 usage 标为 literal；这些候选不进入 `expected.entity_ids`。mention、slang 和 ambiguous 有明确身份时仍保留目标 ID。

跨度使用原始 `text` 的 Unicode **码点**半开区间 `[start, end)`：

```js
Array.from(text).slice(start, end).join('') === annotation.text
```

emoji 可能由多个码点构成；JavaScript 字符串的 UTF-16 下标不等于这里的下标。不要对归一化文本取下标后直接回填原文。修改样本文本必须重算跨度；机械合成会清空旧 annotations，交给复核者重新确定。

语义片段可包含句末标点；同一任务应一致处理。候选匹配器的跨度只覆盖结构召回片段，未自动声称与人工语义跨度完全一致。多梗、嵌套和重叠表达按真实用法保留多个 annotation，不为了做互斥分类而抹去信息。

## 划分与来源追踪

- `train`：可以用于模型、检索或示例提示的已复核数据。
- `dev` / `test`：独立评估输入；默认构建、合成任务和训练导出都不消费它们。
- `regression`：旧识别器的兼容回归，不代表独立语义金标。

同一个父样本的派生变体必须继承 `group_id` 和 split。目录中的同一个模板或模式的正反例共享 `catalog:<id>`；旧样例共享 `legacy:<id>`。同文不同语境的测试对照使用共同测试 group。

验证器检查跨 split 的 group、原文与上下文归一化后的输入重合、父记录存在性和派生环。归一化去重是泄漏筛查的一部分；同义改写和人为换组仍需要独立语义复核。

`origin.type=synthetic` 和 `origin.type=llm` 都必须有 parent_id、generator、seed。synthetic 另需 transforms；llm 另需 job_id 和 generated_by。独立复核者应与生成者不同；拒绝的候选保留 rejected 状态，便于追溯。

## 每次编辑的完成条件

核对原文与实体范围，解释复合来源的每个组成部分；核对来源外键和双向模板映射；检查正反例、跨度和语境；检查分组与派生来源；由另一位审阅者读回修订；运行导入器检查、全库验证和相关专项测试。复核记录要描述最终文件内容，并明确此次是否核验了外部词源。

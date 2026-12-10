# 核心语料工具独立交叉复核

复核者：`source_import`。日期：2026-12-10。

逐行阅读了真实文件 `tools/content/corpus_lib.js`、`tools/content/corpus_validate.js`、`tools/content/corpus_build.js`，并结合 `corpus/schema/records.schema.json`、manifest、模板数据及来源映射核对实现。发现问题后交给 root 修复；复核者没有直接修改这三个核心文件。

以下 mutation probes 只在内存中的语料对象副本上修改字段，使用真实 `validate()`、`compile()`、`matchTemplate()` 执行。它们验证数据管线与编译边界，不代表游戏内运行验证。

## 复现问题及闭环

| 问题 | 初始复现 | 修复后回读与复现结果 |
|---|---|---|
| 归一化使槽位边界消失 | D07 的 name 与 age 之间只有逗号。删除标点后，真实正例「我的名字叫闹钟，3岁……」被抽取成 name=`闹`、age=`钟3`。原校验只在归一化前检查相邻槽。 | D07 改为完整 identity 槽，实际返回 `闹钟3`；验证器在删除空固定片段后检查邻接。重新构造「槽、逗号、槽」的内存模板会被拒绝。 |
| 已拒绝模板仍进入导出 | 把首模板的 review.status 改为 rejected，初版 validate 通过，local 模板索引仍包含该模板。 | agent 知识只接纳 reviewed/inherited 条目及 reviewed 模板、模式；local 仅导出 reviewed 模板。重复 probe 后，该模板不再进入 local。训练及关系导出也按审阅状态和可导出端点筛选。 |
| 来源组与模板反向引用不一致 | 交换 D01 与 D02 的 imports.templates 首个 ID，初版 validate 仍通过。 | 再执行同一交换，验证器同时报告来源记录缺少对应 reverse source reference，以及模板的来源记录没有 link back。 |
| 合成样本追溯不完整 | 创建 origin.type=synthetic 的内存样本，省略 parent_id、generator、seed、transforms，初版校验接受。 | 修复后分别报告这些生成追溯字段缺失；代码同时检查 LLM 的 generated_by/job_id 及生成者与独立审阅者的身份。 |
| 样本父链自环未拒绝 | 初版仅检查父样本存在、group/split 相等，自身可以满足这些条件。 | 构造字段完整、parent_id 指向自己的样本，修复后返回 cyclic sample lineage。代码使用逐链访问集合处理更长循环。 |
| 来源映射摘要丢失审阅边界 | 初版 importedFor 汇总全部映射，agent imported_refs 未携带原映射审阅状态。 | imported_refs 只采纳 reviewed 来源映射，并携带 verification/review_status。将 core_sifeng 来源记录标记 rejected 后，sifeng 知识条目的 imported_refs 不再含该来源项。原始 source-items 导出仍保留其原始审阅状态，供追溯。 |

## Unicode 与模板含义

检查了 `foldedMap()` 的 grapheme 遍历、NFKC、小写转换、标点和空白处理，以及正则 UTF-16 下标转换为原文 Unicode code point 半开区间的过程。

针对当前实现执行了以下有限探针：

- 在 D53 正例前加 ZWJ emoji 前缀 `🧑‍💻：`，并将英文转成全角字母。预期原文起点为 4 个码点，实际 span 起点为 4；按 span 回切得到的文本与 matcher 返回文本完全一致。
- D60 重复 object 槽使用同一 emoji 时匹配；两处分别为「可可」与「试卷」时拒绝，确认重复槽绑定没有退化成独立通配符。
- D07 合并身份段后仍保留地点、单位槽位，避免在丢失的纯标点边界上声称能独立抽取姓名和年龄。

槽位长度以归一化后的 Unicode code point 计，输出 span 以原始文本的 Unicode code point 计；manifest 与 local 导出明确这两个单位。候选匹配器有 8192 原文码点输入上限，manifest 校验要求与实现一致。

## 模式、引用与分组边界

代码阅读确认：

- schema 检查先于语义检查，覆盖当前 records.schema.json 所用关键字；不合法结构不会直接进入后续语义遍历。
- ID、来源项、模板类型、知识链接、关系端点及反向来源引用均有存在性和类型检查；D01/D02 交换实验验证了实际反向检查。
- 模板固定片段与槽位声明一致，槽位有界、不可倒置、重复槽使用同一绑定；模式保存为语境特征，不被编译成通用关键词即判梗规则。
- 同 group_id 跨 split 会被拒绝；归一化正文和上下文构成输入指纹，已暴露输入不能跨入 dev/test；生成父子必须保持相同 group/split。
- 训练导出只选择 train 且 reviewed 的样本，并要求其目标实体可导出。实际检查 training/examples.jsonl，未出现 dev/test 记录。
- agent/local 的候选输出与旧 runtime 投影分开；普通术语、新增知识和来源主张不会自动改写现有游戏匹配载荷。

## 字节保真与最终检查

调用真实 `compile()` 获得运行时投影，并对其 UTF-8 内容计算 SHA-256；结果与冻结的 `legacy.files.memes.sha256` 完全相同。验证器同时核对仓库 runtime 文件、负例和测试快照的哈希及旧条目/样本数量。原载荷的字段顺序、缩进与末尾换行由 `legacyRuntime()` 对照冻结清单还原。

最终 baseline `validate()` 返回 ok；上表各个缺陷的修复后 probe 均符合预期。完成这些针对性回读后停止扩测，保留游戏内验证由实际游戏环境承担的边界。

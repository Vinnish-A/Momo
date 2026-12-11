# 交付验证记录

日期：2026-12-10。基线提交：`9d9314551cb590699b72f8966f42572d1f754b9d`。离线环境：Node.js 24.22.3、Python 3.12.16。

## 完成范围

完整迁移 2,131 条旧记录、5,758 条旧样例、2,670 条旧反例。604 项资料全部逐项映射，最终新增 377 个知识实体，694 条来源映射；D01–D60 整理为 94 个模板和 15 个模式。编译导出 2,617 条知识记录、230 条 reviewed train 样本、110 条关系。

发布前对21个读取过的既有文件重新计算Git blob SHA；仅根README和.gitignore有预期变动。其余既有代码、运行数据与验证依赖均与基线逐字节一致。

独立复核分工与账本：

| 数据或工具 | 编写 | 独立复核 |
| --- | --- | --- |
| 旧库导入和后台增量同步 | legacy_audit | schema_review、root；全载荷/顺序/字节与追加副本核对 |
| Gemini 核心4项、001–200 | source_import | root，204项；[逐项记录](cross-gemini-001-200.md) |
| Gemini 201–400 | source_import | schema_review，200项；[逐项记录](cross-gemini-201-400.md) |
| Gemini 401–600 | source_import | legacy_audit，200项；[逐项记录](cross-gemini-401-600.md) |
| D01–D60 | schema_review | source_import，60组；[逐组记录](cross-templates.md) |
| 96条独立评估 | legacy_audit | schema_review逐条、root回读；[记录](cross-challenge.md) |
| 核心校验、匹配与构建 | root | source_import；[复现与闭环](cross-core-tools.md) |
| 合成、LLM任务和计分 | root | legacy_audit、schema_review；[生成工具](cross-generation-tools.md)、[交叉检查](cross-tools.md) |
| 4条音形变体父样本 | root | legacy_audit逐句与逐span检查 |
| README、标注和合成文档 | root | source_import核对实际接口与统计数，三处措辞已修正 |

## 实际执行结果

| 检查 | 结果 |
| --- | --- |
| `corpus_import_legacy.py --check` | 通过；条目、样例、反例载荷及顺序一致 |
| `corpus_import_gemini.py --check` | 604项、377实体、changed_items=0 |
| `corpus_import_templates.py --check` | 60项、94模板、15模式；111正例、115反例 |
| `corpus_validate.js` | 0 errors；8项明确需要语境的词面重叠提示 |
| `node --test tools/content/corpus_tests.js` | 11/11通过；含Unicode、重复槽、归一化边界、来源双向引用、派生环、划分隔离、生成和计分边界 |
| `corpus_build.js` / `--check` | 10个输出文件确定性复现；runtime_identical=true；默认导出eval记录为0 |
| `corpus_synthetic.js` / `--check` | 477条候选确定性复现；全部pending/train；5条词典规则实际产出 |
| `corpus_llm.js jobs 100` | 导出100项离线任务；实际模型调用为0 |
| `corpus_evaluate.js --inputs` | 导出96条仅含ID、文本、上下文的评估输入 |
| 旧 `memes_validate.js` | 0 errors、0 warnings；5,712条自身规则样例，另46条fuzzy-only；2,670条反例无meme/chuan触发 |

旧验证器还通过同音13/13与35/35反例、缩写数字16/16与18/18反例、71/71烂梗与60/60字面反例、75/75普通短句、15/15必命中。旧反例中的63次slang识别符合原任务约定。

## 审查中修复的具体问题

- 48个复合来源残余概念补全，4个重复新实体归并到既有ID；普通术语和人物/作品名称的范围逐项修订。
- 模板尾句补齐，D24不成立的原算式留作来源主张，新例句使用可核算表达。
- D07姓名与年龄在标点消除后不能可靠拆分，改为完整identity槽；验证器拒绝归一化后相邻的无分界槽。
- 已拒绝模板和来源映射退出可消费知识摘要；模板与来源项的反向引用相互核对。
- 合成来源字段、父链循环、训练/评估边界和词典变换碰撞加入检查；编辑后原跨度清空。
- 弃答要求空实体和空标注，避免实体满分与全部弃答同时成立的矛盾统计。
- 旧后台写入无尾换行JSON的真实路径已在隔离追加副本中复现并修正。
- 96条评估修订常用缩写标签、引用/使用语境及具体模板ID；审计表重新对齐最终原文。

## 关键指纹与边界

旧运行时文件与编译投影 SHA-256：

`041e199433bcf86ef211d71723ca59595392f35e75a7a60cd01f812795a0b4e0`

用户原始Gemini附件 SHA-256：

`7fb28e8cf4e32b18d516a2b69c8e8ac6a74255cc12ac101c244ddda69857e8ed`

最终96条独立评估 SHA-256：

`e8d7298f24b5607befb104b02518fb21afd989b5fdec04016c0aa62c1cda29e5`

8项词面提示分别属于营销号完整句、为什么要演奏、何时产生错觉、主不在乎、都是某人的错、说的道理、为什么不Ban、优势在我。均保留context_required，匹配只返回候选。

此次验证覆盖离线数据、工具与既有识别器回归。游戏和线上Agent未启动，未调用模型做识别评测。把金标回送计分器所得的一致性结果只用于验证公式，不能解释为模型识别效果。历史词源、首发年份和热度仍按各来源的核验状态保存。

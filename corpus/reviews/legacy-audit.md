# 旧库迁移独立复核

复核者：`legacy_audit`。基线提交：`9d9314551cb590699b72f8966f42572d1f754b9d`。

本记录覆盖旧库的全量载荷、样例、顺序、来源指针、兼容性以及管理台增量同步。迁移保留旧库的词义说明和年代声称；它们的来源状态为 `inherited`，逐条迁移检查不会把既有声称提升为经过外部查证的事实。

## 全量检查结果

| 项目 | 结果 |
| --- | ---: |
| 旧实体载荷逐项与字段顺序一致 | 2,131 / 2,131 |
| 旧类型 | meme 1,957；chuan 37；slang 137 |
| 独立保存的旧 samples | 5,758 |
| 其中 fuzzy-only 标记 | 46 |
| 旧 exact / contains / regex | 439 / 4,737 / 226 |
| 旧 chain / jab | 226 / 4,262 |
| 旧 lit / q 标记的词条 | 157 / 1 |
| 普通发言反例 | 2,670，完全重复为 0 |
| 词条内数组的非字符串、空值及完全重复 | 0 |
| samples / chain 最大 Unicode 码点长度 | 24 / 15 |
| 两字 contains | 117 |

`corpus/entries/legacy.jsonl` 以原 `id` 为稳定主键，`runtime` 保存完整旧对象。知识层将旧 `chuan` 归入 `meme`；运行时的 `kind: "chuan"` 原样保留。`canonical`、`definition` 分别来自原 `name`、`note`，没有补造别名或来源。

`corpus/examples/legacy.jsonl` 每个旧 sample 单独一行，保持原词条顺序和词条内顺序。每条记录都具有原文、词条 ID、样例序号、`legacy:<id>` 分组、`regression` 划分及来源定位。没有人工划定的 span 时，`annotations` 留空。

原始文件 SHA-256、Git blob SHA 和顶层元数据记录在 `corpus/legacy-manifest.json`。反例与专项测试的副本分别是 `corpus/legacy-negatives.json`、`corpus/legacy-tests.json`，与原文件逐字节一致。

## 识别语义与顺序

来源：`v5/site/js/memes.js`、`tools/content/memes_validate.js`。

1. `entries` 顺序决定第一个返回的词条。`contains`、`regex` 的内部顺序也决定匹配片段。
2. `samples`、`chain` 参与本地相似度、换字及接梗识别，同时会作为 Agent 候选输入。因此迁移没有向旧运行时字段自动补入新例句。
3. `lit` 词条跳过相似度猜测；`slang` 在默认 `M.match()` 的剧情判定中被跳过。`q`、`jab`、`fuzzy` 以及缺省字段都保持原样。
4. `exact` 与 `contains` 使用 NFKC、小写、去零宽/空白/标点/符号、`嘛么→吗`、`地得→的`、`喽→咯`。`regex` 对 `trim().toLowerCase()` 后的原文匹配，归一化语义不同。
5. 相似度对超过 24 的规范化长度停止计算；跨上一条消息拼接发生在这个长度检查之前。拼音直接匹配只处理规范化长度不超过 40 的文本。

`expected.mode: "own_rule"` 表示检查该样例是否被它自身词条的字面规则识别；它不声称全库第一个命中 ID 必然是该词条。`mode: "fuzzy"` 表示该样例被旧库明确排除在自身字面规则之外，保留原 fuzzy 约定。

## 真实重叠及继承问题

归一化后的完全相同 exact/contains 跨 ID 重叠只有一组：`土味情话` 同时存在于 `tuweiqinghua` 与 `tuweiqinghua_I`。

仅按 exact/contains 进行静态首命中对照，已有 99 个样例被前序其他条目覆盖，涉及 70 个 ID。这是对直接字符串规则的统计，未把正则、语气词或拼音规则纳入，不能作为全部冲突的总数。典型组合包括 `shushu` / `shushu_c`、`lolDadao` / `dadaoJike`、`gtaMission` / `cjHereWeGo`、`chenou` / `jumeiDaiyan`。此轮保留顺序与主键，未自动去重导致行为漂移。

下列 11 个归一化样例同时存在于旧负例集：

`886`、`hhh`、`我是i人不敢说话`、`打工人`、`离谱`、`宝藏主播`、`笑死`、`笑死我了`、`好耶`、`我无语`、`无语了`。

它们均由旧 `slang` 词条提供。负例集的任务口径是“默认游戏的 meme/chuan 判定不触发”，允许词库识别出 slang；它不是通用语言理解任务中“绝对非网络表达”的金标。原负例因此独立保留，未标注成语义 `literal` 或并入独立评估集。

旧 `_about` 仍描述部分网络用语不收，实际词条和 `notes/claude-memory/memes-local-encyclopedia.md` 已将其中一些作为 `lit` 烂梗处理。兼容层保留原始说明与数据，以运行时载荷作为回归基准。`sifeng` 的旧 note 仍注明“出处待核”，其来源状态仍为继承。

## 管理台增量工作流

`v5/server/memelearn.py::promote()` 会备份并原子追加写入 `v5/site/data/memes.json`。本次提供的导入工具将此追加同步回 corpus，并保留已有知识和人工标注字段：

```bash
python3 tools/content/corpus_import_legacy.py --check
python3 tools/content/corpus_import_legacy.py --sync
```

首次导入才使用不带模式参数的命令。已有源文件时，默认模式拒绝重建。`--check` 为只读审阅；`--sync` 允许管理台追加，已有规则、条目顺序、回归原文或负例/专项测试发生不同修改时，报出具体冲突，供维护者显式合并。

在线追加尚无 Git 提交时，新 manifest 的 `source_commit` 为 `null`，旧文件指纹与基线提交留在 `sync_history`。如果新增运行时文件已在 Git 中提交，可传入 `--source-commit <sha>` 记录其实际提交。

## 已执行的验证

- 执行首次导入与 `--check`，完整验证 2,131 条载荷、5,758 个样例和 2,670 条反例。
- 独立遍历新旧全部词条，核对原 `runtime` 的字段顺序与值、主键、词义、名称、类型映射及来源定位。
- 在隔离的临时副本中模拟管理台追加一条：成功同步至 2,132 个实体与 5,759 个样例。
- 交叉复核发现管理台 `json.dump` 不添加末尾换行；导入和同步现按实际字节记录 `serialization.trailing_newline`。使用与管理台一致的无尾换行追加副本重新验证，投影与运行时逐字节一致。
- 同步前为既有实体修改人工别名/审核信息，为样例添加人工标注；同步后全部旧行的知识与标注完整保留。
- 再次执行 `--sync`，输出全部逐字节不变。
- 分别修改既有规则、重排词条、添加重复 ID，均准确报出冲突，源文件无写入。
- 临时副本验证结束后清除；正式旧运行时文件未修改。此轮没有启动服务、游戏页面或联网模型。

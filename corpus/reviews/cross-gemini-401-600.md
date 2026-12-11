# Gemini 401–600 独立逐项交叉复核

复核者：`legacy_audit`。日期：2026-12-10。范围：`corpus/imports/gemini.jsonl` 的 401–600，共 200 项；原文为 `corpus/sources/gemini-604.md` 的对应表格。对照对象包含所有映射目标的知识定义及必要的旧 `runtime` 规则和样例。

## 覆盖与结论

第一轮逐条阅读全部 200 项的原文名称、来源主张、用法主张、映射、目标种类和定义；第二轮对修订项逐一回读。另独立从原文定位行重新提取 200 条四列表格，全部与导入的名称、来源主张、用法主张一致，编号连续且没有重复。

此轮发现并闭环处理了并列概念遗漏、同义新建、弱定义、普通专名与二创混分，以及来源冲突。新增的 15 个实体补齐了早八人较广含义、帕梅拉、佛媛、病媛、搞事业、1024、喷子、999、卧槽、屌丝、毁三观、雷军、三观跟着五官跑、BE 美学和直呼内行。424 补既有 `baozang`；582 归回 `quandouyao` 并删除重复实体。479、552 保留窄变体实体，并明确关联旧主梗，其分立理由经过回读。

563、564、598 的普通角色名与二创混合种类改为 `mixed`。541、594 的来源与旧库年份差异及 582 的作品/角色归源疑点已记入审阅说明。其他历史、流行年份、排名、平台热度、个人及商业行为声称继续保留为来源主张；本记录的语义复核状态不表示已查证所有外部词源事实。

对 539 和 597 已存在的双旧 ID，保留各自主键及回归规则，避免迁移改变旧匹配行为；539 的覆盖交集已在关系表使用 `related_to` 表达；597 及 479、552 的实体关系已提交根审阅者统一整合。普通术语、社区名、人物名、品牌名和科学分析概念在表中分别核对，不因出现在来源清单中就自动成为玩梗用法。

复核时 401–600 导入记录规范 JSON 的 SHA-256（键排序，逐行换行）：`e2045d92418f2a6710e58b5104f3bf20b893557c5bbed95862f0b087e37f0da6`。

## 逐项记录

下表每一项均完成原文、映射及定义对照；涉及修订的项记录最终处理。

| 编号 | 原文名称 | 最终目标实体 | 独立复核结论 |
| --- | --- | --- | --- |
| 401 | 听劝 / 听劝爆改 | `g_tingquan_baogai` (same_as) | 听劝互动格式可成立；正常接受建议仍须语境判断。 |
| 402 | 出片 | `g_chupian` (same_as) | 摄影效果词按 ordinary；来源中的餐饮评价泛化未作事实。 |
| 403 | 氛围感 | `g_fenweigan` (same_as) | 氛围感是评价性 slang，不从用词推断容貌条件。 |
| 404 | 爆改 | `g_baogai` (same_as) | 爆改按风格大幅变化解释，未背书具体平台年份。 |
| 405 | 早八人 | `zaoba` (covered_by)；`g_zaobaren` (same_as) | 已补早八人对工作、通勤的较广指称；与旧课程义 zaoba 并列。 |
| 406 | 有效化妆 / 无效化妆 | `g_huazhuang_effects` (same_as) | 有效与无效是不同评价方向，定义分别保留。 |
| 407 | 妈生感 / 伪素颜 | `g_mashenggan` (same_as) | 妈生感与伪素颜关联而不同；保留效果与妆法边界。 |
| 408 | 纯欲风 / 白幼瘦 | `g_chunyufeng_baiyoushou` (same_as) | 已分别补清纯/性感并置和白皙/幼态/纤瘦，避免仅列分类名。 |
| 409 | 老钱风 / 静奢风 | `g_laoqian_jingshe` (same_as) | 已分别补传统富裕穿搭和少标识、重材质的静奢含义。 |
| 410 | 智性恋 | `g_zhixinglian` (same_as) | 智性恋按偏好概念记录，没有以来源目录身份判梗。 |
| 411 | 钓系 / 清冷感 | `g_diaoxi_qingleng` (same_as) | 钓系与清冷感分别说明，不合并为单一人物性格。 |
| 412 | 笨蛋美人 | `g_bendanmeiren` (same_as) | 笨蛋美人按人物评价标签解释，避免标签成为客观认定。 |
| 413 | 爹系男友 / 年下小奶狗 | `g_boyfriend_types` (same_as) | 已补成熟照顾/指导与较年轻亲近撒娇两种形象含义。 |
| 414 | 断崖式分手 | `g_duanyashifenshou` (same_as) | 断崖式分手记录突发结束关系的描述，不推断当事人动机。 |
| 415 | 断舍离 | `g_duansheli` (same_as) | 断舍离按整理和取舍概念记录，未把普通用法判梗。 |
| 416 | 精致穷 | `g_jingzhiqiong` (same_as) | 精致穷是消费与资源状态的评价标签。 |
| 417 | Citywalk（城市漫步） | `citywalk` (covered_by) | Citywalk 归既有 citywalk；未新增同义实体。 |
| 418 | 白人饭 | `baiganfan` (covered_by) | 白人饭归既有 baiganfan，使用旧身份保持兼容。 |
| 419 | 早 C 晚 A | `g_zaoc_wana` (same_as) | 早 C 晚 A 的护肤与咖啡/酒两义分别保留。 |
| 420 | 碳水炸弹 / 放纵餐 | `g_tanshuizhadan` (same_as) | 碳水炸弹与放纵餐分别指食物评价和饮食安排。 |
| 421 | 轻断食 / 16+8 | `g_qingduanshi` (same_as) | 轻断食与 16+8 保留类属关系，未把两者写成同义词。 |
| 422 | 刘畊宏女孩 / 帕梅拉 | `liugenghong` (covered_by)；`g_pameila` (same_as) | 已补帕梅拉 ordinary 专名，刘畊宏女孩仍映射既有梗。 |
| 423 | 蹲一个 / 踢我一下 | `g_dun_yixia` (same_as) | 蹲一个与踢我一下分别表达等待与提醒请求。 |
| 424 | 宝子 / 宝藏 XX | `baozi` (covered_by)；`baozang` (covered_by) | 已补旧 baozang，宝子称呼与宝藏修饰语分别映射。 |
| 425 | 闭眼入 / 冲就完了 | `g_biyanru` (same_as) | 购物催促格式按 discourse_pattern；实际推荐仍需上下文。 |
| 426 | 窝囊费 | `g_wonangfei` (same_as) | 窝囊费的报酬自嘲义明确。 |
| 427 | 平替 / 贵替 | `g_pingti_guiti` (same_as) | 平替与贵替分别表达价格方向，未合并概念。 |
| 428 | 拼单名媛 / 佛媛 / 病媛 | `mingyuan` (covered_by)；`g_foyuan_label` (same_as)；`g_bingyuan_label` (same_as) | 已补佛媛、病媛；标签表达指责，未当成被指者事实。 |
| 429 | 网红滤镜 / 照骗 | `g_wanghonglvjing` (same_as) | 滤镜效果与照骗的批评含义分开说明。 |
| 430 | CCD 相机 / 胶片感 | `g_ccd_jiaopian` (same_as) | CCD 相机是设备，胶片感是视觉风格，按普通概念保留。 |
| 431 | 反向旅游 | `g_fanxianglvyou` (same_as) | 反向旅游是旅行选择概念，没有自动判为梗。 |
| 432 | 沉浸式 XX | `g_chenjinshi` (same_as) | 沉浸式的生产格式与普通使用边界保留。 |
| 433 | 仪式感 | `g_yishigan` (same_as) | 仪式感按普通概念记录，来源归属留在 claim 层。 |
| 434 | 疗愈 / 显化 | `g_liaoyu_xianhua` (same_as) | 疗愈与显化分别记录；没有认可显化的因果主张。 |
| 435 | 搞钱 / 搞事业 | `gaoqian` (covered_by)；`g_gaoshiye` (same_as) | 已补搞事业 ordinary；目标不限于赚钱。 |
| 436 | 精神离职 / 静默辞职 | `g_jingshenlizhi` (same_as) | 精神离职与静默辞职各自有定义，未写成完全同义。 |
| 437 | 请假羞耻 | `g_qingjiaxiuchi` (same_as) | 请假羞耻按感受描述，不自动推断普遍心理状态。 |
| 438 | 报复性熬夜 | `g_baofuxingaoye` (same_as) | 报复性熬夜按描述记录，未附未经核验的健康机制。 |
| 439 | 断亲 | `g_duanqin` (same_as) | 断亲按关系行为描述，没有把普通讨论收成固定笑话。 |
| 440 | 数字游民 / 逃离北上广 | `g_shuziyoumin_beishangguang` (same_as) | 数字游民与逃离北上广分别是生活方式和迁移表达。 |
| 441 | Gap Year（间隔年） | `g_gap_year` (same_as) | Gap Year 按阶段性间隔概念记录。 |
| 442 | 独居女孩 | `g_dujunvhai` (same_as) | 独居女孩为生活状态/身份描述，kind ordinary。 |
| 443 | 悦己消费 | `g_yuejixiaofei` (same_as) | 悦己消费按消费取向记录。 |
| 444 | 飞盘 / 匹克球 / 精致露营 | `g_outdoor_activities` (same_as) | 飞盘、匹克球和精致露营保持三项活动的边界。 |
| 445 | 穿搭公式 / 拍照公式 | `g_chuanda_paizhao` (same_as) | 穿搭公式和拍照公式是经验表达，未建立自动梗判定。 |
| 446 | 显贵 / 高级感 | `g_xiangui_gaojigan` (same_as) | 显贵与高级感按审美评价记录，没有客观品质背书。 |
| 447 | 怼脸拍 | `g_duilianpai` (same_as) | 怼脸拍按拍摄方式记录。 |
| 448 | 高颅顶 / 幼态脸 | `g_gaoluding_youtailian` (same_as) | 已补高颅顶的视觉比例与幼态脸的面容特征，二者分开。 |
| 449 | 情绪稳定 | `g_qingxuwending` (same_as) | 情绪稳定是状态描述，不能从标签推断人格。 |
| 450 | 人生照片 | `g_renshengzhaopian` (same_as) | 人生照片按对照片的夸张好评记录。 |
| 451 | 谢邀，人在美国，刚下飞机 | `xieyao` (covered_by) | 谢邀模板归既有 xieyao。 |
| 452 | 利益相关，匿了 | `g_liyixiangguan` (same_as) | 利益相关、匿了为论坛说明格式，也允许真实披露。 |
| 453 | 年薪百万，刚过温饱线 | `g_nianxinbaiwan` (same_as) | 年薪百万刚过温饱的夸张反差义明确。 |
| 454 | 编乎（与世界分享你刚编的故事） | `g_bianhu` (same_as) | 编乎是对知乎内容可信度的戏谑称呼，未当作平台事实。 |
| 455 | 先问是不是，再问为什么 | `xianwenshibushi` (covered_by) | 归旧先问是不是；合理提问本身须结合上下文。 |
| 456 | 劝分不劝和 | `g_quanfen` (same_as) | 劝分不劝和是话语倾向标签，没有给出关系建议。 |
| 457 | 小镇做题家 / 985 废物 | `feiwu985` (covered_by)；`xiaozhenzuotijia` (covered_by) | 小镇做题家与 985 废物均有映射，未遗漏并列概念。 |
| 458 | 生化环材（四大天坑） | `g_shenghuahuancai` (same_as) | 已明确生物、化学、环境、材料；天坑是评价标签。 |
| 459 | 提桶跑路（土木老哥） | `g_titongpaolu` (same_as) | 提桶跑路固定表达的离开语境明确。 |
| 460 | 劝人学医，天打雷劈 | `g_quanrenxueyi` (same_as) | 劝人学医天打雷劈按夸张句式记录，未认可专业评价。 |
| 461 | 宇宙机 | `g_yuzhouji` (same_as) | 宇宙机是计算机专业相关戏谑称呼。 |
| 462 | 35 岁危机 | `g_sanshiwu_weiji` (same_as) | 35 岁危机按社会讨论概念记录，没有写成普遍规律。 |
| 463 | 体制内 / 上岸 | `g_tizhinei_shangan` (same_as) | 体制内与上岸的组织位置/达成目标含义分开。 |
| 464 | 幸存者偏差 | `g_xingcunzhepiancha` (same_as) | 幸存者偏差是普通分析概念，未因来源表列入 meme。 |
| 465 | 信息茧房 | `g_xinxijianfang` (same_as) | 信息茧房按信息接触结构概念记录。 |
| 466 | 奶头乐 | `g_naitoule` (same_as) | 奶头乐按批评性叙述记录，原始起源声称未提升为事实。 |
| 467 | 沉没成本 | `g_chenmeichengben` (same_as) | 沉没成本按不可回收投入解释。 |
| 468 | 马太效应 | `g_mataixiaoying` (same_as) | 马太效应的描述性和适用边界保留。 |
| 469 | 达克效应（愚昧之山） | `g_dake_effect` (same_as) | 达克效应与流行愚昧之山图示分开，未等同原论文。 |
| 470 | 塔西佗陷阱 | `g_taxituoxianjing` (same_as) | 塔西佗陷阱按信任困境概念记录。 |
| 471 | 降维打击 | `g_jiangweidaji` (same_as) | 降维打击区分科幻设定与比喻应用。 |
| 472 | 黑暗森林法则 | `g_heiansenlin` (same_as) | 黑暗森林区分虚构设定和现实讨论，未赋予自然规律地位。 |
| 473 | 不要回答 / 毁灭你，与你何干 | `santi` (covered_by) | 旧 santi 的 contains/samples 已覆盖两句台词，映射成立。 |
| 474 | 底层逻辑 / 第一性原理 | `g_diceng_diyixing` (same_as) | 已分别补基础规则/结构与从基本前提出发推导的实义。 |
| 475 | 格局打开 / 格局小了 | `geju` (covered_by) | 格局打开与格局小了在旧 geju 内均有覆盖。 |
| 476 | 认知税 / 人赚不到认知以外的钱 | `g_renzhishui` (same_as) | 认知税与认知外财富判断分别解释，未认可断言为规律。 |
| 477 | 都是资本的错 / 资本家听了都流泪 | `g_ziben_liulei` (same_as) | 资本归因说法与资本家流泪反讽分别解释。 |
| 478 | 既要又要还要 | `g_jiyaoyouyao` (same_as) | 既要又要还要为组织表达格式，普通枚举仍可成立。 |
| 479 | 曹县（北上广曹） | `g_caoxian` (same_as)；`caoxian666` (related_to) | 保留北上广曹窄变体，并 related_to 旧 caoxian666，分立理由成立。 |
| 480 | 财富密码 / 伏拉夫 | `g_caifumima_fulafu` (same_as) | 财富密码概念与伏拉夫人物称呼分开，未以人名直接判梗。 |
| 481 | 入关学 | `g_ruguanxue` (same_as) | 入关学为讨论标签，未认可其主张。 |
| 482 | 工业党 | `g_gongyedang` (same_as) | 工业党为话语标签，没有把全部使用者视为同质群体。 |
| 483 | 勃学（失败学） | `g_boxue` (same_as) | 勃学与失败学按来源中的讨论标签记录，归源待核。 |
| 484 | 何不食肉糜 | `g_heburoumi` (same_as) | 何不食肉糜区分典故讨论与讽刺应用。 |
| 485 | 阶层固化 / 寒门难出贵子 | `g_jiecenghanmen` (same_as) | 阶层固化与寒门难出贵子是相关而不同的社会描述。 |
| 486 | 一盘大棋 | `g_yipandaqi` (same_as) | 一盘大棋按隐喻用语记录，不证明实际存在布局。 |
| 487 | 草蛇灰线，伏脉千里 | `g_caoshehuixian` (same_as) | 草蛇灰线伏脉千里是文学评论用语。 |
| 488 | 实名反对高赞 | `g_shimingfandui` (same_as) | 实名反对高赞是回应格式，未由格式认定论点正确。 |
| 489 | 多图预警 / 干货预警 | `g_duotu_ganhuo` (same_as) | 多图与干货预警为内容组织提示，各自功能明确。 |
| 490 | 抖机灵 | `g_doujiling` (same_as) | 抖机灵按以巧言获取反应的评价词记录。 |
| 491 | 钓鱼执法 / 一击脱离 | `g_diaoyu_yijituoli` (same_as) | 钓鱼执法的网络借义与一击脱离的互动模式分开。 |
| 492 | 评论区比正文精彩 | `g_pinglunbi_zhengwen` (same_as) | 评论区比正文精彩是比较性评价表达。 |
| 493 | 手机打字，排版见谅 / 侵删 | `g_paiban_qianshan` (same_as) | 已明确侵删表示涉及侵权可联系删除，声明不构成授权。 |
| 494 | 细思极恐 | `g_xisijikong` (same_as) | 细思极恐是缩略感叹，定义与来源用法一致。 |
| 495 | 抛开剂量谈毒性都是耍流氓 | `g_jiliang_duxing` (same_as) | 抛开剂量谈毒性按论证提醒记录，没有替代完整风险评价。 |
| 496 | 认真你就输了 | `renzhenShule` (covered_by) | 认真你就输了归既有 renzhenShule。 |
| 497 | 既得利益者 | `g_jideliyizhe` (same_as) | 既得利益者是描述性概念，未自动附加道德结论。 |
| 498 | 回音室效应 | `g_huiyinshi` (same_as) | 回音室效应按信息传播机制概念记录。 |
| 499 | 蓝海 / 红海 | `g_lanhai_honghai` (same_as) | 已明确蓝海竞争较少、红海参与密集竞争激烈。 |
| 500 | 边际效应递减 | `g_bianjixiaoying` (same_as) | 边际效应递减保留增量变化及适用条件，没有绝对化。 |
| 501 | 大肥鱼 | `g_dafeiyu` (same_as) | 大肥鱼按钓鱼/诱导语境建实体，与旧 AI 标识义分开。 |
| 502 | 钓鱼佬永不空军 | `g_diaoyulao_kongjun` (same_as) | 钓鱼佬永不空军固定自嘲格式清楚。 |
| 503 | 钓鱼贴 / 愿者上钩 | `g_diaoyutie` (same_as) | 钓鱼帖是诱导回应模式，愿者上钩为相关说法。 |
| 504 | 经验 +3，告辞 | `g_jingyan_gaoci` (same_as) | 经验加三、告辞的论坛复读功能明确，平台历史留 claim。 |
| 505 | 挽尊 | `g_wanzun` (same_as) | 挽尊是挽回尊严的互动缩略用法。 |
| 506 | 洛阳铲 / 挖坟 | `g_luoyangchan` (same_as) | 洛阳铲与挖坟都涉及重提旧内容，实际器具义独立。 |
| 507 | 无图言屌（没图你说个杰宝） | `g_wutu_yandiao` (same_as) | 无图言屌记录粗俗索图短句，未认可无图即假的断言。 |
| 508 | 楼主好人一生平安 / 1024 | `louzhuHaoren` (covered_by)；`g_n1024_forum` (same_as) | 已补 1024 的普通数字/论坛暗号混合义，历史规则待核。 |
| 509 | 沙发 / 板凳 / 地板 | `shafaBandeng` (covered_by) | 沙发、板凳、地板均由旧 shafaBandeng 覆盖。 |
| 510 | 火星了 / 村通网 | `g_huoxing_cuntongwang` (same_as) | 火星了与村通网为获知信息较晚的戏谑，实际地理网络义独立。 |
| 511 | 歪楼 | `g_wailou` (same_as) | 歪楼是偏离讨论主题的网络用语。 |
| 512 | 潜水 / 冒泡 | `g_qianshui_maopao` (same_as) | 潜水与冒泡分别表示不发言浏览和偶尔发言。 |
| 513 | 伸手党 | `g_shenshoudang` (same_as) | 伸手党作为负面评价标签，没有认定具体人的动机。 |
| 514 | 杠精 | `gangjing` (covered_by) | 杠精归旧 gangjing。 |
| 515 | 键盘侠 / 喷子 | `jianpanxia` (covered_by)；`g_penzi` (same_as) | 已补喷子，强调辱骂/敌意言语，与键盘侠不同。 |
| 516 | 键政（键盘政治家） | `g_jianzheng` (same_as) | 键政记录对在线政治讨论的自嘲或调侃。 |
| 517 | 圣母 / 圣母婊 | `g_shengmu` (same_as) | 圣母宗教义与网络贬义分开，侮辱形式有说明。 |
| 518 | 弱智吧 | `g_ruozhiba_community` (same_as) | 弱智吧按社区专名 ordinary，具体笑话需独立实体。 |
| 519 | 抗压背锅吧（抗吧 / 锅吧） | `g_kangyabeiguo_community` (same_as) | 抗压背锅吧按社区专名 ordinary。 |
| 520 | 孙笑川吧（孙吧） | `g_sunxiaochuan_community` (same_as) | 孙笑川吧与孙笑川本人、具体语录分开。 |
| 521 | 图拉丁吧（图吧垃圾佬） | `g_tulading_community` (same_as) | 图拉丁吧按社区和成员称呼记录，装机笑话分开。 |
| 522 | 三千预算进卡吧，加钱加到九万八 | `g_sanqian_jiuwanba` (same_as) | 三千预算到九万八的消费加码押韵句式清楚。 |
| 523 | 戒色吧（贤者时间） | `g_jiese_xianzhe` (same_as) | 戒色吧为社区名，贤者时间为状态说法，未做互为别名。 |
| 524 | 三和大神 / 挂逼面 | `g_sanhedashen` (same_as) | 已补零工/休闲交替生活指称与廉价面食义，价格经历待核。 |
| 525 | 稳如老狗 | `g_wenrulaogou` (same_as) | 稳如老狗表达沉稳或立旗反讽，取决于语境。 |
| 526 | 帝吧出征，寸草不生 | `g_diba_chuzheng` (same_as) | 帝吧出征作为集体行动口号引用记录。 |
| 527 | 爆吧 | `g_baoba` (same_as) | 爆吧是集中刷帖行为名称，没有复现攻击流程。 |
| 528 | 权限狗 | `g_quanxiangou` (same_as) | 权限狗是对被认为滥权者的侮辱标签，未证明事实。 |
| 529 | 查水表 / 开门顺丰快递 | `g_chashuibiao` (same_as) | 查水表/顺丰上门的隐喻与正常服务分别理解。 |
| 530 | 2333 / 666 / 999 | `n233` (covered_by)；`n666` (covered_by)；`g_n999_chat` (same_as) | 已补 999；233 笑、666 夸、999 社群互动分别保留。 |
| 531 | 卧槽 / 草（中日双语） | `cao` (covered_by)；`g_wocao` (same_as) | 已补卧槽感叹；草的日语笑义和中文粗俗委婉义分开。 |
| 532 | 暴走漫画 / 王尼玛 | `wangnima` (covered_by) | 王尼玛/暴走漫画沿旧实体继承，未新建同义实体。 |
| 533 | 屌丝 / 高富帅 / 白富美 | `gaofushuai` (covered_by)；`g_diaosi_label` (same_as) | 已补单独屌丝标签；旧 diaosiNixi 不覆盖单词本身。 |
| 534 | 备胎 / 老实人 / 接盘侠 | `g_beitai_laoshiren` (same_as) | 已补备胎后备位置、老实人评价、接盘侠承担负担实义。 |
| 535 | 喜当爹 / 原谅色 | `g_xidangdie_yuanliangse` (same_as) | 已补喜当爹的字面祝贺和反讽承担养育角色，原谅色另义。 |
| 536 | 软饭硬吃 | `g_ruanfanyingchi` (same_as) | 软饭硬吃的依赖资源却强硬姿态含义清楚。 |
| 537 | 吃土 / 剁手党 | `chitu` (covered_by)；`duoshou` (covered_by) | 吃土与剁手均映射旧实体，未丢失购物行为一侧。 |
| 538 | 躺枪（躺着也中枪） | `g_tangqiang` (same_as) | 躺枪解释未主动参与却受波及，来源电影仍是 claim。 |
| 539 | 膝盖中了一箭 | `skyrimKnee` (covered_by)；`xigaiZhongjian` (covered_by) | skyrimKnee 与 xigaiZhongjian 两个旧 ID 都保留，避免兼容性改名。 |
| 540 | 毁三观 / 节操掉了一地 | `jiecaoSui` (covered_by)；`g_huisanguan` (same_as) | 已补毁三观；与节操掉落的调侃不视为完全同义。 |
| 541 | 你们城里人真会玩（城会玩） | `chenglihui` (covered_by) | 原文 2015 与旧 2014 的年份冲突已明确记录。 |
| 542 | 活久见 | `g_huojiujian` (same_as) | 活久见按缩略感叹解释。 |
| 543 | 人干事 | `g_renganshi` (same_as) | 人干事同时容纳严肃谴责和轻松调侃。 |
| 544 | 画面太美我不敢看 | `huamian` (covered_by) | 画面太美归旧 huamian；歌曲归源未额外提升状态。 |
| 545 | 秀恩爱，死得快 / 单身狗 | `danshengou` (covered_by)；`xiuenai` (covered_by) | 单身狗与秀恩爱死得快分别映射，未漏前半句。 |
| 546 | 撒狗粮 / 恰柠檬（柠檬精） | `gouliang` (covered_by)；`ningmengjing` (covered_by) | 狗粮与柠檬精各自映射，羡慕与秀恩爱不混同。 |
| 547 | 二次元婆罗门 | `g_erciyuan_poluomen` (same_as) | 二次元婆罗门按圈层等级姿态评价标签解释。 |
| 548 | 暴论 | `g_baolun` (same_as) | 暴论是对言论风格的称呼，不等同论点必然错误。 |
| 549 | 洗地 | `g_xidi` (same_as) | 洗地的强辩贬义与清洁本义分开。 |
| 550 | 小黑屋 / 十年大礼包 | `g_xiaoheiwu_shinian` (same_as) | 小黑屋禁言和十年大礼包长封禁分别解释。 |
| 551 | 东北雨姐 / 带派不老铁 | `g_dongbeiyujie` (same_as) | 已补带派的有气派/够劲义；商业行为仍属来源主张。 |
| 552 | 哪李贵了 / 花西币 | `g_naliguile_huaxibi` (same_as)；`lihuaxian` (related_to) | 同音改字和 79 元戏谑计量单位清楚，并与旧 lihuaxian 关联。 |
| 553 | 雷军 / Are you OK | `areyouok` (covered_by)；`g_leijun` (same_as) | 已补雷军 ordinary 专名；Are you OK 二创沿旧实体。 |
| 554 | 高端的商战往往采用最朴素的方式 | `g_gaoduanshangzhan` (same_as) | 高端商战句式的宏大预期/普通手段反差明确。 |
| 555 | 胖猫事件（“我想吃麦当劳”） | `g_pangmao_event` (same_as) | 胖猫事件按公共事件名及引句记录，未把事件事实当固定梗。 |
| 556 | 香港美诚月饼 | `g_meicheng_yuebing` (same_as) | 美诚月饼为品牌专名；正常商品提及不自动判梗。 |
| 557 | 天命人 / 既见未来，为何不拜 | `jijianweilai` (covered_by)；`tianming` (covered_by) | 天命人与既见未来两项均由旧实体覆盖。 |
| 558 | 我想离开浪浪山 | `langlangshan` (covered_by) | 浪浪山归既有 langlangshan，保留继承的时序主张状态。 |
| 559 | 我命由我不由天 | `mingyouwo` (covered_by) | 我命由我不由天归旧 mingyouwo。 |
| 560 | 卡皮巴拉（水豚） | `g_kapibala` (same_as) | 水豚动物本义与淡定形象二创分开，kind mixed。 |
| 561 | 熊猫花花（果赖） | `g_panda_huahua` (same_as) | 已明确果赖转写过来，和花昵称与声音模仿分开。 |
| 562 | Chiikawa（吉伊卡哇 / 乌萨奇） | `g_chiikawa_characters` (same_as) | Chiikawa 作品、角色和乌萨奇口癖并非同义，mixed 合理。 |
| 563 | Loopy（露比 / 女明星） | `g_loopy` (same_as) | 已改 mixed，普通角色名与表情二创分别判断。 |
| 564 | 玲娜贝儿（川沙妲己） | `g_linabel` (same_as) | 已改 mixed，普通角色名与川沙妲己昵称分别理解。 |
| 565 | 潦草小狗 / 线条小狗 | `g_liaocao_xiantiao_dog` (same_as) | 潦草外观与线条小狗漫画形象分开。 |
| 566 | 谷子 / 吃谷 / 痛包 | `g_guzi_chigu_tongbao` (same_as) | 谷子商品、吃谷行为、痛包展示工具三义明确。 |
| 567 | 吧唧 | `g_baji` (same_as) | 吧唧的徽章音译义与拟声义分开。 |
| 568 | 剧本杀 / 菠萝头 / 水龙头 | `g_jubensha_roles` (same_as) | 已补菠萝头不易哭、水龙头容易哭的方向，活动名另存。 |
| 569 | 悍跳 / 金水 / 查杀 | `g_langrensha_terms` (same_as) | 已明确身份声称、好人结果、狼人结果，声称不等于真实阵营。 |
| 570 | 321 上链接 / 所有女生 | `shanglianjie` (covered_by)；`suoyounvsheng_c` (covered_by) | 上链接与所有女生两项均有旧实体映射。 |
| 571 | 尾款人 / 满 300 减 50 | `g_weikuanren` (same_as) | 尾款人自称与满减优惠规则不互为别名。 |
| 572 | 死亡微笑（🙂） | `g_siwangweixiao` (same_as) | 死亡微笑保留反讽与真诚友善的语境差异。 |
| 573 | 哈哈哈的含金量 | `g_hahaha_hanjinliang` (same_as) | 哈重复次数的语气解读是调侃模式，没有固定情绪映射。 |
| 574 | 已读不回 / 轮回 | `g_yidubuhui_lunhui` (same_as) | 已读不回为消息状态，轮回为部分社群借义，普通义独立。 |
| 575 | 朋友圈三天可见 | `g_pengyouquan_santian` (same_as) | 三天可见按隐私设置 ordinary；不能由设置推出人格。 |
| 576 | 吃席 / 坐小孩那桌 | `g_chixi_xiaohai` (same_as) | 吃席的宴席本义/危险玩笑义与小孩桌幼稚调侃分开。 |
| 577 | 夺笋啊 | `duosun` (covered_by) | 夺笋归旧 duosun。 |
| 578 | 社牛 / 社恐 | `shekongsheniu` (covered_by) | 社恐/社牛作为社交自我标签沿旧实体，不据此诊断。 |
| 579 | 三观跟着五官跑 / 颜值即正义 | `yanzhizhengyi` (covered_by)；`g_sanguan_wuguan` (same_as) | 已补三观跟着五官跑，与颜值即正义分别映射。 |
| 580 | BE 美学 / 意难平 | `yinanping` (covered_by)；`g_be_meixue` (same_as) | 已补 BE 美学，未由意难平一词覆盖全部悲剧美学。 |
| 581 | 强扭的瓜不甜，但解渴 | `g_qiangniugua_jieke` (same_as) | 强扭瓜加解渴的俗语反转结构明确。 |
| 582 | 小孩子才做选择，成年人全都要 | `quandouyao` (covered_by) | 已归旧 quandouyao，删除重复实体，作品/角色归源风险已标。 |
| 583 | 只要我不尴尬，尴尬的就是别人 | `g_buganga` (same_as) | 不尴尬句式通过转移尴尬对象自嘲，定义准确。 |
| 584 | 遇事不决，量子力学 | `liangzilixue` (covered_by) | 遇事不决量子力学归旧实体，普通物理术语不判梗。 |
| 585 | 优雅，永不过时 | `g_youya_buguoshi` (same_as) | 优雅永不过时可赞赏或反差调侃，具体出处仍保留 claim。 |
| 586 | 反向带货 | `g_fanxiangdaihuo` (same_as) | 反向带货指宣传与预期效果反转。 |
| 587 | 流量密码 | `g_liuliangmima` (same_as) | 流量密码是对吸引关注套路的隐喻，不保证播放量。 |
| 588 | 吃相难看 | `g_chixiangnankan` (same_as) | 吃相难看区分逐利评价与进食本义。 |
| 589 | 一眼剧本 | `g_yiyanjuben` (same_as) | 一眼剧本是怀疑摆拍的判断，不当作事实核验结果。 |
| 590 | 破圈 / 出圈 | `g_poquan_chuquan` (same_as) | 破圈/出圈描述受众范围扩大。 |
| 591 | 梗小鬼 / 玩梗小鬼 | `g_gengxiaogui` (same_as) | 梗小鬼是对不合语境反复套梗者的贬称。 |
| 592 | 强迫症福音 / 逼死强迫症 | `g_qiangpozheng_fuyin` (same_as) | 强迫症福音/逼死强迫症是夸张画面反应，不是医学诊断。 |
| 593 | 神回复 / 评论区人才 | `g_shenhuifu` (same_as) | 神回复与评论区人才均是评论质量的赞赏。 |
| 594 | 一整个爱住 / 一整个大动作 | `yizhengge` (covered_by) | 原文 2021 与旧 2022 的流行年份差异已明确记录。 |
| 595 | 私生饭 | `g_sishengfan` (same_as) | 私生饭按越界追随行为标签记录，具体事实依据行为判断。 |
| 596 | 割席 | `g_gexi` (same_as) | 割席兼有典故讨论和划清关系的借义。 |
| 597 | 冰墩墩 / 一墩难求 | `bingdundun` (covered_by)；`yidunNanqiu` (covered_by) | 两个旧冰墩墩相关 ID 保留；商品实体与抢购梗不同。 |
| 598 | 树懒闪电 | `g_shulan_shandian` (same_as) | 已改 mixed，角色本身与慢反应二创分别理解。 |
| 599 | 纯狱风 / 战损妆 | `g_chunyufeng_zhansun` (same_as) | 纯狱风与战损妆两种造型含义分别解释。 |
| 600 | 好家伙（直呼内行） | `haojiahuo` (covered_by)；`g_zhihu_neihang` (same_as) | 已补直呼内行，与好家伙分别映射，赞赏或反讽依语境。 |

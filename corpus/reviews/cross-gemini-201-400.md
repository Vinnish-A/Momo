# Gemini 201–400 独立交叉复核

复核者：`schema_review`；修订作者：`source_import`。范围是来源编号 **201–400 的全部 200 条**，按原文编号读取，未按 JSONL 物理行号截取（原资料还有四条非数字补充项）。

逐条对照原始 Markdown 的名称、出处主张、用法主张，检查每条映射目标的名称、完整定义、分类和既有运行时载荷。200 条来源字段与 `source_line` 定位全部对应；来源中的年份、人物归属与流行程度仍保留为主张，不因编辑复核变成外部词源证实。

## 发现与修复闭环

发现并闭环修订 27 个来源编号：21 处并列概念残余得到独立实体，3 处重复新身份归并到旧 ID，1 处补齐既有台词映射，2 处增加广义模式与旧身份的明确关联。修改后逐项重读定义和映射，并检查所删除的重复实体确已移除。

主要边界：海克斯科技不自动等于食品不安全；好为人师和俯卧撑保留普通词义；舔狗标签与具体定型句区分；好似的相似义与幸灾乐祸谐音义区分；源资料无法支持的说话者与网络词源没有补造为事实。

`same_as` 用于本次新增实体所明确记录的来源子概念，`covered_by` 指旧实体覆盖的具体部分，`related_to` 只表示关联。并列词形不会因为处于同一表格行而成为彼此别名。

修复复核结果：本范围当前无未处理的结构、身份归并或概念遗漏阻塞。

## 逐项覆盖表

下表每行均完成语义人工复读；“一致”表示映射和定义与该行可支持的概念范围一致，未单凭格式校验判定。

| 编号 | 来源标题 | 当前目标实体与关系 | 结果 |
| --- | --- | --- | --- |
| 201 | 科技与狠活 / 海克斯科技 | `kejiyuhenhuo` (covered_by)；`g_haikesikeji` (same_as) | 修复后通过：补海克斯科技，区分游戏设定、食品比喻与安全事实。 |
| 202 | 奥利给 | `aoligeiBare` (covered_by) | 一致；原来源主张保持待核验。 |
| 203 | 我是云南的 / 窝嫩叠 | `yunnan` (covered_by)；`g_wonendie` (same_as) | 修复后通过：补窝嫩叠，和我是云南的独立记录。 |
| 204 | 歪比巴卜 | `waibibabu` (covered_by) | 一致；原来源主张保持待核验。 |
| 205 | 栓 Q / 我真的会谢 | `shuanq` (covered_by)；`zhendehuixie` (covered_by) | 一致；原来源主张保持待核验。 |
| 206 | 芭比 Q 了 | `babiq` (covered_by) | 一致；原来源主张保持待核验。 |
| 207 | 退退退 | `tuituitui` (covered_by) | 一致；原来源主张保持待核验。 |
| 208 | 勇敢牛牛，不怕困难 | `yongganniuniu` (covered_by) | 一致；原来源主张保持待核验。 |
| 209 | 潘嘎之交 / 嘎子偷狗 | `g_pangazhijiao` (same_as) | 一致；原来源主张保持待核验。 |
| 210 | 耗子尾汁 / 不讲武德 | `budwude` (covered_by) | 一致；原来源主张保持待核验。 |
| 211 | 恐龙抗狼 | `konglongKanglang` (covered_by) | 一致；原来源主张保持待核验。 |
| 212 | 科目三 | `kemusan` (covered_by) | 一致；原来源主张保持待核验。 |
| 213 | 挖呀挖呀挖 | `wayawa` (covered_by) | 一致；原来源主张保持待核验。 |
| 214 | 完颜慧德 / 拱出去 / 敌蜜 | `g_wanyanhuide_forms` (same_as) | 一致；原来源主张保持待核验。 |
| 215 | 耶斯莫拉 / 集美 / 迷猴桃 | `guolaoshi` (covered_by)；`jimei` (covered_by)；`jimei_c` (covered_by)；`g_mihoutao_guoyu` (same_as) | 修复后通过：补迷猴桃，不由郭言郭语/集美替代。 |
| 216 | 您配吗 / 行为艺术 | `g_ninpeima` (same_as) | 一致；原来源主张保持待核验。 |
| 217 | 一给我哩 giao giao | `giao` (covered_by) | 一致；原来源主张保持待核验。 |
| 218 | 沈阳大街 / 虎哥刀哥 | `juezhanshenyang` (covered_by)；`g_huge_daoge_material` (same_as) | 修复后通过：补虎哥刀哥素材家族，与单条决战沈阳台词区分。 |
| 219 | 老八秘制小汉堡 | `laoba` (covered_by) | 一致；原来源主张保持待核验。 |
| 220 | 青海摇 / 社会摇 | `qinghaiyao` (covered_by)；`shehuiyao` (covered_by) | 一致；原来源主张保持待核验。 |
| 221 | 精神小伙 / 豆豆鞋 | `jingshenxiaohuo` (covered_by)；`g_doudouxie` (same_as) | 修复后通过：补豆豆鞋的物品义与亚文化符号义。 |
| 222 | 孤勇者（小学生暗号） | `guyongzhe` (covered_by) | 一致；原来源主张保持待核验。 |
| 223 | 尊嘟假嘟 | `zundujiadu` (covered_by) | 一致；原来源主张保持待核验。 |
| 224 | 泰裤辣 | `taikula` (covered_by) | 一致；原来源主张保持待核验。 |
| 225 | 显眼包 | `xianyanbao` (covered_by) | 一致；原来源主张保持待核验。 |
| 226 | 遥遥领先 | `yaoyaolingxian` (covered_by) | 一致；原来源主张保持待核验。 |
| 227 | 泼天的富贵 | `potianFugui` (covered_by) | 一致；原来源主张保持待核验。 |
| 228 | 命运的齿轮开始转动 | `mingyunchilun` (covered_by) | 一致；原来源主张保持待核验。 |
| 229 | 多巴胺穿搭 / 美拉德穿搭 | `duobaan` (covered_by)；`g_meilade_outfit` (same_as) | 修复后通过：补美拉德穿搭，和多巴胺配色区分。 |
| 230 | 脆皮大学生 | `cuipi` (covered_by) | 一致；原来源主张保持待核验。 |
| 231 | 特种兵旅游 | `tezhongbing` (covered_by) | 一致；原来源主张保持待核验。 |
| 232 | 搭子（饭搭子/旅游搭子） | `dazi` (covered_by) | 一致；原来源主张保持待核验。 |
| 233 | 公主请上车 | `gongzhu` (covered_by) | 一致；原来源主张保持待核验。 |
| 234 | 想你的风还是吹到了 XX | `g_xiangnidefeng` (same_as) | 一致；原来源主张保持待核验。 |
| 235 | 人生是旷野，不是轨道 | `g_rensheng_kuangye` (same_as) | 一致；原来源主张保持待核验。 |
| 236 | 松弛感 | `songchigan` (covered_by) | 一致；原来源主张保持待核验。 |
| 237 | 情绪价值 | `qingxujiazhi` (covered_by) | 一致；原来源主张保持待核验。 |
| 238 | 爱因斯坦的脑子 | `g_einstein_naozi` (same_as) | 一致；原来源主张保持待核验。 |
| 239 | 电子榨菜 | `dianzizhacai` (covered_by) | 一致；原来源主张保持待核验。 |
| 240 | 电子布洛芬 | `g_dianzibuluofen` (same_as) | 一致；原来源主张保持待核验。 |
| 241 | 赛博算命 | `g_saibosuanming` (same_as) | 一致；原来源主张保持待核验。 |
| 242 | 先天抽象圣体 | `g_xiantian_shengti` (same_as) | 一致；原来源主张保持待核验。 |
| 243 | 淡淡的死感 / 平静的疯感 | `weisi` (covered_by)；`g_pingjing_fenggan` (same_as) | 修复后通过：补平静的疯感，保留情绪比喻性质。 |
| 244 | 偷感很重 | `tougan` (covered_by) | 一致；原来源主张保持待核验。 |
| 245 | 水灵灵地 XX | `g_shuilingling` (same_as) | 一致；原来源主张保持待核验。 |
| 246 | 已老实，求放过 | `yilaoshi` (covered_by) | 一致；原来源主张保持待核验。 |
| 247 | 拿捏 / 轻松拿捏 | `naniezhule` (covered_by) | 一致；原来源主张保持待核验。 |
| 248 | 绝绝子 / 暴风吸入 | `juejuezi` (covered_by)；`g_baofengxiru` (same_as) | 修复后通过：补暴风吸入，和绝绝子评价词区分。 |
| 249 | 真香 / 王境泽 | `wangjingze` (covered_by)；`zhenxiang` (covered_by) | 一致；原来源主张保持待核验。 |
| 250 | 窝囊旅游 / 窝囊废文学 | `g_wonanglvyou` (same_as) | 一致；原来源主张保持待核验。 |
| 251 | 听懂掌声 | `tingdongzhangsheng` (covered_by) | 一致；原来源主张保持待核验。 |
| 252 | 我姓石 | `g_woxingshi` (same_as) | 一致；原来源主张保持待核验。 |
| 253 | 霸道总裁 / 女人你在玩火 | `bazong` (covered_by) | 一致；原来源主张保持待核验。 |
| 254 | 黑桃 A（嘿嘿嘿） | `g_heitao_a` (same_as) | 一致；原来源主张保持待核验。 |
| 255 | 硬控 XX 秒 | `yingkong` (covered_by) | 一致；原来源主张保持待核验。 |
| 256 | 那我问你 | `g_nawowenni` (same_as) | 一致；原来源主张保持待核验。 |
| 257 | 小孩哥 / 小孩姐 | `xiaohaige` (covered_by) | 一致；原来源主张保持待核验。 |
| 258 | 包的 / 尊的假的 | `baode` (covered_by)；`g_zundejia` (same_as) | 修复后通过：补尊的假的，和包的保证语义区分。 |
| 259 | 没苦硬吃 | `g_meikuyingchi` (same_as) | 一致；原来源主张保持待核验。 |
| 260 | 红温警告 / 血压拉满 | `hongwen` (covered_by)；`g_xueyalaman` (same_as) | 修复后通过：补血压拉满，区分夸张与字面血压。 |
| 261 | 乐子人 | `liuyi` (covered_by) | 一致；原来源主张保持待核验。 |
| 262 | 赢学 / 赢麻了 | `liuyi` (covered_by)；`yingmale` (covered_by) | 一致；原来源主张保持待核验。 |
| 263 | 鉴定为 XX | `g_jiandingwei` (same_as) | 一致；原来源主张保持待核验。 |
| 264 | 差不多得了 | `g_chabuduodele` (same_as) | 一致；原来源主张保持待核验。 |
| 265 | 小作文 | `g_xiaozuowen` (same_as) | 一致；原来源主张保持待核验。 |
| 266 | 爹味 / 好为人师 | `diewei` (covered_by)；`g_haoweirenshi` (same_as) | 修复后通过：补好为人师普通成语义。 |
| 267 | 普信男 / 下头 | `genderwar` (covered_by)；`xiatou` (covered_by) | 一致；原来源主张保持待核验。 |
| 268 | 绿茶 / 茶艺大师 | `g_lvcha_chayi` (same_as) | 一致；原来源主张保持待核验。 |
| 269 | 舔狗 / 沸羊羊 | `feiyangyang_c` (covered_by)；`g_tiangou_label` (same_as) | 修复后通过：补普通舔狗标签，不用沸羊羊或长定型句替代。 |
| 270 | 恋爱脑 / 挖野菜 | `lianainao` (covered_by)；`wayecai` (covered_by) | 一致；原来源主张保持待核验。 |
| 271 | 雌竞 / 服美役 | `g_cijing_fumeiyi` (same_as) | 一致；原来源主张保持待核验。 |
| 272 | 厌蠢症 | `g_yanchunzheng` (same_as) | 一致；原来源主张保持待核验。 |
| 273 | i 人 / e 人（MBTI） | `irenEren` (covered_by)；`mbti` (covered_by) | 一致；原来源主张保持待核验。 |
| 274 | 避雷 / 拔草 / 种草 | `g_bilei_bacao_zhongcao` (same_as) | 一致；原来源主张保持待核验。 |
| 275 | 家人们谁懂啊 | `jiarenmen` (covered_by) | 一致；原来源主张保持待核验。 |
| 276 | 纯纯大冤种 | `yuanzhong` (covered_by) | 修复后通过：归并旧yuanzhong，移除重复g_dayuanzhong。 |
| 277 | 塌房 | `tafang` (covered_by) | 一致；原来源主张保持待核验。 |
| 278 | 吃瓜 / 瓜田 | `chigua` (covered_by)；`g_guatian_gossip` (same_as) | 修复后通过：补瓜田的八卦比喻与农业字面边界。 |
| 279 | 控评 / 反黑 / 做数据 | `g_fandom_operations` (same_as) | 一致；原来源主张保持待核验。 |
| 280 | 唯粉 / 毒唯 / CP 粉 | `g_fandom_factions` (same_as) | 一致；原来源主张保持待核验。 |
| 281 | 拉踩 / 捆绑营销 | `g_lacai_kunbang` (same_as) | 一致；原来源主张保持待核验。 |
| 282 | 割韭菜 / 智商税 | `jiucai` (covered_by)；`g_zhishangshui` (same_as) | 修复后通过：补智商税，避免将所有消费标签混成割韭菜。 |
| 283 | 岁月史书 | `g_suiyueshishu` (same_as) | 一致；原来源主张保持待核验。 |
| 284 | 回旋镖 / 正中眉心 | `g_huixuanbiao_meixin` (same_as) | 一致；原来源主张保持待核验。 |
| 285 | 抛开事实不谈 | `g_paokaishishi` (same_as) | 一致；原来源主张保持待核验。 |
| 286 | 啊对对对 | `aduiduidui` (covered_by)；`aduiduidui_c` (covered_by) | 一致；原来源主张保持待核验。 |
| 287 | 离大谱 / 别太荒谬 | `lidapu` (covered_by)；`g_bietaihuangmiu` (same_as) | 修复后通过：补别太荒谬独立词形。 |
| 288 | 笑不活了 / 笑死 | `xiaosi` (covered_by)；`g_xiaobuhuole` (same_as) | 修复后通过：补笑不活了独立词形与口语性质。 |
| 289 | 有一说一（U1S1） | `u1s1` (covered_by) | 一致；原来源主张保持待核验。 |
| 290 | 汗流浃背了 | `hanliujiabei` (covered_by) | 一致；原来源主张保持待核验。 |
| 291 | 麻了 / 人麻了 | `male` (covered_by) | 一致；原来源主张保持待核验。 |
| 292 | 寄了 / GG | `gg` (covered_by)；`ji` (covered_by) | 一致；原来源主张保持待核验。 |
| 293 | 润 / 润学 | `run` (covered_by) | 一致；原来源主张保持待核验。 |
| 294 | 摆烂 / 躺平 / 45 度人生 | `bailan` (covered_by)；`tangping` (covered_by)；`g_sishiwudu_life` (same_as) | 修复后通过：补45度人生，不与早年45度仰望天空混同。 |
| 295 | 内卷 / 卷王 | `neijuan` (covered_by) | 一致；原来源主张保持待核验。 |
| 296 | 摸鱼 / 带薪拉屎 | `moyu` (covered_by)；`g_daixin_lashi` (same_as) | 修复后通过：补带薪拉屎，保留自嘲性质。 |
| 297 | 牛马 / 社畜 | `niuma` (covered_by)；`shechu` (covered_by) | 一致；原来源主张保持待核验。 |
| 298 | 画大饼 / 职场 PUA | `g_huadabing_pua` (same_as) | 一致；原来源主张保持待核验。 |
| 299 | 赋能 / 抓手 / 闭环 / 对齐颗粒度 | `g_work_jargon` (same_as) | 一致；原来源主张保持待核验。 |
| 300 | 降本增效 / 向社会输送人才 | `g_jiangben_shusong` (same_as) | 一致；原来源主张保持待核验。 |
| 301 | 00 后整顿职场 | `zhengdunzhichang` (covered_by) | 一致；原来源主张保持待核验。 |
| 302 | 孔乙己文学 / 脱不下长衫 | `kongyiji` (covered_by) | 一致；原来源主张保持待核验。 |
| 303 | 轻舟已过万重山 | `g_qingzhou_wanzhongshan` (same_as) | 一致；原来源主张保持待核验。 |
| 304 | 吃苦就有吃不完的苦 | `g_chiku_chibuwan` (same_as) | 一致；原来源主张保持待核验。 |
| 305 | 精神内耗 | `g_jingshenneihao` (same_as) | 一致；原来源主张保持待核验。 |
| 306 | 确诊为 XX | `g_quezhenwei` (same_as) | 一致；原来源主张保持待核验。 |
| 307 | 发疯文学 | `fafengwenxue` (covered_by)；`fafengwenxue_c` (covered_by) | 一致；原来源主张保持待核验。 |
| 308 | 废话文学 | `feihuawenxue` (covered_by)；`feihuawenxue_c` (covered_by) | 一致；原来源主张保持待核验。 |
| 309 | 糊弄学 | `g_hunongxue` (same_as) | 一致；原来源主张保持待核验。 |
| 310 | 凡尔赛文学（凡学） | `fanersai` (covered_by) | 一致；原来源主张保持待核验。 |
| 311 | 林黛玉发疯文学 | `daiyu` (covered_by) | 一致；原来源主张保持待核验。 |
| 312 | 鲁迅说过 | `g_luxunshuoguo` (same_as)；`luxunMeishuo` (related_to) | 修复后通过：广义托名模式保留，related_to关联旧luxunMeishuo。 |
| 313 | 懂王 / 没有人比我更懂 XX | `g_dongwang` (same_as) | 一致；原来源主张保持待核验。 |
| 314 | 行走的 50 万 | `g_xingzoude_wushiwan` (same_as) | 一致；原来源主张保持待核验。 |
| 315 | 反思怪 | `g_fanshiguai` (same_as) | 一致；原来源主张保持待核验。 |
| 316 | 扣帽子 | `g_koumaozi` (same_as) | 一致；原来源主张保持待核验。 |
| 317 | 滑坡谬误 / 稻草人 | `g_logic_fallacies` (same_as) | 一致；原来源主张保持待核验。 |
| 318 | 赛博朋克 | `g_saibopengke` (same_as) | 一致；原来源主张保持待核验。 |
| 319 | 精神股东 | `g_jingshengudong` (same_as) | 一致；原来源主张保持待核验。 |
| 320 | 互联网嘴替 | `g_hulianwangzuiti` (same_as) | 一致；原来源主张保持待核验。 |
| 321 | 你好骚啊 | `g_nihaosaoa` (same_as) | 一致；原来源主张保持待核验。 |
| 322 | 你怎么穿品如的衣服 | `pinru` (covered_by) | 修复后通过：归并旧pinru，移除仅差穿/穿着的重复实体。 |
| 323 | 臣妾做不到啊 | `chenqie` (covered_by) | 一致；原来源主张保持待核验。 |
| 324 | 这福气给你要不要啊 | `zhhFuqi` (covered_by) | 修复后通过：归并旧zhhFuqi，并显式记录华妃/甄嬛来源冲突。 |
| 325 | 翠果，打烂她的嘴 | `g_cuiguo` (same_as) | 一致；原来源主张保持待核验。 |
| 326 | 宝娟，我的嗓子 | `g_baojuan_sangzi` (same_as) | 一致；原来源主张保持待核验。 |
| 327 | 粉色娇嫩，你如今几岁了 | `g_fensejiaonen` (same_as) | 一致；原来源主张保持待核验。 |
| 328 | 告诉老默，我想吃鱼了 | `kuangbiao` (covered_by) | 一致；原来源主张保持待核验。 |
| 329 | 风浪越大，鱼越贵 | `kuangbiao` (covered_by) | 一致；原来源主张保持待核验。 |
| 330 | 读孙子兵法，品启强人生 | `pinqiqiang` (covered_by) | 一致；原来源主张保持待核验。 |
| 331 | 三年又三年 / 对不起我是警察 | `wjdJingcha` (covered_by)；`wjdSannian` (covered_by) | 修复后通过：补旧wjdSannian，覆盖三年又三年。 |
| 332 | 耶稣也留不住他，我说的 | `g_yesu_liubuzhu` (same_as) | 一致；原来源主张保持待核验。 |
| 333 | 渣渣辉 / 是兄弟就来砍我 | `zhazhahui` (covered_by) | 一致；原来源主张保持待核验。 |
| 334 | 抱歉，有钱真的能为所欲为 | `g_youqian_weisuo` (same_as) | 一致；原来源主张保持待核验。 |
| 335 | 打工是不可能打工的 | `qiegewala` (covered_by) | 一致；原来源主张保持待核验。 |
| 336 | 二营长，你他娘的意大利炮呢 | `liangjian` (covered_by)；`yidaliPao` (covered_by) | 一致；原来源主张保持待核验。 |
| 337 | 帮帮场子 / 楚云飞 | `g_bangbangchangzi` (same_as) | 一致；原来源主张保持待核验。 |
| 338 | 达康书记的 GDP | `g_dakang_gdp` (same_as) | 一致；原来源主张保持待核验。 |
| 339 | 胜天半子（祁同伟） | `shengtianbanzi` (covered_by) | 一致；原来源主张保持待核验。 |
| 340 | 还有王法吗，还有法律吗 | `g_wangfa_falv` (same_as) | 一致；原来源主张保持待核验。 |
| 341 | 在座的各位都是垃圾 | `zaizuo` (covered_by) | 一致；原来源主张保持待核验。 |
| 342 | 大威天龙 | `daweitianlong` (covered_by) | 一致；原来源主张保持待核验。 |
| 343 | 你们不要再打了啦 | `buyaoda` (covered_by) | 一致；原来源主张保持待核验。 |
| 344 | 蚂蚁竞走十年了 | `g_mayijingzou` (same_as) | 一致；原来源主张保持待核验。 |
| 345 | 我不要你觉得，我要我觉得 | `mingxue` (covered_by) | 一致；原来源主张保持待核验。 |
| 346 | 这很难评，我祝他成功 | `g_hennanping` (same_as) | 一致；原来源主张保持待核验。 |
| 347 | 五旬老太守国门 | `wuxunlaotai` (covered_by) | 一致；原来源主张保持待核验。 |
| 348 | 大碗宽面 | `dawankuanmian_c` (covered_by) | 一致；原来源主张保持待核验。 |
| 349 | 淡黄的长裙，蓬松的头发 | `danhuang` (covered_by) | 一致；原来源主张保持待核验。 |
| 350 | 什么是快乐星球 | `kuailexingqiu` (covered_by) | 一致；原来源主张保持待核验。 |
| 351 | 蜜雪冰城甜蜜蜜 | `mixue` (covered_by) | 一致；原来源主张保持待核验。 |
| 352 | 挖掘机技术哪家强 | `wajueji` (covered_by) | 一致；原来源主张保持待核验。 |
| 353 | 拼多多砍一刀 / 永远差 0.01% | `kanyidao2` (covered_by) | 一致；原来源主张保持待核验。 |
| 354 | 年轻人的第一口茅台 | `g_nianqingren_diyikou` (same_as) | 一致；原来源主张保持待核验。 |
| 355 | 淡学 | `g_danxue` (same_as)；`nongrendanren` (related_to) | 修复后通过：淡学模式related_to旧nongrendanren对照。 |
| 356 | 你礼貌吗 | `nilimaoma` (covered_by) | 一致；原来源主张保持待核验。 |
| 357 | 你小子是懂 XX 的 | `g_nixiaozi_shidong` (same_as) | 一致；原来源主张保持待核验。 |
| 358 | 退钱哥（RNM 退钱！） | `g_tuiqiange` (same_as) | 一致；原来源主张保持待核验。 |
| 359 | 留给中国队的时间不多了 | `g_liugei_zhongguodui` (same_as) | 一致；原来源主张保持待核验。 |
| 360 | 雪花飘飘，北风萧萧 | `xuehuapiaopiao` (covered_by) | 一致；原来源主张保持待核验。 |
| 361 | xswl | `xswl` (covered_by) | 一致；原来源主张保持待核验。 |
| 362 | nsdd | `nsdd` (covered_by) | 一致；原来源主张保持待核验。 |
| 363 | bdjw | `bdjw` (covered_by) | 一致；原来源主张保持待核验。 |
| 364 | srds | `srds` (covered_by) | 一致；原来源主张保持待核验。 |
| 365 | dbq | `dbq` (covered_by) | 一致；原来源主张保持待核验。 |
| 366 | xdm / jms | `jms` (covered_by)；`xdm` (covered_by) | 一致；原来源主张保持待核验。 |
| 367 | tql | `tql` (covered_by) | 一致；原来源主张保持待核验。 |
| 368 | nbcs | `nbcs` (covered_by) | 一致；原来源主张保持待核验。 |
| 369 | emo | `emo` (covered_by) | 一致；原来源主张保持待核验。 |
| 370 | 网抑云 | `wangyiyun` (covered_by) | 一致；原来源主张保持待核验。 |
| 371 | 小丑竟是我自己 / 🤡 | `xiaochou` (covered_by)；`xiaochou_c` (covered_by) | 一致；原来源主张保持待核验。 |
| 372 | 哈人 | `haren` (covered_by) | 一致；原来源主张保持待核验。 |
| 373 | 抽象 | `chouxiang` (covered_by) | 一致；原来源主张保持待核验。 |
| 374 | 逆天 | `g_nitian` (same_as) | 一致；原来源主张保持待核验。 |
| 375 | 离谱他妈给离谱开门 | `lidapu` (covered_by)；`lipukaimen` (covered_by) | 一致；原来源主张保持待核验。 |
| 376 | 好似 / 开香槟咯 | `kaixiangbin` (covered_by)；`g_haosi_homophone` (same_as) | 修复后通过：补好似/好死谐音义，区分正常相似义和开香槟。 |
| 377 | 尊重祝福 / 锁死 | `g_zunzhongzhufu` (same_as) | 一致；原来源主张保持待核验。 |
| 378 | 纯路人 | `g_chunluren` (same_as) | 一致；原来源主张保持待核验。 |
| 379 | 赛博判官 / 赛博升堂 | `g_saibopanguan` (same_as) | 一致；原来源主张保持待核验。 |
| 380 | 开盒 / 出道 | `g_kaihe_chudao` (same_as) | 一致；原来源主张保持待核验。 |
| 381 | 社死 / 脚趾抠出三室一厅 | `shesi` (covered_by)；`g_jiaozhi_sanshiyiting` (same_as) | 修复后通过：补脚趾抠出三室一厅的独立夸张形象。 |
| 382 | 狗头保命（🐶） | `goutou_c` (covered_by) | 一致；原来源主张保持待核验。 |
| 383 | 手动滑稽 | `g_shoudonghuaji` (same_as) | 一致；原来源主张保持待核验。 |
| 384 | 流汗黄豆（😅） | `liuhanhuangdou` (covered_by) | 一致；原来源主张保持待核验。 |
| 385 | 战术后仰 / 战术喝水 | `g_zhanshu_fanying` (same_as) | 一致；原来源主张保持待核验。 |
| 386 | 懂的都懂（DDDD） | `dddd` (covered_by) | 一致；原来源主张保持待核验。 |
| 387 | 借一步说话 / 细说 | `g_jieyibu_xishuo` (same_as) | 一致；原来源主张保持待核验。 |
| 388 | 一生要强的中国人 | `g_yishengyaoqiang` (same_as) | 一致；原来源主张保持待核验。 |
| 389 | 毁灭吧，赶紧的，累了 | `huimie` (covered_by) | 一致；原来源主张保持待核验。 |
| 390 | 宇宙的尽头是铁岭 / 考编 | `yuzhoujintou_c` (covered_by) | 一致；原来源主张保持待核验。 |
| 391 | 蓝瘦香菇 | `lanshou` (covered_by) | 一致；原来源主张保持待核验。 |
| 392 | 洪荒之力 | `honghuang` (covered_by) | 一致；原来源主张保持待核验。 |
| 393 | 白金还是蓝黑 | `g_baijin_lanhei` (same_as) | 一致；原来源主张保持待核验。 |
| 394 | 贾君鹏，你妈妈喊你回家吃饭 | `jiajunpeng` (covered_by) | 一致；原来源主张保持待核验。 |
| 395 | 神兽（草泥马） | `g_caonima_shenshou` (same_as) | 一致；原来源主张保持待核验。 |
| 396 | 打酱油 / 俯卧撑 | `dajiangyou_I` (covered_by)；`g_fuwocheng` (same_as) | 修复后通过：补俯卧撑普通锻炼义；网络用法证据缺失单独记录。 |
| 397 | 给力 / 不给力 | `geili` (covered_by) | 一致；原来源主张保持待核验。 |
| 398 | 喜大普奔 / 人艰不拆 | `renjianBuchai` (covered_by)；`xidaPuben` (covered_by) | 一致；原来源主张保持待核验。 |
| 399 | 然并卵 | `ranbingluan` (covered_by) | 一致；原来源主张保持待核验。 |
| 400 | 元芳，你怎么看？ | `yuanfang` (covered_by) | 一致；原来源主张保持待核验。 |

## 审阅范围指纹

以下 SHA-256 的计算对象为 {imports: 按 item_id 排序的这 200 条完整记录, entities: 按 id 排序的目标实体 id/canonical/kind/definition}，采用 ensure_ascii=false、sort_keys=true、separators=(逗号,冒号) 的紧凑 JSON 序列化。其他编号的独立记录修订不会改变本指纹；共享目标实体定义改动会改变。最终编辑复读清理了映射理由的词形空格和审核备注句间空格，200 条源字段及本表身份映射再次对照一致。

`b7a5e8f9a7f0101bef299e66eeaa438ad3ef13c8043a42846df1bd762effd44a`

另在跨工具审阅中发现管理台写入不带末尾换行的问题，已交由 `legacy_audit` 修复 importer，并由 root 修复编译/校验读取 `serialization.trailing_newline`。该项与本表语义审阅独立记录。

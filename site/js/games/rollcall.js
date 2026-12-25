// 《晚自习点名》：提问箱小游戏。设定和台词见 docs/storyline/question-box-games.md 第三节。
//
// 这个文件是三样东西：
//   1. names(…)：按玩家的昵称当场做出一批很像的名字。
//   2. core(o)：整局的规则。只有数字和字，没有画面和声音，在 node 里也能跑（tools/playtest/rollcall_bots.js 就是拿它批跑）。
//   3. 接到 games.js 上的那一层：开局卡、一局接一局、把结果交回去。画面和声音全在 vr/rollcall3d.js。
//
// 每一行都是同一套动作：名单往上抽一格露出名字 → 笔停一停 → 她一个字一个字念 → 念完，等人答。
// 念到的是玩家自己，就要在时限里按「到」；念到别人时按了算错，念到自己按慢了也算错。没在念名字的时候按键按不动，不算。
// 名单上的名字总比她念得早。所以有一种坑：先把玩家的名字原样念完，停一下，再补一个字（青枣……儿）。册子上早就写着那个字。
// 错满三次输。最后一次念到玩家，勾自己先打上了，不算错。
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ 很像的名字
  // 同音字：| 隔开一个读音，逗号隔开声调，常用的在前（按常用字表和词频做出来的）
  const PY = '阿,啊|埃哀挨唉哎,矮蔼,爱碍艾隘|安氨鞍,俺,案按暗岸胺|肮,昂,盎|凹,熬敖,袄,奥澳傲懊|八巴扒叭芭疤笆,拔跋,把靶,罢坝霸耙,吧|白,百摆柏,败拜|般班颁搬斑扳,板版,半办伴扮拌瓣绊|邦帮梆,榜膀绑,棒镑傍磅蚌谤|包胞苞褒,薄雹,保宝堡饱,报抱爆暴豹鲍|杯悲碑卑,北,被备背辈贝倍狈惫钡|奔,本苯,笨|崩绷,甭,泵蹦迸|鼻,比笔彼鄙,必毕币闭避壁臂碧陛|边编鞭,扁贬,变便遍辩辨卞辫|标彪,表|憋鳖,别|宾滨斌彬濒|兵冰,秉柄饼丙炳,并病|波播拨剥玻钵菠,伯博勃脖搏舶驳膊渤,卜|补捕哺,不部布步怖簿埠|猜,才财材裁,采彩踩睬,菜蔡|参餐,残蚕惭,惨,灿掺|仓舱苍沧|糙,曹槽,草|策测侧册厕|曾层,蹭|插叉,察查茶茬,差诧岔|拆,柴|搀,缠蝉馋,产阐铲,颤|昌猖,常肠偿尝,场厂敞,唱畅倡|超抄钞,朝潮巢嘲,炒吵|车,扯,撤彻澈掣|陈沉臣尘晨辰忱,趁衬|称撑,成城程承乘呈诚惩澄,逞骋,秤|吃痴,持池迟驰弛,尺齿耻侈,赤斥翅炽|冲充,崇虫,宠|抽,仇筹愁酬畴绸稠踌,丑瞅,臭|出初,除厨橱躇雏锄,楚础储,处触畜矗搐|穿川,传船,喘,串|窗,床幢,闯,创|吹炊,垂椎锤捶|春椿,纯唇醇淳|戳,绰|词磁辞慈瓷雌茨,此,次刺赐伺|匆聪葱,从丛|粗,促醋簇|蹿,窜篡|催摧崔,翠脆粹|村,存,寸|撮磋搓,错措挫|搭瘩,达答哒,打,大|呆,逮歹傣,代带待戴袋贷怠殆|单担丹耽郸,胆,但弹蛋淡旦诞氮惮|当,挡,荡档|刀,导岛蹈捣祷,到道倒盗稻悼|得德,的|登灯蹬,等,邓瞪凳|低滴堤,敌迪笛狄涤嫡翟,底抵,地第帝弟递蒂缔|颠甸滇掂,点典碘,电殿店垫淀佃靛惦|雕刁凋碉,调掉吊钓|跌,叠迭蝶碟谍|丁钉盯叮,顶鼎,定订锭|东冬,董懂,动洞冻栋侗|都兜,抖陡,斗豆逗痘|督,读毒犊,赌堵睹,度渡杜肚妒镀|端,短,段断锻缎|堆,对队兑|吨敦墩蹲,顿盾钝遁|多哆掇,夺,躲朵垛,舵堕跺剁惰|额俄鹅娥峨蛾讹,鄂恶饿厄遏扼|而儿,尔耳饵,二贰|发,罚乏伐阀筏,法|翻番帆藩,繁凡烦樊矾钒,反返,范饭犯泛贩|方芳坊,防房妨肪,访纺仿,放|非飞菲啡,肥,匪,费废肺沸吠|分纷氛芬吩酚,焚汾,粉,份奋愤忿|风封丰峰锋疯蜂枫烽,冯逢,讽,奉凤缝|夫肤敷孵,服福佛幅伏符浮扶俘,府腐辅抚甫俯斧釜腑,复副富负父妇附付腹|嘎,噶|该,改,概盖钙溉|甘杆肝柑竿,感敢赶秆,干赣|刚钢冈纲缸杠,港岗|高糕膏皋羔,搞稿镐,告|哥歌割戈搁胳鸽咯疙,革格阁隔葛,个各铬|根跟|耕羹庚,耿梗,更|工公功宫供攻恭弓躬,拱巩汞,贡|沟勾钩,苟,构够购垢|姑孤估咕辜菇沽箍,古骨谷鼓蛊,故顾固雇|瓜刮,寡剐,挂褂|乖,拐,怪|关官观冠棺,管馆,贯惯灌罐|光,广,逛|规归硅龟圭瑰闺傀,鬼轨诡癸,贵桂跪柜|滚,棍|郭锅,国,果裹,过|哈,蛤|还孩骸,海,害亥骇氦|酣憨,含韩寒函涵邯,喊罕,汉汗旱翰憾悍撼焊捍|夯,航杭|毫豪壕嚎,好郝,号耗浩|喝呵,和合河何核荷盒禾菏,赫贺鹤褐|黑嘿|痕,很狠,恨|哼亨,横衡恒|轰烘,红洪宏鸿虹弘,哄|侯猴喉,吼,后候厚|乎呼忽,湖胡狐糊壶弧瑚葫蝴,虎唬,护户互沪|花哗,华滑猾,化话划画|怀淮槐徊,坏|欢,环桓,缓,换患唤幻焕宦痪涣|荒慌,黄皇煌凰惶簧蝗磺,晃恍谎幌|挥灰恢辉徽,回蛔,毁悔,会汇绘惠慧贿讳诲晦|婚昏荤,魂浑,混|豁,活,火伙,或获货霍祸惑|机基积击激肌饥圾稽,级及集即极急辑吉疾,己几挤,计济技记际纪继既季|家加嘉佳夹茄枷,颊,假甲贾钾,价架驾嫁稼|间监坚兼尖肩艰煎歼,检简减碱剪柬捡俭拣,建见件剑渐健舰箭键|将浆姜僵,讲奖蒋桨,降匠酱|交焦胶郊椒娇骄礁浇,角脚剿缴搅绞矫狡侥,教叫较轿窖酵|接阶街皆揭秸,结节截杰捷洁劫竭睫,解姐,界介届借戒芥诫|金今津斤筋巾襟,仅尽紧锦谨,进近禁劲晋浸|经京精惊荆睛晶兢鲸,景警井颈,境竟静径竞敬镜净靖|炯窘|究纠揪,九酒久灸,就救旧舅咎疚臼|居拘驹鞠狙,局菊橘桔,举矩咀沮,据具句剧巨距聚拒俱|捐鹃娟,卷,眷倦绢|撅,决觉绝掘爵诀嚼抉倔|军均君菌钧,郡俊峻浚竣骏|喀咖,卡|开揩,凯慨楷|刊堪勘,砍坎槛,看|康慷糠,扛,抗炕亢|考烤拷,靠|科颗柯磕棵苛,壳咳,可渴,克客刻课|肯恳垦啃|坑吭|空,孔恐,控|抠,口,扣寇|哭枯窟,苦,库酷裤|夸,垮,跨挎胯|快块筷|宽,款|框匡筐,狂,况矿旷眶|亏盔窥,魁奎葵,溃愧馈|昆坤,捆,困|括扩阔廓|拉垃,喇,腊辣蜡,啦|来莱,赖|兰蓝拦篮栏澜婪阑,览懒揽缆,烂滥|郎廊狼琅,朗,浪|捞,劳牢,老姥佬,涝烙酪|肋,乐,了|勒,雷擂,垒蕾儡磊,类累泪|棱楞,冷|哩,离黎厘璃梨犁漓狸篱,里理李礼鲤,力立利历例丽隶厉粒|联连莲怜廉帘涟镰,脸敛,练炼链恋|良粮梁凉粱,两,量亮辆谅晾|撩,疗辽聊僚寥燎,料廖撂|列烈裂猎劣|拎,林临邻磷淋霖鳞琳,凛,赁吝|陵灵零龄凌菱铃玲伶,领岭,令另|溜,流留刘硫琉榴馏,柳,六|龙隆笼聋咙窿,垄拢陇|楼娄,搂篓,漏陋|卢炉芦庐颅,鲁虏卤掳,路陆录露鹿禄麓碌赂|挛峦滦,卵,乱|抡,轮伦仑沦纶,论|罗逻螺萝锣骡,落络洛骆|驴,旅吕履屡铝缕侣,律率绿虑氯滤|略掠|麻,马码玛蚂,骂,吗嘛|埋,买,卖脉麦迈|蛮瞒馒谩,满,慢曼漫蔓|忙茫芒盲氓,莽|猫,矛茅锚,卯,贸冒貌帽茂|没梅媒煤眉枚霉酶玫,美每镁,妹媚昧寐|门,闷,们|蒙盟萌檬,猛锰,梦孟|眯咪,迷弥谜靡醚糜,米,密秘泌蜜觅|棉绵眠,免勉缅冕娩,面|喵,苗描瞄,秒渺,庙妙|灭蔑|民,敏闽悯抿皿|明名鸣铭,命|摸,模摩磨魔膜摹蘑,抹,末莫默墨漠沫陌寞|谋牟,某|母亩姆牡拇,目木幕牧慕穆募暮沐|拿,哪,那纳娜钠呐|乃氖,耐奈|南难男|挠,脑恼,闹淖|妮,尼泥倪霓,你拟,逆腻匿溺|拈,年,碾捻辗撵,念|捏,涅聂孽镍|宁凝拧柠狞|牛,纽扭钮|农浓,弄|努,怒|挪,诺糯懦|虐疟|欧殴鸥,偶藕呕|啪趴,爬琶,怕帕|拍,排牌徘,派湃|攀潘,盘磐,判叛盼畔|乓,旁庞,胖|抛,袍刨,跑,炮泡|胚呸,培陪赔裴,配佩沛|喷,盆|烹砰澎抨,朋彭蓬鹏棚膨篷硼,捧,碰|批披劈霹坯,皮疲脾啤毗琵,匹,辟僻譬|偏篇,片骗|飘漂,瓢,票|撇瞥|拼,频贫,品,聘|乒,平评凭瓶屏苹萍坪|坡泊泼,婆,颇,破迫魄|扑仆,葡蒲菩脯,普谱朴浦埔圃,铺瀑曝|期七妻欺漆栖戚凄,其奇齐旗骑棋歧祁祈,起企启岂乞,气器汽弃契砌泣迄|掐,恰洽|千签迁牵谦铅,前钱潜乾黔钳,浅遣谴,欠嵌歉堑|枪腔羌呛,强墙蔷,抢|悄敲,桥瞧乔侨,巧,鞘窍峭翘俏撬|且,切窃怯|亲侵钦,秦勤琴擒禽芹,寝,沁|清青轻倾卿氢,情晴擎氰,请顷,庆|穷琼|秋丘邱,求球囚酋|区曲趋屈驱躯,渠,取娶龋,去趣|圈,全权泉拳醛痊,犬,券劝|缺,却确雀鹊榷|群裙|然燃,染冉|壤嚷攘,让|饶,扰,绕|惹,热|人仁壬,忍,任认刃韧妊|扔,仍|茸,容荣融溶蓉熔绒戎,冗|柔揉,肉|如儒蠕孺,辱汝,入褥|软阮|蕊,瑞锐|若弱|撒,洒,萨|塞腮鳃,赛|三,伞,散|桑,嗓|搔,扫嫂|色瑟涩|沙砂纱刹莎煞,啥,厦|筛,晒|山珊衫杉删煽,闪陕,善扇擅膳缮汕赡|商伤,赏晌,上尚,裳|烧稍梢捎,勺韶芍,少,绍哨邵|奢,蛇舌,舍,设社射涉摄赦慑|身深伸申绅呻娠砷,什神,审沈婶,甚肾慎渗|生声升牲甥,绳,省,胜盛圣剩|师施失诗湿狮虱,时实十石食识拾蚀,使史始驶矢,是市事世式士示势视,匙|收,手首守,受授售寿兽瘦|书输殊叔疏舒枢蔬淑,熟赎孰,属署鼠蜀暑薯曙,数术树述束竖恕庶戍|刷,耍|衰摔,甩,帅|拴栓|双霜,爽|谁,水,睡税|吮,顺瞬舜|说,硕烁朔|司斯思私丝撕嘶,四寺肆饲嗣巳|松,耸怂,送宋讼颂诵|搜艘,擞,嗽|苏酥,俗,速素诉肃宿塑粟溯|酸,算蒜|虽,随隋绥,髓,岁碎遂隧穗祟|孙,损笋|缩梭唆,所索锁琐|他她它塌,塔,踏蹋|抬苔,太态泰汰|滩贪摊瘫坍,谈坛潭谭檀,坦毯袒,探叹碳炭|汤,堂唐糖塘膛棠,倘躺淌,趟烫|涛掏滔,桃逃陶萄淘,讨,套|腾疼藤|梯踢剔锑,提题蹄啼,体,替惕剃涕屉|天添,田甜填恬,舔|挑,条迢,跳眺|贴帖,铁|听厅烃汀,停庭廷亭,艇挺|通,同童铜桐酮彤瞳,统筒桶捅,痛|偷,头投,透|突凸秃,图途徒涂屠,土吐,兔|湍,团|推,颓,腿,退褪蜕|吞,屯|托脱拖,陀驼驮,妥椭,拓唾|挖洼蛙,娃,瓦,袜,哇|歪,外|湾弯豌,完玩顽丸烷,晚碗宛挽皖婉,万腕|汪,王亡,往网枉,望忘旺妄|微威危巍萎,维围韦唯违惟桅,委尾伟纬伪苇,为位未卫味谓魏慰胃|温瘟,文闻纹蚊,稳吻紊,问|翁嗡,瓮|窝涡挝蜗,我,握卧沃斡|屋乌污呜巫诬钨,无吴吾芜梧毋,武五午舞伍侮捂,物务误雾悟勿晤坞戊|西息希吸析稀悉惜熙,席袭媳檄,喜洗铣,系细戏隙|瞎虾,辖峡侠狭霞暇匣,下夏吓|先鲜仙纤掀,闲贤咸弦衔嫌涎舷,显险,现县线限献宪陷腺羡|相乡香襄湘箱厢镶,祥详翔,想响享,向像象项巷橡|消销萧硝宵嚣霄哮,淆,小晓,笑校效孝肖啸|些歇蝎楔,协斜胁鞋携邪谐挟,写,谢械泄卸蟹屑泻懈|心新辛薪欣芯锌昕,信衅|兴星腥惺猩,行形型刑邢,醒,性姓幸杏|兄凶匈汹,雄熊|修休羞,朽,秀袖绣嗅锈|需须虚吁墟嘘戌,徐,许,续序绪叙蓄旭絮婿恤|宣轩喧萱,旋悬玄,选,眩绚|削薛靴,学穴,雪,血|勋熏,寻询巡循旬,训迅讯逊驯汛殉|压押丫鸦,牙衙崖涯芽,雅哑,亚讶轧,呀|烟焉淹阉,言研严沿岩延盐颜炎,眼演掩衍奄,验堰燕宴艳咽厌雁焰|央鸯秧殃,阳杨洋扬羊疡佯,养氧仰痒,样漾|腰邀妖,摇遥瑶姚窑谣尧,咬,要药耀钥|椰掖噎,爷耶,也野冶,业夜叶页液腋曳|一依医衣伊揖,宜遗移疑仪夷姨彝颐,以已乙椅矣倚蚁,意义议易艺亿益异役|因音阴殷姻荫茵,银吟寅,引隐饮尹,印|应英鹰婴樱缨,营迎盈赢蝇莹荧萤,影颖,硬映|拥庸佣雍,永勇涌泳咏踊蛹,用|优忧悠幽,由游油尤犹邮铀,有友酉,又右幼诱佑釉|淤迂,于鱼余渔舆俞愚娱愉,与语雨予宇羽屿禹,育域玉预遇御欲誉愈|冤渊鸳,员原元源园圆袁缘援,远,院愿怨苑|约曰,月越岳跃阅悦粤|晕,云郧匀耘,允陨,运韵蕴酝|匝,杂砸,咋|灾栽哉,仔宰,在再载|咱,攒,赞暂|赃,脏|遭糟,凿,早藻枣澡,造燥灶躁噪皂|则责泽择|增憎,赠|扎渣喳,闸札,眨,炸诈榨乍栅|斋摘,宅,窄,寨债|粘瞻沾詹毡,展斩盏崭,战站占湛绽栈蘸|张章彰漳樟,长掌涨,障丈仗帐杖胀账瘴|招昭,找爪沼,照召赵兆罩肇|遮,折哲辙,者,这浙蔗,着|真针珍侦贞斟甄臻帧,诊枕疹,镇阵震振|争征蒸挣睁怔,整拯,政正证症郑|之知支织枝脂肢汁芝,直职值执植殖侄,只指止纸址旨芷趾,制治至质志置致智秩|中终钟忠衷盅,种肿,重众仲|州周洲舟粥,轴,肘帚,宙皱骤昼咒|朱诸珠株诛蛛,逐竹烛,主煮嘱瞩拄,住注助著筑驻柱祝铸|专砖,转,撰赚篆|装庄妆桩,状壮撞|追锥,坠缀赘|桌捉拙,卓灼浊酌啄|资滋咨姿兹孜淄,紫籽,自字渍,子|宗综踪棕,总,纵|邹,走,奏|租,族足卒,组祖阻诅|钻,纂|嘴,最罪醉|尊遵|昨琢,左佐,作做坐座';
  // 长得像的字：一组里随便换
  const SHAPE = ('阿啊呵 己已巳 末未 士土 大太犬天 日目曰 人入八 夭天 千干于 王玉主 木本术 白百自 鸟乌 今令 月用 北比 青清情晴请 小少尔 枣束 柚抽袖 林材村 橙澄 橘桔 夜液 雨两 雪雷 风凤 鱼鲁 猫描 狗拘 兔免 鹿麻 星里 晨震 晓烧 阳阴 明朋 光先 云去 冰水 火灭 山出 石右 花化 草早 叶汁 果杲 梨犁 桃挑 李季 米来 饭饮 茶荼 酒洒 糖塘 豆亘 瓜爪 田由甲 力刀 刃刀 工土 上土 下卞 中申 万方 元无 心必 手毛 口囗 子孑 女好 你您妳 我找 他她 她地 是足 不下 了子 一二 七匕 九丸 十千 东车 西酉 南楠 左在 右石 新亲 老考 冷泠 凉谅 暖缓 甜括 苦若 困因 睡唾 梦焚 醒酲 安案 静净 乐东 喜嘉 笑筅 哭器 爱受 念含 想相 忘忌 恋变 欢次 悲非 陈阵 周同 杨扬 张长 刘浏 吴昊 徐除 孙孔 赵越 宋末 江红 何河 沈沉 许计 高亮 梁粱 罗萝 郑邓 谢射 唐塘 韩朝 曹遭 彭澎 曾会 余佘 潘番 董重 袁哀 蔡祭 魏巍 薛薜 阎闫 圆园 团困 球求 洛络 桉按 楠南 柠拧 檬朦 汐夕 沐休 栀枝 萱宣 琪淇 瑶摇 昕听 晗含 玥钥 璃漓 珂河 澈撤 泽择 浩洁 宇字 轩软 睿容 博傅 辰唇 逸免 墨黑 尘尖 帆机 航船 舟丹 渡度 野墅 森林 渊洲 深探 浅线 影景 灯打 烛浊 焰陷 烟咽 雾务 霜箱 露路 虹虾 霞暇 晚免 早旱 春舂 夏复 秋愁 冬各 呆杏 萌盟 软轮 糯懦 团围 咪眯 喵描 汪江').split(' ');
  // 两个长得一模一样、只有机器分得出的，不算两个名字
  const SAME = { l: '1', i: '1', '|': '1', o: '0' };
  const TAKEN = ['寞寞', 'momo', '在吗', '小林', '阿柚', '橘子汽水', '小满', '夜航', '芝士焗饭', '27', '一颗柠檬', '北北', 'Kiki', '豆浆油条', '七月', '陈同学', '一只鹅', '南风'];

  const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const chars = (s) => (typeof Intl !== 'undefined' && Intl.Segmenter ? Array.from(new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(s), (x) => x.segment) : Array.from(s));
  const keyOf = (s) => String(s).normalize('NFKC').toLowerCase().replace(/[\s\u200b-\u200f\u2060\ufeff]/g, '').replace(/[li|o]/g, (c) => SAME[c]);
  const isHan = (c) => /\p{Script=Han}/u.test(c), isLat = (c) => /^[a-z]$/i.test(c), isNum = (c) => /^\d$/.test(c);
  let homo = null;
  function homophones(c) {
    if (!homo) { homo = new Map(); for (const g of PY.split('|')) { const tones = g.split(','); for (const t of tones) for (const x of t) homo.set(x, [chars(t).filter((y) => y !== x), chars(tones.join('')).filter((y) => !t.includes(y))]); } }
    return homo.get(c) || [[], []];
  }
  const shapes = (c) => [...new Set(SHAPE.filter((g) => g.includes(c)).join(''))].filter((x) => x !== c);
  const LAT = { a: 'eo', e: 'ac', i: 'ey', o: 'ua', u: 'ov', y: 'iv', b: 'dp', d: 'bt', p: 'qb', q: 'gp', g: 'qj', m: 'nw', n: 'mu', c: 'ek', k: 'ch', s: 'zc', z: 's', t: 'fd', f: 't', h: 'n', l: 't', r: 'n', v: 'wu', w: 'vm', x: 'k', j: 'g' };

  // 做出至多 n 个：{ name, how, sim }。sim 1–3，越大越难认
  function names(self, n, rnd) {
    const cs = chars(self), len = cs.length, out = [], used = new Set([keyOf(self), '', ...TAKEN.map(keyOf)]);
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const at = (f) => cs.map((c, i) => i).filter((i) => f(cs[i])), words = at((c) => isHan(c) || isLat(c) || isNum(c));
    const add = (arr, how, sim) => {
      const s = (Array.isArray(arr) ? arr.join('') : arr).trim(), k = keyOf(s);
      if (used.has(k) || chars(s).length > Math.max(14, len + 1) || (words.length && !chars(s).some((c) => isHan(c) || isLat(c) || isNum(c)))) return false;
      used.add(k); out.push({ name: s, how, sim }); return true;
    };
    const put = (i, x) => cs.map((c, j) => (j === i ? x : c));
    const han = at(isHan), lat = at(isLat), num = at(isNum);
    const caseLike = (c, x) => (c === c.toUpperCase() ? x.toUpperCase() : x);
    // 一种做法一个函数，做不出来就返回 false；轮着来，花样就匀
    const ways = [
      () => { if (!han.length) return false; const i = pick(han), [a] = homophones(cs[i]); return a.length > 0 && add(put(i, a[Math.floor(rnd() * Math.min(4, a.length))]), '同音', 3); },
      () => { if (!han.length) return false; const i = pick(han), a = shapes(cs[i]); return a.length > 0 && add(put(i, pick(a)), '差一个字', 3); },
      () => { if (words.length < 1) return false; const i = pick(words); return add([...cs.slice(0, i + 1), cs[i], ...cs.slice(i + 1)], '多一个字', len < 6 ? 2 : 3); },
      () => { if (len < 2) return false; const i = Math.floor(rnd() * (len - 1)); return cs[i] !== cs[i + 1] && add([...cs.slice(0, i), cs[i + 1], cs[i], ...cs.slice(i + 2)], '前后颠倒', len < 3 ? 2 : 3); },
      () => { if (!lat.length) return false; const i = pick(lat), a = LAT[cs[i].toLowerCase()]; return add(put(i, caseLike(cs[i], pick(chars(a)))), '差一个字母', 3); },
      () => { if (!num.length) return false; const i = pick(num), d = +cs[i]; return add(put(i, String(pick([(d + 1) % 10, (d + 9) % 10, d === 6 ? 9 : d === 9 ? 6 : d === 1 ? 7 : (d + 1) % 10]))), '差一个数字', 3); },
      () => { if (len < 3) return false; const i = pick(words.length ? words : [0]); return add(cs.filter((c, j) => j !== i), '少一个字', len < 5 ? 2 : 3); },
      () => { if (!han.length) return false; const i = pick(han), b = homophones(cs[i])[1]; return b.length > 0 && add(put(i, b[Math.floor(rnd() * Math.min(5, b.length))]), '同音', 2); },
      () => len > 1 && len < 6 && add(cs.slice().reverse(), '前后颠倒', 1),
      () => len < 5 && han.length > 0 && add([pick(['小', '阿', '老']), ...cs], '多一个字', 1),
      () => len < 6 && han.length === len && add([...cs, pick(['儿', '呀', '子'])], '多一个字', 1),
      () => { const i = Math.floor(rnd() * len), c = cs[i]; if (isHan(c) || isLat(c) || isNum(c)) return false; return (!/[_\-.·,'`]/.test(c) && add([...cs.slice(0, i + 1), c, ...cs.slice(i + 1)], '多一个符号', 2)) || add(cs.filter((x, j) => j !== i), '少一个符号', 2); },
    ];
    for (let miss = 0, k = Math.floor(rnd() * 4); out.length < n && miss < 160; k++) { if (ways[k % ways.length]()) miss = 0; else miss++; }
    // 名字太短、花样用完了：在做出来的上面再改一笔
    for (let t = 0; out.length < n && t < 200; t++) {
      const b = out.length ? chars(pick(out).name) : cs, i = Math.floor(rnd() * b.length), c = b[i], h = isHan(c) ? homophones(c).flat() : [];
      if (isLat(c) && rnd() < 0.7) add([...b.slice(0, i), caseLike(c, pick([...'abdeghkmnpqrstuvwxyz'])), ...b.slice(i + 1)], '差一个字母', 2); else if (h.length && rnd() < 0.7) add([...b.slice(0, i), pick(h.slice(0, 8)), ...b.slice(i + 1)], '同音', 2); else if (b.length < 5) add([...b.slice(0, i + 1), c, ...b.slice(i + 1)], '多一个字', 1);
    }
    return out;
  }
  // 玩家的名字后面再长出一个字：她先把玩家的名字念完，才补最后这一下
  function tails(self, rnd) {
    const cs = chars(self), end = cs[cs.length - 1], used = new Set([keyOf(self), ...TAKEN.map(keyOf)]);
    const more = cs.some(isHan) ? shuffle(['儿', '子', '呀', '啊'], rnd) : isNum(end) ? shuffle([end, String((+end + 1) % 10), '0'], rnd) : shuffle([end, 's', '1', 'a'], rnd);
    return more.filter((x) => { const k = keyOf(self + x); return !used.has(k) && used.add(k); }).map((x) => ({ name: self + x, how: '多一个字', sim: 3, tail: x }));
  }
  // 假名字跟玩家的名字差在哪几个字上，按错以后照着这个标红。少了字就标缺口两边
  function odd(name, self) {
    const a = chars(name), b = chars(self), n = a.length, m = b.length, D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = a[i] === b[j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
    const out = new Set(); let i = 0, j = 0;
    while (i < n || j < m) { if (i < n && j < m && a[i] === b[j]) { i++; j++; } else if (i < n && (j >= m || D[i + 1][j] >= D[i][j + 1])) out.add(i++); else { if (n < m) { out.add(Math.max(0, i - 1)); if (i < n) out.add(i); } j++; } }
    return [...out].sort((x, y) => x - y);
  }
  // 念的时候一口气出来几个字：汉字一个一个，字母数字两三个一截，最多五口
  function units(s) {
    let u = []; for (const c of chars(s)) { const p = u[u.length - 1]; const k = isHan(c) ? 'h' : isLat(c) ? 'l' : isNum(c) ? 'n' : 's'; if (p && ((k === p.k && k !== 'h' && p.s.length < (k === 'l' ? 3 : 2)) || k === 's')) p.s += c; else u.push({ k, s: c }); }
    u = u.map((x) => x.s); while (u.length > 5) { let j = 0, m = 99; for (let i = 0; i + 1 < u.length; i++) { const w = u[i].length + u[i + 1].length; if (w < m) { m = w; j = i; } } u.splice(j, 2, u[j] + u[j + 1]); }
    return u;
  }

  // ------------------------------------------------------------------ 规则
  // win 念完以后多久算慢；unit 一口气多长；move 抽一格多久；hold 露出来到开口念；tail 念完别人停多久；bait 念完玩家的名字，隔多久补那个字。
  // 每轮一个，轮里还会再快。bait 一定比 win 短：等得住的人，等到那个字出来还来得及
  const TUNE = {
    first: { win: [1.25, 0.86, 0.72], unit: [0.15, 0.12, 0.10], move: [0.34, 0.28, 0.22], hold: [[0.26, 0.42], [0.20, 0.46], [0.16, 0.40]], tail: [0.95, 0.78, 0.62], bait: [0.38, 0.35, 0.31], pace: [1, 0.94, 0.86], sim: [2, 3, 3] },
    again: { win: [1.75, 1.40, 1.18], unit: [0.17, 0.145, 0.125], move: [0.36, 0.32, 0.27], hold: [[0.28, 0.42], [0.24, 0.42], [0.20, 0.36]], tail: [1.0, 0.88, 0.76], bait: [0.36, 0.32, 0.28], pace: [1, 0.97, 0.94], sim: [2, 2, 3] },
  };
  const REG = { 芝士焗饭: 0.42, 小满: 0.58, 夜航: 0.92, 27: 0.74 };      // 各人答得快慢
  const MAXERR = 3, NEAR = 0.2;             // 开口前这么一点点时间里按的，等她一开口就算数

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // 三页名单，每一局现排。kind：me 玩家 | like 很像的 | reg 常驻 | dead 没人应声，只会自己多一个勾 | host 「在吗」，不念
  // trick：half 念到最后一个字卡一下 | bait 玩家的名字念完了又补一个字 | hold 露出来了迟迟不念 | stare 先抬头看着玩家 | quick 一露出来就念
  function pages(name, folk, K, rnd) {
    const me = keyOf(name), free = (n) => keyOf(n) !== me, any = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const longer = tails(name, rnd), all = names(name, 24, rnd).filter((x) => !longer.some((y) => keyOf(y.name) === keyOf(x.name)));
    const easy = all.filter((x) => x.sim <= 2), hard = all.filter((x) => x.sim === 3), pool = { 2: easy.length ? easy : all.slice(), 3: hard.length ? hard : all.slice() };
    const like = (sim, trick) => { const p = pool[sim].length ? pool[sim] : pool[5 - sim].length ? pool[5 - sim] : (pool[sim] = all.slice()); return Object.assign({ kind: 'like', trick }, p.shift()); };
    const bait = () => { const x = longer.shift(); return x ? Object.assign({ kind: 'like', trick: 'bait' }, x) : like(3, 'half'); };
    const mine = (trick) => ({ kind: 'me', name, trick }), s = K.sim;
    // 按样子排一串，排到合规矩为止
    const lay = (bag, ok) => { let a; do a = shuffle(bag.slice(), rnd); while (!ok(a.join(''))); return a; };
    const regs = shuffle(Object.keys(REG).filter(free), rnd).map((n) => ({ kind: folk[n] === 'gone' ? 'dead' : 'reg', name: n }));
    const lead = regs.splice(Math.max(0, regs.findIndex((x) => x.kind === 'reg')), 1);        // 头一个一定有人应声，玩家看得出该怎么答
    // 第一页：先听见别人怎么答，头一次轮到玩家在假名字前面
    const mt1 = shuffle(['hold', null, null], rnd), lt1 = shuffle(['half', null, null], rnd);
    const one = lay([...'mmmlll', ...regs.map(() => 'r')], (x) => /^r?m/.test(x) && !/mm|lll|rrr/.test(x)).map((k) => (k === 'm' ? mine(mt1.pop()) : k === 'l' ? like(s[0], lt1.pop()) : regs.shift()));
    // 第二页：三个没人应的，「在吗」那一行。跳过「在吗」以后多半紧跟着就念玩家
    const dead = shuffle(['小林', '阿柚', '橘子汽水'].filter(free), rnd).map((n) => ({ kind: 'dead', name: n }));
    const mt2 = shuffle(['hold', 'quick', null, null], rnd), lt2 = shuffle(['hold', 'half', 'bait', 'stare', null, null, null], rnd), host = free('在吗') ? ['h'] : [];
    const two = lay([...'mmmmlllllll', ...dead.map(() => 'd'), ...host], (x) => /^l/.test(x) && !/mm|lll|d.?d|dh|hd|h$/.test(x) && x.indexOf('d') < 4 && (!host.length || x.indexOf('h') > 3))
      .map((k, i, a) => (k === 'm' ? (a[i - 1] === 'h' ? mine('quick') : mine(mt2.pop())) : k === 'l' ? ((t) => (t === 'bait' ? bait() : like(s[1], t)))(lt2.pop()) : k === 'd' ? dead.shift() : { kind: 'host', name: '在吗' }));
    // 第三页几乎全是他：自己五次，像他的十二次
    const lt3 = shuffle(['bait', 'bait', 'half', 'hold', 'stare', 'hold', 'stare', null, null, null, null, null], rnd), mt3 = shuffle(['hold', 'quick', 'half', null, null], rnd);
    const three = lay([...'mmmmmllllllllllll'], (x) => !/mm|llll|^m|m$/.test(x)).map((k) => (k === 'm' ? mine(mt3.pop()) : ((t) => (t === 'bait' ? bait() : like(s[2], t)))(lt3.pop())));
    const out = [[...lead, ...one], two, three].map((p, r) => p.map((x, i) => Object.assign(x, { r, i, units: x.tail ? [...units(name), x.tail] : units(x.name), tick: null, cross: false })));
    // 行和行之间的两下：灯灭一下再亮；她的眼睛往玩家身后去了。每局落在不同的地方
    const [p, q] = shuffle([1, 2], rnd), put = (r, what) => { const ok = out[r].filter((x, i, a) => i > 2 && i < a.length - 2 && x.kind !== 'host' && x.kind !== 'dead' && a[i - 1].kind !== 'dead'); ok[any(0, ok.length - 1)].after = what; };
    put(p, 'dark'); put(q, 'behind');
    const how = shuffle(['watch', 'stare', 'dark'], rnd); let g = 0; for (const page of out) for (const x of page) if (x.kind === 'dead') x.how = how[g++ % 3];      // 那个勾自己长出来的三种演法
    return out;
  }

  // on(type, data)：发生了什么，画面和声音照着演
  function core(o) {
    const seed = o.seed != null ? o.seed : (Math.random() * 1e9) | 0, rnd = rng(seed);
    const K = Object.assign({}, o.again ? TUNE.again : TUNE.first, o.tune || {});
    const on = o.on || (() => {}), name = String(o.name || '').trim() || '你';
    const R = { K, seed, name, t: 0, st: 'open', round: 0, row: null, err: 0, presses: 0, result: null, pages: pages(name, o.folk || {}, K, rnd), shownAt: 0, calledAt: 0, until: 0, answered: false };
    const ghosts = [];                         // 等着自己冒出来的勾
    let bad = null, pre = false, soon = false;
    const between = (a) => a[0] + rnd() * (a[1] - a[0]);
    const go = (st) => { R.st = st; };

    function* scold(kind) {
      const n = ++R.err, row = R.row; go('scold'); row.cross = true;
      on('err', { kind, n, row, said: R.said, odd: kind === 'wrong' && row.kind === 'like' ? odd(row.name, name) : [] });
      if (n >= MAXERR) { yield 0.9; R.result = { win: false, why: kind, round: R.round, err: n, secs: R.t }; on('lose', R.result); return; }
      yield n === 1 ? 2.1 : 2.25;
    }
    // 自己冒出来的勾：手里的事都停下，只看它写
    function* ghost(row) {
      go('ghost'); on('still', row); yield 0.55;
      row.tick = 'self'; on('tick', { row, by: 'self', how: row.how }); yield 1.35;
    }
    function* call(row, k) {
      R.row = row; R.said = 0; pre = soon = R.answered = false; bad = null; const r = row.r, p = 1 + (K.pace[r] - 1) * k;
      go('move'); on('row', row); yield K.move[r] * (row.trick === 'quick' ? 0.7 : p);
      R.shownAt = R.t; go('hold');
      if (row.kind === 'host') { on('host', row); yield 2.7; on('skip', row); yield 0.42; return; }
      if (row.trick === 'stare') on('stare', row);
      yield (row.trick === 'hold' ? 0.75 + rnd() * 0.8 : row.trick === 'stare' ? 0.7 : row.trick === 'quick' ? 0.1 : between(K.hold[r])) * p;
      go('read'); if (soon) { if (row.kind === 'me') { pre = true; on('hear', row); } else bad = 'wrong'; }
      for (let i = 0; i < row.units.length; i++) {
        const lastOne = i > 0 && i === row.units.length - 1;
        if (lastOne && row.trick === 'bait') { on('stuck', row); yield K.bait[r] * (0.9 + rnd() * 0.2); if (bad) break; }
        if (lastOne && row.trick === 'half') { on('stuck', row); yield 0.3 + rnd() * 0.2; if (bad) break; }
        R.said = i + 1; on('read', { row, i }); yield K.unit[r] * p; if (bad) break;
      }
      if (bad) { yield* scold(bad); return; }
      R.calledAt = R.t; go('wait'); on('called', row);
      if (row.kind === 'me') {
        if (!pre) yield K.win[r] * p;
        if (!R.answered && !pre) { yield* scold('late'); return; }
        R.answered = true; row.tick = 'her'; go('mark'); on('da', { row, who: 'me', late: R.t - R.calledAt }); yield 0.13; on('tick', { row, by: 'her' }); yield 0.34 * p;
      } else if (row.kind === 'reg') {
        yield REG[row.name]; if (bad) { yield* scold(bad); return; }
        row.tick = 'her'; go('mark'); on('da', { row, who: row.name }); yield 0.2; on('tick', { row, by: 'her' }); yield 0.42;
      } else if (row.kind === 'dead') {
        yield r ? 1.3 : 1.6; if (!bad) { go('mark'); ghosts.push({ row, at: R.n + 1 }); on('blank', row); yield 0.25; }
      } else yield K.tail[r] * p * (0.85 + rnd() * 0.3);
      if (bad) yield* scold(bad);
    }
    function* play() {
      on('open', { again: !!o.again, how: Math.floor(rnd() * 3) }); yield o.again ? 0.7 : 3.3;
      for (R.round = 0; R.round < 3; R.round++) {
        const page = R.pages[R.round]; go('page'); on('page', R.round); yield R.round ? 1.5 : 1.0;
        for (let i = 0; i < page.length; i++) {
          R.n = i; yield* call(page[i], page.length > 1 ? i / (page.length - 1) : 1); if (R.result) return;
          for (const g of ghosts.filter((x) => x.at <= i)) { ghosts.splice(ghosts.indexOf(g), 1); yield* ghost(g.row); }
          if (page[i].after === 'dark') { go('ghost'); on('dark'); yield 2.1; } else if (page[i].after === 'behind') { go('ghost'); on('behind'); yield 2.1; }
        }
        for (const g of ghosts.splice(0)) yield* ghost(g.row);
      }
      // 最后一次：他还没来得及按，自己后面的勾已经打上了
      R.round = 2; const row = { kind: 'final', name, units: units(name), r: 2, i: R.pages[2].length, tick: null }; R.row = row;
      go('final'); on('row', row); yield K.move[2]; R.shownAt = R.t; yield 0.3;
      for (let i = 0; i < row.units.length; i++) { on('read', { row, i }); if (i === row.units.length - 1) { row.tick = 'self'; on('tick', { row, by: 'self', final: true }); } yield K.unit[2]; }
      yield 1.15; on('hush'); yield 0.95; on('raise'); yield 2.3; on('ask'); yield 0.55; go('ask'); on('dare'); yield 3.4;
      go('hit'); on('hit'); yield 0.02;
      R.result = { win: true, why: 'done', round: 2, err: R.err, secs: R.t }; on('win', R.result);
    }
    const it = play();
    const advance = () => { const s = it.next(); R.until = s.done ? Infinity : R.until + s.value; };

    // 按「到」。返回这一下算什么：ok | bad | hit | soon（她正要开口，等她开口再算）| null（这会儿按不动，不罚）
    R.press = function () {
      if (R.result) return null;
      R.presses++; const row = R.row;
      if (R.st === 'ask') { R.until = R.t; advance(); return 'hit'; }        // 他一按，她就在这一帧扑上来
      if (R.st === 'final') { on('dead'); return null; }
      if (R.st === 'hold' && row.kind !== 'host' && R.until - R.t <= NEAR) { if (soon) return null; soon = true; return 'soon'; }
      if (bad || pre || R.answered || !/^(read|wait)$/.test(R.st)) { if (/^(move|hold|ghost)$/.test(R.st)) on('dull', row); return null; }
      if (row.kind === 'me') { pre = true; if (R.st === 'wait') { R.until = R.t; advance(); } return 'ok'; }
      bad = 'wrong'; R.until = R.t; advance(); return 'bad';
    };
    R.tick = function (dt) { if (R.result) return; R.t += dt; for (let i = 0; !R.result && R.t >= R.until && i < 50; i++) advance(); };
    // 只给试玩页：直接从第几页开始
    R.jump = function (r) { R.pages.forEach((p, i) => { if (i < r) p.length = 0; }); if (r > 2) R.pages[2].length = 0; };
    return R;
  }

  const API = { core, names, tails, odd, chars, units, keyOf, homophones, TUNE, REG, TAKEN, MAXERR };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

  // ------------------------------------------------------------------ 接到小游戏框架上
  const WW = root.WW, G = WW.games;
  G.rollcall = API;
  // 这一局谁出了事：第三幕芝士没救下来（story.js、dm.taken 都会记 cheeseTakenAt），第四幕退网、送命、走掉的在 exitedActors 和 residents 里。
  // cheeseAlive 平时就是 false，要等第三幕演过了才作数
  function folkNow() {
    const st = G.st(), now = WW.story?.current || {}, res = now.scene?.residents || {}, f = {};
    for (const n of Object.keys(REG)) if ((st.exitedActors || []).includes(n) || (now.exited || []).includes(n) || res[n] === 'dead') f[n] = 'gone';
    if (st.cheeseAlive !== true && (st.said?.cheeseTakenAt || now.saved === false && /^(IV|V)$/.test(now.act || ''))) f['芝士焗饭'] = 'gone';
    return f;
  }
  G._def('rollcall', async function (g) {
    const o = g.opts;
    // 搭桌子要几秒，不让人对着空屏等：开局卡先出来，桌子在后面搭。点得比搭得快，就黑着，台灯接触不良似的闪两下，搭好了直接开始
    G.css('wwg-css-rcwait', '.rc-wait{position:fixed;inset:0;z-index:95;background:#030407}.rc-wait:empty::after{content:"";position:absolute;inset:0;background:radial-gradient(38% 34% at 50% 62%,rgba(255,206,150,.2),transparent);animation:rcwait 2.7s linear infinite}@keyframes rcwait{0%,31%,35%,38%,70%,73%,100%{opacity:.05}33%{opacity:.7}36%,37%{opacity:1}71%,72%{opacity:.5}}');
    const mod = await import(G.asset('js/games/vr/rollcall3d.js') + '?v=5'), wait = G._el('div', { class: 'wwg-vr rc-wait' }), tapped = {}, loading = mod.open(g, API, new Promise((r) => { tapped.go = r; })).catch((e) => { if (g.alive) console.error('[rollcall]', e); return null; });
    document.body.append(wait); g.onEnd(() => wait.remove());
    const card = g.intro({ title: '晚自习点名', host: wait }); card.then(tapped.go, () => null);      // 点下去就先有声音：灯管、拉椅子、翻册子
    loading.then((s) => { if (s && wait.firstChild) { g.panel.body.append(wait.firstChild); wait.remove(); } });
    await Promise.race([card, loading.then((s) => (s ? card : null))]);
    const show = await loading; if (show) requestAnimationFrame(() => requestAnimationFrame(() => wait.remove())); else wait.remove();
    if (!show) return { result: 'quit', reason: 'load', detail: Object.assign(g.detail, { error: 'load' }) };
    g.fsOn({ browser: false });
    let again = !!o.assist, last = null, runs = 0, presses = 0;
    const folk = o.folk || folkNow();
    for (;;) {
      runs++; last = await show.play({ again, folk, seed: o.seed, name: o.name || G.myName(), bot: o.bot, botSeed: o.botSeed, jump: o.jump }); presses += last.presses;
      if (last.win) break;
      again = true;
      // 输了就地再来：再按一下就是下一局。不按，这一局就算输
      if (o.once || !(await show.retry())) break;
    }
    const result = last.win ? 'win' : presses ? 'lose' : 'quit', why = result === 'quit' ? 'ignored' : last.why;
    Object.assign(g.detail, { round: last.round + 1, runs, err: last.err, secs: Math.round(last.secs) });
    g._endShown = true;
    show.close(); g.closePanel();
    g.declare(result, why);
    return { result, reason: why, detail: g.detail };
  });
})(typeof window !== 'undefined' ? window : globalThis);

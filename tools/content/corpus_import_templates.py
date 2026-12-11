#!/usr/bin/env python3
"""Build the reviewed D01–D60 template/pattern catalog with the stdlib only.

The input table remains an attributed source claim.  This importer creates
candidate knowledge, never game rules or verified historical assertions.
"""
from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'corpus/sources/copypasta-60.md'
TEMPLATES: list[dict] = []
PATTERNS: list[dict] = []
ITEM_NOTES: dict[str, str] = {}


def review(notes: str = '') -> dict:
    return {
        'status': 'reviewed',
        'reviewer': 'schema_review',
        'notes': '已复核结构、例句、语境边界和旧 ID 关联；出处、年代与传播程度保留为来源主张，未作外部核验。' + notes,
    }


def slot(name: str) -> dict:
    return {'slot': name}


def t(d: str, key: str, name: str, skeleton: list, examples: list[str], negatives: list[str],
      links: list[str] | None = None, *, bounds: dict | None = None,
      anchors: list[tuple[str, str]] | None = None, context: bool = False,
      notes: str = '') -> None:
    parts = [{'literal': x} if isinstance(x, str) else x for x in skeleton]
    names = list(dict.fromkeys(x['slot'] for x in parts if 'slot' in x))
    ranges = bounds or {}
    slots = {n: {'min_chars': ranges.get(n, (1, 40))[0], 'max_chars': ranges.get(n, (1, 40))[1]} for n in names}
    if anchors is None:
        anchors = [(x['literal'], 'weak' if context else 'strong') for x in parts if 'literal' in x]
    TEMPLATES.append({
        'id': 'tpl_' + key, 'name': name,
        'source_refs': [{'source_id': 'copypasta_60', 'item_id': d}],
        'linked_memes': links or [], 'skeleton': parts, 'slots': slots,
        'anchors': [{'text': text, 'role': role} for text, role in anchors],
        'context_required': context, 'review': review(notes),
        'examples': examples, 'negative_examples': negatives,
    })


def p(d: str, key: str, name: str, features: list[str], examples: list[str], negatives: list[str],
      links: list[str] | None = None, *, notes: str = '') -> None:
    PATTERNS.append({
        'id': 'pat_' + key, 'name': name,
        'source_refs': [{'source_id': 'copypasta_60', 'item_id': d}],
        'linked_memes': links or [], 'features': features, 'context_required': True,
        'review': review(notes), 'examples': examples, 'negative_examples': negatives,
    })


# D01–D12: identity-bearing prose and multi-quotation source groups.
t('D01', 'gojo_airport', '机场独白：完整败后赞叹',
  [slot('opponent'), '太强了，而且还没使出全力。就算没有', slot('advantage'), '我也不一定能赢。真对不起', slot('opponent'), '啊，没能让你尽兴。'],
  ['期末考试太强了，而且还没使出全力。就算没有附加题我也不一定能赢。真对不起期末考试啊，没能让你尽兴。'],
  ['对手很强，我们认真复盘后再准备下一场比赛。'], ['jjkGojo', 'jujutsu'],
  notes='opponent 重复出现必须同值；独白身份独立于同作品的「会赢的」。')
t('D01', 'gojo_airport_defeat', '机场独白：即使没有优势也未必赢',
  [slot('opponent'), '太强了，而且还没使出全力。就算没有', slot('advantage'), '我也不一定能赢。'],
  ['高数太强了，而且还没使出全力。就算没有证明题我也不一定能赢。'],
  ['他还没使出全力，明天的训练要更加认真。'], ['jjkGojo', 'jujutsu'], context=True,
  notes='这是有出处候选的截断片段；正常赛后评价仍需语境排除。')
t('D01', 'gojo_airport_apology', '机场独白：没能让你尽兴',
  ['真对不起', slot('opponent'), '啊，没能让你尽兴。'],
  ['真对不起期末考试啊，没能让你尽兴。'],
  ['真对不起，今天临时停电，让你没能玩得尽兴。'], ['jjkGojo'], context=True)
t('D02', 'gojo_will_win_dialogue', '会赢的：完整问答',
  ['如果', slot('opponent'), '完全复活，你可能会有点棘手。会输吗？会赢的。'],
  ['如果期末考试完全复活，你可能会有点棘手。会输吗？会赢的。'],
  ['你觉得明天的比赛会输吗？认真准备，还是有希望赢的。'], ['jujutsu', 'g_huiyingde_gojo'], context=True,
  notes='原资料使用多轮对白；这里保存连续文本骨架。单独的「会赢的」是普通回答也可能是引用。')
p('D02', 'gojo_will_win_context', '会赢的：跨消息接梗',
  ['前文有「会输吗」或同源角色/战斗讨论', '后文接「会赢的」', '结合说话者、消息顺序和反转语境判断引用'],
  ['观众：会输吗？玩家：会赢的。'], ['观众：我们这局能赢吗？玩家：会赢的。'], ['jujutsu', 'g_huiyingde_gojo'],
  notes='正例只是候选对话，缺少出处语境时也可以是正常对答。')
t('D03', 'yuanshen_preface', '你说得对：游戏简介开头',
  ['你说得对，但是', slot('product'), '是由', slot('developer'), '自主研发的一款全新', slot('genre'), '游戏。'],
  ['你说得对，但是寞寞自习室是由笔仙自主研发的一款全新网页恐怖游戏。',
   '你说得对，但是原神是由米哈游自主研发的一款全新开放世界冒险游戏。'],
  ['这款游戏由我们自主研发，属于开放世界项目，目前还在测试。'], ['yuanshen'],
  bounds={'product': (1, 32), 'developer': (1, 32), 'genre': (1, 24)},
  anchors=[('你说得对，但是', 'weak'), ('自主研发的一款全新', 'strong')])
t('D03', 'yuanshen_world', '你说得对：幻想世界长文',
  ['你说得对，但是', slot('product'), '是由', slot('developer'), '自主研发的一款全新开放世界冒险游戏。游戏发生在一个被称作“', slot('world'), '”的幻想世界，在这里，被神选中的人将被授予“', slot('gift'), '”，导引元素之力。'],
  ['你说得对，但是自习室是由笔仙自主研发的一款全新开放世界冒险游戏。游戏发生在一个被称作“期末周”的幻想世界，在这里，被神选中的人将被授予“准考证”，导引元素之力。'],
  ['我们写了一份游戏世界观介绍，说明了幻想世界的地点和角色能力。'], ['yuanshen'],
  notes='长文与短开头分别建模；源文本省略号表示截断，不能作为任意无界内容正则。')
p('D04', 'communique_parody', '公报批判文风戏仿',
  ['用正式通告语体处理日常小事', '点名多人并配合集团、流毒、清算等历史化措辞', '夸张的权力叙事和实际场景发生反差'],
  ['经宿舍研究决定，一举粉碎以闹钟、被窝、枕头和回笼觉为首的赖床集团，彻底清算周一流毒。'],
  ['经研究决定，下周起调整图书馆开放时间。'], notes='原材料把历史公报和通用甩锅句式放在一组；不据此推定说话者政治立场。')
t('D04', 'responsibility_all_on', '一切责任全在某方', ['一切责任全在', slot('target'), '。'],
  ['一切责任全在早八闹钟。'], ['双方已经核对事故经过，接下来依据合同确定责任。'], context=True,
  anchors=[('一切责任全在', 'weak')], notes='通用责任表述可用于事实陈述，只产生弱候选。')
t('D05', 'content_farm_explainer', '营销号：怎么回事呢',
  [slot('topic'), '是怎么回事呢？', slot('topic'), '相信大家都很熟悉，但是', slot('topic'), '是怎么回事呢，下面就让小编带大家一起了解吧。', slot('topic'), '，其实就是', slot('explanation'), '。小编也感到非常惊讶。'],
  ['寞寞喝可可是怎么回事呢？寞寞喝可可相信大家都很熟悉，但是寞寞喝可可是怎么回事呢，下面就让小编带大家一起了解吧。寞寞喝可可，其实就是寞寞正在喝可可。小编也感到非常惊讶。'],
  ['下面介绍这款软件的安装过程，遇到错误可以在评论区说明。'],
  bounds={'topic': (1, 60), 'explanation': (1, 180)}, context=True,
  anchors=[('是怎么回事呢', 'weak'), ('下面就让小编带大家一起了解吧', 'strong'), ('小编也感到非常惊讶', 'weak')],
  notes='topic 重复出现必须同值；这些写法也会出现在真实水文中，不能由锚点数量推定反讽。')
t('D05', 'content_farm_explainer_full', '营销号：解释与邀请评论完整句',
  [slot('topic'), '是怎么回事呢？', slot('topic'), '相信大家都很熟悉，但是', slot('topic'), '是怎么回事呢，下面就让小编带大家一起了解吧。', slot('topic'), '，其实就是', slot('explanation'), '。小编也感到非常惊讶。欢迎在评论区告诉小编一起讨论哦！'],
  ['寞寞喝可可是怎么回事呢？寞寞喝可可相信大家都很熟悉，但是寞寞喝可可是怎么回事呢，下面就让小编带大家一起了解吧。寞寞喝可可，其实就是寞寞正在喝可可。小编也感到非常惊讶。欢迎在评论区告诉小编一起讨论哦！'],
  ['欢迎在评论区补充你遇到的安装问题，我们会逐项解答。'],
  bounds={'topic': (1, 60), 'explanation': (1, 180)}, context=True,
  anchors=[('是怎么回事呢', 'weak'), ('下面就让小编带大家一起了解吧', 'strong'), ('欢迎在评论区告诉小编一起讨论哦', 'weak')],
  notes='补足来源的邀请评论尾句；与短骨架共享来源组。')
t('D06', 'crazy_thursday_story', '疯狂星期四：故事转折',
  [slot('story'), '我需要你的帮助，今天是肯德基疯狂星期四，V我50，', slot('promise'), '。'],
  ['笔仙寄来一封没有署名的信。我需要你的帮助，今天是肯德基疯狂星期四，V我50，下次考试带你上岸。'],
  ['今天肯德基有星期四优惠，我们按菜单价格各自点餐。'], ['kfc', 'kfc2'],
  bounds={'story': (1, 2000), 'promise': (1, 160)},
  anchors=[('疯狂星期四', 'strong'), ('V我50', 'strong')],
  notes='长篇铺垫有上限，金额邀请是梗式文本特征，不能据此认定真实诈骗。')
t('D06', 'crazy_thursday_punchline', '疯狂星期四：短结尾',
  ['今天是疯狂星期四，V我50。'], ['今天是疯狂星期四，V我50。'],
  ['我把今天聚餐的50元转给你了。'], ['kfc', 'kfc2'], context=True)
t('D06', 'crazy_thursday_kfc_transfer', '疯狂星期四：KFC与转我50',
  ['今天KFC疯狂星期四，转我50。'], ['今天KFC疯狂星期四，转我50。'],
  ['今天在KFC吃饭共花了100元，你转我50元就好。'], ['kfc', 'kfc2'], context=True,
  notes='保留来源明示的品牌缩写和转账措辞变体。')
t('D07', 'kira_introduction', '吉良吉影式自我介绍',
  ['我的名字叫', slot('identity'), '岁。住在', slot('place'), '一带，未婚。我在', slot('workplace'), '上班，每天都要加班到晚上8点才能回家。我不抽烟，酒仅止于浅尝。'],
  ['我的名字叫闹钟，3岁。住在寞寞书桌一带，未婚。我在自习室上班，每天都要加班到晚上8点才能回家。我不抽烟，酒仅止于浅尝。'],
  ['我的名字叫小林，23岁，住在学校附近，现在在图书馆工作。'], ['jojoMisc'],
  bounds={'identity': (2, 41), 'place': (1, 60), 'workplace': (1, 60)}, context=True,
  notes='identity 保存“姓名，年龄”整体身份片段，以“岁。住在”划定右边界；归一化会删除逗号，因此不对人名与年龄作无依据的独立切分，原文 span 仍保留标点。年龄数字合法性留给未来消费者；普通自我介绍不能仅凭开头召回后直接定性。')
t('D08', 'white_album_two_joys', '白学：两份快乐与反转',
  ['为什么会变成这样呢……第一次有了', slot('joy_a'), '，有了', slot('joy_b'), '。两件快乐事情重合在一起。而这两份快乐，又给我带来更多的快乐。得到的，本该是像梦境一般幸福的时间……但是，为什么，会变成这样呢……'],
  ['为什么会变成这样呢……第一次有了周末，有了假期。两件快乐事情重合在一起。而这两份快乐，又给我带来更多的快乐。得到的，本该是像梦境一般幸福的时间……但是，为什么，会变成这样呢……'],
  ['周末刚好赶上假期，我准备和朋友一起出门。'], ['baixue'],
  notes='原资料把该段台词的说话者写为冬马和纱；这项人物归属未核实，不能写入已确认知识。')
ITEM_NOTES['D08'] = '作品关联可作为检索线索；原资料的具体说话者归属待核验。'
t('D09', 'eren_ten_years', '至少十年：夸张占有式独白',
  ['不要啊！我不要', slot('person'), '找别的', slot('role'), '！我希望', slot('person'), '心里只有我一个！就算我死了以后，也要在我心里待着，至少十年！'],
  ['不要啊！我不要笔仙找别的考生！我希望笔仙心里只有我一个！就算我死了以后，也要在我心里待着，至少十年！'],
  ['这份档案需要保存至少十年，请按规定归档。'],
  notes='保留来源给出的「也要在我心里待着」词面，可能属于转述或译文差异，未冒充官方原句。')
t('D10', 'mygo_why_perform', 'MyGO：为什么要演奏', ['为什么要演奏', slot('piece'), '？！'],
  ['为什么要演奏高数公式？！'], ['为什么要演奏这首练习曲？老师说是为了训练节奏。'], ['mygo'], context=True,
  anchors=[('为什么要演奏', 'weak')])
t('D10', 'mygo_only_yourself', 'MyGO：满脑子只想着自己', ['你这个人，满脑子都只想着自己呢。'],
  ['你这个人，满脑子都只想着自己呢。'], ['讨论团队安排时，也要考虑其他成员的时间。'], ['mygo'], context=True)
t('D10', 'mygo_lifetime', 'MyGO：一辈子一起做某事', ['一辈子和我一起', slot('activity'), '吧！'],
  ['一辈子和我一起补考吧！'], ['毕业后我们也保持联系吧。'], ['mygo'], context=True,
  notes='属于同源承诺式改编候选，单独表达长期愿望并不等于引用。')
t('D11', 'jiaran_dog_cat', '做狗文学：狗猫转折',
  ['我好想做', slot('person'), '小姐的狗啊。可是', slot('person'), '小姐说她喜欢的是猫，我哭了。我知道既不是狗也不是猫的我为什么要哭的。'],
  ['我好想做寞寞小姐的狗啊。可是寞寞小姐说她喜欢的是猫，我哭了。我知道既不是狗也不是猫的我为什么要哭的。'],
  ['我想领养一只狗，但室友更喜欢猫，我们还在商量。'], ['jiaran', 'fadian'],
  notes='原资料将虚拟主播与电锯人相关表达合并；此骨架只命名狗猫转折，不据此断言同一词源。')
t('D12', 'let_bullets_translate', '让子弹飞：翻译什么叫', ['你给我翻译翻译，什么叫', slot('thing'), '！'],
  ['你给我翻译翻译，什么叫准时下课！'], ['请把这句英文翻译成中文，并解释关键词。'], ['fanyiFanyi'], context=True)
t('D12', 'let_bullets_fairness', '让子弹飞：公平三连', ['公平，公平，还是他妈的公平！'],
  ['公平，公平，还是他妈的公平！'], ['考试评分要公平，申诉处理也应公平。'], ['gongpingGongping'])
t('D12', 'let_bullets_noodles', '让子弹飞：吃了几碗粉', [slot('person'), '到底吃了几碗粉？'],
  ['笔仙到底吃了几碗粉？'], ['请问你刚才点了几碗粉，我来核对账单。'], ['jiwanfen'], context=True)
t('D12', 'let_bullets_earn_standing', '让子弹飞：站着把钱挣了', ['站着，还把钱挣了。'],
  ['站着，还把钱挣了。'], ['他今天在柜台站了一整天，工作结束后领了工资。'], ['zhanzheZhengqian'], context=True)

# D13–D28: distinguish independent quotations from stylistic patterns.
t('D13', 'baki_unconcerned', '刃牙组：我无所谓但某方未必答应', ['我无所谓，但', slot('party'), '未必答应。'],
  ['我无所谓，但我的期末成绩未必答应。'], ['我个人没有意见，还需要征得其他组员同意。'], context=True)
p('D13', 'baki_you_just_said', '刃牙组：你刚才说某事了吧',
  ['复述前一句并反问确认', '在角色模仿、夸张硬汉或同源接梗语境中才有引用证据'],
  ['你刚才说中华武术不行了吧？'], ['你刚才说会议改到三点了吧？'],
  notes='普通确认问句只建话语模式，避免生成宽泛的直接判梗规则。')
t('D13', 'baki_purity', '刃牙组：纯度太低', ['纯度，太低了！'], ['纯度，太低了！'],
  ['这批试剂纯度太低，需要重新提纯。'], context=True)
t('D13', 'baki_how_could_lose', '刃牙组：怎么会输给这种东西', [slot('tradition'), '怎么会输给这种东西！'],
  ['四千年中华武术怎么会输给这种东西！'], ['球队输掉这场比赛后，需要认真分析原因。'], context=True,
  notes='固定评价句较通用；来源组的人物归属不自动覆盖所有子句。')
t('D14', 'aizen_illusion', '镜花水月组：何时产生错觉', ['你什么时候产生了', slot('belief'), '的错觉？'],
  ['你什么时候产生了期末周还没开始的错觉？'], ['我刚才看错了时间，现在已经核对清楚。'], ['g_jinghuashuiyue'], context=True)
t('D14', 'aizen_admiration', '镜花水月组：憧憬与理解', ['憧憬是距离理解最遥远的感情。'],
  ['憧憬是距离理解最遥远的感情。'], ['我们讨论了憧憬、理解和尊重之间的区别。'], context=True)
t('D15', 'one_piece_give_face', '海贼王组：给个面子', ['在座的各位，给我个面子，', slot('action'), '吧。'],
  ['在座的各位，给我个面子，停止布置作业吧。'], ['各位请先安静，会议即将开始。'], context=True)
t('D15', 'one_piece_ship_without', '海贼王组：没有某物的船不上', ['没有', slot('thing'), '的船，我可不上。'],
  ['没有可可的船，我可不上。'], ['这条船没有合格的救生设备，我不能乘坐。'], context=True)
t('D15', 'one_piece_old_era', '海贼王组：新时代没有承载的船', ['一个时代的残党，新时代没有能承载你的船。'],
  ['一个时代的残党，新时代没有能承载你的船。'], ['这艘旧船已经无法承载新增的货物。'], context=True,
  notes='同一组台词可能来自不同角色，不把分组名称作为全部台词的说话者证据。')
t('D16', 'orga_dont_stop', '团长组：不要停下来', ['所以我说，不要停下来啊！'],
  ['所以我说，不要停下来啊！'], ['跑步时感觉不舒服就停下来休息。'], ['tuanzhang', 'orga'], context=True)
t('D16', 'orga_road_extends', '团长组：道路不断延伸', ['只要不停下来，道路就会不断延伸。'],
  ['只要不停下来，道路就会不断延伸。'], ['道路施工已经完成，公交线路恢复通行。'], ['tuanzhang', 'orga'], context=True)
p('D16', 'orga_what_doing', '团长组：你这家伙干什么呢',
  ['带称呼的责问', '需要同源剧情、配乐、角色模仿或前后接句支持'],
  ['你这家伙，干什么呢！'], ['你这家伙，干什么呢！别把颜料倒到桌上。'], ['tuanzhang', 'orga'],
  notes='文本本身高度日常化，孤立一句不具有可确认的作品身份。')
t('D17', 'blade_senpai_watching', '橘前辈组：称呼在前', [slot('name'), '前辈，你为什么只是看着？！难道你真的背叛了吗？！'],
  ['寞寞前辈，你为什么只是看着？！难道你真的背叛了吗？！'],
  ['橘前辈正在旁边观察训练，稍后会给反馈。'], context=True)
t('D17', 'blade_boroboro', '橘前辈组：菠萝菠萝哒', ['菠萝菠萝哒'], ['菠萝菠萝哒'],
  ['今天买了两个菠萝，准备做水果沙拉。'])
p('D18', 'kaltsit_obscure_prose', '凯尔希体：宏大晦涩文风',
  ['把简单问题换成抽象的历史、命运、抉择叙述', '夹杂虚构地名或宏大意象', '长句延迟回应当前问题，形成风格戏仿'],
  ['也许你并不明白倒一杯可可在历史长河中的重量，但正如雨夜自习室的尘埃终将落定，你的杯子早已承载所有选择的余温。'],
  ['杯子放在桌上，热水有点烫，倒可可时慢一点。'],
  notes='「300字」是来源的夸张描述，不设成身份阈值；文风特征只支持语义候选。')
p('D19', 'game_apology_parody', '游戏公告式道歉',
  ['玩家称呼开头', '反馈、道歉、连夜开会、补偿等公告结构', '结合虚构事件、补偿荒诞性或明确仿写语境识别戏仿'],
  ['亲爱的铲屎官：近期我们收到了大家关于猫咪凌晨跑酷的反馈，我们深感愧疚，已连夜召开猫窝会议，聊表心意，奉上三百根猫毛。'],
  ['亲爱的玩家：服务器维护延迟，我们深感抱歉，补偿道具将在今晚发放。'],
  notes='真实服务公告可有同样结构；道歉本身不构成玩梗或虚伪证据。')
p('D20', 'quit_game_letter', '老玩家退坑宣言',
  ['先交代游戏资历或投入', '用某次更新作为转折', '以卸载、寒心、告别收束', '是否反串需要说话者语境或明显夸张支持'],
  ['从开服玩到现在的老玩家，氪了三万杯可可，本来以为能陪着走下去，但这次闹钟更新成早八真的让我寒心了，已卸载，江湖不见。'],
  ['我从开服玩到现在，最近时间不够，决定卸载游戏。'],
  notes='保存退坑表达模式，不从投入金额或「寒心」推断反串。')
t('D21', 'huaqiang_ripe', '买瓜组：保熟吗', ['哥们儿，你这', slot('product'), '保熟吗？'],
  ['哥们儿，你这高数保熟吗？'], ['这只西瓜熟了吗？我想今天切开吃。'], ['huaqiang'], context=True)
t('D21', 'huaqiang_stall', '买瓜组：生瓜蛋子', ['我开', slot('shop'), '的，能卖给你生瓜蛋子？'],
  ['我开自习室的，能卖给你生瓜蛋子？'], ['这家水果摊的瓜还没成熟，今天先不买。'], ['huaqiang'], context=True)
t('D21', 'huaqiang_pick_fight', '买瓜组：故意找茬', ['你故意找茬是不是？你要不要吧！'],
  ['你故意找茬是不是？你要不要吧！'], ['这个产品如果不合适，你可以申请退货。'], ['huaqiang', 'huaqiangAI'], context=True)
t('D22', 'wanglang_rebuke', '王朗组：完整斥责片段', ['住口！无耻老贼！岂不知天下之人，皆愿生啖你肉……我从未见过有如此厚颜无耻之人！'],
  ['住口！无耻老贼！岂不知天下之人，皆愿生啖你肉……我从未见过有如此厚颜无耻之人！'],
  ['论文引用了《三国演义》中的人物对话，准备分析修辞。'], ['wangsitu'])
t('D22', 'wanglang_shameless', '王朗组：厚颜无耻之人', ['我从未见过有如此厚颜无耻之人！'],
  ['我从未见过有如此厚颜无耻之人！'], ['我觉得这种做法不负责任，已经提出投诉。'], ['wangsitu'], context=True)
t('D23', 'jiege_let_me_see', '杰哥组：让我看看', ['听话，让我看看！'], ['听话，让我看看！'],
  ['把作业拿过来让我看看，第三题可能算错了。'], ['ajie'], context=True)
t('D23', 'jiege_no', '杰哥组：不要啦', ['杰哥不要啦！'], ['杰哥不要啦！'],
  ['小杰说不用再给他添饭了。'], ['ajie'], context=True)
t('D23', 'jiege_dont_understand', '杰哥组：完全是不懂', ['我看你完全是不懂哦。'],
  ['我看你完全是不懂哦。'], ['这部分你还没有理解，我们再看一遍例题。'], ['ajie', 'niheny'], context=True)
t('D23', 'jiege_good_stuff', '杰哥组：好康的', ['来，这个', slot('thing'), '好康的，比游戏还刺激。'],
  ['来，这个积分题好康的，比游戏还刺激。'], ['这份资料里有几道有趣的题，可以看一看。'], ['ajie'], context=True)
t('D24', 'yinmeng_numeric_proof', '数字论证：114514与Q.E.D.', [slot('setup'), '114514，数字论证成立，Q.E.D.！'],
  ['今天的课表数字都能凑成114514，数字论证成立，Q.E.D.！'],
  ['订单编号是114514，请按编号查询配送状态。'], ['yinmeng'], bounds={'setup': (1, 180)},
  anchors=[('114514', 'weak'), ('数字论证成立', 'strong'), ('Q.E.D.', 'weak')],
  notes='原资料的 114514=(1+1-4+5+1+4) 不是成立的等式；原文作为主张保留，示例不复制该算术错误。')
t('D24', 'yinmeng_numeric_proof_long', '数字论证：1919810变体', [slot('setup'), '1919810，数字论证成立，Q.E.D.！'],
  ['黑板上的数字最后都能凑成1919810，数字论证成立，Q.E.D.！'],
  ['该条记录的编号是1919810，请核对原始文件。'], ['yinmeng'], bounds={'setup': (1, 180)},
  anchors=[('1919810', 'weak'), ('数字论证成立', 'strong'), ('Q.E.D.', 'weak')])
t('D24', 'yinmeng_numeric_derivation', '数字论证：字数与有界算式',
  [slot('subject'), '一共有', slot('count'), '个字，把114514拆为1、1、4、5、1、4，', slot('derivation'), '，数字论证成立，Q.E.D.！'],
  ['晚安寞寞明天再见一共有8个字，把114514拆为1、1、4、5、1、4，1+1-4+5+1+4=8，数字论证成立，Q.E.D.！'],
  ['这句话一共有8个字，我们用程序重新核对了字数。'], ['yinmeng'],
  bounds={'subject': (1, 120), 'count': (1, 8), 'derivation': (1, 240)},
  anchors=[('114514', 'weak'), ('数字论证成立', 'strong'), ('Q.E.D.', 'weak')],
  notes='保留原资料的字数与运算过程结构；例句的字数为8、算式值为8，没有把114514与8当成相等数值。derivation仅作文本槽位，不执行代码。')
ITEM_NOTES['D24'] = '保留来源中的不成立算式作为原始文字；新例句不声称该等式正确。数字本身也可能是编号。'
t('D25', 'light_novel_long_title', '轻小说长标题：关于我转生',
  ['关于我转生变成', slot('object'), '在', slot('world'), '靠', slot('skill'), '无敌却只想', slot('wish'), '这件事'],
  ['关于我转生变成自动铅笔在期末周靠自动写字无敌却只想摸鱼这件事'],
  ['这篇文章介绍了一本轻小说的标题和作者。'],
  bounds={'object': (1, 32), 'world': (1, 40), 'skill': (1, 60), 'wish': (1, 40)})
t('D26', 'three_body_wallbreaker', '三体组：我是你的破壁人', [slot('name'), '先生，我是你的破壁人。'],
  ['闹钟先生，我是你的破壁人。'], ['王先生，我是负责这面墙维修的工人。'], ['santi'], context=True)
t('D26', 'three_body_lord_ignores', '三体组：主不在乎', ['主不在乎。'], ['主不在乎。'],
  ['群主不在乎活动选在周六还是周日。'], ['santi'], context=True)
t('D26', 'three_body_destroy', '三体组：毁灭你与你何干', ['毁灭你，与你何干？'], ['毁灭你，与你何干？'],
  ['这次数据清理与你的个人目录无关。'], ['santi'], context=True)
t('D26', 'three_body_civilization', '三体组：给岁月以文明', ['给岁月以文明，而不是给文明以岁月。'],
  ['给岁月以文明，而不是给文明以岁月。'], ['这门课介绍了文明发展的时间线。'], ['santi'], context=True)
t('D27', 'blame_tokiomi', '都是某人的错', ['这一切都是', slot('person'), '的错！'],
  ['这一切都是时臣的错！'], ['调查结论已经说明各环节存在的错误。'], ['g_shichendecuo'], context=True,
  notes='除时臣等同源实体外，此句常是普通归责表达。')
t('D27', 'killed_means_die', '人被杀就会死', ['人被杀，就会死。'], ['人被杀，就会死。'],
  ['急救培训介绍了危急情况下如何寻求帮助。'], context=True)
t('D27', 'just_smile', '不知道为什么但只要微笑', ['虽然我不知道为什么，但只要微笑就好了。'],
  ['虽然我不知道为什么，但只要微笑就好了。'], ['我不太清楚应该怎么安慰你，但愿意听你说。'], context=True,
  notes='原资料归在 Fate 组，此句的常见作品关联可能不同；独立建条且保留出处待核，不继承 Fate 标签。')
ITEM_NOTES['D27'] = '三个子句分别建条；「只要微笑」存在跨作品归属混杂，不继承该组 Fate 词源。'
t('D28', 'karma_deduction', '功德扣分：分段递进', ['笑了一下，功德-1；没绷住笑出声，功德-10；转发给朋友一起笑，直接坐高铁去见佛祖。'],
  ['笑了一下，功德-1；没绷住笑出声，功德-10；转发给朋友一起笑，直接坐高铁去见佛祖。'],
  ['这次活动按完成任务的数量积分，漏做一题扣1分。'], ['muyu'])

# D29–D40: boast/ban/complaint language can remain ordinary in real matches.
t('D29', 'forever_god', '永远滴神', [slot('subject'), '，永远滴神！'], ['可可，永远滴神！'],
  ['这篇神话故事讲述了一位永生的神。'], ['yyds'], context=True)
t('D29', 'he_really_i_cry', '他真的我哭死', ['他真的，我哭死。'], ['他真的，我哭死。'],
  ['听到朋友离开的消息，我真的哭了很久。'], ['wokusi'], context=True,
  notes='与「永远滴神」独立建条，不共享未经核实的主播词源。')
t('D29', 'understand_gold_content', '懂不懂含金量', ['懂不懂', slot('achievement'), '的含金量啊！'],
  ['懂不懂连续三次准点起床的含金量啊！'], ['这枚戒指的含金量是多少，能提供检测报告吗？'],
  context=True, notes='不把相似的「含金量还在上升」当作已确认同源词条。')
ITEM_NOTES['D29'] = '吹捧、哭死和含金量拆成三个模板；并列来源组不证明同一词源。'
t('D30', 'reason_but_why', '道理我都懂但是为什么', ['道理我都懂，但是为什么', slot('subject'), '这么', slot('quality'), '？'],
  ['道理我都懂，但是为什么这只鸽子这么大？'], ['道理我都懂，但还想再听一个具体例子。'], ['gezidaoli'], context=True,
  notes='来源归属未核验，句式本身也可正常发问。')
t('D30', 'shuode_daoli', '说的道理', ['说的道理！'], ['说的道理！'],
  ['你说的道理我已经理解了。'], ['shuodedaoli'], context=True)
t('D30', 'very_stable', '我会非常稳健', ['我会非常稳健。'], ['我会非常稳健。'],
  ['下一步计划以稳健为主，先完成手头的工作。'], ['dianGun'], context=True)
ITEM_NOTES['D30'] = '三种表达独立记录；不据同一表格行把它们全部归为 OTTO 原创。'
t('D31', 'lubenwei_seventeen_cards', '十七张牌：吃屏幕承诺',
  ['十七张牌你能秒我？你能秒杀我？！你今天能十七张牌把', slot('name'), '秒了，我当场就把这个电脑屏幕吃掉！'],
  ['十七张牌你能秒我？你能秒杀我？！你今天能十七张牌把笔仙秒了，我当场就把这个电脑屏幕吃掉！'],
  ['手里剩下十七张牌，这一轮需要重新计算出牌顺序。'], ['lubenwei17_c'])
t('D32', 'qiezi_one_shot', '我起了一枪秒了', ['我起了，一枪秒了，有什么好说的？'],
  ['我起了，一枪秒了，有什么好说的？'], ['我刚买好装备出门，就被对方击倒了。'], context=True,
  notes='只保存给定口头禅，不把「一枪秒了」主动/被动方向写成无歧义事实。')
t('D32', 'qiezi_baigei_curse', '白给与WDNMD组合', ['白给！WDNMD！'], ['白给！WDNMD！'],
  ['这件东西是活动赠品，可以免费领取。'], ['baigei'], context=True)
t('D33', 'why_not_ban', '为什么不Ban某角色', ['为什么不Ban', slot('hero'), '？！'],
  ['为什么不Ban猛犸？！'], ['为什么不Ban这个角色？训练赛数据显示它的胜率很高。'], context=True,
  anchors=[('为什么不Ban', 'weak')], notes='正常 BP 讨论同样会用此句，引用或反讽须结合比赛语境。')
p('D33', 'counterfactual_blame', '比赛后的反事实归责',
  ['将失利归因于某位决策者或版本', '使用如果当时如何就早已获胜的反事实句', '与特定赛事或「不Ban」引用联用时可成为梗候选'],
  ['都怪闹钟，如果当时Ban掉早八早就赢了。'], ['复盘指出，如果当时换线，可能提高获胜概率。'],
  notes='一般赛后复盘与反事实分析也满足表面结构，保留为模式候选。')
p('D34', 'double_standard_argument', '你不能只在：一致性论证',
  ['并列两种条件', '指出评价标准不一致', '是否戏仿依赖上下文和借用身份'],
  ['你不能只在赢了的时候才说版本平衡，而输了的时候就装看不见。'],
  ['无论实验结果是否符合假设，都应该记录并公开。'],
  notes='这是可以正常成立的逻辑论证；仅有句式不能判定玩梗、反串或恶意。')
t('D35', 'sanguosha_one_star', '一星好评蒸蒸日上', ['今天又是美好的一天，打开', slot('product'), '，给个一星好评，祝', slot('product'), '蒸蒸日上！'],
  ['今天又是美好的一天，打开早八模拟器，给个一星好评，祝早八模拟器蒸蒸日上！'],
  ['今天给软件提交了一星评价，并写明闪退原因。'], ['g_zhengzhengrishang_irony'],
  notes='product 重复出现须同值；原资料关于排行榜名次的说法未经本次核验。')
t('D35', 'game_gives_confidence', '这就是某物带来的自信', ['这就是', slot('product'), '带给我的自信。'],
  ['这就是三国杀带给我的自信。'], ['长期练习让我更有信心参加比赛。'], context=True)
p('D36', 'game_review_hyperbole', '跌落神坛式极化锐评',
  ['用跌落神坛等极端评价开头', '堆叠数值怪、粪怪等社群评价词', '与前作作绝对化对比'],
  ['闹钟大师跌落神坛！纯纯的数值怪、粪怪设计，根本不如旧闹钟一根毛！'],
  ['新版本的数值设计与前作不同，我觉得第二关难度偏高。'],
  notes='强烈差评可以是真实意见；不凭贬义词断言借梗或虚假评价。')
t('D37', 'black_myth_bow', '既见某物为何不拜', ['既见', slot('subject'), '，为何不拜？'],
  ['既见满分，为何不拜？'], ['寺庙里正在举行礼拜，游客可以安静参观。'], ['jijianweilai'], context=True)
t('D37', 'black_myth_robe', '衣裳与尘缘独白', ['若不披上这件衣裳，众生又怎知我尘缘已断、金海尽干。'],
  ['若不披上这件衣裳，众生又怎知我尘缘已断、金海尽干。'],
  ['这件衣裳刚洗完，晾干以后再穿。'], context=True,
  notes='「金海尽干」按用户提供文本保留；具体字词和台词说话者均待核实。')
t('D38', 'practice_if_bad', '菜就多练组合句', ['菜就多练，输不起就别玩。以前是以前，现在是现在。'],
  ['菜就多练，输不起就别玩。以前是以前，现在是现在。'],
  ['这道菜还做得不好，需要多练几次。'], ['caiJiuDuolian', 'g_yiqian_xianzai'])
p('D39', 'gacha_humblebrag', '晒卡与萌新求助的歧义',
  ['自称萌新或随手抽卡', '展示稀有、高强度或多份结果', '追问能否使用或是否重开', '需要角色强度知识和对话语境区分炫耀与真实求助'],
  ['萌新刚入坑，随便十连出了三个顶级SSR，请问这个角色能用吗？需要重开吗？'],
  ['刚入坑不熟悉角色机制，这是我的初始队伍，请问怎样配队？'], ['mengxin'],
  notes='例句为结构候选；不据「萌新」「能用吗」自动推断装傻、炫耀或恶意。')
t('D40', 'advantage_on_us', '发育三件套优势在我', ['别急，这波不亏，还在发育期。等', slot('carry'), '三件套出来，优势在我！'],
  ['别急，这波不亏，还在发育期。等自动铅笔三件套出来，优势在我！'],
  ['我们当前资源落后，但可以等待核心装备完成后再决定是否接团。'], ['g_youshizaiwo'], context=True,
  notes='需要事实局势或后续反转来支持嘴硬解读，不把正常战术判断标成必然反讽。')

# D41–D52: community register, identity claims and ordinary argumentation.
t('D41', 'zhihu_just_landed', '谢邀刚下飞机拼贴', ['谢邀。人在', slot('place'), '，刚下飞机。圈子太小，利益相关，匿了。年薪刚过百万，勉强温饱。'],
  ['谢邀。人在宿舍，刚下飞机。圈子太小，利益相关，匿了。年薪刚过百万，勉强温饱。'],
  ['谢谢邀请，我刚下飞机，晚点再回复你的问题。'], ['xieyao'],
  notes='组合文体形成反差；旅行位置与收入若单独出现可属于真实自述。')
t('D41', 'zhihu_just_landed_full', '谢邀刚下飞机：以上侵删完整句', ['谢邀。人在', slot('place'), '，刚下飞机。圈子太小，利益相关，匿了。年薪刚过百万，勉强温饱。以上，侵删。'],
  ['谢邀。人在宿舍，刚下飞机。圈子太小，利益相关，匿了。年薪刚过百万，勉强温饱。以上，侵删。'],
  ['感谢邀请，我刚下飞机，今晚整理资料后再答复。以上是目前掌握的信息。'], ['xieyao'],
  notes='明确保留原文的「以上，侵删」尾部；该落款本身可是真诚的版权说明。')
p('D42', 'verify_premise_first', '先问是不是再问为什么',
  ['在讨论原因前要求确认前提', '反问对方是否核实基本事实', '有明确引用或仿写语境时才进一步识别为玩梗'],
  ['先问是不是，再问为什么。你连闹钟有没有响都没搞清楚，就在这虚空输出？'],
  ['我们先确认实验现象是否存在，再分析原因。'], ['xianwenshibushi'],
  notes='保留普通逻辑功能；旧词库关联不等于本层直接采纳其剧情判定。')
p('D43', 'xiaohongshu_complaint', '家人们谁懂啊：密集平台口吻',
  ['称呼家人们或姐妹', '连续使用咱就是说、一整个、下头、避雷、蹲后续等口语', '依靠词组密度和夸张仿写语境作模式候选'],
  ['家人们谁懂啊！咱就是说今天被闹钟背刺，一整个下头住了，避大雷！有没有懂的姐妹救救孩子，蹲一个后续！'],
  ['家人们，明天出门记得带伞，天气预报说会下雨。'], ['jiarenmen', 'jms'],
  notes='自然使用平台口语可属于 slang；单个词或用户身份不构成戏仿证据。')
p('D44', 'accept_advice_makeover', '听劝改造求助',
  ['明确请求外观、物品或作品改造建议', '主动声明愿意听劝', '可能有主打、绝不玻璃心等互动套语'],
  ['听劝！本人是一把掉漆的椅子，求各位大神帮看看怎么改造，主打一个听劝，绝不玻璃心！'],
  ['这是我的简历初稿，请大家帮忙指出可以改进的地方。'], ['g_tingquan_baogai'],
  notes='真实求助也可采用该结构，保留为 discourse pattern，不推断流量动机。')
t('D45', 'shushu_confession', '鼠鼠自白：下水道收尾', ['鼠鼠我啊，今天本来开开心心的，结果', slot('event'), '，现在躲在下水道里不敢说话了，鼠鼠真的要碎了。'],
  ['鼠鼠我啊，今天本来开开心心的，结果带错了考试用的计算器，现在躲在下水道里不敢说话了，鼠鼠真的要碎了。'],
  ['我养的仓鼠今天躲在窝里，吃东西和活动都正常。'], ['shushu'], bounds={'event': (1, 180)})
t('D46', 'a_friend_not_me', '我有一个朋友：强调不是自己', ['我有一个朋友（真不是我自己），他最近遇到了', slot('event'), '，各位老哥帮忙出出主意，急，在线等！'],
  ['我有一个朋友（真不是我自己），他最近遇到了闹钟要求补发加班费的事，各位老哥帮忙出出主意，急，在线等！'],
  ['我有一个朋友明天搬家，想问大家哪里能借到推车。'], context=True, bounds={'event': (1, 180)},
  notes='保留「朋友」的字面可能；不能把指代身份默认还原为说话者本人。')
t('D47', 'liuyi_combination', '六艺：典急孝乐绷赢组合', ['典，太典了，怎么这就急了？不会真有人给', slot('target'), '当孝子吧？真给我看乐了，完全绷不住，赢麻了属于是。'],
  ['典，太典了，怎么这就急了？不会真有人给闹钟当孝子吧？真给我看乐了，完全绷不住，赢麻了属于是。'],
  ['典型例题先别急，做完后放松一下绷紧的肩膀。'], ['liuyi', 'yingmale'],
  notes='标注组合表达与潜在挑衅功能；是否针对真人攻击由上下文决定。')
p('D48', 'neutral_bystander_claim', '纯路人：立场声明与辩护',
  ['先声明不粉任何一方或纯路人', '再提出有利于某方的解释', '可出现善意、冤枉等辩护词'],
  ['纯路人，不粉任何一方，但有一说一，我觉得闹钟这次真的太冤了，大家能不能对它多一点善意？'],
  ['我只是路过现场，没有看见事情经过。'], ['g_chunluren'],
  notes='立场声明与辩护可以真诚共存；文本不能证明粉丝身份、水军身份或洗地动机。')
ITEM_NOTES['D48'] = '移除「一出现即实锤粉丝」的推断，只存可观察的话语结构。'
t('D49', 'dark_crawling', '阴暗爬行：动作堆叠', ['我变成了一只', slot('creature'), '，在阴暗的角落里扭曲、尖叫、阴暗地爬行！（撕裂！翻滚！撞墙！）你们这群', slot('target'), '怎么还不', slot('demand'), '！'],
  ['我变成了一只水母，在阴暗的角落里扭曲、尖叫、阴暗地爬行！（撕裂！翻滚！撞墙！）你们这群闹钟怎么还不放假！'],
  ['纪录片拍到一只蜥蜴在阴暗角落里缓慢爬行。'], ['fafengwenxue', 'fafengwenxue_c'])
t('D50', 'daiyu_not_welcome', '黛玉体：早知他来', ['早知他来，我就不来了。单单就我一个人没收到', slot('thing'), '，原是我不配罢了，倒显得我小气了，横竖我是讨人嫌的。'],
  ['早知他来，我就不来了。单单就我一个人没收到放假通知，原是我不配罢了，倒显得我小气了，横竖我是讨人嫌的。'],
  ['我没有收到会议通知，请再发给我一份。'], ['daiyu'],
  notes='这是经典语言与网络仿写拼贴，不作为《红楼梦》逐字引文。')
t('D51', 'ceo_expression_pie', '霸总体：三分三分四分', ['他嘴角勾起一抹邪魅的微笑，眼神里透着三分凉薄、三分讥笑和四分漫不经心。'],
  ['他嘴角勾起一抹邪魅的微笑，眼神里透着三分凉薄、三分讥笑和四分漫不经心。'],
  ['他笑着点了点头，然后继续看手中的文件。'], ['bazong'])
t('D51', 'ceo_playing_with_fire', '霸总体：女人你在玩火', ['女人，你在玩火。'], ['女人，你在玩火。'],
  ['老师提醒学生不要玩火，要远离点燃的蜡烛。'], ['bazong'], context=True)
t('D51', 'ceo_cold_bankruptcy', '霸总体：天凉破产', ['天凉了，让', slot('surname'), '氏破产吧。'],
  ['天凉了，让闹钟氏破产吧。'], ['天气转凉了，公司提醒员工注意保暖。'], ['bazong'])
t('D52', 'hearing_nothing', '听君一席话如听一席话', ['听君一席话，如听一席话。'],
  ['听君一席话，如听一席话。'], ['听完讲解，我对这道题的解法更清楚了。'], ['ruting', 'feihuawenxue_c'])
t('D52', 'ignore_facts', '抛开事实不谈的责问', ['抛开事实不谈，难道你一点错都没有吗？'],
  ['抛开事实不谈，难道你一点错都没有吗？'], ['先核对事实，再判断各自是否有错。'], context=True,
  notes='独立的论辩/讽刺句，不把它定义为与同义反复相同的废话机制。')
t('D52', 'last_time_was_last_time', '上次还是在上次', ['上次见到这么', slot('quality'), '的', slot('thing'), '，还是在上次。'],
  ['上次见到这么离谱的作业，还是在上次。'], ['上次见到这么大的西瓜，还是在去年的展销会。'], ['feihuawenxue_c'])
ITEM_NOTES['D52'] = '同义反复与「抛开事实」分别建条，不把不同语言机制强行合为一个骨架。'

# D53–D60: preserve recent-source claims without treating dates as verified.
t('D53', 'look_in_my_eyes', '回答我：中英咆哮句', ['回答我！Look in my eyes! Tell me why baby why! 说话！', slot('question')],
  ['回答我！Look in my eyes! Tell me why baby why! 说话！为什么笔仙也要交作业？'],
  ['英语老师让我们看着她的眼睛，并练习回答问题。'], ['paoxiao'], bounds={'question': (1, 180)},
  notes='原资料的年份、AI历史人物与起源描述未经核实；只收可观察的中英句式。')
t('D54', 'dont_know_body', '不知道我的身材很曼妙', ['不知道，我的身材很曼妙。'],
  ['不知道，我的身材很曼妙。'], ['我不知道这件衣服是否适合我的身材。'], ['shencaimanmiao'], context=True,
  notes='答非所问功能需要前文问题支持；是否淘宝旧截图及翻红时间留在来源主张中。')
t('D55', 'basic_contrast', '基础就不基础', [slot('a'), '基础，', slot('b'), '就不基础。'],
  ['工资基础，工作量就不基础。', '颜值基础，自信就不基础。'],
  ['数学基础不好，先把基础概念学清楚。'], ['jichu'],
  bounds={'a': (1, 24), 'b': (1, 24)}, anchors=[('基础', 'weak'), ('就不基础', 'strong')])
t('D56', 'calm_then_scramble', '从容计划与匆忙现实', ['本来应该从从容容、游刃有余，现在是匆匆忙忙、连滚带爬。'],
  ['本来应该从从容容、游刃有余，现在是匆匆忙忙、连滚带爬。'],
  ['昨天准备得比较从容，今天因为堵车有些匆忙。'], ['congcongrongrong'])
t('D57', 'sifeng_three_piece', '司凤通透三件套', ['每天早起练一遍噜噜操，午休跳段忘情摇，晚上听首司凤音乐，整个人都通透了，还不烧心！'],
  ['每天早起练一遍噜噜操，午休跳段忘情摇，晚上听首司凤音乐，整个人都通透了，还不烧心！'],
  ['我早上做操，中午散步，晚上听音乐。'], ['sifeng', 'bushaoxin', 'g_lulucao', 'g_wangqingyao'],
  notes='组件分别关联旧 sifeng/bushaoxin 与 Gemini 已建立的噜噜操/忘情摇实体；效果描述属于戏仿，不作为健康事实。')
t('D58', 'pinhaofan_hallucination', '拼好饭：吃出幻觉质问', ['哥们你是不是吃拼好饭吃出幻觉了？大白天怎么开始说胡话了？'],
  ['哥们你是不是吃拼好饭吃出幻觉了？大白天怎么开始说胡话了？'],
  ['吃完拼好饭后身体不舒服，我已经联系商家并准备就医。'], ['g_pinhaofan_huanjue'], context=True,
  notes='现实食品安全或症状陈述按字面理解，不被这个语料候选否定。')
t('D58', 'pinhaofan_poisoning', '拼好饭：中毒质问变体', ['哥们你是不是吃拼好饭中毒了？大白天怎么开始说胡话了？'],
  ['哥们你是不是吃拼好饭中毒了？大白天怎么开始说胡话了？'],
  ['吃饭后出现恶心和头晕，我担心食物有问题。'], ['g_pinhaofan_huanjue'], context=True)
t('D59', 'resign_to_research', '辞职在家研究三天三夜', ['这段', slot('material'), '含金量太高了，明天我就辞职在家，关上门专门研究三天三夜！'],
  ['这段笔仙批改高数的对话含金量太高了，明天我就辞职在家，关上门专门研究三天三夜！'],
  ['我计划辞职后准备研究生考试，已经安排好学习时间。'], ['cizhiyanjiu'],
  bounds={'material': (1, 100)}, notes='与旧辞职研究词条关联；正常辞职和研究安排仍按语境区分。')
t('D60', 'time_fears_eternal', '时间畏惧某物', ['万物皆会腐朽，唯独时间畏惧', slot('object'), '，宇宙的尽头是', slot('object'), '。'],
  ['万物皆会腐朽，唯独时间畏惧野生狗奶，宇宙的尽头是野生狗奶。'],
  ['这瓶饮料已经过了保质期，准备按包装说明处理。'], ['yeshengGounai'],
  notes='两次 object 绑定同值；整蛊包装的保质期主张不能作为真实食品信息。')


# Independent review requested closer ordinary expressions with shared anchors.
# These remain semantic negatives even when a context-required skeleton recalls
# them as candidates.  They are not used to suppress candidate recall itself.
HARD_NEGATIVES = {
    'tpl_yinmeng_numeric_proof': ['114514是偶数，因为114514=2×57257。Q.E.D.。'],
    'tpl_content_farm_explainer_full': [
        '软件闪退是怎么回事呢？软件闪退相信大家都很熟悉，但是软件闪退是怎么回事呢，下面就让小编带大家一起了解吧。软件闪退，其实就是本次更新与旧缓存不兼容。小编也感到非常惊讶。欢迎在评论区告诉小编一起讨论哦！已确认解决方法是清理旧缓存并安装修订版。'
    ],
    'tpl_aizen_illusion': ['你什么时候产生了会议已经开始的错觉？我想核对一下通知里有没有写错时间。'],
    'tpl_blame_tokiomi': ['这一切都是传感器接线的错！更正接线后读数恢复正常。'],
    'tpl_advantage_on_us': ['别急，这波不亏，还在发育期。等射手三件套出来，优势在我！我们目前经济领先、龙也多两条，按复盘计划打。'],
    'pat_neutral_bystander_claim': ['纯路人，不粉任何一方，但看完双方提供的完整录像，我觉得这次的责任需要按实际碰撞顺序判断。'],
}
for record in TEMPLATES + PATTERNS:
    record['negative_examples'].extend(HARD_NEGATIVES.get(record['id'], []))


def read_items() -> list[dict]:
    items = []
    for line in SOURCE.read_text(encoding='utf-8').splitlines():
        if not re.match(r'^\| D\d{2} \|', line):
            continue
        cells = [x.strip() for x in line.strip().strip('|').split('|')]
        if len(cells) != 4:
            raise ValueError(f'Unexpected source columns: {line}')
        d, name, structure, origin = cells
        items.append({'item_id': d, 'name': name.replace('**', ''),
                      'structure_claim': structure, 'origin_claim': origin})
    expected = [f'D{x:02d}' for x in range(1, 61)]
    if [x['item_id'] for x in items] != expected:
        raise ValueError('Source must contain exactly D01–D60 in order')
    return items


def template_regex(template: dict) -> re.Pattern:
    """Literal structural sanity check; not a production classifier.

    Python string spans count Unicode code points.  DOTALL lets a bounded slot
    contain line breaks; no text normalization or implicit wildcard is applied.
    """
    parts, seen = [], set()
    for part in template['skeleton']:
        if 'literal' in part:
            parts.append(re.escape(part['literal']))
        else:
            name = part['slot']
            if name in seen:
                parts.append(f'(?P={name})')
            else:
                limits = template['slots'][name]
                parts.append(f"(?P<{name}>.{{{limits['min_chars']},{limits['max_chars']}}})")
                seen.add(name)
    return re.compile(''.join(parts), re.DOTALL)


def validate(items: list[dict]) -> None:
    old_ids = {x['id'] for x in json.loads((ROOT / 'v5/site/data/memes.json').read_text(encoding='utf-8'))['entries']}
    known_ids = set(old_ids)
    for path in (ROOT / 'corpus/entries').glob('*.jsonl'):
        known_ids.update(json.loads(line)['id'] for line in path.read_text(encoding='utf-8').splitlines() if line.strip())
    mapping_path = ROOT / 'corpus/imports/gemini.jsonl'
    mapped_ids = set()
    if mapping_path.exists():
        for line in mapping_path.read_text(encoding='utf-8').splitlines():
            if line.strip():
                mapped_ids.update(m['entity_id'] for m in json.loads(line).get('mappings', []))
    ids = [x['id'] for x in TEMPLATES + PATTERNS]
    if len(ids) != len(set(ids)):
        raise ValueError('Duplicate catalog IDs')
    covered = Counter()
    for record in TEMPLATES + PATTERNS:
        for ref in record['source_refs']:
            covered[ref['item_id']] += 1
        missing = set(record['linked_memes']) - known_ids
        if missing:
            raise ValueError(f"{record['id']}: missing linked memes: {missing}")
        unmapped = set(record['linked_memes']) - old_ids - mapped_ids
        if unmapped:
            raise ValueError(f"{record['id']}: imported links lack a source mapping: {unmapped}")
        if not record['examples'] or not record['negative_examples']:
            raise ValueError(f"{record['id']}: expected positive and negative examples")
        if set(record['examples']) & set(record['negative_examples']):
            raise ValueError(f"{record['id']}: contradictory identical examples")
        if record['id'].startswith('tpl_'):
            rx = template_regex(record)
            for text in record['examples']:
                if rx.fullmatch(text) is None:
                    raise ValueError(f"{record['id']}: example violates skeleton: {text}")
            for text in record['negative_examples']:
                if rx.fullmatch(text) is not None and not record['context_required']:
                    raise ValueError(f"{record['id']}: negative fully matches skeleton: {text}")
    if set(covered) != {x['item_id'] for x in items}:
        raise ValueError('Incomplete source item coverage')


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Compare all generated artifacts without writing files.')
    args = parser.parse_args(argv)
    items = read_items()
    validate(items)
    imports = []
    for item in items:
        d = item['item_id']
        imports.append({
            'id': 'copypasta_' + d, 'source_id': 'copypasta_60', **item,
            'templates': [x['id'] for x in TEMPLATES if any(r['item_id'] == d for r in x['source_refs'])],
            'patterns': [x['id'] for x in PATTERNS if any(r['item_id'] == d for r in x['source_refs'])],
            'review': review(ITEM_NOTES.get(d, '')),
        })
    artifacts = {
        'corpus/templates/catalog.json': json.dumps(TEMPLATES, ensure_ascii=False, indent=2) + '\n',
        'corpus/patterns/catalog.json': json.dumps(PATTERNS, ensure_ascii=False, indent=2) + '\n',
        'corpus/imports/copypasta.jsonl': ''.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) + '\n' for x in imports),
    }

    lines = [
        '# D01–D60 模板与话语模式复核', '',
        f'原始 60 行全部建立映射，共 {len(TEMPLATES)} 个有序模板、{len(PATTERNS)} 个需要语境的话语模式。', '',
        '审阅者：`schema_review`。本记录覆盖每个来源组的结构拆分、句式边界、正反例和旧词条外键。来源、日期、传播强度仍是用户资料的主张，本次没有外部词源核验。', '',
        '## 数据语义', '',
        '- 模板的 `skeleton` 按顺序消费 literal 和 slot；literal 原样保存。候选匹配的 slot 长度边界按归一化后的 Unicode code point 计数，重复 slot 名称按归一化后同值绑定；返回 span 始终指向原文码点。',
        '- `anchors` 表示召回线索；strong/weak 是人工选取的区分度提示，不能当成经过校准的概率或直接判梗阈值。',
        '- `context_required` 标记必须进一步查看语境的条目；所有 pattern 固定为 true。即使 false，检索命中仍只提供候选。',
        '- `examples` 是人为编写的词面/结构实例，pattern 实例不等于已确定玩梗；`negative_examples` 是针对本条身份的正常相似表达，不保证对整个词库全局为负。',
        '- `source_refs` 与 `linked_memes` 分开：前者追溯原始 D 编号，后者引用已存在且相关的稳定 ID；新导入实体同时检查来源映射。',
        '- 长文、短片段、同作品不同台词分别建条；一个 D 编号可以对应多个模板或模式。',
        '- 用户提供的原资料完整保留；导入索引中的 `structure_claim`、`origin_claim` 不被改写成已经证实的历史信息。', '',
        '## 容易误判的边界', '',
        'D02 会赢的、D13 普通确认问句、D16 你这家伙干什么、D19 道歉、D20 退坑、D33 BP 与复盘、D34 一致性论证、D39 新手求助、D42 前提核实、D44 听劝以及 D48 路人声明都可能是正常表达。不能凭表面结构推断反串、粉丝身份、水军、攻击意图或传播出处。', '',
        'D08 的说话者、D27 的跨作品引句、D29/D30 的多来源混排、D37 的具体字词、D53–D60 的年份和起源描述留在待核验主张中。D24 原算式不成立；新例句没有复制错误等式。', '',
        '## 逐项覆盖记录', '',
        '| 来源 | 模板数 | 模式数 | 处理要点 |',
        '| --- | ---: | ---: | --- |',
    ]
    for item in imports:
        note = ITEM_NOTES.get(item['item_id'])
        if not note:
            note = '保留为依赖语境的话语模式。' if not item['templates'] else '逐个子句建立身份；例句、边界与旧 ID 已逐项核对。'
        lines.append(f"| {item['item_id']} {item['name']} | {len(item['templates'])} | {len(item['patterns'])} | {note} |")
    lines += ['', '## 重建与校验', '',
              '`python3 tools/content/corpus_import_templates.py` 仅使用标准库，在旧库和 Gemini 导入完成后读取已保存的 60 行来源表，生成两个目录、逐行导入清单及本报告。构建前检查 D01–D60 顺序/完整性、全局 ID 唯一性、外键、正反例与有序骨架的一致性。`python3 tools/content/corpus_import_templates.py --check` 只比较这四个产物，不写文件；未知命令行参数会报错。该检查是数据一致性检查，不代表运行时识别精确率或词源已经验证。', '',
              '模板目录样例统一导出为 train；同模板目录实例共享 `group_id=catalog:<template.id>`，同一父样本的机械或 LLM 派生继承父样本 group_id 与 split。当前评估检验已知概念在新句子、新语境中的识别，不是未见实体评测；同一 D 来源组的不同模板无需共用 group_id。跨消息与相同文本不同语境的对照样例显式保存 context；不得把标点去除后的偏移回填到原文。', '']
    artifacts['corpus/reviews/templates-audit.md'] = '\n'.join(lines)
    if args.check:
        changed = [relative for relative, content in artifacts.items()
                   if not (ROOT / relative).is_file() or (ROOT / relative).read_bytes() != content.encode('utf-8')]
        if changed:
            raise SystemExit('Generated template artifacts differ: ' + ', '.join(changed))
    else:
        for relative, content in artifacts.items():
            target = ROOT / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding='utf-8')
    print(json.dumps({'source_items': len(imports), 'templates': len(TEMPLATES), 'patterns': len(PATTERNS),
                      'positive_examples': sum(len(x['examples']) for x in TEMPLATES + PATTERNS),
                      'negative_examples': sum(len(x['negative_examples']) for x in TEMPLATES + PATTERNS),
                      'check': args.check}, ensure_ascii=False))


if __name__ == '__main__':
    main()

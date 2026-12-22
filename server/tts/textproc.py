"""Text shaping for her voice: digits, Latin names, and pinyin readings -> MiniMax pronunciation_dict."""
import re
import unicodedata
from functools import cache

from pypinyin.contrib.tone_convert import to_normal
from pypinyin.pinyin_dict import pinyin_dict

DIGITS = '零一二三四五六七八九'
HAN = re.compile(r'[\u4e00-\u9fff]')
# clusters English names rarely have; a word made only of pinyin syllables
# that contains one of them is a pinyin name ("xiaoyu", "abei", "qingqing")
_PY_MARK = re.compile(r'zh|ch|sh|x|q|j|ao|ou|ui|iu|ei|ang|eng|ong|ian|uan|v')


@cache
def _pinyin_set():
    names = {n for v in pinyin_dict.values() for r in v.split(',')
             for n in [to_normal(r).replace('ü', 'v')] if n.isascii() and n.isalpha()}
    return names - {'m', 'n', 'ng', 'hm', 'hng', 'ê', 'r'}


def pinyin_split(word):
    """'xiaoyu' -> ['xiao', 'yu'] (longest-first, backtracking), or None."""
    w, ps = word.lower(), _pinyin_set()

    def rec(i):
        if i == len(w):
            return []
        for j in range(min(len(w), i + 6), i, -1):
            if w[i:j] in ps:
                r = rec(j)
                if r is not None:
                    return [w[i:j]] + r
        return None
    return rec(0)


# toneless pinyin -> a common, name-like character with one clear reading, so
# the model reads the syllable with a natural tone ("xiaoyu" -> 小雨).
# Tone-1 pinyin tokens were tried first and sounded flat and odd (ASR: 校約).
NAME_CHARS = dict(x.split(':') for x in """a:阿 ai:爱 an:安 ao:傲 ba:八 bai:白 bao:宝 bei:北 bin:斌 bing:冰 bo:波 can:灿 cao:草
chen:晨 cheng:橙 chu:初 chun:春 ci:慈 cong:聪 cui:翠 da:大 dai:黛 dan:丹 deng:灯 di:迪 dong:东 dou:豆 duo:朵 er:儿
fan:帆 fang:芳 fei:菲 feng:风 fu:福 gang:刚 ge:歌 guo:果 hai:海 han:寒 hao:好 he:禾 hong:红 hua:花 huan:欢 hui:慧
jia:佳 jian:剑 jiao:娇 jie:杰 jin:金 jing:晶 jiu:久 ju:菊 juan:娟 jun:君 kai:凯 ke:可 lan:兰 lang:朗 lei:蕾 li:丽
lian:莲 lin:林 ling:玲 liu:柳 long:龙 lu:鹿 luo:洛 mei:梅 meng:萌 mi:米 miao:苗 min:敏 ming:明 mo:茉 mu:木 na:娜
nan:南 ni:妮 ning:宁 nuo:诺 pei:佩 peng:鹏 ping:萍 qi:琪 qian:倩 qiao:巧 qin:琴 qing:青 qiu:秋 ran:然 rong:蓉
rou:柔 ru:如 rui:瑞 ruo:若 shan:珊 shu:书 shuang:霜 si:思 song:松 su:苏 tang:糖 tao:桃 tian:甜 ting:婷 tong:童
wan:婉 wei:薇 wen:文 xi:西 xia:夏 xian:仙 xiang:香 xiao:小 xin:心 xing:星 xiu:秀 xu:旭 xuan:萱 xue:雪 ya:雅
yan:燕 yang:阳 yao:瑶 ye:叶 yi:依 yin:音 ying:莹 yong:永 you:优 yu:雨 yuan:圆 yue:月 yun:云 ze:泽 zhen:真
zheng:正 zhi:芝 zhou:周 zhu:竹 zhuo:卓 zi:子 ha:哈 le:乐 la:拉 ma:麻 ka:卡 sa:萨 ta:塔 pa:帕
zhang:张 san:三 shi:诗 zhao:赵 sun:孙 wu:吴 liang:良 kang:康 hu:胡 gu:谷 lao:老 mao:毛 niu:牛 gou:狗 tu:兔
xiong:熊 mian:棉 tuan:团 nuan:暖 pang:胖 nai:奶 cha:茶 ji:姬 ou:欧 jiang:江 hei:黑 bu:布 tan:檀 zhan:展
wang:王 huang:黄 zhuang:庄 chuan:川 shui:水 nian:年 yuan:圆""".split())


def _latin(word):
    w = word.lower()
    sp = pinyin_split(w)
    h = len(w) // 2
    if len(w) >= 4 and len(w) % 2 == 0 and w[:h] == w[h:] and w[:h] in _pinyin_set():
        sp = [w[:h], w[:h]]  # reduplicated pinyin: momo, lulu, nana
        is_py = True
    else:
        is_py = bool(sp) and (len(sp) >= 2 or re.match(r'zh|ch|sh|x|q', w)) and bool(_PY_MARK.search(w))
    if is_py:
        chars = [NAME_CHARS.get(x) for x in sp]
        if all(chars):
            return ''.join(chars)
    # ALL-CAPS names with a vowel read better as a word ("KIKI" -> "Kiki");
    # vowel-less caps ("QWQ", "XYZ") are spelled letter by letter.
    if word.isupper() and len(word) >= 3:
        if re.search('[AEIOUY]', word):
            return word.capitalize()
        return ' '.join(word)
    # a lowercase name reads more steadily as a Name ("momo" -> "Momo")
    if word.islower() and len(word) >= 2:
        return word.capitalize()
    return word


def shape(text):
    """Her punctuation stays; digits are read one by one, pinyin names become characters."""
    t = re.sub('[Ａ-Ｚａ-ｚ０-９]', lambda m: unicodedata.normalize('NFKC', m.group()), text)
    t = re.sub(r'\d', lambda m: DIGITS[int(m.group())], t)
    return re.sub(r'[A-Za-z]+', lambda m: _latin(m.group()), t)


def tones(text, reading):
    """One syllable per Han character, '_' leaves it alone: ('阿北……你在吗', 'a1 bei3 _ _ _') -> ['阿北/(a1)(bei3)'].
    A syllable without a tone number is neutral. Anything else is not a reading and gives []."""
    syllables = reading.lower().split()
    if len(syllables) != len(HAN.findall(text)) or not all(re.fullmatch(r'[a-zü]+[1-5]?|_', x) for x in syllables):
        return []
    runs, word, spoken, left = [], '', '', iter(syllables)
    for ch in text + ' ':
        syllable = next(left) if HAN.match(ch) else '_'
        if syllable != '_':
            word += ch
            spoken += f"({syllable.replace('ü', 'v')}{'' if syllable[-1].isdigit() else '5'})"
        elif word:
            runs.append(f'{word}/{spoken}')
            word = spoken = ''
    return list(dict.fromkeys(runs))

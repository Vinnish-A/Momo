"""Text shaping for her voice: nickname clean-up, digits, Latin names,
and pinyin readings -> CosyVoice3 pronunciation-inpainting tokens.

CosyVoice3 accepts pinyin inline as special tokens, one initial plus one
toned final per syllable, written the way the syllable is spelled:
    给 (ji3)  -> [j][ǐ]      绿 (lv4) -> [l][ǜ]      乐 (yue4) -> [y][uè]
The token set lives in cosyvoice/tokenizer/tokenizer.py (CosyVoice3Tokenizer).
Neutral tone = final without a mark ([a], [e], [ian] ...).
The vocabulary also has CMU/ARPAbet tokens ([K][IY1]...), but with this
prompt they make the model babble, so they are not accepted.
"""
import re
import unicodedata

INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h',
            'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w']
TONE_MARKS = {
    'a': 'āáǎà', 'e': 'ēéěè', 'i': 'īíǐì', 'o': 'ōóǒò', 'u': 'ūúǔù', 'ü': 'ǖǘǚǜ',
}
DIGITS = '零一二三四五六七八九'
HAN = re.compile(r'[㐀-䶿一-鿿豈-﫿]')
# everything the model can voice; the rest of a nickname is dropped
KEEP = re.compile(r'[㐀-䶿一-鿿豈-﫿A-Za-z0-9゠-ヿ가-힯]')
PUNCT_KEEP = set('，。？！……、')


def _mark(final, tone):
    """put the tone mark on a pinyin final (standard orthography rules)."""
    if tone in (0, 5) or not final:
        return final
    t = tone - 1
    for v in ('a', 'e'):
        if v in final:
            return final.replace(v, TONE_MARKS[v][t], 1)
    if 'ou' in final:
        return final.replace('o', TONE_MARKS['o'][t], 1)
    for i in range(len(final) - 1, -1, -1):
        c = final[i]
        if c in TONE_MARKS:
            return final[:i] + TONE_MARKS[c][t] + final[i + 1:]
    return final


def syllable_tokens(syl, vocab=None):
    """'yue4' -> ['[y]', '[uè]'];  'lv4' -> ['[l]', '[ǜ]'].  None if not valid.
    vocab: set of allowed special tokens; missing finals fall back to neutral."""
    s = syl.strip().lower().replace('u:', 'ü').replace('v', 'ü')
    m = re.fullmatch(r'([a-zü]+)([0-5]?)', s)
    if not m:
        return None
    body, tone = m.group(1), int(m.group(2) or 5)
    ini = ''
    for i in INITIALS:
        if body.startswith(i) and len(body) > len(i):
            ini = i
            break
    fin = body[len(ini):]
    # spelling: after j q x y, ü is written u
    if ini in ('j', 'q', 'x', 'y'):
        fin = fin.replace('ü', 'u')
    if not re.fullmatch(r'[aeiouü]+(n|ng|r)?', fin):
        return None
    marked = _mark(fin, tone)
    # the tokenizer writes lüe/nüe tone 4 as [vè]
    if marked.startswith('üè'):
        marked = 'v' + marked[1:]
    toks = ([f'[{ini}]'] if ini else []) + [f'[{marked}]']
    if vocab is not None:
        if toks[-1] not in vocab:
            plain = f'[{fin}]'
            if plain in vocab:
                toks[-1] = plain
            else:
                return None
        if ini and toks[0] not in vocab:
            return None
    return toks


def _digits(run):
    return ''.join(DIGITS[int(c)] for c in run)


_PY = None
# clusters English names rarely have; a word made only of pinyin syllables
# that contains one of them is a pinyin name ("xiaoyu", "abei", "qingqing")
_PY_MARK = re.compile(r'zh|ch|sh|x|q|j|ao|ou|ui|iu|ei|ang|eng|ong|ian|uan|v')


def _pinyin_set():
    global _PY
    if _PY is None:
        try:
            from pypinyin.pinyin_dict import pinyin_dict
            from pypinyin.contrib.tone_convert import to_normal
            _PY = {n for v in pinyin_dict.values() for r in v.split(',')
                   for n in [to_normal(r).replace('ü', 'v')] if n.isascii() and n.isalpha()}
            _PY -= {'m', 'n', 'ng', 'hm', 'hng', 'ê', 'r'}
        except Exception:
            _PY = set()
    return _PY


def pinyin_split(word):
    """'xiaoyu' -> ['xiao', 'yu'] (longest-first, backtracking), or None."""
    w, ps = word.lower(), _pinyin_set()
    if not ps or not w.isalpha():
        return None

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


def _syl_char(syl):
    # no table entry: keep the Latin word (an arbitrary character could be rare and misread)
    return NAME_CHARS.get(syl)


def _latin(word, vocab=None):
    w = word.lower()
    sp = pinyin_split(w)
    h = len(w) // 2
    if len(w) >= 4 and len(w) % 2 == 0 and w[:h] == w[h:] and w[:h] in _pinyin_set():
        sp = [w[:h], w[:h]]  # reduplicated pinyin: momo, lulu, nana
        is_py = True
    else:
        is_py = bool(sp) and (len(sp) >= 2 or re.match(r'zh|ch|sh|x|q', w)) and bool(_PY_MARK.search(w))
    if is_py:
        chars = [_syl_char(x) for x in sp]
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


def clean_name(text, max_len=16, vocab=None):
    """nickname -> speakable string (Han, Latin words, kana, hangul, digits as 一二三)."""
    t = unicodedata.normalize('NFKC', text or '').strip()[:max_len]
    # hiragana -> katakana (CosyVoice3 reads Japanese from katakana)
    t = ''.join(chr(ord(c) + 0x60) if 'ぁ' <= c <= 'ゖ' else c for c in t)
    parts = []
    for tok in re.findall(r'[A-Za-z]+|\d+|.', t):
        if tok.isdigit():
            parts.append(_digits(tok))
        elif re.fullmatch(r'[A-Za-z]+', tok):
            parts.append(_latin(tok, vocab))
        elif KEEP.match(tok) or tok == 'ー':
            parts.append(tok)
        else:
            parts.append(' ')
    s = re.sub(r'\s+', ' ', ''.join(parts)).strip()
    # a space between two Han characters means nothing; keep it around Latin
    s = re.sub(r'(?<=[^A-Za-z]) (?=[^A-Za-z])', '', s)
    return s.strip()


def _norm_syl(sy):
    s = sy.strip().lower().replace('u:', 'v').replace('ü', 'v')
    return s if re.search(r'\d$', s) else s + '5'


def _default_readings(name):
    """{index: 'le4'} usual reading of each Han char in context (pypinyin), or {} if unavailable."""
    try:
        from pypinyin import pinyin, Style
    except Exception:
        return {}
    idx = [i for i, c in enumerate(name) if HAN.match(c)]
    han = ''.join(name[i] for i in idx)
    py = pinyin(han, style=Style.TONE3, neutral_tone_with_five=True, errors='ignore')
    if len(py) != len(idx):
        return {}
    return {i: p[0].replace('ü', 'v') for i, p in zip(idx, py)}


def apply_reading(name, reading, vocab=None):
    """Replace Han characters of `name` with pinyin tokens from `reading`.

    reading: space/comma separated syllables with tone numbers, one per Han
    character in order. '_' or '-' or '*' keeps that character as is.
    A syllable equal to the character's usual reading (pypinyin, in context)
    is left to the model, since inpainted tokens sound a little less natural;
    end it with '!' to force inpainting anyway ('le4!').
      name='乐乐', reading='yue4 yue4'   -> '[y][uè][y][uè]'
      name='银行卡', reading='_ hang2 _' -> '银[h][áng]卡'
    A reading that already contains '[' is raw CosyVoice3 markup and replaces
    the whole name (e.g. '[m][ō][m][ō]'). ARPAbet tokens are dropped.
    Returns (text, warnings).
    """
    warns = []
    if not reading:
        return name, warns
    reading = reading.strip()
    if '[' in reading:
        # CMU/ARPAbet tokens exist in the vocabulary but make the model babble
        # (tested: 9 s of noise for [K][IY1][K][IY0]); only pinyin markup passes
        arpa = [x for x in re.findall(r'\[[^\]]+\]', reading) if re.fullmatch(r'\[[A-Z]+[0-2]?\]', x)]
        if arpa:
            warns.append('ARPAbet tokens dropped (unstable): ' + ' '.join(arpa))
            for b in arpa:
                reading = reading.replace(b, '')
        if not reading.strip():
            return name, warns
        if vocab is not None:
            bad = [x for x in re.findall(r'\[[^\]]+\]', reading) if x not in vocab]
            if bad:
                warns.append('unknown tokens dropped: ' + ' '.join(bad))
                for b in bad:
                    reading = reading.replace(b, '')
        return reading, warns
    syls = [x for x in re.split(r'[\s,，]+', reading) if x]
    default = _default_readings(name)
    out, k = [], 0
    for i, ch in enumerate(name):
        if HAN.match(ch) and k < len(syls):
            sy = syls[k]
            k += 1
            if sy in ('_', '-', '*'):
                out.append(ch)
                continue
            # the model reads the character's usual reading fine, and pinyin
            # tokens cost a little naturalness: only inpaint where it differs
            force = sy.endswith('!')
            sy = sy.rstrip('!')
            if not force and default and _norm_syl(sy) == default.get(i):
                out.append(ch)
                continue
            toks = syllable_tokens(sy, vocab)
            if toks is None:
                warns.append(f'reading {sy!r} for {ch} not usable, kept the character')
                out.append(ch)
            else:
                out.append(''.join(toks))
        else:
            out.append(ch)
    nhan = len(HAN.findall(name))
    if len(syls) != nhan:
        warns.append(f'reading has {len(syls)} syllables for {nhan} Han characters')
    return ''.join(out), warns


def count_units(text):
    """rough syllable count of shaped text: Han chars, pinyin finals, Latin words, kana, hangul."""
    toks = re.findall(r'\[([^\]]+)\]', text)
    n = sum(1 for t in toks if re.search('[aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]', t))
    rest = re.sub(r'\[[^\]]+\]', ' ', text)
    n += len(HAN.findall(rest))
    n += sum(max(1, len(re.findall('[aeiouy]+', w.lower()))) for w in re.findall(r'[A-Za-z]+', rest))
    n += len(re.findall(r'[\u30a1-\u30fa\uac00-\ud7af]', rest))
    return max(1, n)


def shape(text, style, reading=None, vocab=None):
    """Final text sent to the model for a style. Returns (text, warnings)."""
    if style == 'call':
        name = clean_name(text, vocab=vocab)
        if not name:
            return '', ['empty name after clean-up']
        body, warns = apply_reading(name, reading, vocab)
        return body + CALL_SUFFIX, warns
    # soft: a short free line; keep her punctuation, normalise digits and caps
    t = unicodedata.normalize('NFKC', text or '').strip()[:60]
    t = re.sub(r'\.{2,}', '…', t)  # NFKC turns … into ...; fold back
    t = re.sub(r'…+', '……', t)
    t = re.sub(r'\d+', lambda m: _digits(m.group()), t)
    t = re.sub(r'[A-Za-z]+', lambda m: _latin(m.group(), vocab), t)
    warns = []
    if reading:
        t, warns = apply_reading(t, reading, vocab)
    return t, warns


# chosen by listening tests, see art/v5/audio/voice/notes.md
CALL_SUFFIX = '……'

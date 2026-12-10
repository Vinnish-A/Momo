# Validate content-A files: JSON, schema, banned phrases (research §9), era tics, voices.
import json, re, sys, statistics, collections

D = '/mnt/f/monika/v5/site/data/'
ERAS = {int(k): v for k, v in json.load(open('/tmp/claude-1000/s/392772545761/scratchpad/contentA/eras.json')).items()}
problems = []
def bad(where, text, why):
    problems.append(f'[{why}] {where}: {text}')

sb = json.load(open(D + 'chat/scrollback.json', encoding='utf-8'))
ch = json.load(open(D + 'chat/chatter.json', encoding='utf-8'))
her = json.load(open(D + 'her.json', encoding='utf-8'))
mem = json.load(open(D + 'members.json', encoding='utf-8'))
print('JSON ok')

# ---------------------------------------------------------------- banned (§9)
BANNED = [
 # A
 r'作为(一个)?AI', r'作为语言模型', r'我是AI助手', r'我无法', r'抱歉', r'很高兴(为你|认识你)', r'有什么可以帮(你|您)',
 r'希望(这|对你)有帮助', r'如有需要', r'随时找我', r'请问还有', r'这是一个(很)?好(的)?问题', r'好问题', r'我理解你的感受',
 r'祝你', r'加油哦', r'记得.{0,8}哦', r'一定要.{0,8}哦', r'欢迎来到',
 # B
 r'我记下了', r'记下了', r'收到', r'明白了', r'好的明白', r'这我认', r'这话我接', r'我不接', r'我不拦', r'不再劝', r'你自己掂量',
 r'这句话稳', r'最后一句', r'一句话总结', r'说白了', r'我逐步说', r'要不要我', r'如果你(需要|想)，我可以', r'也可以(这样)?说',
 r'或者你可以', r'意思是：', r'就是说：',
 # C
 r'稳稳接住', r'接住你', r'兜住', r'我一直都在', r'我就在这里', r'我在呢', r'不躲(、)?不藏', r'不用硬撑', r'你太对了',
 r'你问到(了)?核心', r'我(真的|太)懂(你)?', r'这就够了', r'那就够了',
 # D
 r'总之', r'总而言之', r'综上所述', r'首先.*其次', r'此外', r'然而', r'因此', r'与此同时', r'值得一提', r'值得注意的是',
 r'不难看出', r'由此可见', r'事实上', r'诚然', r'于是乎', r'从而', r'一方面.*另一方面',
 # E
 r'仿佛', r'宛如', r'犹如', r'如同', r'一丝', r'一抹', r'嘴角(上扬|微扬|勾起|弯了)', r'勾起一抹', r'眨了眨眼', r'喉结滚动',
 r'心头一(暖|颤|震)', r'心中暗道', r'不禁', r'不由得', r'淡淡(地|的)', r'缓缓', r'微微', r'悄然', r'空气中弥漫',
 r'像在说今天的天气', r'岁月', r'温柔地',
 # F
 r'不是[^，。]{1,12}[，,]?(而)?是', r'并非.*而是', r'与其.*不如', r'不仅.*(更|还)', r'(不\S{1,4}，){2,}',
 r'「', r'」', r'\*\*', r'^#', r'^- ', r'^\d\.', r'：',
 # G
 r'\*[^*]{1,10}\*',
 # H
 r'TA', r'回课', r'时段', r'我会一直', r'我都记得', r'我记得你', r'我在看着你', r'逃不掉', r'我知道你在', r'一直在等你',
 # I
 r'老铁', r'家人们', r'宝子们', r'舰长', r'上舰', r'提督', r'SC', r'醒目留言', r'一键三连', r'点点关注', r'关注主播不迷路', r'礼物刷起来',
 # J + avoid
 r'yyds', r'绝绝子', r'栓Q', r'芭比Q', r'集美', r'尊嘟假嘟', r'泰酷辣', r'家人们谁懂啊', r'冲鸭', r'奥利给', r'遥遥领先',
 r'City不City', r'显眼包', r'打工人', r'班味', r'小登', r'老登', r'V我50', r'awsl', r'xswl',
 # extra: hedges and host voice we never want
 r'不过', r'其实', r'加油', r'哦$',
]
ALLOW = {'——': {'她是不是——'}, '哦$': {'不会哦', '这里只写题哦'}}  # bible-mandated exceptions; 这里只写题哦 is her.json qbox.early (lead's file, flagged in the copy report)
EMOJI = re.compile('[\U0001F300-\U0001FAFF\u2600-\u27BF]')
BRACKET = re.compile(r'[（(][^）)]{1,12}[）)]')
CJK_SPACE = re.compile(r'[\u4e00-\u9fff] [\u4e00-\u9fff]')
TIMEWORDS = re.compile(r'晚安|晚上|深夜|半夜|凌晨|早上|下午|今晚|一晚上|夜宵|午饭|早饭|晚饭|早八|上午|天亮')

def strip_mention(t):
    return re.sub(r'@\S+ ', '', t)

def check_common(where, text, era='D', current=True, timeneutral=True):
    for pat in BANNED:
        if re.search(pat, text) and text not in ALLOW.get(pat, set()):
            bad(where, text, 'banned ' + pat)
    if '——' in text and text != '她是不是——':
        bad(where, text, 'dash')
    if EMOJI.search(text):
        bad(where, text, 'emoji')
    for m in BRACKET.finditer(text):
        if m.group(0) != '（小声）':
            bad(where, text, 'bracket')
    if '（小声）' in text and not text.endswith('（小声）'):
        bad(where, text, '小声 mid-line')
    if current:
        if re.search(r'捏[，。！？～]?$', text) or '捏' in text:
            bad(where, text, 'era-B 捏')
        if '～' in text or '~' in text:
            if text != '拜拜～明天见':
                bad(where, text, 'era-B ～')
        # (user 2026-12-08) a space between clauses is how people type in chat now — no longer an era-C leak for era D
    if timeneutral and TIMEWORDS.search(text):
        bad(where, text, 'time-of-day word')

# ---------------------------------------------------------------- voices
CHAT_COMMA = re.compile(r'，|[\u4e00-\u9fff],|,[\u4e00-\u9fff]')
def voice(where, user, text, era='D'):
    # user 2026-12-08: 「新加的很多话里面用了太多逗号」— nobody types 「，」 between clauses in a 直播间: space, two messages, or rephrase
    if CHAT_COMMA.search(text): bad(where, text, 'comma in chat line')
    if user == '夜航' and text not in ('嗯', '嗯嗯', '嗯。'):
        bad(where, text, '夜航 voice')
    if user == '27' and text not in ('。', '小林别答应', '别回头', '别答应', '别传了', '看着她 她就不动', '你看了？', '她叫你名字的时候 别答应', '你们听得见吗', '小林那天也有', '那就好', '那是谁', '你还没发吧', '你没动鼠标吧', '你走的时候她一直看着你的位置', '别走 看着她'):   # plot3: 27 only warns
        bad(where, text, '27 voice')
    if user == '芝士焗饭':
        if '？' in text: bad(where, text, '芝士焗饭 full-width ？')
        if '……' in text: bad(where, text, '芝士焗饭 ……')
        if re.search('哈哈|嗯嗯|好耶|（小声）|捏|～', text): bad(where, text, '芝士焗饭 foreign tic')
        if text.endswith('。'): bad(where, text, '芝士焗饭 full stop')
    if user == '小满':
        if '?' in text or 'w' in text or '...' in text: bad(where, text, '小满 half-width/w')
        if re.search('嗯嗯|好耶|（小声）|捏|～|哈', text): bad(where, text, '小满 foreign tic')
        if text.endswith('。'): bad(where, text, '小满 full stop')
    if user == '雾雾':
        if era == 'A':
            if not text.endswith('。'): bad(where, text, 'era-A must end 。')
            if re.search('[呀啦呢吧嘛哦啊捏～]|嗯嗯|好耶|（小声）', text): bad(where, text, 'era-A particle')
        elif era == 'B':
            if not ('捏' in text or '～' in text): bad(where, text, 'era-B needs 捏/～')
            if re.search('（小声）|嗯嗯|好耶', text) or CJK_SPACE.search(text): bad(where, text, 'era-B foreign tic')
        elif era == 'C':
            if re.search('[，。！？、,.!?～…]', text): bad(where, text, 'era-C punctuation')
            if re.search('捏|（小声）|嗯嗯|好耶', text): bad(where, text, 'era-C foreign tic')
        else:
            if text.endswith('。'): bad(where, text, 'era-D full stop')
            if re.search(r'(吗|呢|什么|几|谁|哪|怎么)$', text): bad(where, text, 'question without ？')
            if 'w' in text: bad(where, text, 'her w')
            if '!' in text or '?' in text: bad(where, text, 'her half-width')
            parts = re.findall('[呀啦呢吧嘛哦]', re.sub('（小声）', '', text))
            if len(parts) > 1: bad(where, text, 'her >1 particle')

# ---------------------------------------------------------------- scrollback.today
td = sb['today']
assert 160 <= len(td) <= 240, len(td)
ts = [l['t'] for l in td]
assert ts == sorted(ts) and ts[-1] <= 6432 and ts[0] >= 0
for l in td:
    assert l['kind'] in ('viewer', 'her', 'system', 'recall'), l
    assert (l['kind'] == 'her') == (l['user'] == '雾雾'), l
    w = f"today t={l['t']} {l['user']}"
    if l['kind'] == 'system':
        assert re.fullmatch(r'\S+ 进入了直播间', l['text']), l
        continue
    check_common(w, l['text'], timeneutral=(l['text'] not in ('明天中午', '好的老师，明天中午前一定交')))
    voice(w, l['user'], l['text'])
# her opener repetition (consecutive her lines starting with the same 2 chars)
hl = [l['text'] for l in td if l['kind'] == 'her']
for a, b in zip(hl, hl[1:]):
    if a[:2] == b[:2] and a[:2] not in ('17',):
        bad('today opener', a + ' / ' + b, 'same opener')
xs = sum('（小声）' in x for x in hl)
cnt = collections.Counter(l['kind'] for l in td)
users = collections.Counter(l['user'] for l in td if l['kind'] in ('viewer', 'recall'))
print('today lines', len(td), dict(cnt), dict(users), '小声', xs, 'of', len(hl))
lens = [len(x) for x in hl]
print('her len median', statistics.median(lens), 'min', min(lens), 'max', max(lens), 'cv', round(statistics.pstdev(lens) / statistics.mean(lens), 2))
gaps = [b - a for a, b in zip(ts, ts[1:])]
print('gaps >180s:', sum(g > 180 for g in gaps), 'max gap', max(gaps), '| lines in last 30:', [l['t'] for l in td[-30:]][0])

# ---------------------------------------------------------------- scrollback.past
days = [p['day'] for p in sb['past']]
assert days == sorted(days, reverse=True), days
for p in sb['past']:
    d0 = p['day']
    era = ERAS.get(d0) or ('A' if d0 <= 412 else 'B' if d0 <= 655 else 'C' if d0 <= 868 else 'D')   # plot3 added days 1 and 503
    n = len(p['lines'])
    if d0 != 1:
        assert 6 <= n <= 20, (p['day'], n)
    else:   # plot3: day 1, the owner's phone account asks 在吗; 41 minutes later the host account answers
        assert [(l['user'], l['text']) for l in p['lines']] == [('在吗', '在吗'), ('雾雾', '我在。')], p['lines']
    tt = [l['time'] for l in p['lines']]
    assert tt == sorted(tt), (p['day'], tt)
    for l in p['lines']:
        assert re.fullmatch(r'\d\d:\d\d', l['time'])
        assert l['kind'] in ('viewer', 'her', 'system'), l
        w = f"past {p['day']} {l['time']} {l['user']}"
        if l['kind'] == 'system':
            continue
        cur = l['user'] in ('雾雾', '夜航', '芝士焗饭', '小满', '27') and era == 'D'
        if l['user'] == '雾雾':
            check_common(w, l['text'], current=(era == 'D'), timeneutral=False)
        else:
            check_common(w, l['text'], current=cur, timeneutral=False)
        voice(w, l['user'], l['text'], era)
    print('past', p['day'], era, n, 'lines; first', p['lines'][0]['text'] if p['lines'][0]['kind'] != 'system' else p['lines'][1]['text'], '| last', p['lines'][-1]['user'], p['lines'][-1]['text'])

# ---------------------------------------------------------------- members vs bible + scrollback
bible = {'在吗': (1, '在吗', '在吗'), '橘子汽水': (350, '主播好～', '？'), '一颗柠檬': (388, '主播好', '这是什么'),
         '北北': (471, '主播晚上好', '怎么回事'), '阿柚': (590, '主播好呀', '我关了'), 'Kiki': (702, 'hello', '？？'),
         '豆浆油条': (744, '主播好', '我关了'), '小林': (503, '在吗', '谁在我后面'), '七月': (903, '来了来了', '这是什么'),
         '陈同学': (951, '主播好', '怎么回事'), '一只鹅': (997, '主播好', '我关了'), '南风': (1019, '晚上好', '？')}
names = [m['name'] for m in mem]
assert len(names) == 16 and len(set(names)) == 16
for m in mem:
    assert m['state'] in ('watching', 'offline') and 1 <= m['level'] <= 12
    if m['name'] in bible:
        jd, f, la = bible[m['name']]
        # members.json is the UI agent's file: a mismatch is reported, not fatal (plot2: 小林's last line is 我在)
        if (m['joinedDay'], m['first'], m['last']) != (jd, f, la): print('WARN members.json', m['name'], (m['joinedDay'], m['first'], m['last']), '!= bible', (jd, f, la))
        assert m['state'] == 'watching'
# each old visitor's segment: first viewer line and last line match bible
seg = {}
for p in sb['past']:
    for l in p['lines']:
        if l['kind'] == 'viewer':
            seg.setdefault(l['user'], []).append((p['day'], l['text']))
for name, (jd, f, la) in bible.items():
    lines = seg[name]
    firstday = [t for d, t in lines if d == jd]
    assert firstday[0] == f, (name, firstday[0])
    final = max(d for d, _ in lines)
    assert [t for d, t in lines if d == final][-1] == la, name
    # the last line of their final segment is the segment's last line
    segp = [p for p in sb['past'] if p['day'] == final][0]
    if name != '在吗':   # 在吗's day ends on her answer
        assert segp['lines'][-1]['user'] == name and segp['lines'][-1]['text'] == la, name
print('members ok:', len(mem))

# ---------------------------------------------------------------- chatter
for st, lo, hi, tmax in (('stage1', 10, 14, 120), ('stage2', 7, 10, 150), ('stage3', 7, 10, 150)):
    xs_ = ch[st]
    assert lo <= len(xs_) <= hi, (st, len(xs_))
    af = [x['after'] for x in xs_]
    assert af == sorted(af) and af[-1] <= tmax, (st, af)
    for x in xs_:
        check_common(st, x['text']); voice(st, x['user'], x['text'])
for u, pool in ch['pools'].items():
    for x in pool:
        check_common('pool ' + u, x); voice('pool ' + u, u, x)
    assert len(pool) == len(set(pool)), u
assert len(ch['pools']['芝士焗饭']) >= 30 and len(ch['pools']['小满']) >= 20
assert len(ch['welcome']) >= 8
for key in ('welcome', 'nudge_qbox', 'nudge_vod'):
    for x in ch[key]:
        check_common(key, x['text']); voice(key, x['user'], x['text'])
for k, v in ch['reactions'].items():
    for x in v:
        check_common('react ' + k, x['text']); voice('react ' + k, x['user'], x['text'])
for u, x in ch['last'].items():
    check_common('last', x); voice('last', u, x)
if not ch.get('xiaoman_cut'): problems.append('chatter.xiaoman_cut missing')   # lead rewrites it for plot2; only presence is checked here
print('chatter ok: stage', [len(ch[s]) for s in ('stage1', 'stage2', 'stage3')], 'pools', {k: len(v) for k, v in ch['pools'].items()},
      'welcome', len(ch['welcome']), 'reactions', {k: len(v) for k, v in ch['reactions'].items()})

# ---------------------------------------------------------------- her
need = {'greet': 12, 'generic': 10, 'writing': 6, 'ai': 3, 'break': 5, 'back': 5, 'gift_thanks': 3, 'stage4': 10, 'away_return': 3}
for k, n in need.items():
    assert len(her[k]) >= n, (k, len(her[k]))
    assert len(her[k]) == len(set(her[k])), k
assert her['injection'] == ['？'] and '拜拜～明天见' not in her['bye'] and len(her['bye']) == 3
assert her['idle_zaima'] == '在吗' and her['typo_fix_format'] == '*{char}' and her['follow_thanks'] == '谢谢关注'
for k in ('yesno', 'why', 'when', 'where', 'who', 'what', 'how', 'other'):
    assert len(her['qbox'][k]) >= 3, k
allher = []
for k, v in her.items():
    if k == 'poem17': continue   # handwriting on a sticky note, checked by validator B
    if isinstance(v, list): allher += [(k, x) for x in v]
    elif isinstance(v, dict):   # nested tables (qbox, intro, s3, meta…): strings, lists, and one more level (draft17_a)
        for kk, vv in v.items():
            vals = [vv] if isinstance(vv, str) else vv if isinstance(vv, list) else list(vv.values()) if isinstance(vv, dict) else []
            allher += [(k + '.' + kk, x) for x in vals if isinstance(x, str)]
    elif isinstance(v, str): allher.append((k, v))
for k, x in allher:
    if k in ('injection', 'idle_zaima'): continue   # idle_zaima is the 在吗 motif itself
    check_common('her.' + k, x.replace('{name}', '小雨'), timeneutral=not k.endswith('_night')); voice('her.' + k, '雾雾', x.replace('{name}', '小雨'))   # *_night: picked only when WW.lightNow() is night
hl2 = [x for k, x in allher]
print('her ok:', {k: (len(v) if isinstance(v, (list, dict)) else 1) for k, v in her.items()}, '小声', sum('（小声）' in x for x in hl2), 'of', len(hl2))

print()
# her.json and chatter.json belong to the lead now (2026-12-08): their problems are listed for the report, they don't fail this check
OTHER = re.compile(r'^\[[^\]]*\] (her\.|stage[123]|pool |welcome|nudge_|react |last|chatter\.)')
mine = [p for p in problems if not OTHER.search(p)]
theirs = [p for p in problems if OTHER.search(p)]
for p in theirs: print('WARN (lead-owned)', p)
print('\n'.join(mine) if mine else 'NO PROBLEMS in copy-owned files')
sys.exit(1 if mine else 0)

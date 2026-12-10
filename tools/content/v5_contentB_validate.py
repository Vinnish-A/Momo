# -*- coding: utf-8 -*-
# Self-check for content B: vods.json, qa.json, site.json.
import collections, json, re, sys

D = sys.argv[1] if len(sys.argv) > 1 else '/mnt/f/monika/v5/site/data'
errs, warns = [], []
def E(m): errs.append(m)
def W(m): warns.append(m)

vj = json.load(open(D + '/vods.json', encoding='utf-8'))
qj = json.load(open(D + '/qa.json', encoding='utf-8'))
sj = json.load(open(D + '/site.json', encoding='utf-8'))

# ---------------------------------------------------------------- banned list (research §9)
SUB = '''作为AI 作为一个AI 作为语言模型 我是AI助手 我无法 抱歉 很高兴为你 很高兴认识你 有什么可以帮你 有什么可以帮您 希望这有帮助
希望对你有帮助 如有需要 随时找我 请问还有 好问题 我理解你的感受 祝你 加油哦 欢迎来到
我记下了 记下了 收到 明白了 好的明白 这我认 这话我接 我不接 我不拦 不再劝 你自己掂量 这句话稳 最后一句 一句话总结 说白了
我逐步说 要不要我 或者你可以 意思是： 就是说：
稳稳接住 接住你 兜住 我一直都在 我就在这里 我在呢 不用硬撑 你太对了 这就够了 那就够了
总之 总而言之 综上所述 此外 然而 因此 与此同时 值得一提 值得注意的是 不难看出 由此可见 事实上 诚然 于是乎 从而
仿佛 宛如 犹如 如同 一丝 一抹 勾起一抹 眨了眨眼 喉结滚动 心中暗道 不禁 不由得 缓缓 微微 悄然 空气中弥漫 像在说今天的天气 岁月 温柔地
回课 时段 我会一直 我都记得 我记得你 我在看着你 逃不掉 我知道你在 一直在等你
老铁 家人们 宝子们 舰长 上舰 提督 醒目留言 一键三连 点点关注 关注主播不迷路 礼物刷起来
yyds 绝绝子 栓Q 芭比Q 集美 尊嘟假嘟 泰酷辣 冲鸭 奥利给 遥遥领先 显眼包 打工人 班味 awsl xswl'''.split()
RX = [
    (r'作为(一个)?AI', 'A'), (r'嘴角(上扬|微扬|勾起|弯了)', 'E'), (r'心头一(暖|颤|震)', 'E'), (r'淡淡(地|的)', 'E'),
    (r'我(真的|太)懂(你)?', 'C'), (r'你问到(了)?核心', 'C'), (r'不躲(、)?不藏', 'C'),
    (r'首先.*其次', 'D'), (r'一方面.*另一方面', 'D'), (r'如果你(需要|想)，我可以', 'B'), (r'也可以(这样)?说', 'B'),
    (r'不是[^，。]{1,12}[，,]?(而)?是', 'F'), (r'并非.*而是', 'F'), (r'与其.*不如', 'F'), (r'不仅.*(更|还)', 'F'),
    (r'(不\S{1,4}，){2,}', 'F'), (r'——', 'F'), (r'[「」]', 'F'),
    (r'\bTA\b', 'H'), (r'SC\b', 'I'),
]
STAGE_DIR = re.compile(r'[（(][^）)]{1,12}[）)]')
CJK_SPACE = re.compile(r'[一-鿿] [一-鿿]')

def banned(s, where, chat=True):
    for w in SUB:
        if w.lower() in s.lower():
            E(f'banned "{w}" in {where}: {s}')
    for rx, cat in RX:
        if re.search(rx, s):
            E(f'banned /{rx}/ ({cat}) in {where}: {s}')
    if chat:
        for m in STAGE_DIR.finditer(s):
            if m.group(0) not in ('（小声）', '（慎）'):   # （慎） is a forum caption warning, not a stage direction
                E(f'stage direction {m.group(0)} in {where}: {s}')
        if re.search(r'\*\*|^#|^- |^\d\.(?!\d)', s): E(f'markdown in {where}: {s}')
        if s.count('！') + s.count('!') > 2:
            E(f'too many ! in {where}: {s}')

# ---------------------------------------------------------------- people
JOIN = {'夜航': 817, '芝士焗饭': 935, '小满': 980, '27': 3, '橘子汽水': 350, '阿柚': 590, '小林': 503,
        '在吗': 1, '山竹': 868, '十一': 868, '一颗柠檬': 388, '北北': 471, 'Kiki': 702, '豆浆油条': 744, '七月': 903, '陈同学': 951,
        '一只鹅': 997, '南风': 1019}
LAST = {'橘子汽水': 412, '阿柚': 655, '小林': 868, '在吗': 1, '山竹': 868, '十一': 868, '一颗柠檬': 388, '北北': 471, 'Kiki': 702,
        '豆浆油条': 744, '七月': 903, '陈同学': 951, '一只鹅': 997, '南风': 1019}
# plot3 §18.4: 猎奇 tourists, anonymous handles that only ever appear in comment sections (no real names)
TOURIST = re.compile(r'^(游客\d{4}|用户_[0-9a-f]{6}|不吃香菜的|夜猫子\d{4}|吃瓜第一线)$')
EXTRAS = {'山竹', '十一'}   # 868 only: two passers-by in the clip's chat; never comment, not in the member list
VISITORS = {'在吗', '山竹', '十一', '一颗柠檬', '北北', 'Kiki', '豆浆油条', '七月', '陈同学', '一只鹅', '南风'}
H = '雾雾'

def era_of(day):
    return 'A' if day <= 412 else 'B' if day <= 655 else 'C' if day <= 868 else 'D'

PART = '呀啦呢吧嘛哦捏'
def check_her(s, era, where):
    if era == 'A':
        if not s.endswith('。'): E(f'era A line without 。 {where}: {s}')
        if any(c in s for c in PART + '～~？！'): E(f'era A particle/tic {where}: {s}')
        if CJK_SPACE.search(s): E(f'era A space {where}: {s}')
    elif era == 'B':
        if CJK_SPACE.search(s): E(f'era B CJK space {where}: {s}')
        if re.search('嗯嗯|好耶|（小声）', s): E(f'era B has D tic {where}: {s}')
    elif era == 'C':
        if re.search(r'[，。？！、～~…（）,.?!]', s): E(f'era C punctuation {where}: {s}')
        if '捏' in s: E(f'era C has 捏 {where}: {s}')
        if re.search('嗯嗯|好耶|小声', s): E(f'era C has D tic {where}: {s}')
    elif era == 'D':
        if re.search(r'～|~', s) or re.search(r'捏[，。！？～]?$', s) or CJK_SPACE.search(s):
            E(f'era D has B/C tic {where}: {s}')
        if s.endswith('。'): W(f'era D line ends with 。 {where}: {s}')
        if len(s) > 16: W(f'long her line ({len(s)}) {where}: {s}')

def check_viewer(u, s, where):
    if u == '夜航' and s not in ('嗯', '嗯嗯', '嗯。'): E(f'夜航 says more than 嗯 {where}: {s}')
    if u == '27' and s not in ('。', '小林别答应', '别回头', '别答应', '别传了'): E(f'27 says more than 。 or a warning {where}: {s}')   # plot3: 27 only warns
    if u in ('芝士焗饭', '小满', '南风', '夜航', '27', '小林'):
        if re.search(r'～|~', s) or re.search(r'捏[，。！？～]?$', s) or CJK_SPACE.search(s):
            E(f'{u} uses someone else\'s tic {where}: {s}')
    if u in ('芝士焗饭', '小满', '南风') and re.search('嗯嗯|好耶|（小声）', s):
        E(f'{u} uses a D tic {where}: {s}')
    if u == '阿柚' and re.search(r'[，。？！、～~…（）,.?!]', s):
        E(f'阿柚 uses punctuation {where}: {s}')
    if u == '阿柚' and re.search('捏|嗯嗯|好耶', s): E(f'阿柚 uses another tic {where}: {s}')
    if u == '橘子汽水' and (CJK_SPACE.search(s) or re.search('嗯嗯|好耶|（小声）', s)):
        E(f'橘子汽水 uses another tic {where}: {s}')
    if u == '小满' and re.search(r'[,?]', s): E(f'小满 half-width punctuation {where}: {s}')
    if u == '芝士焗饭' and re.search(r'[，？]', s): E(f'芝士焗饭 full-width punctuation {where}: {s}')
    if u == '芝士焗饭' and '哈哈' in s: E(f'芝士焗饭 laughs with 哈 {where}: {s}')

def hm(x): h, m = x.split(':')[:2]; return int(h) * 60 + int(m)

# ---------------------------------------------------------------- vods
FIXED = ['d1030', 'd1029', 'd1024', 'd1019', 'd1001', 'd0869', 'd0868', 'd0671', 'd0656', 'd0655', 'd0413', 'd0412', 'd0001']
TABLE = {'d1030': (1030, 'night', '3:52:10', 1204, 'D'), 'd1029': (1029, 'night', '3:41:55', 987, 'D'),
         'd1024': (1024, 'dusk', '3:58:02', 1113, 'D'), 'd1019': (1019, 'night', '3:30:47', 1350, 'D'),
         'd1001': (1001, 'night', '4:12:30', 3021, 'D'), 'd0869': (869, 'day', '3:20:16', 702, 'D'),
         'd0868': (868, 'night', '3:47:40', 655, 'C'), 'd0671': (671, 'dusk', '3:36:29', 812, 'C'),
         'd0656': (656, 'night', '3:28:05', 590, 'C'), 'd0655': (655, 'night', '3:44:51', 611, 'B'),
         'd0413': (413, 'day', '3:15:33', 433, 'B'), 'd0412': (412, 'night', '3:39:12', 468, 'A'),
         'd0001': (1, 'night', '0:47:03', 89, 'A')}
MUSIC = {'A': 'guitar', 'B': 'synth', 'C': 'synth', 'D': 'piano'}
def secs(s):
    p = [int(x) for x in s.split(':')]
    v = 0
    for x in p: v = v * 60 + x
    return v

ids = [v['id'] for v in vj['vods']]
if ids != FIXED: E(f'vod ids/order {ids}')
stats = {'replay': 0, 'pool': 0, 'comments': 0}
for v in vj['vods']:
    vid, day = v['id'], v['day']
    d, light, du, plays, era = TABLE[vid]
    if (v['day'], v['lighting'], v['durSec'], v['plays'], v['era']) != (d, light, secs(du), plays, era):
        E(f'{vid} table mismatch {v["day"], v["lighting"], v["durSec"], v["plays"], v["era"]}')
    if era_of(day) != era: E(f'{vid} era {era} vs day {day}')
    if v['music'] != MUSIC[era]: E(f'{vid} music {v["music"]}')
    if v['allowSameName'] != (vid != 'd0001'): E(f'{vid} allowSameName')
    want_title = '第一次直播' if vid == 'd0001' else '一千天！' if vid == 'd1001' else '陪你自习 · 第{}天'.format(day)   # copy review 2026-12-08
    if v['title'] != want_title: E(f'{vid} title {v["title"]}')
    # desc
    check_her(v['desc'], era, f'{vid}.desc')
    banned(v['desc'], f'{vid}.desc')
    # replay
    rp = v['replay']
    stats['replay'] += len(rp)
    n = len(rp)
    if vid == 'd0001':   # plot3 §11: an empty chair; 在吗 asks; a long silence; the host account answers 我在
        if not v.get('empty'): E('d0001 must be the empty chair')
        if [(l['user'], l['text']) for l in rp if l['kind'] == 'viewer'] != [('在吗', '在吗')]: E('d0001: only 在吗 asks')
        if any(l['kind'] == 'her' for l in rp): E('d0001: she does not answer in the first minute')
        mm = [l for m in v.get('moments', []) for l in m['lines'] if l['user'] == H]
        if [l['text'] for l in mm] != ['我在。'] or v['moments'][0]['at'] < 1200: E('d0001: 我在。 after a long silence')
    elif not (12 <= n <= 22): E(f'{vid} replay size {n}')
    ts = [l['t'] for l in rp]
    if ts != sorted(ts) or min(ts) < 0 or max(ts) > 60: E(f'{vid} replay times {ts}')
    speakers = set()
    for i, l in enumerate(rp):
        u, s, k = l['user'], l['text'], l['kind']
        where = f'{vid}.replay[{i}]'
        if k not in ('viewer', 'her', 'system'): E(f'{where} kind {k}')
        if k == 'system':
            if u: E(f'{where} system with user')
            continue
        if (u == H) != (k == 'her'): E(f'{where} her/kind mismatch')
        banned(s, where)
        if u == H: check_her(s, era, where)
        else:
            speakers.add(u)
            if u not in JOIN: E(f'{where} unknown user {u}')
            elif JOIN[u] > day: E(f'{where} {u} before join ({JOIN[u]} > {day})')
            elif u in LAST and LAST[u] < day: E(f'{where} {u} after last day')
            if u in VISITORS and JOIN[u] != day: E(f'{where} visitor {u} not on their day')
            check_viewer(u, s, where)
    # pool
    for u, lines in v['pool'].items():
        where = f'{vid}.pool[{u}]'
        stats['pool'] += len(lines)
        if u != H:
            if u not in JOIN or JOIN[u] > day or (u in LAST and LAST[u] < day): E(f'{where} not present that day')
            if u not in speakers: W(f'{where} speaks in pool but not in replay')
        if u not in ('27', '夜航') and not (8 <= len(lines) <= 15): E(f'{where} size {len(lines)}')
        if len(set(lines)) != len(lines) and u not in ('27', '夜航'): E(f'{where} duplicate lines')
        for s in lines:
            banned(s, where)
            if u == H: check_her(s, era, where)
            else: check_viewer(u, s, where)
            for bad in ('我先走了', '我关了', '这是什么', '怎么回事'):
                if s == bad: E(f'{where} pool has a last line {s}')
            if s in ('？',) and u not in ('27',): E(f'{where} lone ？ in pool')
    for u in speakers:
        if u not in v['pool']: W(f'{vid}: {u} in replay but no pool')
    # comments
    cm = v['comments']
    stats['comments'] += len(cm)
    if not (3 <= len(cm) <= 6): E(f'{vid} comments {len(cm)}')
    for i, c in enumerate(cm):
        where = f'{vid}.comments[{i}]'
        u = c['user']
        if secs(c['at']) > v['durSec']: E(f'{where} at {c["at"]} past end')
        if not re.fullmatch(r'(\d+:)?\d{1,2}:\d{2}', c['at']): E(f'{where} at format {c["at"]}')
        if TOURIST.match(u): banned(c['text'], where); continue
        if u not in JOIN: E(f'{where} unknown {u}')
        if u in LAST and LAST[u] <= day: E(f'{where} {u} gone by then (last {LAST[u]}, vod {day})')
        if u in VISITORS: E(f'{where} visitor comments')
        banned(c['text'], where)
        check_viewer(u, c['text'], where)
    # previews: the two empty chairs (copy pass 3, 2026-12-08: d0869 去倒水了 joins d1029)
    if vid == 'd1029':
        if v['preview'] != [{'at': 7985, 'img': 'empty'}]: E('d1029 preview')
        # the 「这里她是不是在看镜头」 comment was cut on review (hint comments read scripted; only d0412 and d0869 keep one):
        # the hover preview alone carries the d1029 anomaly now
        if any('看镜头' in c['text'] for c in cm): E('d1029: a comment explains the preview anomaly')
    elif vid == 'd0869':
        if v['preview'] != [{'at': 4844, 'img': 'empty'}]: E('d0869 preview')
    elif v['preview']: E(f'{vid} unexpected preview')
    # later: timed viewer lines after the first minute (progress that has to come in order)
    lt = [l['t'] for l in v.get('later', [])]
    if lt != sorted(lt) or (lt and (min(lt) <= 60 or max(lt) >= v['durSec'])): E(f'{vid} later times {lt}')
    for i, l in enumerate(v.get('later', [])):
        u, where = l['user'], f'{vid}.later[{i}]'
        if u == H or l.get('kind') != 'viewer': E(f'{where} later is for viewers')
        if u not in JOIN or JOIN[u] > day or (u in LAST and LAST[u] < day): E(f'{where} {u} not present that day')
        banned(l['text'], where); check_viewer(u, l['text'], where)
    # moments: what you can find in a replay (heat peak, scrubber hook, a burst of chat, stage acts)
    ACTS = {'hiccup', 'voice', 'mech', 'play', 'lightning', 'stare', 'stop', 'write', 'lookPast', 'sound', 'tile', 'count', 'cover'}
    seen_m = set()
    for m in v.get('moments', []):
        where = f'{vid}.moments[{m.get("id")}]'
        if m['id'] in seen_m: E(f'{where} duplicate id')
        seen_m.add(m['id'])
        if not (60 < m['at'] < v['durSec'] - 20): E(f'{where} at {m["at"]} outside the replay')
        if not (0 < m['heat'] <= 1): E(f'{where} heat {m["heat"]}')
        if m['heat'] >= 1 and m['id'] != 'xiaolin': E(f'{where} only 小林 gets the full spike')
        if not any(m['hook'] == f'{l["user"]}：{l["text"]}' for l in m['lines']): E(f'{where} hook is not one of its lines: {m["hook"]}')
        if m.get('img') not in (None, 'empty', 'realcam'): E(f'{where} img {m.get("img")}')
        if m.get('img') == 'empty' and not any(p['at'] == m['at'] for p in v['preview']): W(f'{where} empty-chair hook without a preview entry')
        aft = m.get('after')
        for i, l in enumerate(m['lines']):
            u, txt, w2 = l['user'], l['text'], f'{where}.lines[{i}]'
            if abs(l['dt']) > 60: E(f'{w2} dt {l["dt"]} too far from the moment')
            banned(txt, w2)
            if u == H:
                check_her(txt, aft['era'] if aft and l['dt'] > 0 else v['era'], w2)
                for mm in re.finditer(r'第([0-9一二三四五六七八九十]+)套', txt):
                    if mm.group(1) not in ('3', '三'): E(f'{w2} her set {mm.group(0)}')
            else:
                if u not in JOIN or JOIN[u] > day or (u in LAST and LAST[u] < day): E(f'{w2} {u} not present that day')
                elif u in VISITORS and JOIN[u] != day: E(f'{w2} visitor {u} not on their day')
                check_viewer(u, txt, w2)
        for a in m.get('acts', []):
            if a['do'] not in ACTS: E(f'{where} unknown act {a["do"]}')
            if a['do'] == 'play' and not a.get('name'): E(f'{where} play without name')
        g = {a['do']: a['dt'] for a in m.get('acts', [])}
        if aft:
            if aft['era'] not in 'ABCD' or not (6 <= len(aft.get(H, [])) <= 12): E(f'{where} after pool')
            for x in aft.get(H, []): banned(x, where + '.after'); check_her(x, aft['era'], where + '.after')
    if v.get('badge') not in (None, '高能'): E(f'{vid} badge {v.get("badge")}')
    if (v.get('badge') == '高能') != (vid == 'd0868'): E(f'{vid} 高能 badge is only for 第868天')

# plot3 §2/§11: 868 = 小林 (the clip), 412 = 橘子汽水 and the stare past the camera, 655 = 阿柚 (the same stare, briefer)
VB = {v['id']: v for v in vj['vods']}
def mom(vid, mid): return next((m for m in VB[vid].get('moments', []) if m['id'] == mid), None)
SB = json.load(open(D + '/chat/scrollback.json', encoding='utf-8'))
for vid, mid, who, last in (('d0868', 'xiaolin', '小林', '谁在我后面'), ('d0412', 'past', '橘子汽水', '？'), ('d0655', 'past', '阿柚', '我关了')):
    m = mom(vid, mid)
    if not m: E(f'{vid} moment {mid} missing'); continue
    wl = sorted([l for l in m['lines'] if l['user'] == who], key=lambda l: l['dt'])
    if not wl or wl[-1]['text'] != last: E(f'{vid} {who} last line {last}')
    end_t = m['at'] + wl[-1]['dt'] if wl else 0
    if any(l['user'] == who for x in VB[vid].get('moments', []) for l in x['lines'] if x['at'] + l['dt'] > end_t): E(f'{vid} {who} posts after {last}')
    if any(l['user'] == who for l in VB[vid].get('later', [])): E(f'{vid} {who} in later')
    if vid != 'd0868' and not any(a['do'] == 'lookPast' and a.get('ms', 0) >= (25000 if vid == 'd0412' else 12000) for a in m['acts']): E(f'{vid} she looks past the camera')
    seg = next((p for p in SB.get('past', []) if p['day'] == VB[vid]['day']), None)
    if seg:
        st0 = hm(VB[vid].get('start', '21:00'))
        if seg['lines'][-1]['user'] != who or seg['lines'][-1]['text'] != last: E(f'{vid} scrollback does not end on {who} {last}')
        elif abs(st0 + end_t / 60 - hm(seg['lines'][-1]['time'])) > 1.01: E(f'{vid} {who} {last} time differs from scrollback')
m = mom('d0412', 'past')
if m and ('橘子汽水', '她在看我后面？') not in [(l['user'], l['text']) for l in m['lines']]: E('412: 她在看我后面？')
x = mom('d0868', 'xiaolin')
if x:
    tx = [(l['user'], l['text']) for l in sorted(x['lines'], key=lambda l: l['dt'])]
    seq = [('小林', '明天开始不来了谢谢雾雾陪我一年'), ('27', '小林别答应'), ('小林', '我在'), ('小林', '我房间灯怎么闪了'), ('小林', '谁在我后面'), ('27', '别回头')]
    if [w for w in tx if w in seq] != seq: E(f'868 sequence {[w for w in tx if w in seq]}')
    if x['heat'] != 1 or not x.get('key'): E('868 spike')
    if VB['d0868'].get('viewers') != 6: E('868 starts with 6 viewers')
    A8 = sorted(x['acts'], key=lambda a: a['dt'])
    here = next(l['dt'] for l in x['lines'] if l == {'dt': l['dt'], 'user': '小林', 'text': '我在'})
    if not any(a['do'] == 'voice' and a['url'] == './audio/voice/xiaolin_call.mp3' and a['dt'] < here for a in A8): E('868: her real voice calls 小林 before 我在')
    if not any(a['do'] == 'count' and a['n'] == 7 and a['dt'] == here for a in A8): E('868: count 6 -> 7 at 我在')
    if [a['v'] for a in A8 if a['do'] == 'tile'] != ['cam', 'figure', 'turn', 'off', 'none']: E('868 tile states')
    if not any(a['do'] == 'tile' and a['v'] == 'off' and a.get('label') == '连麦已断开' for a in A8): E('868 连麦已断开')
    off = next(a['dt'] for a in A8 if a['do'] == 'tile' and a['v'] == 'off')
    if not any(a['do'] == 'mech' and a['text'] == '我在' and a['dt'] > off for a in A8): E('868: mechanical 我在 after the link drops')
    if not any(a['do'] == 'sound' for a in A8) or not any(a['do'] == 'stop' for a in A8): E('868: that sound / she stops writing')
    c8 = {c['text'] for c in VB['d0868']['comments']}
    for want in ('这段是剪的吧', '小林后来真没来过', '倒放听听'):
        if want not in c8: E(f'868 comment {want}')
# the 猎奇 forum under the clip (§18.4): the mob, one doxxing attempt shown deleted, 27 the only conscience; 13.2万 plays
c = {x['id']: x for x in vj.get('clips', [])}.get('xiaolin')
if c:
    cx = [(x['user'], x['text'], bool(x.get('deleted'))) for x in c['comments']]
    for want in ('前面的别走', '自己答应的 怪谁', '演的吧 炒作', '求原片', '他回头那下笑死'):
        if not any(t == want for _, t, _d in cx): E(f'clip forum comment {want}')
    if ('27', '别传了', False) not in cx: E('clip: 27 别传了')
    if [t for _, t, d in cx if d] != ['有人把他学校扒出来了']: E('clip: the doxxing comment, deleted')
    if c.get('plays', 0) < 100000 or c['plays'] <= max(v['plays'] for v in vj['vods']): E('clip: the most-watched video in the room')
    if (c.get('onOpen') or {}).get('text') != '又有人来看了': E('clip onOpen comment')
TT = vj['templates']
if TT.get('today_title') != '【切片】第{day}天 · {name}' or TT.get('today_by') != '芝士焗饭': E('aftermath clip title / uploader')
tc = [(x['user'], x['text']) for x in TT.get('today_comments', [])]
for want in ('又一个', '他自己答应的', '这人打字好慢', '求原片'):
    if not any(t == want for _, t in tc): E(f'aftermath comment {want}')
if ('27', '别传了') not in tc: E('aftermath: 27 别传了')
for u, t in tc:
    if not (TOURIST.match(u) or u == '27'): E(f'aftermath comment by {u}')
    banned(t, 'today_comments')
# hints elsewhere (plot3 §11): the comments
allc = [c['text'] for v in vj['vods'] for c in v['comments']]
for want in ('17题写了1031天了w', '她怎么老看镜头后面'):
    if want not in allc: E(f'comment hint {want} missing')
# she never says goodbye (plot3 §16.3), and problem 17 has taken 1031 days (§16.7)
herall = []
for v in vj['vods']:
    herall += [(v['id'], l['text']) for l in v['replay'] if l['kind'] == 'her'] + [(v['id'], x) for x in v['pool'].get(H, [])] + [(v['id'], v['desc'])]
    for m in v.get('moments', []):
        herall += [(v['id'], l['text']) for l in m['lines'] if l['user'] == H] + [(v['id'], x) for x in (m.get('after') or {}).get(H, [])]
herall += [('qa', x['a']) for x in qj['answered']] + [('qa.deleted', a) for k in qj.get('deleted', {}).get('keyed', []) for a in k['a']]
herall += [('faq', x['a']) for x in sj['faq']] + [('about', x) for x in sj['about']['notes']]
herall += [('extra', x['text']) for x in vj['templates'].get('extra_lines', [])]
for where, x in herall:
    if re.search('拜拜|再见|下次见', x): E(f'she says goodbye ({where}): {x}')
    for mm in re.finditer(r'第?([0-9]+|[一二三四五六七八九十]+)题', x):
        if mm.group(1) not in ('17', '十七'): E(f'her problem is always 17 ({where}): {x}')
# the regulars never leave early: nothing in their pools says they're off
for v in vj['vods']:
    for u, lines in v['pool'].items():
        if u in ('芝士焗饭', '小满', '夜航', '27'):
            for x in lines:
                if re.search(r'睡了|就睡|先走|先撤|撤了|下了|溜了|睡觉去|先下|我走了', x): E(f'{v["id"]} {u} leaves early: {x}')
    if v['day'] >= 935 and '芝士焗饭' not in v['pool']: W(f'{v["id"]}: 芝士焗饭 should be there to the end')
# clips: the chat card opens this (WW.vod.openClip)
CL = {c['id']: c for c in vj.get('clips', [])}
c = CL.get('xiaolin')
if not c: E('clip xiaolin missing')
else:
    if (c['vod'], c['dur'], c['durSec'], c['moment']) != ('d0868', '00:41', 41, 'xiaolin'): E(f'clip fields {c}')
    if c['title'] != '【切片】第868天 · 小林': E('clip title')
    if c.get('audio') != './audio/vod/xiaolin_clip.wav' or not c.get('reverse') or not c.get('download'): E('clip audio / 倒放 / 下载音频')
    import os
    if not os.path.exists('/mnt/f/monika/v5/site/' + c['cover'].lstrip('./')): E('clip cover file')
    m = mom('d0868', 'xiaolin')
    if m:
        # §11 beat sheet: 0 s writing, 小林's goodbye first; ends after she is back to writing and the chat's 小林？, before her next line
        first_line = min(l['dt'] for l in m['lines'])
        back = next(a['dt'] for a in m['acts'] if a['do'] == 'write')
        her_next = min([l['dt'] for l in m['lines'] if l['user'] == H and l['dt'] > back] or [999])
        end = c['from'] + c['durSec']
        if not (c['from'] < first_line <= c['from'] + 2): E(f'clip should open on 小林\'s goodbye ({c["from"]} vs {first_line})')
        if not (back + 5 <= end < her_next): E(f'clip window ends {end}: back to writing at {back}, her next line at {her_next}')
    for r in c['related']:
        if r not in VB: E(f'clip related {r}')
    for cc in c['comments']:
        if TOURIST.match(cc['user']): banned(cc['text'], 'clip comment')
        elif cc['user'] in VISITORS or cc['user'] not in JOIN: E(f'clip comment by {cc["user"]}')
        else: banned(cc['text'], 'clip comment'); check_viewer(cc['user'], cc['text'], 'clip comment')
        if secs(cc['at']) > c['durSec']: E('clip comment past end')
    banned(c['desc'], 'clip desc', chat=False)

descs = {v['id']: v['desc'] for v in vj['vods']}
for vid, want in (('d0413', '今天橘子汽水没来捏'), ('d0656', '今天阿柚没来 不知道去哪了'), ('d0869', '今天小林没来呢（小声）')):
    if descs[vid] != want: E(f'{vid} desc {descs[vid]!r} != {want!r}')
if '一千' not in descs['d1001']: E('d1001 desc must be the thousand-day stream')
if any('1000' in l['text'] for l in vj['vods'][4]['replay']) is False: E('d1001 no 1000 spam')
# each vanished regular shows up in the first minute of their last VOD, and the visitor too
for vid, who in (('d0412', '橘子汽水'), ('d0655', '阿柚'), ('d0868', '小林'), ('d1019', '南风')):
    v = next(x for x in vj['vods'] if x['id'] == vid)
    if not any(l['user'] == who for l in v['replay']): E(f'{vid} missing {who} in first minute')
nf = next(x for x in vj['vods'] if x['id'] == 'd1019')
if not any(l['user'] == '南风' and l['text'] == '晚上好' for l in nf['replay']): E('南风 first line 晚上好')
# era tics only in their era (her lines): B tics outside B, C tics outside C, D tics outside D
for v in vj['vods']:
    her = [l['text'] for l in v['replay'] if l['kind'] == 'her'] + v['pool'].get(H, []) + [v['desc']]
    blob = '\n'.join(her)
    e = v['era']
    if e != 'B' and (re.search(r'～|~', blob) or re.search(r'捏', blob)): E(f'{v["id"]} B tic outside B')
    if e != 'C' and CJK_SPACE.search(blob): E(f'{v["id"]} C tic outside C')
    if e != 'D' and re.search('嗯嗯|好耶|（小声）', blob): E(f'{v["id"]} D tic outside D')
    if e == 'B' and not re.search('捏', blob): E(f'{v["id"]} no 捏 in B')
    if e == 'C' and not CJK_SPACE.search(blob): E(f'{v["id"]} no spaces in C')
    if e == 'D' and not re.search('嗯嗯|好耶|（小声）', blob): E(f'{v["id"]} no D tic in D')
T = vj['templates']
for k in ('extra_desc',):
    if k not in T: E(f'template {k} missing')
    else: banned(T[k], 'templates.' + k); check_her(T[k], 'D', 'templates.' + k)
if 'd1032_desc_pattern' in T: E('templates.d1032_desc_pattern: no 第1032天 replay any more (plot2 §7)')
# 加更: written in advance, slots take the viewer's own words (vod.js fillTrack)
xl = T.get('extra_lines', [])
if not (8 <= len(xl) <= 14): E(f'extra_lines size {len(xl)}')
if [x['t'] for x in xl] != sorted(x['t'] for x in xl) or (xl and (xl[0]['t'] < 3 or xl[-1]['t'] > 170)): E('extra_lines times')
if sum(1 for x in xl if not re.search(r'\{', x['text'])) < 5: E('extra_lines: at least five lines must work with no slots filled')
for x in xl:
    bad = set(re.findall(r'\{(\w+)\}', x['text'])) - {'w', 'first', 'catch', 'name', 'away'}
    if bad: E(f'extra_lines slot {bad}')
    lit = re.sub(r'\{\w+\}', '', x['text'])
    if lit.strip('，'): banned(lit, 'extra_lines'); check_her(re.sub(r'\{\w+\}', '某', x['text']), 'D', 'extra_lines')
for x in T.get('afterleft_fallback', []): banned(x, 'afterleft_fallback'); check_her(x, 'D', 'afterleft_fallback')

# ---------------------------------------------------------------- qa
A = qj['answered']
if not (18 <= len(A) <= 22): E(f'qa count {len(A)}')
days = [x['daysAgo'] for x in A]
if days != sorted(days): E('qa not newest first')
if max(days) >= 162: E('qa answer older than era D')
HID = {'你那边现在几点？': '和你一样', '会露脸吗？': '不会哦', '为什么不开麦？': '嗓子不太好', '你一直在播，什么时候睡觉？': '困了就趴一会儿'}
pos = []
for i, x in enumerate(A):
    banned(x['q'], f'qa[{i}].q', chat=False)
    banned(x['a'], f'qa[{i}].a')
    check_her(x['a'], 'D', f'qa[{i}].a')
    if x['q'] in HID:
        pos.append(i)
        if x['a'] != HID[x['q']]: E(f'hidden answer {x}')
if len(pos) != 4: E(f'hidden qs {pos}')
elif min(b - a for a, b in zip(pos, pos[1:])) < 2 or pos[0] == 0: E(f'hidden qs bunched {pos}')

DL = qj.get('deleted')
if not DL: E('qa.deleted missing')
else:
    for i, k in enumerate(DL['keyed']):
        try: re.compile(k['k'])
        except re.error as ex: E(f'qa.deleted.keyed[{i}] regex {ex}')
        if not k['a']: E(f'qa.deleted.keyed[{i}] no answers')
    allA = [a for k in DL['keyed'] for a in k['a']] + [a for v in DL['type'].values() for a in v]
    for a in allA:
        banned(a, 'qa.deleted'); check_her(a, 'D', 'qa.deleted')
        if '当然' in a: E(f'qa.deleted 当然 again: {a}')
    for t in ('yesno', 'why', 'when', 'where', 'who', 'what', 'how', 'other'):
        if t not in DL['type']: E(f'qa.deleted.type {t} missing')
    probe = {'你房间里还有别人吗': '没有呀', '你是AI吗': '嗯？我是雾雾呀', '小林去哪了': '都还在呀'}
    for q, a in probe.items():
        hit = next((k for k in DL['keyed'] if re.search(k['k'], q)), None)
        if not hit or a not in hit['a']: E(f'qa.deleted {q} -> {hit and hit["a"]}')

# ---------------------------------------------------------------- site
def walk(o, path=''):
    if isinstance(o, str): yield path, o
    elif isinstance(o, list):
        for i, x in enumerate(o): yield from walk(x, f'{path}[{i}]')
    elif isinstance(o, dict):
        for k, x in o.items(): yield from walk(x, f'{path}.{k}')
for p, s in walk(sj, 'site'):
    NUM = r'(\d|\{(n|m|h|s|day|min|sec)\})'
    if re.search(NUM + r' [一-鿿]', s) and not re.search(r'21:00|热线|110|120|12356', s): E(f'number spacing {p}: {s}')
    if re.search(r'开播了|下播|播到几点|多播', s): E(f'stream start/stop wording {p}: {s}')
    # plot2 §7: the viewer is never made the host
    if re.search(r'主播：\{name\}|\{name\}的自习室', s): E(f'viewer-as-host wording {p}: {s}')
    if p.startswith('site.about.voicepack'): continue   # plot3 §16.6: a product listing of the voice-pack line titles (我记得你 is one of them)
    is_ui = p.startswith('site.ui') or p.startswith('site.privacy') or p.startswith('site.safety') or p.startswith('site.nick') \
            or p.startswith('site.notice') or p.startswith('site.footer')
    banned(s, p, chat=not is_ui)
    if not is_ui and not p.startswith('site.fanart'):
        if re.search(r'～|~', s) or CJK_SPACE.search(s) or re.search(r'捏[，。！？～]?$', s):
            E(f'era tic in her page copy {p}: {s}')
# fan-art captions follow each artist's own habit and dates
FA_BY = {}
for f in sj['fanart']:
    u = f['by']; day = 1031 - f['daysAgo']
    FA_BY[f['file']] = u
    if u not in JOIN or JOIN[u] > day or (u in LAST and LAST[u] < day): E(f'fanart {f} date outside {u} window (day {day})')
    if u not in ('橘子汽水', '在吗'): check_viewer(u, f['title'], 'fanart ' + f['file']) if u not in ('夜航', '27') else None
if FA_BY.get('fa7.jpg') != '在吗': E('fa7 must be by 在吗')
if len(sj['fanart']) != 7: E('fanart count')
ab = sj['about']
if '“雾雾”这个名字是第一位观众起的' not in ab['notes']: E('name note')
if ab['notes'].index('“雾雾”这个名字是第一位观众起的') in (0, len(ab['notes']) - 1): W('name note at an edge')
g = {x['k']: x['v'] for x in ab['gear']}
if g.get('面部捕捉') != '手机前置摄像头' or g.get('摄像头画面') != '不公开': E('gear')
fq = {x['q']: x['a'] for x in sj['faq']}
for q, a in (('为什么不开麦？', '嗓子不太好，打字也挺好的'), ('会露脸吗？', '不会哦'), ('24小时都在播吗？', '嗯，困了就趴一会儿'),
             ('可以私信吗？', '不回私信哦，有事弹幕说')):
    if fq.get(q) != a: E(f'faq {q}')
if not (8 <= len(sj['faq']) <= 10): E('faq count')
for x in sj['faq']: check_her(x['a'], 'D', 'faq ' + x['q'])
U = sj['ui']
EXACT = {'streamTitle': '陪你自习 · 第{day}天 · 今天也一起加油', 'tags': ['学习', '陪伴', '不露脸'], 'followCount': '1.2万粉丝',
         'quality': ['原画', '超清', '流畅'], 'latencyFmt': '延迟 {s}s', 'micMuted': '麦克风已静音', 'pinned': '主播不开麦，有事打字就好',
         'inputPh': '说点什么吧', 'qboxEntry': '匿名提问，雾雾会在直播里回答', 'qboxNote': '提交了就撤不回来啦',
         'qboxQueue': '前面还有{n}个问题', 'ended': '直播已结束', 'endcard': '直播已结束 · 本次直播{h}小时{m}分',
         'qboxSent': '放进提问箱啦', 'notifyLive': '晚自习开始了', 'notifyLiveBody': '陪你自习 · 第{day}天',
         'next': '晚上九点 · 晚自习', 'endcardNext': '晚上九点 · 晚自习'}
if 'siteNameOf' in U: E('ui.siteNameOf: the site never takes the viewer\'s name (plot2 §7)')
for k, val in EXACT.items():
    if U.get(k) != val: E(f'ui.{k} = {U.get(k)!r}')
sf = sj['safety']
blob = ''.join(sf['body'])
if '全国心理援助热线' not in blob or '12356' not in blob or '110' not in blob or '120' not in blob or sf['hotline'] != '12356':
    E('safety numbers')
if sj['schedule']['daily'][:2] != [{'time': '21:00', 'name': '晚自习', 'desc': sj['schedule']['daily'][0].get('desc')},
                                   {'time': '其他时间', 'name': '陪伴模式', 'desc': sj['schedule']['daily'][1].get('desc')}]:
    E('schedule')
if [r['cost'] for r in sj['redeem']] != [100, 200, 150, 300]: E('redeem costs')
if [e['name'] for e in sj['emotes']] != ['点头', '喝水', '晚安', '比心', '摸鱼', '加油', '困', '哭哭']: E('emotes')
if sj['contact'] != '暂不接商务合作': E('contact')

# ---------------------------------------------------------------- cross-check with agent A's scrollback
try:
    sb = json.load(open('/mnt/f/monika/v5/site/data/chat/scrollback.json', encoding='utf-8'))
except Exception as ex:
    sb = None; W(f'no scrollback to cross-check: {ex}')
if sb:
    byday = {seg['day']: seg for seg in sb.get('past', [])}
    for v in vj['vods']:
        seg = byday.get(v['day'])
        st = hm(v.get('start', '21:00'))
        if not seg: continue
        times = [hm(l['time']) for l in seg['lines'] if l.get('time')]
        times = [t if t >= st - 60 else t + 1440 for t in times]
        if min(times) < st or max(times) > st + v['durSec'] / 60: E(f'{v["id"]} scrollback times outside VOD window')
        users_seg = {l['user'] for l in seg['lines'] if l.get('kind') != 'system'}
        for u in users_seg:
            if u in LAST and u != H and not any(l['user'] == u for l in v['replay']): E(f'{v["id"]}: {u} in scrollback but not in replay')
        # a visitor's first line in the VOD lands within 2 minutes of their scrollback time
        for l in v['replay']:
            if l['user'] in VISITORS:
                first = next(x for x in seg['lines'] if x['user'] == l['user'] and x.get('kind') != 'system')
                if l['text'] == first['text'] and abs(st + l['t'] / 60 - hm(first['time'])) > 2:
                    E(f'{v["id"]}: {l["user"]} arrives at a different time from scrollback')
# her set is always the third one (bible §1; A's scrollback says 第三套 in every era)
for v in vj['vods']:
    for l in [x['text'] for x in v['replay'] if x['kind'] == 'her'] + v['pool'].get(H, []) + [v['desc']]:
        for m in re.finditer(r'第([0-9一二三四五六七八九十]+)套', l):
            if m.group(1) not in ('3', '三'): E(f'{v["id"]} her set {m.group(0)}: {l}')

# ---------------------------------------------------------------- round 2 (v5-plan-final §8.3, §8.4, §15, §6 余波)
COLLAGE = re.compile(r'^\./img/collage/(zhenrong|moreeyes|chairface|peekshot|widesmile|mirror|classphoto|emote_x)\.jpg$')
def imgs_ok(cs, where, n):
    im = [x for x in cs if x.get('img')]
    if len(im) < n: E(f'{where}: {len(im)} collage comments, want at least {n}')
    for x in im:
        if not COLLAGE.match(x['img']): E(f'{where}: collage path {x["img"]}')
        if not TOURIST.match(x['user']): E(f'{where}: collage posted by {x["user"]} (tourists post them)')
    if len({x['img'] for x in im}) != len(im): E(f'{where}: the same collage twice')
c = {x['id']: x for x in vj.get('clips', [])}.get('xiaolin')
if c: imgs_ok(c['comments'], 'clip xiaolin', 2)
imgs_ok(vj['templates'].get('today_comments', []), 'aftermath', 2)
TT = vj['templates']
if 'today_label' in TT: E('aftermath: the back-view label is gone (no behind_you)')
if not TT.get('today_hook'): E('aftermath: today_hook')

# 猜你喜欢 (UI's ui.recs)
try: rj = json.load(open(D + '/recs.json', encoding='utf-8'))
except FileNotFoundError: rj = None; E('recs.json missing')
if rj:
    it = rj['items']
    if not 9 <= len(it) <= 14: E(f'recs: {len(it)} items')
    lv = collections.Counter(x['level'] for x in it)
    if set(lv) != {0, 1, 2, 3} or lv[0] < 3: E(f'recs levels {dict(lv)}')
    if [x['level'] for x in it] != sorted(x['level'] for x in it): E('recs: sort by level')
    for x in it:
        if set(x) - {'title', 'thumb', 'plays', 'by', 'level', 'fallback'} or not all(k in x for k in ('title', 'thumb', 'plays', 'by', 'level')): E(f'recs fields {x}')
        if not isinstance(x['plays'], int) or x['plays'] < 1: E(f'recs plays {x}')
        if not x['thumb'].startswith('./img/'): E(f'recs thumb {x["thumb"]}')
        banned(x['title'], 'recs', chat=False); banned(x['by'], 'recs.by', chat=False)
        if re.search(r'\d [一-鿿]', x['title']): E(f'recs number spacing: {x["title"]}')
        if x['level'] == 0 and re.search(r'雾雾|868|1031|椅子|真容|慎', x['title']): E(f'recs level 0 is an ordinary study stream: {x["title"]}')
    tl = [x['title'] for x in it]
    for want in ('【慎入】第868天原片 未删减', '雾雾真容', '空椅子4小时', '第1031天'):
        if want not in tl: E(f'recs: {want}')
    if not any('她在看谁' in x for x in tl): E('recs: 她在看谁')

# the dead homepage (UI lays it out): iceberg, written by the owner on day 1
try: hj = json.load(open(D + '/homepage.json', encoding='utf-8'))
except FileNotFoundError: hj = None; E('homepage.json missing')
if hj:
    for k in ('title', 'marquee', 'counter', 'intro', 'links', 'guestbook', 'lastUpdate', 'diary', 'footer'):
        if k not in hj: E(f'homepage.{k}')
    if hj.get('footer') != '本站已不存在': E('homepage footer')
    if hj.get('lastUpdate') != {'day': 1, 'time': '20:52', 'text': '今天开始直播自习，有人陪着就不怕了'}: E('homepage lastUpdate')
    if len(hj.get('links', [])) != 6: E('homepage: 6 dead links')
    if not 3 <= len(hj.get('intro', [])) <= 6: E('homepage intro length')
    for x in hj.get('intro', []) + hj.get('links', []) + [hj.get('title', ''), hj.get('marquee', '')]:
        banned(x, 'homepage', chat=False)
        if re.search(r'雾雾|1031|她|我在', x): E(f'homepage (day 1, before her) says too much: {x}')
    gb = hj.get('guestbook', [])
    if not 28 <= len(gb) <= 34: E(f'homepage guestbook {len(gb)}')
    if any(x['text'] != '在吗' for x in gb): E('homepage guestbook: every entry is 在吗')
    days = [x['day'] for x in gb]
    if days != sorted(days) or days[0] != 1 or days[-1] != 1030: E(f'homepage guestbook days {days[0]}..{days[-1]}')
    if len({x['user'] for x in gb}) != len(gb): E('homepage guestbook: one entry per account')
    for x in gb:
        if not re.fullmatch(r'\d\d:\d\d', x['time']): E(f'homepage time {x}')
        if x['user'] in ('27', '芝士焗饭', '小满', '夜航', '雾雾') or TOURIST.match(x['user']): E(f'homepage guestbook: {x["user"]} would not post there')
        if x['user'] in LAST and x['user'] != '在吗' and not (JOIN[x['user']] - 2 <= x['day'] <= LAST[x['user']]): E(f'homepage guestbook: {x["user"]} on day {x["day"]}')
    dy = hj.get('diary', {})
    if dy.get('hint') != '你每天都会说的那句话' or dy.get('password') != '在吗': E('homepage diary hint / password')
    en = [e['text'] for e in dy.get('entries', [])]
    if len(en) != 3 or en[1:] != ['直播间里有人回我了。', '房间里只有我。'] or not en[0].startswith('备考计划'): E(f'homepage diary entries {en}')
    if any(e['day'] != 1 for e in dy.get('entries', [])): E('homepage diary: all on day 1')

# the poem sticky note (her.json → poem17; lead's file, this key is copy's)
hr = json.load(open(D + '/her.json', encoding='utf-8'))
pm = (hr.get('poem17') or {}).get('lines', [])
if not pm or not pm[0].startswith('17') or '设 x 为陪你的时间' not in pm or pm[-2:] != ['在吗', '我在'] or '求' not in pm: E(f'poem17 {pm}')
elif pm.index('设 x 为陪你的时间') < 2: E('poem17: real working first, then the drift')

# lines heard live must not claim it is night now (blind review 2 played at 08:00): *_night keys and beats.night are the night-only variants
NOWNIGHT = re.compile(r'这么晚|大晚上|晚上(?!九点)|深夜|半夜|凌晨|熬夜|还没睡|早点睡|晚安|早安|早上好|中午好|下午好|晚上好|天亮|今晚|明早')
def nowlines(o, path, out):
    if isinstance(o, str):
        if NOWNIGHT.search(o): out.append((path, o))
    elif isinstance(o, list):
        for i, x in enumerate(o): nowlines(x, f'{path}[{i}]', out)
    elif isinstance(o, dict):
        for k, x in o.items():
            if k.endswith('_night') or k in ('user', 'ids', '_note', 'bg', 'img') or (path == '' and k == 'night'): continue
            nowlines(x, f'{path}.{k}', out)
for f in ('beats.json', 'her.json', 'chat/chatter.json'):
    try: o = json.load(open(D + '/' + f, encoding='utf-8'))
    except FileNotFoundError: continue
    out = []; nowlines(o, '', out)
    for pth, x in out: W(f'time-of-day in live copy (lead-owned) {f}{pth}: {x}')
mj = json.load(open(D + '/music.json', encoding='utf-8'))
for x in mj.get('now', []) + mj.get('break', []):
    if NOWNIGHT.search(x['title']): E(f'music title claims a time of day: {x["title"]}')

print('stats', stats, 'qa', len(A), 'faq', len(sj['faq']), 'ui keys', len(U))
for w in warns: print('WARN', w)
for e in errs: print('ERR ', e)
print('errors:', len(errs), 'warnings:', len(warns))
sys.exit(1 if errs else 0)

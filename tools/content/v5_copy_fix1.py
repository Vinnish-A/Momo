"""Copy fixes from the independent copy review (2026-12-08, scratchpad/review/copy.md). Idempotent-ish: asserts each old line exists once."""
import json, re
D = '/mnt/f/monika/v5/site/data/'


def load(p): return json.load(open(D + p, encoding='utf-8'))
def save(p, o): json.dump(o, open(D + p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)


def swap(lst, old, new):
    i = lst.index(old)
    if new is None: lst.pop(i)
    else: lst[i] = new


CHEESE = '芝士焗饭'
def cheese_commas(t): return t.replace('，', ',')

# ---------------- her.json
h = load('her.json')
swap(h['bye'], '拜拜～明天见', '明天见')
keep = ['嗯嗯', '嗯嗯，看到了', '诶？', '嘿嘿', '哇', '好耶', '嗯，我想想', '等下，这步快算完了', '我先把17题写完',
        '诶，刚在算题，没看到', '等我写完这题', '刚喝了口可可']
h['generic'] = [x for x in h['generic'] if x in keep]
swap(h['stage4'], '第3套还剩五道', '17题后面还有五道')
save('her.json', h)

# ---------------- chat/chatter.json
c = load('chat/chatter.json')
for it in c['stage1']:
    if it['text'] == '室友回来了，又开始打游戏': it['text'] = '室友还在打游戏,耳机也没电了'
for k in ('stage1', 'stage2', 'stage3'):
    for it in c[k]:
        if it.get('user') == CHEESE: it['text'] = cheese_commas(it['text'])
        if it['text'] == '五个以上吧': it['text'] = '五篇以上吧'
cp = c['pools'][CHEESE]
for old in ['有点饿', '又想点外卖了', '突然想吃烧烤', '主播单词背了没', '番茄钟定了，然后在刷手机w', '我也定个番茄钟', '@小满 你第几套了']:
    if old in cp: cp.remove(old)
cp[:] = [cheese_commas(x) for x in cp] + ['报告第二部分写完了', '参考文献格式好烦...', '室友终于不打了', '主播17题出来没w',
                                          '这雨下了好久了', '眼睛要瞎了w', '实验数据对不上...']
xp = c['pools']['小满']
swap(xp, '线代那道还行', '21题线代还行')
swap(xp, '概率那道写完了', None)
swap(xp, '22题又不会', '22题概率又不会')
swap(xp, '对完了，118', '对完了，121')
c['welcome'] = [w for w in c['welcome'] if w['text'] != '新来的?主播不开麦的']
for w in c['welcome']:
    if w['user'] == CHEESE: w['text'] = cheese_commas(w['text'])
c['nudge_qbox'] = [{'user': CHEESE, 'text': '我上周投的提问箱还没被翻牌...'}, {'user': CHEESE, 'text': '提问箱我投了三回了,一次没翻牌w'}]
c['nudge_vod'] = [{'user': CHEESE, 'text': '@{name} 无聊可以翻翻回放,主播以前的回放挺好玩的w'}, {'user': CHEESE, 'text': '刚翻了下以前的回放,主播以前话好多w'}]
c['xiaoman_cut'] = '她是不是'
save('chat/chatter.json', c)

# ---------------- chat/scrollback.json
s = load('chat/scrollback.json')
for l in s['today']:
    if l.get('user') == CHEESE: l['text'] = cheese_commas(l['text'])
    if l['text'] == '*满': l['text'] = '写满了'
    if l.get('user') == '小满' and l['text'] == '第3套开始，冲': l['text'] = '第3套接着昨天的写'
for p in s['past']:
    for l in p.get('lines', []):
        if l.get('user') == CHEESE: l['text'] = cheese_commas(l['text'])
        l['text'] = {'下周交还来看直播w': '下周就要交了还来看直播w', '嗯嗯，复习专业课': '嗯嗯，写物理作业',
                     '你好捏～第一次来吗？': '欢迎捏～第一次来吗？'}.get(l['text'], l['text'])
save('chat/scrollback.json', s)

# ---------------- vods.json
v = load('vods.json')
HER_SWAP = {
    'd1030': {'刚去倒水了': '刚才那个雷吓死我了', '晚安，早点睡': '笔捡回来了'},
    'd1029': {'刚去倒水了': '换元那步终于看懂了', '晚安，早点睡': '今天写得好顺（小声）'},
    'd1024': {'刚去倒水了': '天快黑了', '晚安，早点睡': '错题本贴不下了', '歇五分钟吧': '胶带去哪了'},
    'd1019': {'刚去倒水了': '都一点多了', '晚安，早点睡': '两点了，你们也早点睡', '歇五分钟吧': '手好酸，甩一甩'},
    'd1001': {'刚去倒水了': '没想到有一千天（小声）', '晚安，早点睡': '明天也来写题呀'},
    'd0869': {'刚去倒水了': '下午好困（小声）', '歇五分钟吧': '雨小了点'},
    'd0655': {'刚去倒水了捏': '去接了杯水捏～'},
    'd0413': {'刚去倒水了捏': '水接好了～'},
}
CHEESE_SWAP = {'外卖洒了一半,红温了': '吃饱了,接着写报告', '我高数作业还没动w': '我电路作业还没动w', '高数作业写完一题了w': '电路作业写完一题了w',
               '奶茶洒了...': '室友又开黑了...', '我高数作业一个字没写...': '我电路作业一个字没写...'}
COMMENT_SWAP = {'考古,原来以前白天也播w': '白天也播过啊w', '考古,原来夜航那时候就在了': '原来夜航那时候就在了', '考古,一年前的主播': '翻到一年前的了w',
                '考古,这期好空': '这期好空啊', '考古,主播以前也熬这么晚w': '主播以前也熬这么晚w', '考古,这期好冷清w': '翻到这么早的了w',
                '考古，这期好安静': '白天场的回放好少见'}
TITLES = {'d1001': '一千天！'}
for x in v['vods']:
    day = x.get('day')
    if x['id'] in TITLES: x['title'] = TITLES[x['id']]
    else: x['title'] = re.sub(r'第 ([\d,]+) 天', lambda m: '第' + m.group(1).replace(',', '') + '天', x['title'])
    pool = x.get('pool') or {}
    for old, new in HER_SWAP.get(x['id'], {}).items():
        if old in pool.get('雾雾', []): swap(pool['雾雾'], old, new)
    if CHEESE in pool:
        pool[CHEESE] = [CHEESE_SWAP.get(t, t) for t in pool[CHEESE]]
        if x['id'] == 'd1030' and '外卖到了' in pool[CHEESE]: swap(pool[CHEESE], '外卖到了', '外卖还挺快')
    for l in x.get('replay', []):
        if l.get('user') == CHEESE: l['text'] = CHEESE_SWAP.get(l['text'], l['text'])
    for cm in x.get('comments', []):
        cm['text'] = COMMENT_SWAP.get(cm['text'], cm['text'])
    if x['id'] == 'd1030' and '明天开第3套' in pool.get('小满', []): swap(pool['小满'], '明天开第3套', '第3套开了个头，明天接着写')
tp = v.get('templates', {})
for k, t in list(tp.items()):
    if isinstance(t, str): tp[k] = re.sub(r'第 ([\d,{}a-z]+) 天', r'第\1天', t)
save('vods.json', v)

# ---------------- qa.json
q = load('qa.json')
for it in q['answered']:
    if it['q'] == '在写什么书呀': it['q'], it['a'] = '在刷什么卷子呀', '一套模拟卷，封面掉了，不知道哪家的'
save('qa.json', q)

# ---------------- 24 小时都在播（设定里的伏笔）：把「开播/下播」改成晚自习和趴一会儿
s = load('chat/scrollback.json')
for l in s['today']:
    if l['text'] == '开播啦' and l.get('user') == '雾雾': l['text'] = '趴了一会儿，接着写'
    if l['text'] == '主播今天几点下播': l['text'] = '主播今天写到几点'
save('chat/scrollback.json', s)
v = load('vods.json')
for x in v['vods']:
    x['desc'] = {'今天早点开，整理了一下错题本': '今天晚自习早点开，整理了一下错题本', '今天开得晚，写到两点多，手好酸': '今天晚自习开得晚，写到两点多，手好酸',
                 '傍晚开的 第三套写了一半': '傍晚 第三套写了一半'}.get(x.get('desc'), x.get('desc'))
    for l in x.get('replay', []):
        if l.get('user') == '雾雾' and l['text'] == '开播啦': l['text'] = '晚自习开始啦'
        if l.get('user') == '雾雾' and l['text'] == '今天早点开': l['text'] = '今天晚自习早点开'
    hp = (x.get('pool') or {}).get('雾雾', [])
    if '这页写完就下播' in hp: swap(hp, '这页写完就下播', '这页写完就趴会儿')
save('vods.json', v)

# ---------------- site.json
st = load('site.json')
for f in st['faq']:
    pass
st['schedule']['daily'][1]['desc'] = '挂着播，我也在写'
notes = [re.sub('。$', '', n) for n in st['about']['notes']]
notes = ['看到了就回，有时候在算题会慢点' if n.startswith('回弹幕要先停笔') else n for n in notes]
st['about']['notes'] = notes
st['privacy']['body'] = [
    '你发的弹幕、提问和取的名字会传到服务器上处理，处理完不保存，服务器也不写日志。',
    '昵称、观看进度和积分存在你的浏览器里。',
    '观看进度也会在 Cookie 里放一份，只有进度，不含昵称和弹幕。',
    '开了开播提醒的话，浏览器会给你发通知，不想要了可以在浏览器设置里关掉。',
    '本站不会用你的摄像头和麦克风，也不会读剪贴板。',
    '想清掉这些数据，点下面的按钮就行。',
]
st['notice']['text'] = '本站会在你的浏览器里保存昵称和观看进度'
st['contact'] = '暂不接商务合作'
for r in st['redeem']:
    if r['name'] == '点一首白噪音': r['name'] = '来点白噪音'
ui = st['ui']
ui.update({
    'streamTitle': '陪你自习 · 第{day}天 · 今天也一起加油', 'badgeText': '陪你自习 · 第{day}天',
    'pinned': '主播不开麦，有事打字就好', 'followThanks': '谢谢关注', 'followers': '{n}粉丝', 'followCount': '1.2万粉丝',
    'cardJoined': '加入时间', 'qboxEntry': '匿名提问，雾雾会在直播里回答', 'qboxSent': '提交好了，雾雾会在直播里回答',
    'qboxNote': '提交后不能撤回，雾雾会在直播里回答', 'blocked': '内容含有屏蔽词，发送失败',
    'slowMode': '直播间已开启慢速模式，每 10 秒可发一条', 'privacyText': '你发的弹幕、提问和名字会传到服务器上处理，处理完不保存',
})
ui.setdefault('toast', {})
ui['toast']['followThanks'] = '谢谢关注'
ui['toast']['qboxSent'] = '提交好了，雾雾会在直播里回答'
save('site.json', st)
print('ok')

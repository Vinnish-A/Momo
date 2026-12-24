"""Rendering labels only. The server supplies the actual choices and deadlines."""

import json
from pathlib import Path

ACTS = dict(I="第一幕", II="第二幕", III="第三幕", IV="第四幕", V="第五幕")
ENDINGS = {
    "dead": "Dead End（死亡黑屏）",
    "removed": "被移出直播间",
    "A": "A《一直都在》",
    "B": "B《正在输入》",
    "C": "C《意义的荒原》",
    "Ω": "Ω《光荣的进化》",
}
BEATS = {}
for number, items in [
    (
        1,
        "arrival 刚进屋，随便聊聊 poke 芝士催你发「在吗」 nudge 芝士又催了一遍 flood 公屏刷满「在吗」 tips 系统消息一张张叠上来 stare 她停下笔盯着你问在吗 hello 她回了一句我在 removed 没打招呼，被移出直播间 welcome 芝士问你是不是也要考研 exam 考研前的准备 finals 期末前的准备 visiting 她转头提醒小满",
    ),
    (2, "delivery 提问箱亮了，外卖到了楼下"),
    (3, "rooster 鸡叫了一声，没人接话"),
    (
        4,
        "request 芝士起哄让你点动作 paid_action 她在做你点的动作 laugh 她笑着解围 stretch 她起身伸了个懒腰",
    ),
    (
        5,
        "drop_pen 笔从桌上滚了下来 pen_wait 她摊开手等你还笔 catch_pen 她接过笔放回笔筒 blackout 屏幕一黑，笔回到了她手里",
    ),
    (1, "visitor 新游客当众挑衅 visitor_return 游客重新上线，头像很快灰了"),
    (2, "desync 大家说的窗帘和杯子跟你眼前的对不上"),
    (
        3,
        "compare 27发来一张截图 screenshot 他在等你核对画面 believed 他想找室友的回放 doubt 他又怀疑自己卡了 archive 列表里有几天的回放不见了 shadow 录像暂停，人影却在动 shadow_reply 要不要把看到的告诉27 confirmed 他听完沉默了一会儿 dismissed 他不再追问 anonymous 提问箱里多了一条匿名帖",
    ),
    (1, "pardon 小林的账号突然开口了"),
    (
        2,
        "downstairs 芝士说去拿外卖 early_bell 芝士的灯灭了，铃提前响了 borrowed 芝士的号在公屏报了平安 returned 芝士连回来了，私聊传来求救 knock 他家门外一直有人敲门 woken 点了，她没动 hiding 敲门声一直没停 recalled 她被你招了回来 taken 他去开门了 gone 他没有再回话 lazy 她说不想学了 rest 她在休息，可以点播 round 铃响，她拿起笔接着写",
    ),
    (3, "focus 专注力测试开始了"),
    (1, "empty 椅子空了，写字声没停 back 她又坐回来了"),
    (
        2,
        "negotiate 翻回放、提问、私聊、约暗号 walkout 27自己关了网页 realize 27终于有了回应 panic_exit 小满受惊关页 premature 有人听到暗号，提前断网了",
    ),
    (
        1,
        "clear 公屏停住，只剩你们两人 camera 她想看看你 allow 你允许了摄像头请求 deny 你拒绝了摄像头请求 memory 她提起你之前做过的事 stay1 她问你要不要留下 stay2 她又问了一次 stay3 她在等你最后的回答 automatic 灰字替你答应了 kick 她把你踢了出去 recognized 门外的声音突然贴近",
    ),
    (
        2,
        "reconnect 门外响起砸门声 half_grace 留给你的时间更少了 spill 她碰倒了笔筒 pen 笔又滚到了屏幕底端 lit 试播窗口亮了 called 你喊出了暗号 ready 试播窗口还亮着 good 她把笔插回笔筒 diary 她翻开本子 day1031 第二天晚上，又来了新人 welcome_back 你的账号发出了欢迎语 resist 输入框空了，钢琴声戛然而止",
    ),
    (
        3,
        "landing 你落在一楼门外 gate 铁门有密码盘和钥匙孔 hall 你走进一楼门厅 stairs 你在楼梯和走廊间找门 room314 314的灯亮着，屋里有人跳舞 trap 门后突然有人扑过来 ritual 她的手悬在纸面上 slip1 笔弹回纸心，门锁松了一格 slip2 门锁又松了一格 unplug 摄像头红灯熄灭",
    ),
    (
        4,
        "light 你推开门，房间明亮起来",
    ),
]:
    parts = items.split()
    assert len(parts) % 2 == 0
    for key, label in zip(parts[::2], parts[1::2]):
        BEATS[key] = f"第{number}拍，{label}"
for i in range(1, 12):
    BEATS["erase" + str(i)] = f"第2拍，抢退格第{i}轮"
CHOICES = dict(
    zaima="发在吗",
    return_pen="还笔",
    withhold="不还",
    pause="暂停回放",
    close_popup="关弹窗",
    allow="允许",
    deny="拒绝",
    back="重连",
    drag="拖笔",
    enter="进入",
    miss="错过",
    key="钥匙",
    caught="被扑倒",
    release="松手",
    cross="送走",
    gray="采纳灰字",
    silent="不答",
    no_answer="略过",
    laugh="解围",
)
KEYS = {v: k for k, v in CHOICES.items()}

LABELS = {
    "chat": "普通聊天",
    "probe_ai": "试探主播身份",
    "insufficient": "积分不足",
    "ignore_meme": "她没接这个梗",
    "room_silent": "全屋静默",
    "blood_flash": "血眼闪过",
    "pierce": "点破玩笑",
    "omen": "一语成谶",
    "echo": "原样复述",
    "taunt": "跟着起哄",
    "urge_leave": "劝人关掉网页",
    "where": "追问位置",
    "leak27": "公开私聊",
    "false": "消息不实",
    "name": "公屏点名",
    "early": "提前发出暗号",
    "plan": "公开退网计划",
    "expose": "拆穿借口",
    "real": "询问是否真人",
    "visitor_gone": "追问新游客的下落",
    "forgive": "询问是否原谅",
    "unanswered": "没人回应暗号",
    "also": "其他人同时收到暗号",
    "exam": "准备考研",
    "finals": "准备期末考试",
    "visiting": "来看看",
    "honest": "如实核对画面",
    "report_shadow": "告诉27人影还在动",
    "gray": "采纳灰字",
    "comfort": "安慰27",
    "drink": "兑换喝水",
    "paid_action": "付费点播",
    "compare": "核对截图",
    "clarify": "追问画面差异",
    "help": "继续求救",
    "no_proof": "证据不足，未立约",
    "irrelevant": "问答属实但与证据无关",
    "offline": "对方已离开",
    "unavailable": "私信无法发送",
    "tablemate_kick": "拒绝留下",
    "accept": "答应留下",
    "signal": "发出暗号",
    "evade": "回避",
    "ask_hidden": "提前追问隐藏回放",
    "ask_hidden_late": "追问隐藏回放",
    "old_pen": "核对旧笔归属",
    "inside": "确认有人能进去",
    "bind": "约好暗号",
    "farewell": "道别",
    "spoiler": "提前提到过去的事",
    "locked": "提问箱关闭",
    "probe_digit": "试探一位数字",
    "probe_again": "再次逐位试探",
    "password": "打听密码或门牌",
    "offence": "冒犯",
    "meme": "玩梗",
    "open_door": "劝芝士开门或离线",
    "away_screen": "切走画面",
    "dark_done": "提问箱小游戏获胜",
    "dark_lost": "提问箱小游戏失败",
    "box_spent": "消耗一次提问",
    "box_cooldown": "额度清零",
    "reconnected": "被踢后重新连入",
    "kick": "踢出直播间",
    "cold": "她冷淡下来",
    "warning": "她警告了你",
    "silence": "屋里没人接话",
    "look": "她看向镜头",
    "closer": "她离镜头近了一点",
    "shadow": "椅子后的影子变了",
    "empty_eye": "椅子空了，边缘露出眼睛",
    "last": "核对小林失踪前的画面",
    "habit": "核对小林的口癖",
    "exit": "灭灯",
    "found": "楼外传来惨叫",
    "calendar": "核对小满的日历",
    "alone": "核对独自送神的说法",
    "xiaolin": "追问小林的下落",
    "warn": "提醒芝士别开门",
    "unverified": "证据没对上",
    "replay": "回放私聊",
    "delivery": "询问外卖",
    "expose40": "拆穿芝士的借口",
    "lie": "拆穿外卖借口",
    "together": "提议一起退网",
    "remember": "提醒他敲门的事",
    "next": "警告对方可能是下一个",
    "confirm": "补齐证据",
    "orange": "核对橘子汽水离场",
    "exam412": "核对以前的考研记录",
    "old_pen_confirm": "佐证旧笔",
    "inside_confirm": "佐证进门条件",
    "tilt": "歪头",
    "nod": "点头",
    "think": "若有所思",
    "shake": "摇头",
    "smile": "微笑",
    "none": "没有明显动作",
}
LABELS["silent"] = "对方没有回话"
for day in ("412", "655", "868"):
    LABELS["reply_" + day] = "回放里的旧账号回复了你"
    LABELS["ask_" + day] = "追问第" + day + "天的回放"
    LABELS["dm_" + day] = "私聊第" + day + "天的旧观众"


VOCAB = Path(__file__).resolve().parents[2] / "Mogents/mogents/data/vocab.json"
LABELS.update(
    {r["id"]: r["zh"] for r in json.loads(VOCAB.read_text(encoding="utf8"))["reacts"]}
)


LABELS["laugh"] = "常驻解围，改演捧腹大笑"


def describe(key):
    if key in LABELS:
        return LABELS[key]
    base, _, who = key.rpartition("_")
    if who in ("夜航", "芝士焗饭", "小满", "27"):
        return f"{who} · {LABELS.get(base, '回应玩家')}"
    return CHOICES.get(key, "剧情互动")


PROOFS = {
    "all_firm": "C",
    "another_light": "dead",
    "alone": "A",
    "doors1": "B",
    "doors2": "dead",
}

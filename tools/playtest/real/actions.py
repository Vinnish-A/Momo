"""Only interact through player controls."""

import math
import time


class Finger:
    """手机上用真的触摸事件：页面分得清手指和鼠标。"""

    def __init__(self, p):
        self.p, self.at = p, (0, 0)
        self.cdp = p.context.new_cdp_session(p)

    def send(self, kind, points):
        self.cdp.send("Input.dispatchTouchEvent", dict(type=kind, touchPoints=points))

    def move(self, x, y):
        self.at = (x, y)
        if self.held:
            self.send("touchMove", [dict(x=x, y=y)])

    held = False

    def down(self):
        self.held = True
        self.send("touchStart", [dict(x=self.at[0], y=self.at[1])])

    def up(self):
        self.held = False
        self.send("touchEnd", [])

    def click(self, x, y):
        self.p.touchscreen.tap(x, y)


def pointer(p):
    if not p.evaluate("matchMedia('(pointer: coarse)').matches"):
        return p.mouse
    if not hasattr(p, "finger"):
        p.finger = Finger(p)
    return p.finger


def drag(p, x, y, u, v, seconds=0.35):
    mouse = pointer(p)
    mouse.move(x, y)
    mouse.down()
    try:
        if (x, y) == (u, v):
            # 原地按住时不要连续发送鼠标移动，低帧率下每次移动都可能多等一帧。
            p.wait_for_timeout(seconds * 1000)
            return
        start = time.monotonic()
        steps = max(3, int(seconds * 15))
        k = 0
        while k < steps:
            k = min(steps, max(k + 1, int((time.monotonic() - start) * 15)))
            mouse.move(x + (u - x) * k / steps, y + (v - y) * k / steps)
            remaining = start + seconds * k / steps - time.monotonic()
            if remaining > 0:
                p.wait_for_timeout(remaining * 1000)
    finally:
        mouse.up()


def pen(p, target):
    item = p.locator("#cross-pen")
    item.hover()
    p.mouse.down()
    try:
        p.wait_for_timeout(180)
        if target == "手":
            # 第一幕是她的发顶，第五幕是她伸出的手。判定范围跟着实时机位移动。
            rect = p.evaluate("WW.stage.cupCatchClientRect()")
            p.mouse.move(rect["cx"], rect["cy"], steps=6)
        else:
            card = vod(p, int(target))
            # 第 0 天亮着时一直在动，等它静止会错过拖笔时限。
            card.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
            r = card.bounding_box()
            p.mouse.move(r['x'] + r['width']/2, r['y'] + r['height']/2, steps=6)
    finally:
        p.mouse.up()


def vod(p, day):
    return p.locator(f'.vod-card[data-id="d{day or 1:04}"]:visible').first


def hold(p, key, seconds, sprint=False):
    if sprint:
        p.keyboard.down("Shift")
    p.keyboard.down(key)
    try:
        p.wait_for_timeout(seconds * 1000)
    finally:
        p.keyboard.up(key)
        if sprint:
            p.keyboard.up("Shift")


def tab(p, name, desktop):
    """The phone page has one row of tabs, the desktop page keeps them in the side column."""
    phone = p.locator(".mtab-btn:visible", has_text=name)
    phone.click() if phone.count() else p.click(desktop)


def act(p, line):
    cmd, _, arg = line.strip().partition(" ")
    parts = arg.split()
    click = p.click
    if cmd in ("查看", "弹窗", "结束", "卡住", "没看懂"):
        return
    if cmd == "等待":
        p.wait_for_timeout(float(arg) * 1000)
    elif cmd == "公屏" or cmd == "私聊" or cmd == "点播":
        if cmd == "私聊":
            who, _, arg = arg.partition(" ")
            if p.locator(".mtab-btn:visible").count():
                tab(p, "私聊", "")
            window = p.locator(f'.dm-contact[data-who="{who}"]')
            if window.count():
                window.click()
            else:
                tab(p, "弹幕", "[data-ctab=public]")
                p.locator(f'#chat .chat-list :has(> .m-av):has([data-user="{who}"]) .m-av').last.click()
                click(f'.mc-dm-btn[data-dm-target="{who}"]')
        else:
            tab(p, "弹幕", "[data-ctab=public]")
            if cmd == "点播":
                arg = "/80" if arg in ("喝水", "喝口热可可") else "/200 " + arg
        if arg:
            field = p.locator(".ci-field textarea")
            field.fill(arg)
            field.press("Enter")
    elif cmd in ("榜单", "亲密度榜"):
        if not p.locator("[data-ctab=intimacy], .mtab-btn").first.is_visible():
            click("a[data-nav=live]")
        tab(p, "榜单", "[data-ctab=intimacy]")
    elif cmd in ("提问箱", "匿名帖", "提问", "转发"):
        if not p.locator(".dlg-qbox").is_visible():
            tab(p, "提问箱", "#qbox-orb")
        if cmd == "提问":
            p.fill(".dlg-qbox textarea", arg)
            click(".qb-actions .btn-primary")
        elif cmd == "转发":
            p.locator(".qb-hist .qa").nth(int(parts[1]) - 1).locator(".qa-fwd").click()
            click(f'.qa-to [data-who="{parts[0]}"]')
    elif cmd == "直播":
        tab(p, "弹幕", "a[data-nav=live]")
    elif cmd == "搜索回放" or cmd == "回放":
        if cmd == "搜索回放" or (arg and not vod(p, int(arg)).count()):
            tab(p, "回放", "a[data-nav=vods]")
            p.fill(".va-search-in", arg)
            p.click(".va-jump-btn")
        if cmd == "回放":
            if arg:
                vod(p, int(arg)).click()
            else:
                tab(p, "回放", "a[data-nav=vods]")
    elif cmd == "回放私聊":
        title = p.locator("#vod-h").inner_text()
        who = next(user for day, user in [(412, "橘子汽水"), (655, "阿柚"), (868, "小林")] if f"第{day}天" in title)
        p.locator(f'.vod-chat .msg:has(.m-name[data-user="{who}"]) .m-av').last.click()
        field = p.locator(f'.dm-card[data-from="{who}"]:not(.is-out) .dm-inp')
        field.fill(arg)
        field.press("Enter")
    elif cmd == "暂停回放" or cmd == "播放回放":
        click(".vod-ctl > button:first-child")
    elif cmd == "跳到":
        bar = p.locator(".vod-ctl .scrub")
        t = 0
        for x in arg.split(":"):
            t = t * 60 + float(x)
        bar.click(
            position={
                "x": min(
                    bar.bounding_box()["width"] - 1,
                    t
                    * bar.bounding_box()["width"]
                    / float(bar.get_attribute("aria-valuemax")),
                ),
                "y": 5,
            }
        )
    elif cmd == "关弹窗":
        p.locator(".mwrap:visible .x:visible").last.click()
    elif cmd == "点":
        if arg.isdigit():
            p.get_by_role("button", name=arg, exact=True).first.click()
        else:
            p.get_by_text(arg, exact=True).first.click()
    elif cmd == "点击":
        pointer(p).click(*map(float, parts))
    elif cmd == "按下":
        pointer(p).move(*map(float, parts))
        pointer(p).down()
    elif cmd == "移动":
        pointer(p).move(*map(float, parts))
    elif cmd == "松开":
        pointer(p).up()
    elif cmd == "拖动":
        drag(p, *map(float, parts))
    elif cmd == "拖笔":
        pen(p, arg)
    elif cmd == "滚动":
        p.mouse.wheel(0, float(arg))
    elif cmd == "输入":
        p.keyboard.insert_text(arg)
    elif cmd == "按键":
        hold(p, parts[0], float(parts[1]) if len(parts) > 1 else 0.08)
    elif cmd in ("走", "跑"):
        hold(
            p,
            dict(前="w", 后="s", 左="a", 右="d")[parts[0]],
            float(parts[1]),
            cmd == "跑",
        )
    elif cmd in ("转身", "手电"):
        dx = math.radians(float(parts[0])) / 0.0042
        dy = math.radians(float(parts[1]) if len(parts) > 1 else 0) / 0.0038
        w, h = p.viewport_size["width"], p.viewport_size["height"]
        n = max(1, math.ceil(max(abs(dx) / (w * 0.66), abs(dy) / (h * 0.6))))
        for _ in range(n):
            drag(
                p,
                w / 2 - dx / n / 2,
                h / 2 - dy / n / 2,
                w / 2 + dx / n / 2,
                h / 2 + dy / n / 2,
                0.12,
            )
    elif cmd in ("开门", "互动", "贴听", "回头"):
        hold(
            p,
            {"贴听": "f", "回头": "q"}.get(cmd, "e"),
            float(arg or ("2.5" if cmd == "贴听" else "1.5")),
        )
    elif cmd == "密码":
        p.keyboard.type(arg, delay=120)

    else:
        raise ValueError("命令不认识，见帮助")

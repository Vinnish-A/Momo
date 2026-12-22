"""Only interact through player controls."""

import math
import time


def drag(p, x, y, u, v, seconds=0.35):
    mouse = p.mouse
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
            p.locator("#cross-pen-catch-aura").hover(force=True)
        else:
            card = vod(p, int(target))
            card.scroll_into_view_if_needed()
            card.hover(force=True)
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
            window = p.locator(f'.dm-contact[data-who="{who}"]')
            if window.count():
                window.click()
            else:
                click("[data-ctab=public]")
                p.locator(f'#chat .chat-list :has(> .m-av):has([data-user="{who}"]) .m-av').last.click()
                click(f'.mc-dm-btn[data-dm-target="{who}"]')
        else:
            click("[data-ctab=public]")
            if cmd == "点播":
                arg = "/80" if arg in ("喝水", "喝口热可可") else "/200 " + arg
        if arg:
            field = p.locator(".ci-field textarea")
            field.fill(arg)
            field.press("Enter")
    elif cmd in ("榜单", "亲密度榜"):
        click("[data-ctab=intimacy]")
    elif cmd in ("提问箱", "匿名帖", "提问", "转发"):
        if not p.locator(".dlg-qbox").is_visible():
            click("#qbox-orb")
        if cmd == "提问":
            p.fill(".dlg-qbox textarea", arg)
            click(".qb-actions .btn-primary")
        elif cmd == "转发":
            p.locator(".qb-hist .qa").nth(int(parts[1]) - 1).locator(
                "select"
            ).select_option(parts[0])
    elif cmd == "直播":
        click("a[data-nav=live]")
    elif cmd == "搜索回放" or cmd == "回放":
        if cmd == "搜索回放" or (arg and not vod(p, int(arg)).count()):
            click("a[data-nav=vods]")
            p.fill(".va-search-in", arg)
            p.click(".va-jump-btn")
        if cmd == "回放":
            if arg:
                vod(p, int(arg)).click()
            else:
                p.locator("#vod-grid").scroll_into_view_if_needed()
    elif cmd == "回放私聊":
        p.locator(".vod-dm-pill").first.click()
        p.fill(".dm-card .dm-inp", arg)
        p.press(".dm-card .dm-inp", "Enter")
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
        p.mouse.click(*map(float, parts))
    elif cmd == "按下":
        p.mouse.move(*map(float, parts))
        p.mouse.down()
    elif cmd == "移动":
        p.mouse.move(*map(float, parts))
    elif cmd == "松开":
        p.mouse.up()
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
        n = max(1, math.ceil(max(abs(dx) / 800, abs(dy) / 500)))
        for _ in range(n):
            drag(
                p,
                600 - dx / n / 2,
                410 - dy / n / 2,
                600 + dx / n / 2,
                410 + dy / n / 2,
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

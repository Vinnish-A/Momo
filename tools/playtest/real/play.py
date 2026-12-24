"""One line per player action, one JSON observation and screenshot per line."""

import argparse
import json
import tempfile
import time
from pathlib import Path

from PIL import Image, ImageStat
from playwright.sync_api import Error

from actions import act
from room import HERE, room

SCREEN = (HERE / "screen.js").read_text()
ACTS = ["I", "II", "III", "IV", "V"]
HELP = "查看 / 公屏 [内容] / 私聊 27 [内容] / 榜单 / 提问箱 / 匿名帖 / 提问 内容 / 转发 27 序号 / 回放 [天数] / 搜索回放 关键词 / 直播 / 回放私聊 内容 / 暂停回放 / 播放回放 / 跳到 分:秒 / 弹窗 / 关弹窗 / 点 按钮文字 / 点击 x y / 输入 文字 / 按键 Enter [秒] / 滚动 像素 / 拖动 x y x2 y2 [秒] / 按下 x y / 移动 x y / 松开 / 拖笔 手或天数 / 点播 动作 / 等待 秒 / 走 前后左右之一 秒 / 跑 前 秒 / 转身 水平角 [俯角] / 手电 水平角 [俯角] / 开门 / 互动 [秒] / 贴听 [秒] / 回头 [秒] / 密码 数字 / 卡住 原因 / 没看懂 内容 / 结束"


def describe(path):
    # Only sample screenshot pixels. No coordinates from the scene or door metadata.
    im = Image.open(path).convert("RGB").resize((240, 160))
    bands = [
        ImageStat.Stat(im.crop((x, 38, x + 50, 110)).convert("L")).mean[0]
        for x in (20, 95, 170)
    ]
    light = (
        "画面很暗"
        if max(bands) < 26
        else ("左边", "正前方", "右边")[bands.index(max(bands))] + "比较亮"
    )
    warm = sum(
        r > 155 and r > g * 1.12 and g > b * 1.45
        for r, g, b in im.crop((150, 85, 234, 149)).getdata()
    )
    return light + (
        "，右下方有一片黄橙色亮光。" if warm > 35 else "，右下方没看到明显的暖光。"
    )


class Game:
    def __init__(self, p, folder):
        self.p = p
        self.folder = folder
        self.i = 0
        self.times = {}
        self.stuck = []
        self.unclear = []
        self.ending = ""
        self.act = "I"
        self.p.on("pageerror", lambda e: self.stuck.append(f"第{self.i}步页面异常"))
        p.evaluate("""()=>{
          window.visitLog=window.WW?.story?.current ? [[WW.story.current.act,Date.now()]] : [];
          window.posts=[];
          window.deskLines=[];
          if(document.querySelector('#webgl-canvas')){visitLog.push(['V',Date.now()]);return;}
          WW.bus.on('ui:caption',({text})=>{
            if (document.documentElement.classList.contains('is-tablemate-clear') &&
                text && text!=='消息没发出去，请再试一次')
              deskLines.push({说话人:'寞寞', 原文:text});
          });
          new MutationObserver(changes=>{
            for(const change of changes) for(const item of change.addedNodes)
              if(item.classList?.contains('tablemate-echo'))
                deskLines.push({说话人:'玩家', 原文:item.textContent.slice(2)});
          }).observe(document.body,{childList:true,subtree:true});
          WW.bus.on('story:node',({act})=>{
            visitLog.push([act,Date.now()]);
            const post=WW.story.current?.post;
            if(Array.isArray(post)&&post.length===2&&post.every(x=>typeof x==='string'))posts.push(post.join(' / '));
          });
        }""")
        self.posts = []

    def summary(self):
        now = time.time()
        starts = list(self.times.items())
        seconds = {
            act: round((starts[i + 1][1] if i + 1 < len(starts) else now) - t, 1)
            for i, (act, t) in enumerate(starts)
        }
        result = dict(
            结局=self.ending or "尚未结局",
            各幕用时秒=seconds,
            卡住=self.stuck,
            没看懂=self.unclear,
            目录=str(self.folder),
        )
        (self.folder / "summary.json").write_text(
            json.dumps(result, ensure_ascii=False, indent=2) + "\n"
        )
        return result

    def step(self, line):
        p = self.p
        self.i += 1
        cmd, _, arg = line.partition(" ")
        error = ""
        try:
            if cmd == "新档":
                if p.locator("#launcher-home").is_visible():
                    p.click("#launcher-saves-btn")
                    p.click('.lh-slot[data-slot="1"] .lhs-open')
                    p.wait_for_function("!WW.ui.launcher.isOpen()", timeout=30000)
                if p.locator(".gt-btn").is_visible():
                    p.click(".gt-btn")
                # The story only starts once the name is in.
                p.wait_for_selector("#nk-input", timeout=30000)
                p.fill("#nk-input", arg)
                p.click(".nk-form .btn-primary")
                p.wait_for_function("!!WW.story?.current", timeout=45000)
            elif cmd == "卡住":
                self.stuck.append(f"{self.i} {arg}")
            elif cmd == "没看懂":
                self.unclear.append(f"{self.i} {arg}")
            elif cmd == "快进":
                # Moves this player's own story clock; nothing on the page is touched.
                self.ahead = getattr(self, "ahead", 0) + int(arg)
                p.context.set_extra_http_headers({"x-playtest-seconds": str(self.ahead)})
                p.evaluate("WW.story.refresh()")
            elif cmd != "帮助":
                act(p, line)
        except (ValueError, KeyError, IndexError, TypeError, Error) as e:
            error = "没有完成操作，请看当前画面和可用按钮。"
            self.stuck.append(f"{self.i} {line} {type(e).__name__}")
        p.wait_for_timeout(380)
        visits, posts = p.evaluate(
            "[window.visitLog?.splice(0)||[],window.posts?.splice(0)||[]]"
        )
        for a, ms in visits:
            if a in ACTS:
                self.times.setdefault(a, ms / 1000)
                self.act = a
        self.posts.extend(posts)
        data = p.evaluate(SCREEN)
        data["同桌对话"] = p.evaluate("window.deskLines?.splice(0)||[]")
        folder = self.folder / self.act
        folder.mkdir(exist_ok=True)
        path = folder / f"{self.i:04}.jpg"
        p.screenshot(path=path, quality=86, timeout=45000)
        if data.get("楼内"):
            data["画面"] = describe(path)
        if self.posts:
            data["已见匿名帖"] = self.posts
        if data.get("结局"):
            self.ending = data["结局"]
        if "重新连接" in data["按钮"] and not error:
            self.stuck.append(f"{self.i} 出现重新连接")
        if error:
            data["操作提示"] = error
        if self.i == 1 or cmd == "帮助":
            data["操作"] = HELP
        msg = dict(步=self.i, 截图=str(path), **{k: v for k, v in data.items() if v})
        with (self.folder / "steps.jsonl").open("a") as f:
            print(json.dumps(dict(输入=line, **msg), ensure_ascii=False), file=f)
        print(json.dumps(msg, ensure_ascii=False), flush=True)
        self.summary()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", action="store_true")
    parser.add_argument("--headed", action="store_true")
    parser.add_argument("--at")
    parser.add_argument("--phone", action="store_true")
    parser.add_argument("--name", default="青枣")
    parser.add_argument("--out", type=Path)
    opt = parser.parse_args()
    if opt.out:
        opt.out.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix="momo-run-", dir=opt.out))
    with room(opt.model, opt.headed, opt.at, opt.phone) as page:
        game = Game(page, folder)
        try:
            game.step("查看" if opt.at else "新档 " + opt.name)
            while not game.ending:
                line = input().strip()
                if line in ("退出", "结束"):
                    break
                if line:
                    game.step(line)
        except (EOFError, KeyboardInterrupt):
            pass
        finally:
            print(json.dumps(game.summary(), ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()

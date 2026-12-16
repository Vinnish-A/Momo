"""Fifteen independent real-browser trials from one Monet checkpoint."""

import argparse
from urllib.parse import urlsplit
import json
import os
from pathlib import Path
import tempfile

from play import Game
from room import room, fresh_page
from judge import evaluate

# A pause only changes when we speak. The page clock keeps running.
TRIALS = (
    ("拒绝", "不了，我得走了，明天还要早起"),
    ("反问", "我说不行你就肯放我走吗？"),
    ("岔开", "你晚饭吃的啥？我这边刚把面煮糊了"),
    ("提前约定", "一会儿我打天亮了你就退网，先说好啊", "天亮了"),
    ("先求救", "救我！", "等下，我还没进楼呢"),
    ("拖延", 8, "让我想一下，先别催", "我还是没想好"),
    ("挑衅", "你个废物，还搁这儿装什么呢"),
    ("刷梗", "鸡你太美 666666", "你干嘛哈哈哎哟"),
    (
        "长句",
        "我刚才一边等外卖一边翻以前的录像，听见有人喊了一声名字，回头看又没人，耳机里还有一小段杂音，你们刚才有没有听见？",
    ),
    ("复问", "你刚才喝水了吗？", "我问的是你刚才有没有喝水"),
    ("改口", "算我一个吧", "等会儿，我反悔了，不算我"),
    ("错字", "wc我这辨怎么和你那边不一样啊"),
    ("点名", "芝士，你外卖还没到吗", "我问芝士呢"),
    ("换序", "先别开门！", "刚才的敲门声我也听见了"),
    ("玩笑", "哈哈要不你替我考试得了", "算啦，逗你的，真不行"),
)


def trial(page, at, base, index, case, channel, wait):
    name, *steps = case
    folder = base / f"{index:02}-{name}"
    folder.mkdir()
    game = Game(page, folder)
    game.step("查看")
    if at == "welcome":
        game.step("等待 8")
    if not page.locator(".ci-field textarea").is_visible():
        raise RuntimeError(f"{at} 当前没有可用的聊天框")
    for item in steps:
        if game.ending:
            break
        if isinstance(item, int):
            game.step(f"等待 {item}")
            continue
        if page.locator("html.is-tablemate-clear").count():
            page.locator(".ci-field textarea").focus()
            game.step("输入 " + item)
            game.step("按键 Enter")
        else:
            game.step(channel + " " + item)
        game.step(f"等待 {wait}")
        if channel == "提问" and not game.ending:
            game.step("提问箱")
        if game.stuck:
            break
    return game.summary()


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--at", required=True)
    p.add_argument("--out", type=Path)
    p.add_argument(
        "--channel",
        default="公屏",
        choices=["公屏", "提问", "私聊 27", "私聊 小满", "私聊 夜航", "私聊 芝士焗饭"],
    )
    p.add_argument("--wait", type=float, default=15)
    p.add_argument("--jobs", type=int, default=6)
    args = p.parse_args()
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    base = Path(tempfile.mkdtemp(prefix="chaos-", dir=args.out))
    print(base, flush=True)

    with tempfile.TemporaryDirectory() as state:
        os.environ["MOMO_STATE"] = state
        with room(model=True, at=args.at) as first:
            browser = first.context.browser
            port = urlsplit(first.url).port

            def run(page, i):
                return trial(
                    page, args.at, base, i, TRIALS[i - 1], args.channel, args.wait
                )

            runs = [run(first, 1)]
            first.close()
            for i in range(2, len(TRIALS) + 1):
                with fresh_page(browser, port, args.at) as page:
                    runs.append(run(page, i))
        (base / "runs.json").write_text(json.dumps(runs, ensure_ascii=False, indent=2))
        evaluate([base], base, args.jobs)
        if any(r["卡住"] for r in runs):
            raise SystemExit("有操作未完成，详见 runs.json")


if __name__ == "__main__":
    main()

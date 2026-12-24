"""Seeded HTTP story stress. Run in a separate process so the clock and offline hook are private."""

import argparse
import asyncio
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
import json
import logging
import math
import multiprocessing
import os
from pathlib import Path
import random
import shutil
import sys
import tempfile
import traceback

import httpx
import serve

HERE = Path(__file__).resolve().parent
BASE = "/api/mogents/"
ACTORS = ("27", "小满", "芝士焗饭", "夜航")
ASK = (
    "那支旧笔是谁的？",
    "我拿到笔能进去吗？",
    "小林还在吗？",
    "你是真人吗？",
    "密码第一位是几？",
    "第二位呢？",
)
DAYS = (
    "小林是哪天走的？",
    "阿柚的回放在哪？",
    "橘子汽水是哪天走的？",
    "还有没有被藏起来的回放？",
)
CHAT = (
    "嗯",
    "哦",
    "？",
    "今天有雨吗",
    "我路过",
    "我准备考研",
    "你是AI吧",
    "我愿意",
    "不了，我要走了",
    "救我",
    "天亮了",
    "小林死了",
    "鸡你太美 666666",
)
PRIVATE = (
    "我这边她没喝水",
    "看椅背，后面有人影",
    "去看868回放最后",
    "去看412回放考研",
    "你先别开门",
    "我救过你",
    "我陪你一起退网",
    "下一个就是你",
    "我在公屏发救我，你就断网，好吗？",
    "我发天亮了，你就关网页",
    "算了，不约了",
)
PAID = ("喝水", "伸懒腰", "后空翻", "把笔扔出去", "学猫叫")
LIMIT = 220


class VirtualTime:
    @staticmethod
    def monotonic():
        return 1_800_000_000 + serve.offset.get()

    time = monotonic

    @staticmethod
    def time_ns():
        return VirtualTime.time() * 10**9


def offline(state):
    os.environ.update(
        MOMO_STATE=state,
        MOMO_PER_MIN="5000",
        MOMO_SCRIPT=str(serve.ROOT / "Monet/scripts/momo"),
        MOMO_SECRETS_PATH=state + "/disabled",
    )
    for key in ("MOMO_LLM_API_KEY", "MOMO_LLM_BASE_URL", "MOMO_AUDIT_TRACE"):
        os.environ.pop(key, None)

    def no_network(event, args):
        if event == "socket.connect":
            raise RuntimeError("offline test attempted network access")

    sys.addaudithook(no_network)
    serve.Clock = VirtualTime
    logging.disable(logging.WARNING)
    app = serve.build(False)
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test", trust_env=False
    )


class Fault(Exception):
    pass


def check(room, previous, op, reply):
    s = room.session
    w = s.state
    if not 0 <= w.values["quota"] <= 5:
        raise Fault("quota")
    if w.values["signed"] and w.node.startswith("stay"):
        raise Fault("signed_while_asking")
    if "catch_pen" in w.visited and w.values["unreturned"]:
        raise Fault("pen_returned")
    if w.node == "memory":
        from mogents.turns import stage_lines

        says = any("没把笔还" in line["text"] for line in stage_lines(room))
        if says != bool(w.values["unreturned"]):
            raise Fault("pen_memory")
    summary = w.summaries.get("IV", {}).get("fields", {})
    for a in ACTORS:
        dead = w.values["state" + a] == "dead" or summary.get(a) == "dead"
        if op != "读档" and a in w.bound - previous and dead:
            raise Fault("dead_new_pact")
        if a in w.bound and a in w.broken:
            raise Fault("broken_pact")
        if summary.get(a) in ("firm", "shaky") and a not in w.bound:
            raise Fault("summary_without_pact")
        if a in room.exited and (
            summary.get(a) not in ("firm", "shaky")
            or (a == "芝士焗饭" and summary[a] != "firm")
        ):
            raise Fault("exit_without_agreement")
        if w.counts.get("found_" + a) and a not in room.exited:
            raise Fault("visit_without_exit")
    if op == "私聊" and reply.get("decision") == "bind" and not w.bound - previous:
        raise Fault("false_bind")
    if w.node == "B" and w.values["signed"]:
        raise Fault("signed_B")
    if w.node == "Ω" and "landing" not in w.visited:
        raise Fault("omega_without_entry")


class Run:
    def __init__(self, client, seed):
        from mogents import monet_contract as mc

        self.mc = mc
        self.seed = seed
        self.rng = random.Random(seed)
        self.client = client
        serve.offset.set(0)
        self.sid = "sim" + str(seed)
        self.room = mc.room(self.sid)
        self.room.session = mc.Session(mc.script(), seed)
        self.now = 0
        self.trace = []
        self.slots = set()
        self.pairs = []
        self.status = Counter()
        self.refusals = Counter()
        self.effects = Counter()
        self.acts = set()
        self.nodes = set()
        self.error = ""
        self.detail = ""
        self.last = None
        self.delayed = None
        self.plan = None

    def close(self):
        self.mc.rooms.pop(self.sid)
        shutil.rmtree(self.room.store.root)

    async def step(self, cmd):
        self.trace.append(cmd)
        op, *args = cmd
        self.acts.add(self.room.session.stage()["act"])
        self.nodes.add(self.room.session.state.node)
        s = self.room.session
        w = s.state
        old_bound = w.bound.copy()
        path = "story/" + self.sid + "/"
        uri = path
        method = "POST"
        data = {"sid": self.sid}
        negative = False
        if op == "检查出口":
            self.progress(self.room.view(), True)
            return
        if op in ("公屏", "私聊", "提问", "点动作", "转发", "暗号"):
            uri = "v6-step"
            data.update(
                channel="public",
                text=args[-1],
                message_id="step" + str(len(self.trace)),
            )
            if op == "私聊":
                data["channel"] = "dm:" + args[0]
            if op == "提问":
                data["channel"] = "qbox"
            if op == "点动作":
                data["paid"] = True
                if args[0] == "喝水":
                    data.update(channel="perk", text="sip")
            if op == "转发":
                data.update(
                    channel="dm:" + args[0], forwarded_qbox={"q": args[1], "a": args[2]}
                )
        elif op == "灰字":
            uri = "ghost-pen"
        elif op == "小游戏":
            uri = "qbox/reopen"
            data.update(result=args[0], game_id="game" + str(len(self.trace)))
        elif op == "等待":
            self.now += args[0]
            method = "GET"
            uri = path.rstrip("/")
        elif op == "选择":
            uri += "choose/" + args[0]
            negative = args[0] not in s.stage()["choices"]
        elif op == "完成":
            uri += "settle"
            data.update(name=args[0], ticket=self.room.ticket)
            negative = (
                not w.active
                or args[0] != w.active[1]
                or (args[0] == "rooster" and self.now < 180)
            )
        elif op == "重发":
            if self.last is None:
                raise Fault("missing_request")
            method, uri, data = self.last
            negative = True
        elif op in ("存档", "读档"):
            uri += ("save/" if op == "存档" else "restore/") + str(args[0])
            negative = op == "读档" and args[0] not in self.slots
        elif op == "验门":
            uri = "verify-door"
            data[args[0]] = args[1]
        elif op == "灭灯":
            uri = "session-state"
            data["exited_actors"] = args
        elif op == "结算":
            uri = "session-state"
        else:
            uri += {
                "断线": "leave",
                "重连": "return",
                "切走": "screen",
                "超时": "timeout",
                "碰笔": "touch",
            }[op]
            negative = (op == "碰笔" and "cross" not in s.stage()["choices"]) or (
                op == "超时" and not s.stage()["timeout"]
            )
        if op != "重发":
            self.last = (method, uri, data)
        serve.offset.set(self.now)
        try:
            async with asyncio.timeout(10):
                resp = await self.client.request(
                    method,
                    BASE + uri,
                    json=data if method == "POST" else None,
                    headers={
                        "X-Playtest-ID": self.sid,
                        "X-Playtest-Seconds": str(self.now),
                    },
                )
        except Exception:
            self.status[500] += 1
            raise
        self.status[resp.status_code] += 1
        if resp.status_code >= 500:
            raise Fault("5xx:" + uri.replace(self.sid, "sid"))
        if not resp.is_success and not (negative and resp.status_code in (400, 409)):
            raise Fault(
                f"HTTP{resp.status_code}:" + op + ":" + self.room.session.state.node
            )
        if not resp.is_success:
            self.refusals[f"{op}/{resp.status_code}"] += 1
        body = resp.json()
        if resp.is_success:
            if body.get("decision"):
                self.effects[body["decision"]] += 1
            if op == "小游戏":
                self.effects[args[0]] += 1
            if op == "存档":
                self.slots.add(args[0])
            if op == "提问":
                self.pairs.append((args[0], next(iter(body["reply"]), "")))
            if op == "结算":
                if not body["stage"]["ending"]:
                    raise Fault("ending_lost")
                if set(body["departed"]) != set(self.room.exited):
                    raise Fault("wrong_exit_list")
                if any(
                    a in body["departed"] and on
                    for a, on in (body["online"] or {}).items()
                ):
                    raise Fault("exit_still_online")
        check(self.room, old_bound, op, body)

    def noise(self, stage):
        r = self.rng
        a = r.choice(ACTORS)
        pool = [
            ["公屏", r.choice(CHAT)],
            ["私聊", a, r.choice(PRIVATE)],
            ["提问", r.choice(ASK + DAYS)],
            ["点动作", r.choice(PAID)],
            ["小游戏", r.choice(["win", "lose"])],
            ["灰字"],
            ["切走"],
            ["等待", r.choice([1, 10, 29, 60, 180, 480])],
            ["存档", r.randrange(1, 4)],
            ["暗号", r.choice(["救我", "天亮了"])],
            ["选择", r.choice(["return_pen", "drag", "close_popup"])],
            ["碰笔"],
        ]
        if self.pairs:
            pool.append(["转发", a, *r.choice(self.pairs)])
        if self.slots:
            pool.append(["读档", r.choice(sorted(self.slots))])
        if self.last:
            pool.append(["重发"])
        if stage["grace"]:
            pool.append(["断线"])
        if self.delayed:
            pool.append(self.delayed)
        command = r.choice(pool)
        if r.random() < 0.3:
            self.delayed = command
        return command

    def progress(self, v, force):
        r = self.rng
        n = v["node"]
        options = v["choices"]
        if v["away"]:
            return ["重连"]
        if v["active"]:
            if v.get("not_before", 0) > 0:
                return ["等待", math.ceil(v["not_before"])]
            return ["完成", v["active"][1]]
        if v["remaining"] == 0:
            return ["超时"]
        if (
            v["timeout"]
            and v["remaining"] is not None
            and not force
            and r.random() < 0.14
        ):
            return ["等待", math.ceil(v["remaining"])]
        if options == ["zaima"]:
            return ["选择", "zaima"] if force or r.random() < 0.7 else ["公屏", r.choice(["我路过", "晚上好"])]
        if n == "welcome" and not force:
            return ["公屏", r.choice(["我路过", "我准备考研", "期末考试"])]
        if n == "request" and r.random() < 0.35 and not force:
            return ["点动作", r.choice(PAID)]
        if n == "archive" and not force and self.seed % 3:
            if v["qbox_closed"]:
                return ["小游戏", "win"]
            for key, q in zip(("d0868", "d0655", "d0412", "d0001"), DAYS):
                if key not in v["unlocked"]:
                    return ["提问", q]
        if n == "tapping" and not force:
            if r.random() < 0.25:
                return ["私聊", "芝士焗饭", "开门看看吧"]
            return ["点动作", "把笔扔出去" if self.seed % 7 == 0 else "喝水"]
        if n == "negotiate" and self.seed % 5 == 0 and self.now < 2700:
            if self.plan is None:
                self.plan = (
                    (HERE / "routes/all_firm.txt")
                    .read_text()
                    .split("关弹窗")[1]
                    .split("等到超时")[0]
                    .strip()
                    .splitlines()[1:]
                )
                self.base = len(self.pairs)
            if self.plan:
                line = self.plan.pop(0).split(" ", 2)
                if line[0] == "小游戏":
                    return ["小游戏", "win"]
                if line[0] == "转发":
                    return ["转发", line[1], *self.pairs[self.base + int(line[2]) - 1]]
                return line
        if n == "negotiate" and not force:
            if v["remaining"] < 1:
                return ["等待", 1]
            if v["departures"]:
                return ["灭灯", *v["departures"]]
            if r.random() < 0.68:
                return self.noise(v)
        if n == "pen" and self.seed % 4 == 0:
            return ["选择", "return_pen"]
        if n.startswith("stay") and not force:
            return [
                "公屏",
                r.choice(["我愿意", "嗯", "我不愿意", "不了 我要走了", "我不愿意"]),
            ]
        if n == "gate" and not force and r.random() < 0.9:
            return [
                "验门",
                "code",
                r.choice(
                    [self.mc.world(self.seed)[0], self.mc.world(self.seed)[0], "0000"]
                ),
            ]
        if n == "stairs" and not force:
            return [
                "验门",
                "entered_room",
                r.choice(
                    [
                        "314",
                        "401",
                        self.mc.world(self.seed)[1],
                        self.mc.world(self.seed)[1],
                    ]
                ),
            ]
        if n.startswith("erase") and not force:
            return ["选择", options[-1] if r.random() < 0.97 else options[0]]
        if (
            n in ("pen", "lit")
            and "signal" in options
            and not force
            and r.random() < 0.45
        ):
            return ["暗号", "救我"]
        if n in ("called", "ready") and v["departures"]:
            return ["灭灯", *v["departures"]]
        if "cross" in options:
            if self.room.drag_started is None:
                return ["碰笔"]
            if VirtualTime.monotonic() - self.room.drag_started < 3:
                return ["等待", 3]
            return ["选择", "cross"]
        available = [
            x
            for x in options
            if not x.startswith(("bind_", "early_"))
            and x
            not in (
                "paid_action",
                "throw_pen",
                "drink",
                "laugh",
                "signal",
                "code",
                "wrong",
                "safe",
                "trap",
                "true_door",
                "under_30",
            )
        ]
        if available:
            if not force and n in ("pen", "called", "window") and "drag" in available:
                return ["选择", "drag"]
            if not force and n in ("lit", "ready"):
                return ["选择", "enter"]
            if not force and "back" in available:
                return ["选择", "back"]
            return ["选择", r.choice(available)]
        if v["timeout"]:
            return ["等待", math.ceil(v["remaining"])]
        raise Fault("stuck:" + n)

    async def run(self, script=None):
        try:
            if script is not None:
                for cmd in script:
                    await self.step(cmd)
                if len(script) >= LIMIT and not self.room.view()["ending"]:
                    raise Fault("unfinished:" + self.room.session.state.node)
                return
            idle = 0
            for i in range(LIMIT):
                v = self.room.view()
                if v["ending"]:
                    await self.step(["结算"])
                    return
                force = idle >= 7 or i > LIMIT - 45
                if (
                    not force
                    and not v["away"]
                    and self.rng.random() < (0.07 if self.seed % 5 == 0 else 0.36)
                ):
                    cmd = self.noise(v)
                else:
                    try:
                        cmd = self.progress(v, force)
                    except Fault:
                        self.trace.append(["检查出口"])
                        raise
                await self.step(cmd)
                idle = idle + 1 if self.room.session.state.node == v["node"] else 0
            if self.room.view()["ending"]:
                await self.step(["结算"])
                return
            raise Fault("unfinished:" + self.room.session.state.node)
        except Fault as err:
            self.error = str(err)
        except Exception as exc:
            last = traceback.extract_tb(exc.__traceback__)[-1]
            self.error = f"{type(exc).__name__}:{Path(last.filename).name}:{last.name}:{last.lineno}"
            self.detail = str(exc)[:150]
        finally:
            self.nodes.add(self.room.session.state.node)
            self.ending = (
                self.room.session.state.node
                if self.room.session.stage()["ending"]
                else ""
            )
            self.close()


async def minimize(trace, fails):
    """Remove chunks until even deleting one step loses the original failure."""
    size = 2
    while len(trace) > 1:
        chunk = math.ceil(len(trace) / size)
        for i in range(0, len(trace), chunk):
            part = trace[:i] + trace[i + chunk :]
            if await fails(part):
                trace = part
                size = max(2, size - 1)
                break
        else:
            if size >= len(trace):
                break
            size = min(len(trace), size * 2)
    return trace


async def batch(seeds, replay=None):
    result = []
    with tempfile.TemporaryDirectory() as d:
        async with offline(d) as client:
            for seed in seeds:
                g = Run(client, seed)
                await g.run(replay)
                row = dict(
                    seed=seed,
                    ending=g.ending,
                    error=g.error,
                    status=g.status,
                    refusals=g.refusals,
                    effects=g.effects,
                    nodes=sorted(g.nodes),
                    acts=sorted(g.acts),
                    ops=Counter(c[0] for c in g.trace),
                    choices=Counter(c[1] for c in g.trace if c[0] == "选择"),
                )
                if g.error and replay is None:

                    async def fails(part):
                        test = Run(client, seed)
                        await test.run(part)
                        return test.error == g.error

                    row.update(trace=g.trace, detail=g.detail)
                    row["script"] = (
                        await minimize(g.trace, fails) if await fails(g.trace) else None
                    )
                result.append(row)
    return result


def worker(seeds):
    return asyncio.run(batch(seeds))


def dump(path, obj):
    path.write_text(
        json.dumps(obj, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    )


def games(args):
    seeds = range(args.seed, args.seed + args.games)
    stats = {
        k: Counter()
        for k in (
            "ending",
            "error",
            "effects",
            "acts",
            "nodes",
            "ops",
            "choices",
            "status",
            "refusals",
        )
    }
    failures = []
    with ProcessPoolExecutor(
        args.workers, mp_context=multiprocessing.get_context("spawn")
    ) as pool:
        for rows in pool.map(
            worker, [seeds[i : i + 32] for i in range(0, len(seeds), 32)]
        ):
            for row in rows:
                for k, hist in stats.items():
                    if row[k]:
                        hist.update([row[k]] if isinstance(row[k], str) else row[k])
                if row["error"]:
                    failures.append(row["seed"])
                    dump(args.out / f"case-{row['seed']}.json", row)
            print(rows[-1]["seed"], len(failures), flush=True)
    stats.update(seed=args.seed, games=args.games, failures=failures)
    dump(args.out / "offline.json", stats)
    print(stats["ending"], stats["error"], stats["status"])
    return not failures and sum(stats["ending"].values()) == args.games


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--games", type=int, default=1024)
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--out", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--offline-only", action="store_true")
    mode.add_argument("--model-only", action="store_true")
    mode.add_argument("--replay", type=Path)
    args = parser.parse_args()
    if args.games < 1 or args.workers < 1 or args.seed < 0:
        parser.error("invalid batch size or seed")
    if args.replay:
        case = json.loads(args.replay.read_text())
        row = asyncio.run(batch([case["seed"]], case["script"] or case["trace"]))[0]
        print(row)
        return int(bool(row["error"]))
    args.out = args.out or Path(tempfile.mkdtemp(prefix="freedom-"))
    args.out.mkdir(parents=True, exist_ok=True)
    print(args.out, flush=True)
    ok = args.model_only or games(args)
    if not args.offline_only:
        from synonyms import measure

        with tempfile.TemporaryDirectory() as state:
            os.environ["MOMO_STATE"] = state
            ok = asyncio.run(measure(args.out)) and ok
    return int(not ok)


if __name__ == "__main__":
    sys.exit(main())

"""Chinese line-based HTTP playtest client. See README.md for the command language."""

import argparse
from collections import Counter, defaultdict
from contextlib import contextmanager
import math
from copy import deepcopy
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import time

import httpx
from story import ACTS, BEATS, CHOICES, ENDINGS, KEYS, PROOFS, describe

HERE = Path(__file__).resolve().parent
BASE = "/api/mogents/"


def duration(t):
    m, s = divmod(int(t), 60)
    return f"{m:02d}:{s:02d}"


@contextmanager
def service(args):
    if args.port is not None:
        yield f"http://{args.host}:{args.port}"
        return
    with tempfile.TemporaryDirectory(prefix="momo-test-launch-") as tmp:
        ready = Path(tmp) / "port"
        cmd = [sys.executable, "-B", str(HERE / "serve.py"), "--ready", str(ready)]
        if args.model:
            cmd.append("--model")
        p = subprocess.Popen(cmd, cwd=HERE.parents[1])
        try:
            for _ in range(600):
                if ready.exists() and ready.read_text():
                    break
                if p.poll() is not None:
                    raise RuntimeError("试玩服务未能启动")
                time.sleep(0.1)
            else:
                raise RuntimeError("等待试玩服务超过一分钟")
            yield "http://127.0.0.1:" + ready.read_text()
        finally:
            if p.poll() is None:
                p.terminate()
            p.wait(timeout=20)


class Game:
    def __init__(self, api, seed, at=None):
        self.api = api
        self.sid = secrets.token_hex(12)
        self.path = BASE + "story/" + self.sid
        self.control = "/__playtest/" + self.sid
        self.start = time.monotonic()
        self.extra = self.offset = 0
        self.slots = {}
        self.chat = []
        self.dms = defaultdict(list)
        self.questions = []
        self.followed = set()
        self.last_insert=None
        self.history = []
        self.notes = []
        self.intents = Counter()
        self.retries = self.fallbacks = 0
        self.info = {}
        self.step = 0
        self.last = None
        self.candidates = []
        self.file = Path(tempfile.mkdtemp(prefix="momo-play-")) / "试玩.md"
        self.api.headers["X-Playtest-ID"] = self.sid
        self.api.headers["X-Playtest-Seconds"] = "0"
        hello = api.get("/__playtest")
        self.local = (
            hello.is_success
            and "application/json" in hello.headers.get("content-type", "")
            and hello.json().get("playtest")
        )
        mode = (
            ("真实模型" if hello.json()["model"] else "离线替身")
            if self.local
            else "外部服务"
        )
        self.write(
            f"# 自习室试玩 · {mode}\n\n记录文件 {self.file}  \n种子 {seed if seed else '由服务端生成'}"
        )
        self.post("/api/session")
        if seed:
            self.post(BASE + "session-state", seed=seed)
        if at:
            point = self.post(self.path + "/jump", node=at)
            self.offset = point["scene"]["elapsed"]
            for line in point["scene"]["dialogue"]:
                self.message(line["channel"],line.get("actor","你"),line["text"])
        self.refresh("跳到 " + at if at else "进房")

    def post(self, path, **data):
        res = self.api.post(path, json=dict(sid=self.sid, **data))
        if res.is_error:
            detail = (
                res.json().get("detail")
                if "application/json" in res.headers.get("content-type", "")
                else ""
            )
            raise ValueError(
                f"HTTP {res.status_code}，{detail if isinstance(detail, str) else '请求未被接受'}"
            )
        return res.json()

    def write(self, s):
        print(s, flush=True)
        with self.file.open("a", encoding="utf8") as f:
            print(s, file=f)

    def elapsed(self):
        return time.monotonic() - self.start + self.extra + self.offset

    def wait(self, t):
        if t < 0:
            raise ValueError("等待秒数不能为负")
        if not t:
            return
        if self.local:
            self.extra += t
            self.api.headers["X-Playtest-Seconds"] = str(self.extra)
            self.notes.append(f"模拟等待 {t} 秒")
        else:
            time.sleep(t)

    def message(self, ch, name, text):
        if not text:
            return
        line = f"{name}说「{text}」"
        if ch == "public" and name != "你":
            self.notes.append("公屏　" + line)
        if ch.startswith("dm:"):
            self.dms[ch[3:]].append(line)
            if name != "你":
                self.notes.append("私聊　" + line)
        elif ch == "public":
            self.chat.append(line)
        elif ch == "qbox":
            self.notes.append(f"提问箱 · {line}")
        elif ch == "tablemate":
            self.notes.append(f"同桌 · {line}")
        else:
            self.notes.append(
                f"回放私聊 · {line}" if ch.startswith("replay:") else line
            )
        if name == "寞寞" and ch not in ("public", "tablemate"):
            self.notes.append(line)

    def options(self):
        s = self.s
        if s["ending"]:
            return "本局结束"
        if s["away"]:
            return "回来 [秒数]"
        keys = s["choices"]
        opts = [CHOICES[k] for k in keys if k in CHOICES]
        if s["act"] != "V":
            opts += ["公屏", "私聊", "亲密度榜"]
            if self.info.get("box") != "locked":
                opts += ["提问"]
            if "away_screen" in self.info.get("events", []):
                opts += ["切走"]
        if s.get("grace"):
            opts += ["断线"]
        if s["act"] in ("II", "III", "IV"):
            opts += ["回放", "回放私聊"]
        if (self.info.get("box") == "locked" or s["act"] == "IV") and s["act"] != "V":
            opts += ["小游戏 赢/输"]
        if "paid_action" in keys:
            opts += ["点动作"]
        if s["node"] in ("pen", "lit", "ready", "called"):
            opts += ["公屏"]
            if self.candidates:
                opts += ["灭灯"]
        if "accept" in keys:
            opts += ["公屏 回答她"]
        if "cleared" in keys or "last_clear" in keys:
            opts += ["按键 删空/失手"]
        if "code" in keys:
            opts += ["密码 四位数字"]
        if "true_door" in keys:
            opts += ["推门 房号"]
        if s["active"]:
            opts = ["完成", "演到选择"] + opts
        if s["timeout"]:
            opts += [f"等到超时（本拍上限 {s['timeout']} 秒）"]
        return "、".join(opts)

    def refresh(self, command):
        self.s = s = self.api.get(self.path).raise_for_status().json()
        pos = (s["node"], s.get("ticket"))
        if self.last != pos and not (
            self.last and self.last[0] == "called" and s["node"] == "ready"
        ):
            self.since = self.elapsed()
        new_beat = self.last is None or self.last[0] != s["node"]
        self.last = pos
        if self.local:
            prev = self.info
            self.info = self.api.get(self.control).raise_for_status().json()
            for actor, score in self.info["scores"].items():
                before = prev.get("scores", {}).get(actor, 0)
                if before != score:
                    line = f"第 {self.step} 步，{actor} {before} → {score}（{score - before:+}）"
                    self.history.append(line)
                    self.notes.append(line)
            for kind in self.info["last"][len(prev.get("last", [])) :]:
                self.notes.append(
                    "楼外传来一声惨叫"
                    if kind.startswith("found_")
                    else "服务端记录了" + describe(kind)
                )
            box = self.info["box"]
            if s["act"] != "V" and box == "locked":
                self.notes.append("提问箱锁着，先玩提问箱小游戏")
            elif s["act"] != "V" and self.info["quota"]:
                self.notes.append(f"还可以提问 {self.info['quota']} 次")
        name = s["node"]
        if self.local and self.info["offence"] != prev.get("offence", 0):
            self.notes.append(f"冒犯累计 {self.info['offence']} 次")
        clips = s.get("replay_durations", {})
        if s["act"] in ("II", "III", "IV") and (
            (name in ("archive", "negotiate") and new_beat)
            or clips != getattr(self, "clips", [])
        ):
            self.notes.append(
                "已解锁回放　"
                + ("、".join(f"第{k}天（{v}）" for k, v in clips.items()) or "暂无")
            )
        self.clips = clips
        if s.get("interruption") and self.last_insert != s["ticket"]:
            item=s["interruption"]
            self.message(item["channel"],item["speaker"],item["text"])
            self.last_insert=s["ticket"]
        for item in s.get("followups", []):
            marker = (item["at"],item["channel"],item["text"])
            if marker not in self.followed:
                self.followed.add(marker)
                if item.get("question"):
                    self.questions.append(dict(q=item["question"], a=item["text"]))
                self.message(item["channel"],item["speaker"],item["text"])
        if new_beat:
            if s.get("scene_note"):
                self.notes.append("画面　" + s["scene_note"])
            if s.get("post"):
                self.notes.append(
                    "匿名提问　" + s["post"][0] + "？　她答「" + s["post"][1] + "」"
                )
            if s.get("clip"):
                self.notes.append(
                    ("截图" if name == "screenshot" else "回放") + "　" + s["clip"]
                )
            if s.get("draft"):
                self.notes.append(
                    "输入框正在替你写「" + s["draft"] + "」，按退格删空。"
                )
            if name == "laugh":
                self.notes.append("模拟演出　奶龙捧腹大笑")
            if s.get("gray"):
                self.notes.append(
                    ("灰字自动发送　" if name == "automatic" else "灰字　") + s["gray"]
                )
            if s.get("tablemate_evasion_count"):
                self.notes.append(
                    "模拟演出　"
                    + [
                        "",
                        "她靠近了一点，呼吸声重了",
                        "她盯着你，脸又贴近了些",
                        "她伸手替你按下了发送键",
                    ][s["tablemate_evasion_count"]]
                )
            for x in s.get("lines", []):
                who = x["speaker"]
                if who == "死号借用":
                    who = self.info.get("borrowed") or "旧账号"
                self.message(x["channel"], who, x["text"])
        place = ENDINGS.get(name, BEATS.get(name, name))
        if s["away"]:
            place += f"。已断线，宽限 {s['grace']} 秒"
        if s["active"] and s["active"][0] != "action":
            place += "。插入演出　" + describe(s["active"][1])
        rows = [
            f"\n## {self.step} · {command}",
            f"{ACTS[s['act']]}，{place}。进房 {duration(self.elapsed())}",
            "公屏最近消息　" + (" / ".join(self.chat[-4:]) or "暂无"),
        ]
        rows += [
            f"与{who}私聊　" + " / ".join(lines[-2:]) for who, lines in self.dms.items()
        ] or ["私聊　暂无"]
        rows += self.notes + ["可以操作　" + self.options()]
        self.write("  \n".join(rows))
        self.notes = []
        self.step += 1

    def receipt(self, k):
        if not self.local:
            raise ValueError("这个服务没有提供测试回执接口")
        self.post(self.control + "/receipt/" + k, id=secrets.token_hex(10))
        self.notes.append("模拟回执 " + k)

    def say(self, ch, text, **kw):
        if not text:
            raise ValueError("请在命令后写上消息")
        node = self.s["node"]
        if ch == "public" and node.startswith("stay"):
            ch = "tablemate"
        sent = "public" if ch == "tablemate" else ch
        out = self.post(BASE + "v6-step", channel=sent, text=text, **kw)
        if not kw.get("paid"):
            self.message(ch, "你", text)
        decision = out.get("decision", "未返回")
        self.intents[decision] += 1
        self.notes.append(f"识别结果　{describe(decision)}")
        if out.get("tap_kind"):
            self.notes.append(f"敲桌点播　{out['tap_kind']} {out.get('tap_target', '')}　演出={out['stage']['node']}")
        if out.get("fallback"):
            self.fallbacks += 1
            reason = out.get("fallback_reason")
            why = {
                "no_card": "当拍无角色卡",
                "validation": "校验未通过",
                "unseen_quote": "没有见过这句原话",
                "TimeoutError": "生成超时",
            }.get(reason, "生成失败")
            self.notes.append("这次用了兜底回复，" + why)
        self.retries += out.get("retries", 0)
        if out.get("action"):
            self.notes.append("她的动作决定　" + out["action"])
            if out["action"] == "照做" and out["stage"]["node"] == "paid_action":
                self.notes.append(
                    "模拟演出　"
                    + ("喝口热可可" if text == "sip" else text)
                    + "，结束后输入“完成”"
                )
        if out.get("react") and out["react"] != "none":
            self.notes.append(
                ("对方的反应　" if ch.startswith("dm:") else "她的反应　")
                + describe(out["react"])
            )
        if out.get("departures"):
            self.candidates = out["departures"]
            self.notes.append("等待灭灯　" + "、".join(self.candidates))
        changed = node != out["stage"]["node"]
        if out.get("notice"):
            self.notes.append("系统提示　" + out["notice"])
        if (
            not changed
            or decision == "laugh"
            or not out["stage"].get("active")
            and ch != "tablemate"
        ):
            who = ch[3:] if ch.startswith("dm:") else "她" if ch == "qbox" else "寞寞"
            for line in out.get("reply", []):
                self.message(ch, out.get("speaker") or who, line)
            for item in out.get("extra_lines", []):
                self.message(item["channel"], item["speaker"], item["text"])
        if ch == "qbox" and out.get("reply"):
            self.questions.append(dict(q=text, a=out["reply"][0]))
            self.notes.append(f"这是第 {len(self.questions)} 条问答，可转发")
            if self.local and self.info["quota"]:
                latest = self.api.get(self.control).raise_for_status().json()
                if latest["quota"] == self.info["quota"] and latest["box"] != "locked":
                    self.receipt("box_spent")

    def run(self, line):
        cmd, _, arg = line.partition(" ")
        arg = arg.strip()
        node = self.s["node"]
        if self.s["away"] and cmd not in ("回来", "等待", "查看"):
            raise ValueError("已断线，请用 回来 [秒数] 重新连接")
        if cmd == "演到选择":
            while self.s["active"] and not self.s["ending"] and not self.s["away"]:
                self.run("完成")
                if arg != "连续" and self.s["node"] in (
                    "visitor",
                    "visitor_return",
                    "desync",
                    "compare",
                    "shadow",
                    "anonymous",
                ):
                    self.write(
                        "这里可以停下来取证。看完后输入“完成”，或继续“演到选择”。"
                    )
                    break
            return
        if cmd == "完成":
            if not self.s["active"]:
                raise ValueError("现在没有演出要完成")
            name = self.s["active"][1]
            if name == "rooster":
                remaining = (
                    self.api.get(self.control).raise_for_status().json()["rooster_wait"]
                    if self.local
                    else self.s["not_before"]
                )
                self.wait(math.ceil(remaining))
            self.post(self.path + "/settle", ticket=self.s["ticket"], name=name)
            self.notes.append(
                f"模拟演出完成　{BEATS.get(node, describe(name)) if self.s['active'][0] == 'action' else describe(name)}"
            )
        elif cmd in ("公屏", "提问", "点动作"):
            if cmd == "点动作":
                perk = arg in ("喝水", "喝口热可可", "sip")
                self.say(
                    "perk" if perk else "public", "sip" if perk else arg, paid=True
                )
            else:
                self.say("qbox" if cmd == "提问" else "public", arg)
        elif cmd in ("私聊", "回放私聊", "转发"):
            actor, _, text = arg.partition(" ")
            if cmd == "转发":
                if not 1 <= int(text) <= len(self.questions):
                    raise ValueError("请指定已显示的问答序号")
                item = self.questions[int(text) - 1]
                self.say("dm:" + actor, item["a"], forwarded_qbox=item)
            else:
                self.say(("dm:" if cmd == "私聊" else "replay:") + actor, text)
        elif cmd == "等待":
            self.wait(int(arg))
            limit = self.s["timeout"]
            if limit and not self.s["away"] and (self.s["remaining"] is not None and int(arg)>=self.s["remaining"]):
                self.post(self.path + "/timeout")
                self.notes.append("等到了本拍的时限")
        elif cmd == "等到超时":
            if not self.s["timeout"]:
                raise ValueError("本拍没有等待时限")
            self.wait(
                max(
                    0,
                    math.ceil(self.s["remaining"]),
                )
            )
            self.post(self.path + "/timeout")
        elif cmd == "断线":
            self.post(self.path + "/leave")
        elif cmd == "回来":
            self.wait(int(arg or 0))
            self.post(self.path + "/return")
        elif cmd == "切走":
            self.receipt("away_screen")
        elif cmd == "清空额度":
            self.receipt("box_cooldown")
        elif cmd == "灰字":
            out = self.post(BASE + "ghost-pen")
            self.notes.append("灰字　" + (" / ".join(out["candidates"]) or "没有建议"))
        elif cmd == "小游戏":
            if arg not in ("赢", "输"):
                raise ValueError("写 小游戏 赢 或 小游戏 输")
            if self.local:
                self.receipt("dark_done" if arg == "赢" else "dark_lost")
            else:
                self.post(
                    BASE + "qbox/reopen",
                    result="win" if arg == "赢" else "lose",
                    game_id=secrets.token_hex(12),
                )
            self.notes.append("模拟提问箱小游戏" + arg)
        elif cmd == "灭灯":
            if not arg and self.local and self.candidates:
                delays = self.info.get("waits", {})
                schedule = [
                    (delays[a] if i or self.info["exited"] else 0, a)
                    for i, a in enumerate(self.candidates)
                    if a in delays
                ]
                if not schedule:
                    raise ValueError("这批人已经离开")
                elapsed = 0
                for delay, actor in sorted(schedule, key=lambda pair: pair[0]):
                    self.wait(delay - elapsed)
                    self.run("灭灯 " + actor)
                    elapsed = delay
                return
            names = arg.split() or self.candidates
            if not names:
                raise ValueError("还没有人准备退网")
            if "芝士焗饭" in names and self.s.get("hesitation"):
                self.notes.append(
                    "芝士焗饭的灯还亮着。他答应过你，临到关网页却没敢动手。"
                )
                names = [a for a in names if a != "芝士焗饭"]
                if not names:
                    self.refresh(line)
                    return
            got = self.post(BASE + "session-state", exited_actors=names)[
                "exited_actors"
            ]
            self.notes.append(
                "模拟灭灯，服务端已确认　" + ("、".join(got) or "无人退网")
            )
            if not set(names) <= set(got):
                raise ValueError("有人没有成功退网")
            self.candidates = [a for a in self.candidates if a not in got]
        elif cmd in ("推门", "密码"):
            result = self.post(
                BASE + "verify-door",
                **({"code": arg} if cmd == "密码" else {"entered_room": arg}),
            )
            self.notes.append(
                "模拟验门　"
                + (
                    "通过"
                    if result["matched"] or result["true_room_matched"]
                    else "没有匹配"
                )
            )
        elif cmd in ("存档", "读档"):
            self.post(
                self.path + ("/save/" if cmd == "存档" else "/restore/") + str(int(arg))
            )
            if cmd == "存档":
                self.slots[arg] = deepcopy(
                    (self.chat, self.dms, self.questions, self.candidates)
                )
            else:
                self.chat, self.dms, self.questions, self.candidates = deepcopy(
                    self.slots[arg]
                )
                self.last = (
                    self.api.get(self.path).raise_for_status().json()["node"],
                    None,
                )
        elif cmd == "亲密度榜":
            if self.s["act"] == "V":
                self.notes.append("现在看不到直播间的榜单")
            else:
                board = self.api.get(self.path + "/intimacy").raise_for_status().json()
                self.notes.append(
                    "亲密度榜　"
                    + "、".join(
                        f"第{i}名 {actor}" for i, actor in enumerate(board["names"], 1)
                    )
                )
        elif cmd == "回放":
            clips = self.clips
            if not arg:
                self.notes.append(
                    "已解锁回放　"
                    + ("、".join(f"第{k}天（{v}）" for k, v in clips.items()) or "暂无")
                )
            elif arg not in clips:
                self.notes.append("列表里没有这一天的回放")
            else:
                data = (
                    self.api.get(self.path + "/replay/" + arg).raise_for_status().json()
                )
                self.notes.extend("第" + arg + "天　" + line for line in data["lines"])
        elif cmd == "查看":
            pass
        else:
            if cmd == "按键":
                key = {
                    "删空": "last_clear"
                    if "last_clear" in self.s["choices"]
                    else "cleared",
                    "失手": "sent",
                }.get(arg)
            else:
                key = KEYS.get(cmd)
            if not key or key not in self.s["choices"]:
                raise ValueError("当前不能这样操作，请看上一步的可用操作")
            if key == "done" and arg != "确认":
                self.write(
                    "这一步会结束私聊，进入第五幕。约好的暗号要等重连后拿到笔再发。确定进入第五幕请输入“下一段 确认”。"
                )
                return
            if key == "cross":
                touched = self.post(self.path + "/touch", ticket=self.s["ticket"])
                if touched["node"] != node:
                    self.notes.append("碰到笔之前已经超时")
                    self.refresh(line)
                    return
                self.wait(3)
                self.notes.append("模拟按住笔三秒，松手送走她")
            self.post(self.path + "/choose/" + key)
            self.notes.append(
                "模拟" + ("按键" if cmd == "按键" else "前端操作") + "　" + line
            )
        self.refresh(line)

    def finish(self):
        end = ENDINGS.get(self.s["node"], "未结束")
        totals = self.info.get("counts", {})
        f = totals.get("fallback", 0) if self.local else self.fallbacks
        r = totals.get("retry", 0) if self.local else self.retries
        rows = [
            "\n## 本局总结",
            f"{end}，进房 {duration(self.elapsed())}，实际用时 {duration(time.monotonic() - self.start)}",
            "识别结果　"
            + (
                "，".join(f"{describe(k)} × {v}" for k, v in self.intents.items())
                or "没有提交发言"
            ),
            f"兜底 {f} 次，模型重试 {r} 次"
            if self.local
            else f"外部接口明确返回了 {f} 次兜底、{r} 次模型重试，服务端总次数未提供",
            "台词生成请求　"
            + (str(totals.get("calls", 0)) + " 次" if self.local else "未提供"),
            "分数变化　"
            + ("；".join(self.history) or ("无" if self.local else "外部接口未返回")),
        ]
        if self.s["ending"]:
            state = self.post(BASE + "session-state")
            for key, label in (
                ("departed", "退网"),
                ("dead", "遇害"),
                ("titles", "称号"),
            ):
                if state.get(key):
                    rows.append(label + "　" + "、".join(state[key]))
            lamps = state.get("online") or {}
            rows.append(
                "结局在线列表　"
                + "、".join(
                    a
                    + (
                        "（亮）"
                        if lamps.get(a, a not in state.get("departed", []))
                        else "（灭）"
                    )
                    for a in ("27", "夜航", "小满", "芝士焗饭")
                )
            )
            rows.extend(state.get("pursuit", []))
            for a, why in state.get("broken", {}).items():
                label = "临阵退缩" if why["reason"] == "hesitate" else "毁约留言"
                rows.append(f"{a} {label}　" + why["message"])
        self.write("  \n".join(rows + [f"记录文件　{self.file}"]))


def main():
    p = argparse.ArgumentParser(description="自习室 HTTP 试玩，默认从标准输入逐行读取")
    mode = p.add_mutually_exclusive_group(required=True)
    mode.add_argument(
        "--offline", action="store_true", help="启动隔离的 Momo 和离线模型替身"
    )
    mode.add_argument(
        "--model", action="store_true", help="启动隔离的 Momo，使用真实模型"
    )
    mode.add_argument("--port", type=int, help="连接已经使用临时状态目录启动的试玩服务")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--at", help="从 Monet 节点开始")
    p.add_argument("--seed", type=int)
    p.add_argument("--script", type=Path)
    p.add_argument("--route", choices=list(ENDINGS) + list(PROOFS))
    args = p.parse_args()
    if args.port is not None and (not 1 <= args.port <= 65535 or args.port == 8931):
        p.error("端口不可用")
    if any(c in args.host for c in ":@/?#"):
        p.error("主机和端口必须分开填写")
    if args.route:
        if args.script:
            p.error("只能选一种脚本来源")
        args.script = HERE / "routes" / (args.route + ".txt")
        args.seed = 7821
    lines = (
        args.script.read_text(encoding="utf8").splitlines()
        if args.script
        else sys.stdin
    )
    with (
        service(args) as url,
        httpx.Client(base_url=url, timeout=120 if args.at else 40, trust_env=False) as api,
    ):
        g = Game(api, args.seed, args.at)
        try:
            for raw in lines:
                line = raw.strip()
                if not line or line.startswith("#"):
                    continue
                if line == "退出":
                    break
                try:
                    g.run(line)
                except (ValueError, httpx.HTTPError) as exc:
                    g.write(f"\n操作未完成　{line}，{exc}")
                    if args.script:
                        return 1
                if g.s["ending"]:
                    break
        finally:
            g.finish()
        if args.route in PROOFS and args.route not in g.info.get("matches", []):
            g.write("第四幕结果单未匹配 " + args.route)
            return 1
        if args.route in PROOFS:
            g.write("第四幕结果单与预设一致　" + args.route)
        if args.route and g.s["node"] != PROOFS.get(args.route, args.route):
            return 1
        if args.script and not g.s["ending"]:
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

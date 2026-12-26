"""在隔离的自习时段重放小满开卷。只固定模型选择，观察网页实际动作和消息。"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def check():
    # 从第一幕断点直接进只剩 22 秒。第二幕的长自习足够把这一段演完。
    with room(at="archive") as page:
        errors, calls = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))

        def answer(route):
            rows = route.request.post_data_json["card"]["lines"]
            calls.append([(r["user"], r["new"]) for r in rows[-3:]])
            route.fulfill(json={"ok": True, "lines": [{"name": "小满", "text": "好，我等你"}]})

        page.route("**/api/regs/tick", answer)
        page.evaluate("""()=>{
            const data = WW.chat.data.chatter;
            data.archive = [data.firstStudy[0]];
            window.trace = [];
            WW.bus.on('chat:arrived', r => trace.push([r.user, r.her, performance.now()]));
            WW.bus.on('action:end', r => {
                if (r.id === 'tilt_head') trace.push([r.id, r.done, performance.now()]);
            });
        }""")
        page.wait_for_function("WW.chat.recent.at(-1)?.text==='好，我等你'", timeout=65000)
        trace = page.evaluate("trace")
        assert [row[:2] for row in trace] == [
            ["小满", False], ["小满", False], ["tilt_head", True], ["寞寞", True], ["小满", False]
        ], trace
        assert all(b[2] - a[2] >= 4000 for a, b in ((trace[0],trace[1]), (trace[1],trace[3]), (trace[3],trace[4]))), trace
        assert calls == [[("小满", False), ("小满", False), ("寞寞", True)]], calls
        assert not errors, errors
        print("PASS 小满开卷，寞寞歪头接话，小满再回。全段只问一次模型。")


if __name__ == "__main__":
    check()

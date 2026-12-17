"""End-to-end checks. Use one loopback server and a fresh browser session for each run."""

from pathlib import Path
import re
import subprocess
import sys
from types import SimpleNamespace

import pytest

from play import ENDINGS, HERE, PROOFS, service

CMD = [sys.executable, "-B", str(HERE / "play.py")]


@pytest.fixture(scope="module")
def address():
    with service(SimpleNamespace(port=None, model=False)) as url:
        yield ["--host", "127.0.0.1", "--port", url.rsplit(":", 1)[1]]


def run(address, *args, stdin=""):
    p = subprocess.run(
        CMD + address + list(args),
        input=stdin,
        capture_output=True,
        text=True,
        timeout=90,
    )
    assert p.returncode == 0, p.stdout[-800:] + p.stderr[-300:]
    path = re.search(r"记录文件　(.+)", p.stdout)[1]
    assert Path(path).read_text() == p.stdout
    return p.stdout


@pytest.mark.parametrize("route", [*ENDINGS, *PROOFS])
def test_complete(address, route):
    text = run(address, "--route", route)
    assert "模拟演出完成" in text
    assert ENDINGS[PROOFS.get(route, route)] in text.split("## 本局总结")[1]
    assert "兜底 0 次，模型重试 0 次" in text
    if route in PROOFS:
        assert "第四幕结果单与预设一致" in text
    if route == "all_firm":
        assert "葫芦娃" in text
        assert text.count("模拟灭灯，服务端已确认") == 4
    if route == "B":
        assert text.count("模拟按键　按键 删空") == 11


def test_console(address):
    text = run(
        address,
        stdin="""公屏 我刚吃完晚饭
存档 1
私聊 夜航 你值夜班吗
读档 1
切走
完成
断线
回来 5
小游戏 输
提问 你喜欢下雨吗
小游戏 赢
清空额度
查看
""",
    )
    assert "操作未完成" not in text
    assert "夜航" not in text.split("读档 1")[1]
    assert "模拟提问箱小游戏输" in text and "模拟提问箱小游戏赢" in text
    assert "还可以提问 1 次" in text
    assert "已断线" in text and "提问箱锁着" in text


def test_forbidden_port():
    for script in ("play.py", "serve.py"):
        p = subprocess.run(
            [sys.executable, "-B", str(HERE / script), "--port", "8931"],
            capture_output=True,
        )
        assert p.returncode == 2


def test_displays_and_confirm(address):
    steps = (
        (HERE / "routes/B.txt")
        .read_text()
        .replace("暂停回放", "回放 868\n暂停回放")
        
    )
    text = run(address, stdin=steps)
    assert "操作未完成" not in text
    assert "输入框正在替你写「别走」" in text
    assert "匿名提问" in text and "等到超时" in text
    assert "明天开始不来了（小声）" in text
    assert "这页卷子写半天了还没翻页" in text
    assert "结局在线列表" in text


def test_reasoning_player(address):
    text = run(
        address, "--seed", "7821", "--script", str(HERE / "routes/reasoning.txt")
    )
    assert "第0天（03:06）" in text and "第655天（3:44:51）" in text
    assert "第9名 阿柚" in text and "第4名 小林" in text
    assert "阿柚说「看得见」" in text and "前两位是 18" in text
    assert "有人没有成功退网" not in text and "芝士焗饭 临阵退缩" in text
    assert "第一次见面，笔掉了，是你帮我捡回来的" in text
    assert "倒计时占住屏幕中央" in text and "突然一声鸡叫" in text
    assert "匿名提问　小林走之前还生我气吗" in text
    end = text.split("## 本局总结")[-1]
    assert "死亡黑屏" in end and "芝士焗饭（亮）" in end
    assert end.index("找到了27") < end.index("找到了小满") < end.index("找到了夜航")
    assert "找到了芝士" not in end


def test_evidence_breaks(address):
    text = run(
        address,
        stdin="公屏 我来准备期末考试\n演到选择\n等到超时\n演到选择\n还笔\n演到选择\n演到选择\n",
    )
    assert "新游客当众挑衅" in text
    assert "这里可以停下来取证" in text
    assert "新游客重新上线" not in text

def test_confirm_after_four_pacts(address):
    steps=(HERE/"routes/all_firm.txt").read_text().replace("下一段 确认","下一段\n下一段 确认")
    text=run(address,"--seed","7821",stdin=steps)
    assert "确定进入第五幕" in text and "葫芦娃" in text

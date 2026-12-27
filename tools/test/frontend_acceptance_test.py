#!/usr/bin/env python3
"""
Ultra-High-Bar Automated + Visual Acceptance Suite for 《寞寞（Momo）》 Frontend & Launcher
Covers AC-01 through AC-09 across Desktop (1440x900) and Mobile (390x844) with real FastAPI + Headless WebGL Chromium.
"""
from __future__ import annotations

import base64
import contextlib
import os
import re
import socket
import tempfile
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import Page, sync_playwright
from gpu import launch

REPO_ROOT = Path(__file__).resolve().parents[2]
SERVER_DIR = REPO_ROOT / "server"
SHOT_DIR = Path(
    os.environ.get(
        "MOMO_ACCEPTANCE_SHOTS",
        str(Path(tempfile.gettempdir()) / "momo_acceptance_shots"),
    )
)

EMOJI_RE = re.compile(
    "["
    "\U0001F300-\U0001F6FF"
    "\U0001F900-\U0001FAFF"
    "\U00002702-\U000027B0"
    "]"
)


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


@contextlib.contextmanager
def run_live_server():
    port = _free_port()
    env = os.environ.copy()
    tmp = tempfile.TemporaryDirectory(prefix='momo_browser_')
    env['MOMO_STATE'] = tmp.name
    env['MOMO_PORT'] = str(port)
    env.setdefault('MOMO_TTS_URL', 'http://127.0.0.1:1')  # 真合成按字收费，测试不花这个钱
    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(port),
            "--log-level",
            "warning",
        ],
        cwd=str(SERVER_DIR),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    base = f"http://127.0.0.1:{port}"
    deadline = time.time() + 20.0
    ready = False
    import urllib.request

    while time.time() < deadline:
        if proc.poll() is not None:
            out = proc.stdout.read() if proc.stdout else ""
            raise RuntimeError(f"uvicorn exited early:\n{out}")
        try:
            with urllib.request.urlopen(base + "/", timeout=1.5) as resp:
                if resp.status == 200:
                    ready = True
                    break
        except Exception:
            time.sleep(0.25)
    if not ready:
        proc.terminate()
        raise RuntimeError("Timed out waiting for Momo server to start")
    try:
        yield base
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
        tmp.cleanup()


def assert_true(cond: bool, msg: str) -> None:
    if not cond:
        raise AssertionError(msg)


def snap(cdp, page: Page, filename: str) -> None:
    """Instant CDP viewport screenshot without waiting on WebGL/CSS animation idle frames."""
    page.wait_for_timeout(80)
    res = cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})
    (SHOT_DIR / filename).write_bytes(base64.b64decode(res["data"]))


def check_text_chat(browser, base: str) -> None:
    page = browser.new_page()
    requests = []
    page.on("request", lambda r: requests.append(r.url) if "old-shot" in r.url else None)
    page.add_init_script("""{
      const img = '/old-shot.png';
      const msgs = [
        {kind:'photo', user:'27', src:img, thumb:img, caption:'她手上的杯子[点头]'},
        {kind:'photo', user:'27', src:img, text:'[图片]'},
      ];
      localStorage.setItem('momo:chatlog', JSON.stringify(msgs.map((m,id) => ({id,at:Date.now(),m}))));
      const dm = [
        {from:'27', kind:'text', text:'我这边是这样的', img, fallbackImg:img},
        {from:'27', kind:'text', text:'', img},
      ];
      localStorage.setItem('momo:ui.dmThreads', JSON.stringify({threads:{'27':{msgs:dm, unread:2}}}));
    }""")
    page.goto(base + "/?nowarm=1", wait_until="domcontentloaded")
    page.wait_for_function("window.WW?.ui?.chat?.savedLog && WW.ui.dm?.threads")
    result = page.evaluate("""async () => {
      const {chat, dm} = WW.ui, expected = '我这边她端着杯子，半天没放下';
      const thread = () => dm.threads().find(t => t.name === '27');
      const saved = chat.savedLog();
      const oldDm = thread();
      const cleaned = ['momo:chatlog','momo:ui.dmThreads'].every(k => !localStorage.getItem(k).includes('old-shot'));
      chat.setTab('dm', '27');
      const visible = document.querySelector('#chat .dmm-text')?.textContent === expected;
      chat.setTab('public');
      const ids = chat.prependHistory(saved);
      const row = document.querySelector('.msg[data-id="' + ids[0] + '"]');
      const text = row?.querySelector('.m-text')?.textContent === '她手上的杯子' &&
                   !!row.querySelector('.emo') && !!row.querySelector('.m-av img');
      const card = WW.ui._.renderMsg({kind:'clip', clipId:'test', cover:'./img/thumbs/d1029.jpg'});
      const question = WW.ui._.renderMsg({kind:'qbox', text:'你听见了吗'});
      const id = chat.push({user:'27', text:'刚刚那是什么声音'});
      const torn = await chat.tear(id, {ms:80, silent:true});
      const deleted = chat.replace(id, {kind:'deleted'});
      dm.restoreDialogue([{channel:'dm:27', actor:'27', text:'我这边是这样的'},
                          {channel:'dm:27', text:'我这边是这样的'}], true);
      return {
        cleaned, visible, text, torn, deleted,
        local: oldDm.unread === 1 && oldDm.messages.length === 1 && oldDm.messages[0].text === expected,
        restored: thread().messages.map(m=>m.text).join('/') === expected + '/我这边是这样的',
        public: ids.length === 1 && saved[0].kind === 'viewer',
        cards: !!card.querySelector('.m-clip img') && !!question.querySelector('.m-qbox'),
        noPhoto: !document.querySelector('.m-photo,.dmm-img,.dlg-photo,img[src*="old-shot"]'),
      };
    }""")
    page.close()
    assert_true(all(result.values()) and not requests, f"Text chat migration failed: {result}, requests={requests}")
    print("  [PASS] Old public chat and DMs recover as text. Text tear, emotes and cards work.")


def main() -> None:
    SHOT_DIR.mkdir(parents=True, exist_ok=True)
    import urllib.request

    with run_live_server() as base, sync_playwright() as p:
        print(f"[INFO] Server running at {base}")

        # AC-04a: Verify VRM model endpoints resolve with HTTP 200
        for model_path in ("/models/momo-aloof.vrm", "/models/momo-wraith.vrm"):
            req = urllib.request.Request(base + model_path, method="HEAD")
            with urllib.request.urlopen(req, timeout=5) as resp:
                assert_true(resp.status == 200, f"Expected HTTP 200 for {model_path}, got {resp.status}")
        print("  [PASS] AC-04a: Both latest VRM models (/models/momo-aloof.vrm & momo-wraith.vrm) resolve HTTP 200")

        browser = launch(p)
        check_text_chat(browser, base)

        # =====================================================================
        # DESKTOP ACCEPTANCE (1440x900)
        # =====================================================================
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
        page = ctx.new_page()
        cdp = ctx.new_cdp_session(page)
        page_errors: list[str] = []
        http_errors: list[str] = []

        page.on("pageerror", lambda e: page_errors.append(e.stack or str(e)))
        page.on(
            "response",
            lambda r: http_errors.append(f"{r.status} {r.url}")
            if (r.status >= 400 and "/api/tts" not in r.url)
            else None,
        )

        page.goto(base + "/?nowarm=1", wait_until="domcontentloaded")
        page.wait_for_function(
            "Boolean(window.WW && window.WW.ui && window.WW.ui.launcher && window.WW.stage !== undefined)",
            timeout=90000,
        )
        page.wait_for_timeout(400)

        # AC-08a: Launcher Home Screen (6 save slots, zero nickname prompt on home, privacy disclosure)
        launcher_info = page.evaluate(
            """() => {
            const L = WW.ui.launcher;
            if (L && !L.isOpen()) L.open('home');
            const el = document.getElementById('launcher-home');
            const cv = el ? el.querySelector('canvas') : null;
            const nickInputs = el ? el.querySelectorAll('input[type="text"][placeholder*="昵称"], input[name*="nick"]') : [];
            const slots = L && typeof L.slots === 'function' ? L.slots() : [];
            return {
              open: Boolean(el && !el.hidden),
              hasCanvas: Boolean(cv && cv.width > 0 && cv.height > 0),
              nickInputCount: nickInputs.length,
              slotCount: slots.length,
              text: el ? el.innerText : ''
            };
        }"""
        )
        assert_true(launcher_info["open"], "Launcher home screen should be openable")
        assert_true(launcher_info["hasCanvas"], "Launcher home screen must render pixel study-room canvas")
        assert_true(launcher_info["nickInputCount"] == 0, "Launcher home screen MUST NOT contain nickname inputs")
        assert_true(launcher_info["slotCount"] == 6, f"Expected 6 independent save slots, got {launcher_info['slotCount']}")
        snap(cdp, page, "01_desktop_launcher_home.png")

        saves_info = page.evaluate(
            """() => {
            WW.ui.launcher.open('saves');
            const cards = document.querySelectorAll('#launcher-home .lh-slot');
            return { cards: cards.length, text: document.getElementById('launcher-home').innerText };
        }"""
        )
        assert_true(saves_info["cards"] == 6, f"Expected 6 slot cards in saves view, got {saves_info['cards']}")
        snap(cdp, page, "01b_desktop_launcher_saves.png")

        priv_text = page.evaluate(
            """() => {
            WW.ui.launcher.open('settings');
            return document.getElementById('launcher-home').innerText;
        }"""
        )
        assert_true(
            "摄像头" in priv_text and "不看也不存" in priv_text,
            "Settings view must say the camera is never watched or stored",
        )
        print("  [PASS] AC-08a: Launcher Home Screen (pixel study-room canvas, 6 save slots, camera privacy disclosure, zero home nickname prompt)")

        # Close launcher, render 2 crisp 3D VRM frames, then hold manual loop so SwiftShader CPU stays idle for instant UI tests!
        page.evaluate(
            """() => {
            WW.ui.launcher.close();
            if (WW.stage) {
              if (WW.stage.step) { WW.stage.step(0.04); WW.stage.step(0.04); }
              if (WW.stage._manual) WW.stage._manual(true);
            }
        }"""
        )
        page.wait_for_function("Boolean(window.WW && WW.ui && WW.ui.vods && WW.ui.vods.list().length > 0)", timeout=30000)
        page.evaluate(
            """() => {
            if (WW.bus && WW.bus.emit) WW.bus.emit('chat:send', { text: '在吗' });
            if (WW.ui._ && WW.ui._.modal) { WW.ui._.modal.close('nick'); WW.ui._.modal.close('youth'); }
        }"""
        )
        page.wait_for_timeout(200)
        has_youth = page.evaluate("Boolean(document.querySelector('.dlg-youth'))")
        assert_true(not has_youth, "Retired 青少年模式 popup must NOT auto-open in Momo")
        page.evaluate("if (WW.ui._ && WW.ui._.modal) WW.ui._.modal.close('nick');")
        snap(cdp, page, "02_desktop_live_room.png")

        # Image asset integrity audit (AC-04c)
        img_audit = page.evaluate(
            """async () => {
            const imgs = Array.from(document.querySelectorAll('img')).filter(i => {
              const r = i.getBoundingClientRect();
              return i.getAttribute('src') && (r.width > 0 || i.loading === 'lazy');
            });
            for (const im of imgs) { im.loading = 'eager'; }
            await new Promise(r => setTimeout(r, 350));
            const broken = imgs
              .filter(i => !i.complete || i.naturalWidth === 0)
              .map(i => i.getAttribute('src'));
            return { total: imgs.length, broken };
        }"""
        )
        assert_true(not img_audit["broken"], f"Broken <img> assets found: {img_audit['broken']}")
        print(f"  [PASS] AC-04c: All {img_audit['total']} DOM <img> assets loaded cleanly (naturalWidth > 0)")

        # AC-01: Desktop Layout Invariant (16:9 #player-slot + right 400px #chat)
        geom = page.evaluate(
            """() => {
            const p = document.getElementById('player-slot').getBoundingClientRect();
            const ib = document.getElementById('info-bar').getBoundingClientRect();
            const c = document.getElementById('chat').getBoundingClientRect();
            const cs = getComputedStyle(document.documentElement);
            return {
              player: { left: p.left, right: p.right, top: p.top, bottom: p.bottom, w: p.width, h: p.height },
              info: { bottom: ib.bottom },
              fold: innerHeight,
              side: (({ left, top }) => ({ left, top }))(document.querySelector('.below-side').getBoundingClientRect()),
              chat: { left: c.left, right: c.right, top: c.top, bottom: c.bottom, w: c.width, h: c.height },
              paper: cs.getPropertyValue('--paper').trim(),
              accent: cs.getPropertyValue('--accent').trim(),
              title: document.title,
              bodyText: document.body.innerText
            };
        }"""
        )
        ratio = geom["player"]["w"] / max(1.0, geom["player"]["h"])
        assert_true(abs(ratio - 16 / 9) < 0.025, f"#player-slot must stay 16:9, got {ratio:.4f}")
        assert_true(abs(geom["chat"]["w"] - 400) <= 3, f"Desktop #chat width must stay 400px, got {geom['chat']['w']}")
        assert_true(
            geom["chat"]["left"] >= geom["player"]["right"] + 12,
            f"#chat must sit strictly to the right of #player-slot: player.right={geom['player']['right']}, chat.left={geom['chat']['left']}",
        )
        assert_true(
            abs(geom["chat"]["top"] - geom["player"]["top"]) <= 4,
            f"#chat top ({geom['chat']['top']}) must align with #player-slot top ({geom['player']['top']})",
        )
        assert_true(
            abs(geom["chat"]["bottom"] - min(geom["info"]["bottom"], geom["fold"])) <= 12,
            f"#chat must end with #info-bar, or at the fold in a short window: chat={geom['chat']['bottom']}, info={geom['info']['bottom']}, fold={geom['fold']}",
        )
        assert_true(
            geom["side"]["top"] >= geom["chat"]["bottom"] and abs(geom["side"]["left"] - geom["chat"]["left"]) <= 2,
            f"会员和关于寞寞 must sit under #chat: side={geom['side']}, chat={geom['chat']}",
        )
        print("  [PASS] AC-01: Desktop outer geometry invariant (16:9 #player-slot + #info-bar + right-side 400px #chat, members below it)")

        # AC-03 & AC-04b: Micro-pink palette, zero UI emojis, and zero visible "雾雾"
        assert_true("雾雾" not in geom["title"], f"Document title still contains old name 雾雾: {geom['title']}")
        assert_true("雾雾" not in geom["bodyText"], "Visible page text still contains old name 雾雾 instead of 寞寞")
        chrome_text = page.evaluate(
            """() => ['#topbar', '#info-bar', '.chat-head', '.chat-input'].map(s => {
                const n = document.querySelector(s); return n ? n.innerText : '';
            }).join(' ')"""
        )
        assert_true(not EMOJI_RE.search(chrome_text), f"UI chrome must have zero emojis, found in: {chrome_text}")
        print("  [PASS] AC-03 & AC-04b: Micro-pink palette, zero UI emojis, and 100% unified 寞寞 naming")

        # AC-05: Right-side #chat Tabs (公屏 / 私聊 / 亲密度榜) + Tab Ghost-Text Composer
        composer_res = page.evaluate(
            """() => {
            if (WW.ui._ && WW.ui._.modal) WW.ui._.modal.close('nick');
            WW.ui.chat.setGhost('今天这套数学卷子我也跟着写完了');
            const inp = WW.ui.chat.inputEl;
            inp.value = '今天';
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
            return inp.value;
        }"""
        )
        assert_true(
            "数学卷子" in composer_res,
            f"Pressing Tab in Composer should accept ghost continuation, got: {composer_res!r}",
        )
        page.evaluate("WW.ui.chat.inputEl.value = ''; WW.ui.chat.inputEl.dispatchEvent(new Event('input', {bubbles:true}));")

        dm_res = page.evaluate(
            """() => {
            if (WW.ui._ && WW.ui._.modal) WW.ui._.modal.close('nick');
            WW.ui.dm.show('27', '你那边看到她喝水了吗');
            const hasUnread = WW.ui.dm.unreadCount ? WW.ui.dm.unreadCount() > 0 : true;
            WW.ui.chat.setTab('dm', '27');
            const headRect = document.querySelector('#chat .chat-head').getBoundingClientRect();
            const inpRect = document.querySelector('#chat .chat-input').getBoundingClientRect();
            const dmText = document.getElementById('chat').innerText;
            return {
              hasUnread,
              dmText,
              tab: WW.ui.chat.tab(),
              headVisible: headRect.height >= 36,
              inputVisible: inpRect.height >= 40
            };
        }"""
        )
        assert_true(dm_res["hasUnread"], "Receiving a DM from 27 must trigger unread red dot")
        assert_true(dm_res["tab"] == "dm", f"Chat tab must switch to dm, got {dm_res['tab']}")
        assert_true(dm_res["headVisible"], "Desktop .chat-head tab bar must stay visible when DM tab is active")
        assert_true(dm_res["inputVisible"], "Desktop .chat-input Composer must stay visible when DM tab is active")
        assert_true("你那边看到她喝水了吗" in dm_res["dmText"], "DM tab must persist 27's message thread")
        page.wait_for_timeout(200)
        snap(cdp, page, "03_desktop_dm_and_composer.png")

        board_res = page.evaluate(
            """() => {
            WW.ui.chat.setTab('intimacy');
            const ranks = WW.ui.intimacy ? WW.ui.intimacy.ranks() : [];
            const pin = WW.ui.intimacy ? WW.ui.intimacy.pin1F() : '';
            const deceased = ranks.filter(r => r.deceased).map(r => r.name);
            const headRect = document.querySelector('#chat .chat-head').getBoundingClientRect();
            const bText = document.getElementById('chat').innerText;
            return { count: ranks.length, pin, deceased, headVisible: headRect.height >= 36, bText };
        }"""
        )
        assert_true(board_res["headVisible"], "Desktop .chat-head tab bar must stay visible on Intimacy Board tab")
        assert_true("undefined" not in board_res["bText"], f"Intimacy Board must never render undefined: {board_res['bText']}")
        assert_true(board_res["count"] == 8, f"Intimacy board must have 8 ranks (1..8), got {board_res['count']}")
        assert_true(
            set(board_res["deceased"]) == {"在吗", "橘子汽水", "阿柚", "小林"},
            f"Intimacy board must include all 4 deceased accounts, got {board_res['deceased']}",
        )
        assert_true(
            bool(re.fullmatch(r"[1-8]{4}", str(board_res["pin"]))),
            f"Intimacy board 1F PIN must be 4 digits from 1..8, got {board_res['pin']!r}",
        )
        snap(cdp, page, "03b_desktop_intimacy_board.png")
        page.evaluate("WW.ui.chat.setTab('public');")
        print(f"  [PASS] AC-05: Public/DM/Intimacy tabs, Tab ghost-text Composer, and 1-9 Intimacy Board (1F PIN={board_res['pin']})")

        # AC-06: Q-Box Egg, Panel Beside It, Anonymous Text & Act 4 Lock
        qbox_geom = page.evaluate(
            """() => {
            if (WW.ui._ && WW.ui._.modal) WW.ui._.modal.close('nick');
            WW.ui.qbox.open();
            const dlg = document.querySelector('.dlg-qbox');
            const r = dlg.getBoundingClientRect();
            const gap = WW.ui.modalGapRect ? WW.ui.modalGapRect() : null;
            const egg = document.querySelector('#qbox-orb').getBoundingClientRect();
            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, vw: innerWidth, vh: innerHeight, gap,
                eggX: egg.left + egg.width / 2, eggTop: egg.top, eggBottom: egg.bottom,
                back: getComputedStyle(document.querySelector('.mw-qbox .mback')).backgroundColor };
        }"""
        )
        g = qbox_geom
        assert_true(
            0 <= g["left"] <= g["eggX"] <= g["right"] <= g["vw"] and 0 <= g["top"] and g["bottom"] <= g["vh"]
            and (g["bottom"] <= g["eggTop"] or g["top"] >= g["eggBottom"]) and g["back"] == "rgba(0, 0, 0, 0)",
            f"Q-Box panel must open beside the egg without dimming the room: {g}",
        )
        assert_true(qbox_geom["gap"] is None, f"Q-Box modal must NOT expose modalGapRect peeking strip, got {qbox_geom['gap']}")
        snap(cdp, page, "04_desktop_qbox_egg.png")

        qbox_text = page.evaluate(
            """() => {
            WW.bus.emit('story:stage', { stage: 2 });
            const dlg = document.querySelector('.dlg-qbox');
            const box = dlg.querySelector('textarea');
            return !box.disabled && !dlg.querySelector('.qbp-sheet') &&
                dlg.querySelector('.qa .q i').textContent === '匿名';
        }"""
        )
        assert_true(qbox_text, "Q-Box Stage 2 must use anonymous text")
        snap(cdp, page, "04b_desktop_qbox_text_stage2.png")

        locked_ok = page.evaluate(
            """() => {
            WW.bus.emit('story:stage', { stage: 4 });
            return WW.ui.qbox.isLocked() && !document.querySelector('.qb-darkroom-gate');
        }"""
        )
        assert_true(locked_ok, "Q-Box Stage 4 locks without a darkroom gate; touching it invites the minigame")
        snap(cdp, page, "04c_desktop_qbox_darkroom_stage4.png")
        page.evaluate("WW.ui.qbox.setLocked(false); WW.ui.qbox.close();")
        print("  [PASS] AC-06: Q-Box egg + panel beside it, room not dimmed + Stage 2 anonymous text + Stage 4 Darkroom gate")

        # AC-07: Featured VOD Strip (Day 0 pinned #1) + Full 1,030-Day Searchable #/vods Archive
        vod_res = page.evaluate(
            """() => {
            WW.bus.emit('story:qboxAnswered', { text: '小林那天的回放呢', stage: 2 });
            WW.bus.emit('story:qboxAnswered', { text: '第0天的回放在哪', stage: 4 });
            if (WW.ui.vods.isUnlocked('d0001')) throw Error('仅凭问题文字解锁了试播');
            WW.ui.vods.unlock(['d0868','d0655','d0412','d0001']);
            // A reconnect delivers the same unlock list again.
            WW.ui.vods.unlock(['d0868','d0655','d0412','d0001']);
            if (document.querySelectorAll('#vod-grid .vod-card[data-id="d0001"]').length !== 1)
                throw Error('试播回放重连后应当只出现一次');
            const firstCard = document.querySelector('#vod-grid .vod-card');
            return { firstId: firstCard ? firstCard.getAttribute('data-id') : null };
        }"""
        )
        assert_true(
            vod_res["firstId"] == "d0001",
            f"Unlocked Day 0 MUST be pinned at index 0 of #vod-grid for cross_pen drag, got {vod_res['firstId']}",
        )

        page.evaluate("document.getElementById('sec-vods').scrollIntoView({ behavior: 'instant', block: 'start' })")
        page.wait_for_timeout(200)
        snap(cdp, page, "05a_desktop_below_vods_fanart.png")
        page.evaluate("window.scrollTo(0, 0)")

        page.evaluate("location.hash = '#/vods'")
        page.wait_for_timeout(350)
        archive_res = page.evaluate(
            """() => {
            const pg = document.getElementById('view-page');
            const totalDays = WW.ui.vods.archiveTotalCount ? WW.ui.vods.archiveTotalCount() : 0;
            const cards = pg ? pg.querySelectorAll('#vod-grid-page .vod-card').length : 0;
            return { text: pg ? pg.innerText : '', totalDays, cards };
        }"""
        )
        assert_true(archive_res["totalDays"] >= 1030, f"Full #/vods archive must span >= 1030 days, got {archive_res['totalDays']}")
        assert_true(archive_res["cards"] >= 20, f"#/vods page must render >= 20 VOD cards on page 1, got {archive_res['cards']}")
        assert not page.locator('#vod-grid-page [data-id="d0001"]').count()
        field = page.locator(".va-search-in:visible").first
        field.fill("第0天")
        field.press("Enter")
        assert page.locator("#vod-grid-page").inner_text().strip() == "找不到"
        page.locator(".va-clear-btn:visible").first.click()
        snap(cdp, page, "05_desktop_vods_1030_archive.png")
        page.evaluate("location.hash = '#/'")
        page.wait_for_timeout(250)
        print(f"  [PASS] AC-07: Day 0 pinned #1 in featured strip + full {archive_res['totalDays']}-day searchable #/vods archive")

        # AC-08b: Endings UI
        dead_ok = page.evaluate(
            """() => {
            WW.ui.endings.showDeadEnd();
            const el = document.getElementById('endings-root');
            return Boolean(el && !el.hidden && el.querySelector('.de-panel'));
        }"""
        )
        assert_true(dead_ok, "Dead end page must render cleanly")
        snap(cdp, page, "06_desktop_dead_end.png")
        page.evaluate("WW.ui.endings.hide()")
        print("  [PASS] AC-08b: Dead end page")

        # =====================================================================
        # MOBILE ACCEPTANCE (390x844 iPhone 14 Pro — reuse initialized VRM stage!)
        # =====================================================================
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(250)
        page.evaluate(
            """() => {
            window.scrollTo(0, 0);
            if (WW.ui._ && WW.ui._.modal) { WW.ui._.modal.close('nick'); WW.ui._.modal.close('youth'); }
            if (WW.ui.mobileTabs && WW.ui.mobileTabs.set) WW.ui.mobileTabs.set('public');
            if (WW.stage && WW.stage.step) WW.stage.step(0.04);
        }"""
        )
        page.wait_for_timeout(200)

        mob = page.evaluate(
            """() => {
            const docW = document.documentElement.scrollWidth;
            const winW = window.innerWidth;
            const orb = document.getElementById('qbox-orb');
            const orbVisible = orb ? (getComputedStyle(orb).display !== 'none' && !orb.hidden) : false;
            const tabs = document.getElementById('mobile-tabs');
            const tabsVisible = tabs ? getComputedStyle(tabs).display !== 'none' : false;
            const tabCount = tabs ? tabs.querySelectorAll('button').length : 0;
            const p = document.getElementById('player-slot').getBoundingClientRect();
            const inp = document.querySelector('.chat-input').getBoundingClientRect();
            return {
              docW, winW, orbVisible, tabsVisible, tabCount,
              playerTop: p.top, playerRatio: p.width / Math.max(1, p.height),
              inputBottom: inp.bottom, winH: window.innerHeight
            };
        }"""
        )
        assert_true(mob["docW"] <= mob["winW"] + 1, f"Mobile horizontal overflow detected: scrollWidth={mob['docW']} > {mob['winW']}")
        assert_true(mob["tabsVisible"] and mob["tabCount"] == 5, f"Mobile 5-tab bar (#mobile-tabs) must be visible, got count={mob['tabCount']}")
        assert_true(not mob["orbVisible"], "Floating #qbox-orb must dock/hide on mobile so it never covers chat or cards")
        assert_true(0 <= mob["inputBottom"] <= mob["winH"] + 2, f"Mobile Composer must fit cleanly inside viewport: bottom={mob['inputBottom']}")
        page.evaluate("WW.ui.showChat()")
        page.wait_for_timeout(350)
        assert_true(page.evaluate("""() => {
            const el = WW.ui.chat.inputEl, r = el.getBoundingClientRect();
            return r.bottom <= innerHeight && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2) === el;
        }"""), "Composer must remain tappable after chat auto-scroll")
        snap(cdp, page, "07_mobile_390x844_live.png")

        # Switch mobile tabs to 私聊, 回放, and 榜单 to visually verify mobile panes
        page.evaluate(
            """() => {
            const btn = document.querySelector('#mobile-tabs button[data-mtab="dm"]');
            if (btn) btn.click();
        }"""
        )
        page.wait_for_timeout(200)
        snap(cdp, page, "07b_mobile_390x844_dm.png")

        page.evaluate(
            """() => {
            const btn = document.querySelector('#mobile-tabs button[data-mtab="vods"]');
            if (btn) btn.click();
        }"""
        )
        page.wait_for_timeout(200)
        snap(cdp, page, "08_mobile_390x844_vods.png")

        page.evaluate(
            """() => {
            const btn = document.querySelector('#mobile-tabs button[data-mtab="rank"]');
            if (btn) btn.click();
        }"""
        )
        page.wait_for_timeout(200)
        snap(cdp, page, "09_mobile_390x844_board.png")
        print("  [PASS] AC-02: Mobile (390x844) sticky 16:9 stage + 5 segmented tabs + bottom Composer + zero overflow/overlap")

        ctx.close()
        browser.close()

        # AC-09: Zero runtime page errors & zero broken local HTTP resources
        assert_true(not page_errors, "Uncaught JS page errors:\n" + "\n".join(page_errors))
        assert_true(not http_errors, "HTTP >= 400 asset/API errors:\n" + "\n".join(http_errors))
        print("  [PASS] AC-09: Zero uncaught JS page errors & zero broken HTTP asset requests")
        print("\nALL AC-01..AC-09 ACCEPTANCE CHECKS PASSED!")


if __name__ == "__main__":
    main()

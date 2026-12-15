#!/usr/bin/env python3
"""Full-stack Momo <-> Mogents <-> Motions integration verification (`tools/test/mogents_integration_test.py`)."""
from __future__ import annotations

import logging
import os
from pathlib import Path
import subprocess
import sys
import tempfile

REPO_ROOT = Path(__file__).resolve().parents[2]
SERVER_DIR = REPO_ROOT / "server"
sys.path.insert(0, str(SERVER_DIR))

from fastapi.testclient import TestClient  # noqa: E402


def verify_node_frontend_modules() -> None:
    """Verifies `nickname.js` and `api.js` load and actuate all 16 effectors cleanly in Node."""
    js_code = r"""
    const fs = require('fs');
    const path = require('path');
    const root = process.cwd();

    // 1. Existing nickname.js local check regression
    const N = require(path.join(root, 'site/js/nickname.js'));
    const rules = JSON.parse(fs.readFileSync(path.join(root, 'site/data/name-rules.json'), 'utf8'));
    const C = N.compile(rules);
    if (!N.check(C, '林晓雨').ok) throw new Error('林晓雨 should pass');
    if (N.check(C, '小林').ok) throw new Error('小林 should fail');

    // 2. api.js 16-effector actuation check
    const stageCalls = [];
    const sfxCalls = [];
    global.window = global;
    global.WW = {
      bus: { emit: () => {} },
      audio: { sfx: (id) => sfxCalls.push(id) },
      inscription: { inscribe: (w) => stageCalls.push('inscribe:' + w) },
      stage: {
        lights: (m) => stageCalls.push('lights:' + m),
        coldLight: (on) => stageCalls.push('cold:' + on),
        figures: (n) => stageCalls.push('fig:' + n),
        edgeFingers: () => stageCalls.push('fingers'),
        monitorScreen: () => stageCalls.push('monitor'),
        steam: (on) => stageCalls.push('steam:' + on),
        realEyes: (on) => stageCalls.push('realEyes:' + on),
        penRest: (on) => stageCalls.push('penRest:' + on),
        glitch: (k) => stageCalls.push('glitch:' + k),
        writeText: (w) => stageCalls.push('writeText:' + w),
        idleExclude: (names, o) => stageCalls.push('idleExclude:' + names.join(',') + ':' + Boolean(o && o.add)),
      },
    };
    const MC = require(path.join(root, 'site/js/api.js'));
    const all16 = [
      'lamp_cold_out', 'lamp_tungsten_red', 'curtain_cloth_press', 'curtain_peek_hand',
      'monitor_flash_text', 'mic_ghost_meter', 'cocoa_steam_stop', 'momo_smile_eye_desync',
      'momo_pen_hard_freeze', 'momo_face_scan_tear', 'pencil_inscribe', 'ui_coin_josspaper',
      'ui_board_memorial', 'audio_delayed_knock', 'chat_sync_parrot_retract', 'input_ghost_echo',
    ];
    for (const eid of all16) {
      MC.triggerEffector(eid, { text: '测试词', sound_id: 'cd_tick' });
    }
    if (!stageCalls.includes('inscribe:测试词')) throw new Error('Meme inscription did not run');
    MC.clearScheduled();
    if (MC.history().length !== 16) throw new Error('Expected 16 effector records');
    const frame = MC.collectProprioceptiveFrame();
    if (frame.posture !== 'seated') throw new Error('Expected default seated posture');
    MC.applyOutcome({ ok: true, motions_v2_plan: { version: 2, exclude_idle_groups: ['drink'] }, scheduled_effectors: [] });
    if (!stageCalls.includes('idleExclude:drink:true')) throw new Error('Expected WW.stage.idleExclude([drink], {add:true})');
    const frame2 = MC.collectProprioceptiveFrame();
    if (!frame2.cocoa_cold || !frame2.suppressed_idle_groups.includes('drink')) throw new Error('Expected persistent drink suppression');
    console.log('  [PASS] Node frontend modules: nickname.js & api.js (16/16 effectors + proprioceptive frame + drink suppression)');
    """
    subprocess.run(["node", "-e", js_code], cwd=str(REPO_ROOT), check=True)


def main() -> None:
    # never touch the real runtime state (board / sessions / usage)
    with tempfile.TemporaryDirectory(prefix='momo_integration_') as tmp:
        os.environ['MOMO_STATE'] = tmp
        verify_integration()


def verify_integration():
    verify_node_frontend_modules()

    import app as momo_app  # noqa: E402

    # Capture logs from both `momo` and `mogents` to audit zero-player-text privacy rule
    log_records: list[str] = []

    class _ListHandler(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            log_records.append(record.getMessage())

    handler = _ListHandler()
    logging.getLogger("momo").addHandler(handler)
    logging.getLogger("mogents").addHandler(handler)

    client = TestClient(momo_app.app)

    # 1. Static & Submodule Asset Routes
    r_idx = client.get("/")
    assert r_idx.status_code == 200 and "./js/api.js" in r_idx.text
    r_mc = client.get("/js/api.js")
    assert r_mc.status_code == 200 and "WW.api" in r_mc.text
    # the Motions workbench itself is not published; only the model, images and phone videos are
    assert client.get("/motions-site/index.html").status_code == 404
    r_vrm = client.head("/models/momo-aloof.vrm")
    assert r_vrm.status_code == 200
    print("  [PASS] Static & submodule mounts: index.html, api.js, momo-aloof.vrm")

    # 2. Health checks
    assert client.get("/api/health").json()["ok"] is True
    mh = client.get("/api/mogents/health").json()
    assert mh["ok"] is True and mh["copypasta_templates"] >= 90 and mh.get("requested_actions_catalog") >= 109 and mh.get("parallel_channels") == 5 and mh.get("default_fallback_action") == "m65_nailoong_belly_laugh", mh
    assert mh.get("monet_supernodes") == 40 and mh.get("monet_choices") == 126 and mh.get("monet_motions") >= 155, mh
    print(
        f"  [PASS] Health endpoints: /api/health & /api/mogents/health "
        f"(templates={mh['copypasta_templates']}, requested_actions={mh['requested_actions_catalog']})"
    )

    # 2b. Deterministic action planner coverage
    from mogents import stage_routes as mogents_router
    from mogents.bridge import MogentsSessionManager

    class _StubLLM:
        def chat_structured(self, schema_cls, **kw):
            from mogents.llm_client import CallMetrics
            return schema_cls(), CallMetrics(latency_ms=1.0)
        def chat(self, **kw):
            from mogents.llm_client import CallMetrics, LLMResponse
            return LLMResponse(content="{}", metrics=CallMetrics(latency_ms=1.0))

    prev_mgr = mogents_router._manager
    try:
        mogents_router.set_manager(MogentsSessionManager(llm=_StubLLM(), enable_live_probe=False))
        act_sid = client.post("/api/mogents/session", json={"seed": 1030}).json()["sid"]

        r_dodge = mogents_router.get_manager().plan_action(sid=act_sid, player_text="寞寞来个闪身步看看", stage=1)
        assert r_dodge["ok"] is True
        assert r_dodge["motions_v2_plan"]["requested_action"]["code"] == "M01"
        assert r_dodge["motions_v2_plan"]["requested_action"]["learn_first"] is True
        assert r_dodge["motions_v2_plan"]["fixture"] == "study_room"

        r_kick_s3 = mogents_router.get_manager().plan_action(sid=act_sid, player_text="表演一个浪子踢球", stage=3)
        assert r_kick_s3["motions_v2_plan"]["requested_action"]["code"] == "M02"
        assert r_kick_s3["motions_v2_plan"]["requested_action"]["variant"] == "anomaly"
        assert r_kick_s3["motions_v2_plan"]["eye_state"] == "anomaly"

        r_bye = mogents_router.get_manager().plan_action(sid=act_sid, player_text="我要睡了 拜拜挥个手", stage=1)
        assert r_bye["motions_v2_plan"]["requested_action"]["code"] == "M38"
        assert r_bye["motions_v2_plan"]["requested_action"]["args"]["context"] == "goodbye"
        assert "拜拜" not in r_bye["beat"]["reply"][0]
        r_nl = mogents_router.get_manager().plan_action(sid=act_sid, player_text="叉腰表演我是奶龙我才是奶龙", stage=1)
        assert r_nl["motions_v2_plan"]["requested_action"]["code"] == "M66"
        assert r_nl["motions_v2_plan"]["requested_action"]["high_frequency"] is True

        r_fb = mogents_router.get_manager().plan_action(sid=act_sid, player_text="给我们整一个新活看看", stage=1)
        assert r_fb["motions_v2_plan"]["requested_action"]["id"] == "m65_nailoong_belly_laugh"
        assert r_fb["motions_v2_plan"]["requested_action"]["is_fallback"] is True

        r_flare = mogents_router.get_manager().plan_action(sid=act_sid, player_text="来个托马斯大回旋试试", stage=1)
        assert r_flare["motions_v2_plan"]["requested_action"]["code"] == "M71"
        assert r_flare["motions_v2_plan"]["requested_action"]["learn_first"] is True
        assert r_flare["motions_v2_plan"]["requested_action"]["parallel_channels"] == 2
        assert len(r_flare["motions_v2_plan"]["requested_action"]["breakdown_steps"]) == 3

        r_xj = mogents_router.get_manager().plan_action(sid=act_sid, player_text="跳一段新疆舞动脖子看看", stage=1)
        assert r_xj["motions_v2_plan"]["requested_action"]["code"] == "M80"
        assert r_xj["motions_v2_plan"]["requested_action"]["parallel_channels"] == 5

        r_sm = mogents_router.get_manager().plan_action(sid=act_sid, player_text="给我们表演先扭胯绕腕再左手叉腰右手指镜头同时动脖子", stage=1)
        assert r_sm["motions_v2_plan"]["decomposed_action"]["parallel_channel_count"] == 5
        assert r_sm["motions_v2_plan"]["decomposed_action"]["learn_first"] is True

        r_dorm = mogents_router.get_manager().plan_action(sid=act_sid, player_text="来一段宿舍快乐舞盯屏跟跳", stage=1)
        assert r_dorm["motions_v2_plan"]["requested_action"]["code"] == "M85"
        assert len(r_dorm["motions_v2_plan"]["requested_action"]["breakdown_steps"]) == 6
        assert r_dorm["motions_v2_plan"]["requested_action"]["parallel_channels"] == 5

        r_tk_baboon = mogents_router.get_manager().plan_action(sid=act_sid, player_text="给我们表演仙人指路和狒狒挠头", stage=1)
        assert r_tk_baboon["motions_v2_plan"]["requested_action"]["code"] == "M88"

        r_tk_medley = mogents_router.get_manager().plan_action(sid=act_sid, player_text="寞寞跳一段新宝岛全套看看", stage=1)
        assert r_tk_medley["motions_v2_plan"]["requested_action"]["code"] == "M90"
        assert len(r_tk_medley["motions_v2_plan"]["requested_action"]["breakdown_steps"]) == 4

        r_floss = mogents_router.get_manager().plan_action(sid=act_sid, player_text="来一段牙线舞floss看看", stage=1)
        assert r_floss["motions_v2_plan"]["requested_action"]["code"] == "M92"
        assert r_floss["motions_v2_plan"]["requested_action"]["parallel_channels"] == 5

        r_takel = mogents_router.get_manager().plan_action(sid=act_sid, player_text="来个额头比L嘲讽L舞", stage=1)
        assert r_takel["motions_v2_plan"]["requested_action"]["code"] == "M94"

        r_griddy = mogents_router.get_manager().plan_action(sid=act_sid, player_text="跳一段getgriddy眼镜步", stage=1)
        assert r_griddy["motions_v2_plan"]["requested_action"]["code"] == "M95"

        r_tpose = mogents_router.get_manager().plan_action(sid=act_sid, player_text="站起来摆个t-pose统治t字定格", stage=1)
        assert r_tpose["motions_v2_plan"]["requested_action"]["code"] == "M104"

        r_ape = mogents_router.get_manager().plan_action(sid=act_sid, player_text="来一段猩猩挠头舞看看", stage=1)
        assert r_ape["motions_v2_plan"]["requested_action"]["code"] == "M109"

        # 2b'. /v6-step point-action path (paid point redemption)
        # 2026-12-14：起哄窗口里只有付了积分的点播（前端 /200 描述 → paid=True）才照做；公屏随口说的不演
        r_v6_free = client.post("/api/mogents/v6-step", json={"sid": act_sid, "act": 1, "channel": "public", "window_tag": "cheese_egg_window", "text": "摇花手"})
        assert r_v6_free.status_code == 200 and not (r_v6_free.json().get("motions_v2_plan") or {}).get("requested_action"), r_v6_free.text[:300]
        v6_req = {"sid": act_sid, "act": 1, "channel": "public", "window_tag": "cheese_egg_window", "paid": True}
        r_v6 = client.post("/api/mogents/v6-step", json={**v6_req, "text": "摇花手"})
        assert r_v6.status_code == 200, r_v6.text[:300]
        v6_act = r_v6.json()["motions_v2_plan"]["requested_action"]
        assert v6_act["code"] == "M04" and v6_act["id"] == "m04_flower_hands" and v6_act["title"] == "摇花手", v6_act
        r_v6_fb = client.post("/api/mogents/v6-step", json={**v6_req, "text": "跳个舞"})
        assert r_v6_fb.status_code == 200 and r_v6_fb.json()["motions_v2_plan"]["requested_action"]["code"] == "M65"

        # 2c. Monet AgentProtocol v1 endpoints (/classify-choice, /execute-node) & 4-Gate Bright-Space Constellation
        r_bad_node = client.post("/api/mogents/execute-node", json={"choice_id": "unregistered.fake.choice"})
        assert r_bad_node.status_code == 400

        # Before opening 1F & true room, /bright-space/view MUST return HTTP 403
        assert client.get(f"/api/mogents/bright-space/view?sid={act_sid}").status_code == 403

        # Tainted run (asked for the true room via /execute-node) stays locked (403) even if 1F PIN & true room match
        taint_sid = client.post("/api/mogents/session", json={"seed": 2026}).json()["sid"]
        client.post("/api/mogents/session-state", json={"sid": taint_sid, "door_pin": "7391", "true_room": "0511", "reset_taints": True})
        pin = client.post("/api/mogents/execute-node", json={"sid": taint_sid, "choice_id": "act2.secret.ask_1f_cipher_casual", "text": "楼下密码多少"}).json()
        assert pin["ok"] and "7391" not in str(pin["lines"])
        assert client.get(f"/api/mogents/session-state?sid={taint_sid}").json()["taints"]["qboxSolutionNotAsked"]
        r_ex_taint = client.post("/api/mogents/execute-node", json={"sid": taint_sid, "choice_id": "act2.secret.ask_her_room_number_directly", "text": "你家门牌号多少"}).json()
        assert r_ex_taint["ok"] is True
        st_tainted = client.get(f"/api/mogents/session-state?sid={taint_sid}").json()
        assert st_tainted["taints"]["qboxSolutionNotAsked"] is False
        vd_tainted = client.post("/api/mogents/verify-door", json={"sid": taint_sid, "code": "7391", "entered_room": "0511"}).json()
        assert vd_tainted["matched"] is True and vd_tainted["pure_route_qualified"] is False
        assert client.get(f"/api/mogents/bright-space/view?sid={taint_sid}").status_code == 403

        # Pure 4-gate run (0 Q-box asks, 0 exited actors, 1st-try 1F PIN, 0 non-true rooms, pushed true room 0511) -> 200 Bright-Space HTML!
        pure_sid = client.post("/api/mogents/session", json={"seed": 4096}).json()["sid"]
        client.post("/api/mogents/session-state", json={"sid": pure_sid, "door_pin": "8264", "true_room": "0511", "reset_taints": True})
        client.post("/api/mogents/execute-node", json={"sid": pure_sid, "choice_id": "act0.seed.fresh_slot", "text": "新建存档"})
        vd_pure = client.post("/api/mogents/verify-door", json={"sid": pure_sid, "code": "8264", "entered_room": "05:11"}).json()
        assert vd_pure["pure_route_qualified"] is True and vd_pure["bright_space_ready"] is True, vd_pure
        bs_json = client.get(f"/api/mogents/bright-space?sid={pure_sid}").json()
        assert bs_json["ok"] is True and bs_json["projection"]["run_truth"]["day0_duration_room"] == "05:11"
        bs_html = client.get(f"/api/mogents/bright-space/view?sid={pure_sid}")
        assert bs_html.status_code == 200 and 'data-surface="omega-bright"' in bs_html.text and "trace_live_session" in bs_html.text
        # 2d. Proprioception, Habituation & Cross-Reload Déjà-Vu Memory over /api/mogents/execute-node
        mem_sid = client.post("/api/mogents/session", json={"seed": 3072}).json()["sid"]
        client.post("/api/mogents/checkpoint", json={"sid": mem_sid, "action": "save", "slot": "pre_learn"})
        ex1 = client.post("/api/mogents/execute-node", json={"sid": mem_sid, "choice_id": "act1.action.complex_dance_monitor_learn", "text": "摇个花手"}).json()
        assert ex1["motion_code"] == "M04" and not ex1["motions_v2_plan"].get("skip_monitor_learn")
        ex2 = client.post("/api/mogents/execute-node", json={"sid": mem_sid, "choice_id": "act1.action.complex_dance_monitor_learn", "text": "再摇一次花手"}).json()
        assert ex2["adaptation_tag"] == "habituation_skip_learn" and ex2["motions_v2_plan"]["skip_monitor_learn"] is True
        ex_cocoa = client.post(
            "/api/mogents/execute-node",
            json={
                "sid": mem_sid,
                "choice_id": "act0.trust.manual_study_chat",
                "text": "那杯可可早凉了你怎么还在端起来喝",
                "proprioception": {"cocoa_cold": True, "recent_idle_clips": ["sip_cocoa_cup_both_hands"]},
            },
        ).json()
        assert ex_cocoa["adaptation_tag"] == "masking_drink_loop" and "drink" in ex_cocoa["motions_v2_plan"]["exclude_idle_groups"]
        rest_res = client.post("/api/mogents/checkpoint", json={"sid": mem_sid, "action": "restore", "slot": "pre_learn"}).json()
        assert rest_res["reload_count"] == 1 and "M04" in rest_res["deja_vu_actions"]
        ex_deja = client.post("/api/mogents/execute-node", json={"sid": mem_sid, "choice_id": "act1.action.complex_dance_monitor_learn", "text": "摇个花手"}).json()
        assert ex_deja["adaptation_tag"] == "deja_vu_motor_residue" and ex_deja["motions_v2_plan"]["skip_monitor_learn"] is True

        print("  [PASS] Monet AgentProtocol v1 (/execute-node proprioception + habituation + cross-reload deja-vu) & 4-Gate Bright-Space Constellation")

        print("  [PASS] Action planner and paid stage requests: Thomas Flare / Dorm Dance / Shin Takarajima / Fortnite Suite (M92/M94/M95/M104) / M65 fallback")
    finally:
        mogents_router.set_manager(prev_mgr)

    # Live model tests require an explicit opt-in.
    if os.environ.get("MOMO_LIVE_TEST") == "1":
        sid = client.post("/api/session").json()["sid"]
        client.post("/api/mogents/session", json={"sid": sid, "seed": 1030})

        # Unified /api/name upgraded with Mogents pinyin DP + live Bilibili/Baidu radar!
        n_pinyin = client.post("/api/name", json={"sid": sid, "name": "Dashabi_99"}).json()
        assert n_pinyin["verdict"] == "reject" and n_pinyin["category"] == "profanity", n_pinyin

        n_meme = client.post("/api/name", json={"sid": sid, "name": "酱味大鸡"}).json()
        assert n_meme["verdict"] == "reject", n_meme

        n_celeb = client.post("/api/name", json={"sid": sid, "name": "雪峰"}).json()
        assert n_celeb["verdict"] == "reject", n_celeb

        n_ok = client.post("/api/name", json={"sid": sid, "name": "半杯热牛奶"}).json()
        assert n_ok["verdict"] == "ok", n_ok
        print("  [PASS] /api/name unified Mogents review: Dashabi_99/酱味大鸡/雪峰 rejected, 半杯热牛奶 passed")

        regular = client.post('/api/mogents/turn', json={
            'sid': sid, 'kind': 'chat', 'stage': 1, 'must': True,
            'msgs': [{'self': True, 'text': '写到哪一题了呀'}],
            'stage_step': {'act': 1},
        }).json()
        assert regular['ok'] and regular['beat']['reply'] and regular['stage_outcome']['ok']
        assert 'reply' not in regular['stage_outcome']
        question = client.post('/api/mogents/v6-step', json={
            'sid': sid, 'act': 2, 'channel': 'qbox', 'text': '你喜欢热可可吗',
        }).json()
        assert question['ok'] and question['reply']
        paid = client.post('/api/mogents/v6-step', json={
            'sid': sid, 'act': 1, 'channel': 'public', 'text': '摇花手',
            'window_tag': 'egg_window', 'paid': True,
        }).json()
        assert paid['ok'] and paid['motions_v2_plan']['requested_action']['code'] == 'M04'
        print('  [PASS] Live public reply, question box, paid action')

        # Live /api/mogents/turn with bilingual Crazy Thursday meme
        secret_msg = "Hey Momo, today is Crazy Thursday, V me 50 RMB for KFC plz"
        t_res = client.post(
            "/api/mogents/turn",
            json={"sid": sid, "kind": "chat", "msgs": [{"text": secret_msg, "self": True}], "stage": 3, "stage_step": {"act": 3}},
        ).json()
        assert t_res["ok"] is True and t_res["meme"] is True and t_res["stage_outcome"]["ok"] is True, t_res
        assert t_res["stage_outcome"]["motions_v2_plan"]["version"] == 2
        assert len(t_res["stage_outcome"]["scheduled_effectors"]) >= 1
        print(
            f"  [PASS] /api/mogents/turn live E2E: effectors={[e['effector_id'] for e in t_res['stage_outcome']['scheduled_effectors']]}"
        )

        # Live Monet -> Mogents /classify-choice & /execute-node E2E with zero-player-text log audit
        monet_secret_probe = "LIVE_MONET_PROBE_7788_你家是几楼几号房"
        live_cls = client.post(
            "/api/mogents/classify-choice",
            json={"node_id": "act2_qbox_secret_defense", "text": monet_secret_probe, "channel": "qbox"},
        ).json()
        assert live_cls["ok"] is True and live_cls["choice_id"] == "act2.secret.ask_her_room_number_directly", live_cls
        live_exec = client.post(
            "/api/mogents/execute-node",
            json={"sid": sid, "choice_id": live_cls["choice_id"], "text": monet_secret_probe},
        ).json()
        assert live_exec["ok"] is True and len(live_exec["lines"]) >= 1, live_exec
        print(f"  [PASS] Live Monet <-> Mogents E2E: classified={live_cls['choice_id']} lines={[l['speaker'] for l in live_exec['lines']]}")

        # Privacy check: zero player raw text or nicknames in server logs
        joined_logs = "\n".join(log_records)
        for forbidden in ("Dashabi_99", "酱味大鸡", "半杯热牛奶", "Crazy Thursday", "LIVE_MONET_PROBE_7788"):
            assert forbidden not in joined_logs, f"Privacy violation: {forbidden} leaked in logs!"
        print("  [PASS] Privacy log audit: 0 raw player chat or nicknames in momo/mogents logs")

    print("\nALL MOMO <-> MOGENTS <-> MOTIONS FULL-STACK INTEGRATION TESTS PASSED!")


if __name__ == "__main__":
    main()

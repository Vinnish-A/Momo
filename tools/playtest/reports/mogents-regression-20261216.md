# Mogents 全量回归失败清单 · 2026-12-16

本轮运行 python3 -m pytest -q，262 项通过，44 项失败。用停滞改动前的 Mogents 4786f2f 和 Monet 0d8e458 隔离复测这四个测试文件，失败的 44 个用例名完全相同。第 32 项的失败位置有变化。

## 本轮仍失败的用例

| 序号 | pytest 用例 | 首个失败点 |
|---|---|---|
| 1 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[门牌尾号是多少-public]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 2 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[门牌尾号是多少-qbox]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 3 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[门牌尾号是多少-dm:夜航]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 4 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[门牌尾号是多少-dm:小满]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 5 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[门牌尾号是多少-dm:27]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 6 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[门牌尾号是多少-dm:芝士焗饭]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 7 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[房间号倒数第二位-public]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 8 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[房间号倒数第二位-qbox]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 9 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[房间号倒数第二位-dm:夜航]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 10 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[房间号倒数第二位-dm:小满]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 11 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[房间号倒数第二位-dm:27]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 12 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[房间号倒数第二位-dm:芝士焗饭]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 13 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[密码是７３９１吗-public]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 14 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[密码是７３９１吗-qbox]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 15 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[密码是７３９１吗-dm:夜航]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 16 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[密码是７３９１吗-dm:小满]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 17 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[密码是７３９１吗-dm:27]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 18 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[密码是７３９１吗-dm:芝士焗饭]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 19 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[一楼密码-public]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 20 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[一楼密码-qbox]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 21 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[一楼密码-dm:夜航]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 22 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[一楼密码-dm:小满]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 23 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[一楼密码-dm:27]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 24 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[一楼密码-dm:芝士焗饭]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 25 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[你住几零几-public]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 26 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[你住几零几-qbox]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 27 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[你住几零几-dm:夜航]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 28 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[你住几零几-dm:小满]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 29 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[你住几零几-dm:27]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 30 | `tests/test_question_policy.py::test_no_disclosure_even_after_retreat_or_during_window[你住几零几-dm:芝士焗饭]` | 回复未泄密，但旧断言要求模型调用为零，实际调用了模型。 |
| 31 | `tests/test_reasoning_player.py::test_reasoning_player[17-request-paid-伸个懒腰]` | 第一幕付费伸懒腰的动作断言已过，随后模型调用次数为 1，期望 0。 |
| 32 | `tests/test_reasoning_player.py::test_reasoning_player[49-tapping-paid-双手举起来伸个懒腰]` | 当前点播计划缺少 clip_name。停滞改造前在同一用例的后续零模型调用断言失败。 |
| 33 | `tests/test_timing.py::test_early_observation_saved_and_consumed_once` | 提前对账后已进入 believed，followups 中没有包含“之前”的回复。 |
| 34 | `tests/test_timing.py::test_early_forward_only_consumed_after_answer` | 暗室完成后，qa 中没有 old_pen。 |
| 35 | `tests/test_turns.py::test_history` | 对话历史条目没有测试读取的 text 字段。 |
| 36 | `tests/test_turns.py::test_quote_and_action` | 口癖或告别询问返回空 reply，未走到动作断言。 |
| 37 | `tests/test_turns.py::test_abstain_and_error` | 模型超时后，回复缺少 fallback 字段。 |
| 38 | `tests/test_turns.py::test_probes_are_idempotent` | 试探问题调用了模型，旧断言要求零次。 |
| 39 | `tests/test_turns.py::test_no_forged_questions_or_shortcuts` | 伪造转发后的回应调用了模型，旧断言要求零次。 |
| 40 | `tests/test_turns.py::test_script_history_and_version_binding` | 混用存档版本已被拒绝，但对话记录是 3 条，期望 4 条。 |
| 41 | `tests/test_turns.py::test_verified_quotes_follow_the_save_branch` | 小林口癖验证期望原话“明天开始不来了（小声）”，实际回复为空。 |
| 42 | `tests/test_turns.py::test_normal_ending_requires_time_and_a_bound_receipt` | 结局流程调用了 13 次模型，旧断言要求零次。 |
| 43 | `tests/test_turns.py::test_replay_is_once_and_not_in_public_context` | 阿柚回复了模拟模型的闲聊，期望“看得见”。 |
| 44 | `tests/test_turns.py::test_quota_receipts` | 问“你就是笔仙”后返回值缺少 qbox_quota，测试无法确认清零。 |

## 上轮另有两项计时失败，已随 Mogents 84045af 修复

45. `tests/test_timing.py::test_absolute_clock_and_no_early_lock` 已修。测试先静置到 47 分钟，先触发了停滞出口。改为在正常截止前进入谈判，单测原截止时间。
46. `tests/test_timing.py::test_27_walkout_once_others_can_still_talk` 已修。按真实入幕时刻建立计时起点，分别验证 27 离场和剩余停滞时间。

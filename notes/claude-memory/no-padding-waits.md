---
name: no-padding-waits
description: "no forced waiting (padding), but every beat must stay long enough to notice: Momo went too fast"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-08T04:52:53.978Z
---

On 2026-12-07 I replaced homework with a 90-second break countdown. The user replied: "Are you just using the breaks between lessons to pad the runtime?" They had already said the game is too long.

**Why:** the user counts dead time against pacing. A wait that exists so something can happen while the player is idle is still a wait.

**How to apply:** don't gate progress on a timer. Trigger the haunting from absences the player chooses (leaving during long dialogue, switching apps), not from a break the game forces on them. Shortening the active play is the goal; see [[v4-content-rework]] and [[horror-quality-bar]].

Also from that message: "this barely feels any different from the previous version". Changes that only show when the player leaves the tab don't register as a rework. The visible content has to change.

**The other side (2026-12-08, Momo):** the user said Momo swung too far the other way: 「过去的问题是太拖沓，而现在每个东西停留时间太短」. They were still reading chat when an action had already finished, her stare lasted only seconds, and the chicken meme started before they had settled in. Also: 「没有拿起手机刷手机的动作就开始鸡叫了, 我们也没有手机屏幕视角」.
- Every anomaly holds until chat has pointed at it, plus several seconds. Stares last 8 s or more.
- Chat reactions land during the anomaly, not after it.
- An action that sets up a scare needs a visible lead-in first, like picking up and scrolling the phone, before the payoff.
- The first few minutes are a warm, normal stream with regulars and her chatting, so the player can settle in before the first big beat.
- Fill longer gaps with live content (chat, her studying, answers to the player), never with an empty timer.
- Slow burn: 「图穷匕现的有些太快了」. The first minutes stay ordinary; the 在吗 push starts at 60 s and the chicken comes at least 4.5 min after entering.
- Events too dense: 「刚玩完游戏，结果呢，他又跟我讲什么切片，但是我还没有充分探索这个论坛的时间」. After every game and set piece there's a breather (`breathe(min,max)` in director.js). It stays open while the player explores (other sections, a replay open, scrolling, tab away) and ends once they've been back on the live view for 20 s. A pure watcher waits only about half a minute.

# 直播间稳健性复查

Chromium + Playwright，真实直播间、临时新档、随机回环端口。每组测试单独启动服务，退出即清除测试状态。页面录入的昵称、对话和门牌均为测试数据。没有改剧情判断。

## 逐项结果

| 场景 | 实测结果 | 截图 |
| --- | --- | --- |
| 刷新与重开 | 同一浏览器上下文，每幕各刷新一次、关掉标签再新开一次。十次都保留了会话、公屏和 27 私聊的当幕标记。详见下表。 | `act1-refresh.jpg` 至 `act5-reopen.jpg` |
| 切屏 | Xvfb 里真实切换两个标签，确认 `document.hidden`。5 秒回到 welcome，60 秒进入 visiting，300 秒回来仍在 visiting。三次公屏标记、舞台及输入均在。 | `tabs5.jpg`、`tabs60.jpg`、`tabs300.jpg` |
| 断网 | 10 秒回到 welcome，120 秒跨过超时后进入 visiting。另一次从 visiting 断网两分钟，恢复后进 delivery。公屏标记在，输入可用，无残留重连按钮和未处理异常。 | `offline10.jpg`、`offline120.jpg` |
| 模型及合成 | 挂起 turn 请求，公屏显示等候提示，另测 NPC 调用设 1.2 秒超时，实测约 1.4 秒返回空结果。TTS 指向未监听的回环端口，拿不到语音。另拦住浏览器合成请求，soft 配音约 6 秒中止。 | `public390.jpg` |
| 挂机 | 直播间计时器与独立 HTTP 流程均到 A。第二幕 archive 需要人工点一次。第四幕 empty 超时后原本还盖着提问箱，修后到 A 时弹窗数为零。 | `archive-wait.jpg`、`idle-last.jpg` |
| 连点与并发 | 同一帧输入同文十次，从 10 条降为 1 条。连点新开十次并同时点存入、另一空槽，首轮故意中断写入，旧标记在且六槽仍空。重试后仅第一槽有档。十次开提问箱只出一层。 | `buttons.jpg` |
| 手机与窄窗 | 390×844 和 320×640 的七个界面。公屏和私聊之前滚动后输入框被挤到屏外。修后下沿约 829 和 626 像素，中心命中输入框。小屏普通滚动弹幕改走脸和字幕之间，保留剧情强制满屏演出。回放关闭、速度控件、小游戏开始/退出、筒子楼九个触控按钮均能命中。 | `public`、`dm`、`qbox`、`vod`、`focus`、`tablemate`、`stairs` 后接 `390.jpg` 或 `320.jpg` |
| 静音 | Chromium 全程静音。同桌 stay1 两种尺寸都显示实时字幕并结束，真实第五幕刷新与重开也看到字幕。语音提前结束仍留出阅读时间。 | `tablemate390.jpg`、`tablemate320.jpg`、`act5-refresh.jpg` |

| 幕 | 刷新前 | 刷新后 | 关页重开后 |
| --- | --- | --- | --- |
| 一 | welcome | welcome | welcome |
| 二 | archive | archive | archive |
| 三 | tapping | tapping | tapping |
| 四 | replays | replays | replays |
| 五 | stay1 | stay2 | stay2 |

用启动页的“进入自习室”续玩。手动读档会恢复到上次主动保存的快照。公屏保留最近 50 条，每位常驻保留最近 80 条私聊。回放里会被抹去的秘密和临时回调不写盘。刷新验证用 UI 插入标记，跨幕用临时会话提交真实剧情动作与演出回执。为隔离页面重载，刷新组暂停自动绘制，截图仅记录当时视口。

## 交给剧情与后端

1. 新档输入昵称后不操作，经过开场、点播、掉笔和私聊对照的超时，进入第二幕 `archive`。服务返回 `active=null`、`remaining=null`、`choices=["continue"]`。前端没有超时可发。点“先不查了”才到 anonymous。若要求全程挂机，请给这个节点提供超时和默认出口。
2. 第三幕 tapping 刷新，剩余约 40 秒回到约 45 秒。第四幕 replays 重开也回到接近 420 秒。第五幕在 stay1 刷新，返回 stay2。复核服务端 leave / return 的计时重置和离开计次是否符合预期。前端按返回节点继续。
3. 切屏 300 秒这轮没有新增节点。复现步骤为新档进直播间，切到另一标签 5 秒，回来后再切走 60 秒。复测在 visiting 收到两次 look 插演和一次 visiting 正片，三张凭据各不相同。请确认是否允许连续两次同类插演。客户端重连保留同一张演出凭据，断网时保留待交回执。没有对每段音频逐帧比对。

## 挂机范围

`idle_room.py` 使用真页面、实际超时提交和服务端节点。只在测试进程推进时钟，缩短页面等待。过场用完成回执代替长动画，专注力按退出回报，摄像头走拒绝分支。独立的 `idle.py` 复查原始时限。两者都没有改存档里的节点。

| 幕 | 实际有时限的等待点与秒数 |
| --- | --- |
| 一 | welcome 45、request 30、pen_wait 20，另快进鸡叫前的等待 |
| 二 | screenshot 60，archive 无时限 |
| 三 | tapping 45，未出手后进 taken、focus |
| 四 | empty 180、replays 420、question 300、negotiate 420 |
| 五 | stay1、stay2、stay3 各 30，随后 automatic、diary、day1031、welcome_back、A |

覆盖挂机默认路线。未穷举主动分支、完整追逐、所有语音和真机软键盘。筒子楼由同源页面单独打开，检查入口与控件。小游戏取专注力，未重复上一轮的全库试玩。

## 验收套件

先查过 `vod.js` 的提交历史。排序在 `ui/sections.js` 的 `buildFeaturedList`。原 AC-07 仅发提问事件，试播没有解锁，所以第一张仍是 d1030。接入提交 `244c9d9` 已改成传入解锁列表。这次再模拟重复同步并断言 d0001 唯一且置顶。没有改回放排序。

初跑补完解锁后，AC-09 还捕获过一次请求中止。为定位异常补了堆栈，处理了独立复现的请求超时和离线异常。没有证据把初跑的这一次中止唯一归因到某个接口。完整重跑 AC-01 至 AC-09 全过，包含结局、手机自动滚动后的输入框命中、HTTP 资源检查与未捕获异常检查。截图在 `acceptance-final/`。

## 现场记录

`results.txt` 保留各组的节点、计时和检查输出。切屏事件的最后一位布尔值表示本页是否已见过这张凭据。刷新组在旧页销毁时出现过请求取消警告，随后区分了 pagehide 与普通切屏，并用 buttons.py 重测。存档中断组的失败警告由主动拦截写入产生。

## 复跑

在主仓根目录运行。切屏脚本需要 Xvfb，它仅在临时副本里关闭 Playwright 的强制焦点模拟。测试服务使用临时状态。截图和记录只含测试样本。

```sh
export PYTHONDONTWRITEBYTECODE=1
d=site/dev/robust-check
python "$d/acts.py"
python "$d/tabs.py"
python "$d/check.py" offline
python "$d/idle_room.py"
python "$d/idle.py"
python "$d/buttons.py"
python "$d/interfaces.py"
MOMO_TTS_URL=http://127.0.0.1:1 MOMO_ACCEPTANCE_SHOTS="$PWD/$d/acceptance-final" python tools/test/frontend_acceptance_test.py
```

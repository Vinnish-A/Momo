# 寞寞 Windows 客户端

解压 `build/Momo-Windows-x64.zip`，运行 `Momo-win-x64/Momo.exe`。运行库采用 Electron 45.8 x64。主仓的 `tools/package_desktop.py` 把本目录下的 `.cjs`、`.ps1` 和 `package.json` 放在解压式 `resources/app/` 中，静态页面都在同级 `public/`。不要单独移动可执行文件。

## 窗口和请求

- `nengmao://live/` 为正式页面的固定应用源，用户目录为 `%APPDATA%\NengmaoLive`。主页、回放、平台和筒子楼共用一个来源。通知的应用标识为 `Nengmao.Live`。改名后保留这些标识，沿用已有存档和本地设置。
- `protocol.cjs` 按请求方法和路径将玩家接口转发到 `https://momo.3q.hair`。新增业务接口时同步检查这里和 `test/host.js`。调试跳转、管理接口和服务配置留在服务器。
- 播放器小窗由 `site/js/pip.js` 创建名为 `nengmao-pip` 的空白窗口，沿用实机画面和弹幕。Electron 45.8 的 Windows 测试中，Chromium 会暴露 `documentPictureInPicture`，但请求小窗时未返回。主进程另允许打开「在吗」的个人主页。关小窗按直播间离场规则处理。
- 玩家点 Windows 标题栏的 × 时，主进程把关闭请求交给渲染器。关闭直播间、切到别的房间和关闭小窗走各自的流程。

## 名称与图标

首页、主窗口、设置标题和托盘提示使用「寞寞」。房间顶栏仍显示当前房名，主房为「寞寞自习」。悬停首页品牌时显示「总有人在等你。」

蓝色独眼气泡在第二、三幕跟随鼠标并眨眼，第四幕起转为暗色，使用有真实纹理的虹膜和小瞳孔。按当幕检查启动和读档时的图标。托盘图标收到鼠标进入事件时闭眼，移出时恢复当前图标。悬停不能还原窗口或恢复剧情计时。

Windows 主进程只接收幕号，按 I 到 V 依次选择 normal、right、left、iris、near 五份多尺寸 ICO。窗口与托盘的转眼、眨眼和最小化不会重写链接。只处理「寞寞.lnk」或「Momo.lnk」里指向当前程序的默认入口，保留其他程序、参数和自定义图标。在首次创建或识别后记录标志，用户删除后不补建。使用 `--test-server` 时桌面入口限定在测试用户目录下的 `test-desktop`，不访问真实桌面。

## 关主窗口与托盘

入局前和第一幕按「关闭主窗口」设置处理。选「每次询问」时，窗口列出「最小化到系统托盘」「退出寞寞」和「记住我的选择」。点「确定」才应用并按需保存。「取消」或 Esc 不保存。第二幕用颜表情挽留，第三、四幕可以私聊。第二幕起若正在浏览首页或别房，要先切回寞寞自习。详见[各幕窗口行为](../../docs/desktop.md#关主窗口)。

- 点标题栏最小化按钮或确认「最小化到系统托盘」，主窗口最小化后创建托盘图标。图标就绪后才隐藏任务栏入口。创建失败时保留任务栏窗口，保证玩家能找回来。
- 在托盘期间冻结剧情、认门倒计时和直播时钟。后台声音与通知仍用系统时间，继续尊重静音和通知设置。切到别的应用只会让主窗口失焦，不能凭失焦就创建托盘。
- 单击、双击图标或从菜单选择「打开寞寞」，恢复同一个窗口。恢复时移除托盘图标。菜单「退出寞寞」直接提交退出请求，不再套用「记住我的选择」。
- 确认框打开后没有自动退出倒计时。再次点主窗口的 × 能退出。确定退出后，主进程通知渲染器发送离场回执、处理预约，最多等 1.5 秒。退出时销毁托盘图标。网络失败、系统强制终止或进程崩溃都可能没有回执。

## Windows 通知

渲染器依据铃铛和剧情状态决定何时通知。主进程只接受 `momo` 和 `momo-21` 两种标记。即时通知使用 Electron Notification。定时通知通过系统自带的 Windows PowerShell 5.1 创建 WinRT ScheduledToastNotification，标题和正文经标准输入传入。真正退出后由 Windows 保存和投递，不需要客户端继续运行。关铃或切换存档时，取消已预约和已投递的对应通知。

正式运行时 Electron 的通知组件为当前用户注册开始菜单快捷方式与 COM 激活器。点击通知可聚焦已有窗口或重新启动客户端。冷启动先保留通知标记，等渲染器接好入口后再交给它。移动安装目录后需要在新位置启动一次。通知系统已关闭、系统策略限制 PowerShell 或错过 Windows 的五分钟投递窗口时，提醒可能不会出现。预约成功表示 Windows 接受了预约。

实现依据见 [Electron 通知接口](https://www.electronjs.org/docs/latest/api/notification)、[45.8 的 Windows 点击激活程序](https://github.com/electron/electron/blob/v45.8.0/shell/browser/notifications/win/windows_toast_activator.cc) 和 [Windows 定时通知说明](https://learn.microsoft.com/en-us/windows/apps/design/shell/tiles-and-notifications/scheduled-toast)。

## 验收

`node --test tools/desktop/test/host.js` 用模拟请求和模拟消息检查资源流、API 边界、通知参数和激活去重。真机调试时仅传 `--test-server=http://127.0.0.1:临时端口`，使用临时 MOMO_STATE 的隔离剧情服。测试入口禁用系统通知和摄像头，数据写入新临时目录，跨进程复测时可显式传入同一个专用临时 `--user-data-dir`。

原生标题栏、任务栏和托盘菜单要在 Windows 横屏实机检查。核对反复最小化、恢复、重开和真正退出时的窗口数、进程和图标数量。冻结与恢复用同一局前后对照，见[关主窗口和托盘验收](../../prototypes/platform/acceptance.md#关主窗口和托盘)。

系统通知实测需要独立 Windows 测试账号和正式通知模式。分别核对后台即时消息、关窗后定时投递、重新打开后取消、点击冷启动和同一消息只进一次房。这些用例不能用模拟消息的结果代替。

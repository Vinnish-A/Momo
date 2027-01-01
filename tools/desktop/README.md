# 能猫 Windows 客户端

运行库采用 Electron 45.8 x64。主仓的 `tools/package_desktop.py` 把本目录下的 `.cjs`、`.ps1` 和 `package.json` 放在解压式 `resources/app/` 中，静态页面都在同级 `public/`。不要单独移动可执行文件。

## 窗口和请求

- `nengmao://live/` 为正式页面的固定应用源，用户目录为 `%APPDATA%\NengmaoLive`。主页、回放、平台和筒子楼共用一个来源。通知的应用标识为 `Nengmao.Live`。
- `protocol.cjs` 按请求方法和路径将玩家接口转发到 `https://momo.3q.hair`。新增业务接口时同步检查这里和 `test/host.js`。调试跳转、管理接口和服务配置留在服务器。
- 播放器小窗由 `site/js/pip.js` 创建名为 `nengmao-pip` 的空白窗口，沿用实机画面和弹幕。Electron 45.8 的 Windows 测试中，Chromium 会暴露 `documentPictureInPicture`，但请求小窗时未返回。主进程只允许指定小窗。
- 关闭应用时主进程通知渲染器发送离场回执、处理预约。最多等 1.5 秒，随后退出。网络失败、系统强制终止或进程崩溃都可能没有回执。

## Windows 通知

渲染器依据铃铛和剧情状态决定何时通知。主进程只接受 `momo` 和 `momo-21` 两种标记。即时通知使用 Electron Notification。定时通知通过系统自带的 Windows PowerShell 5.1 创建 WinRT ScheduledToastNotification，标题和正文经标准输入传入。关窗后由 Windows 保存和投递，没有常驻托盘或自启动。关铃或切换存档时，取消已预约和已投递的对应通知。

正式运行时 Electron 的通知组件为当前用户注册开始菜单快捷方式与 COM 激活器。点击通知可聚焦已有窗口或重新启动客户端。冷启动先保留通知标记，等渲染器接好入口后再交给它。移动安装目录后需要在新位置启动一次。通知系统已关闭、系统策略限制 PowerShell 或错过 Windows 的五分钟投递窗口时，提醒可能不会出现。预约成功表示 Windows 接受了预约。

实现依据见 [Electron 通知接口](https://www.electronjs.org/docs/latest/api/notification)、[45.8 的 Windows 点击激活程序](https://github.com/electron/electron/blob/v45.8.0/shell/browser/notifications/win/windows_toast_activator.cc) 和 [Windows 定时通知说明](https://learn.microsoft.com/en-us/windows/apps/design/shell/tiles-and-notifications/scheduled-toast)。

## 验收

`node --test tools/desktop/test/host.js` 用模拟请求和模拟消息检查资源流、API 边界、通知参数和激活去重。真机调试时仅传 `--test-server=http://127.0.0.1:临时端口`，使用临时 MOMO_STATE 的隔离剧情服。测试入口禁用系统通知和摄像头，数据写入新临时目录，跨进程复测时可显式传入同一个专用临时 `--user-data-dir`。

系统通知实测需要独立 Windows 测试账号和正式通知模式。分别核对后台即时消息、关窗后定时投递、重新打开后取消、点击冷启动和同一消息只进一次房。这些用例不能用模拟消息的结果代替。

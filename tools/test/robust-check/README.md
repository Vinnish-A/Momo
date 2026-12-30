# 直播间稳健性检查脚本

刷新重开、切屏、断网、挂机、连点、窄窗各一个脚本，在真实直播间里跑。

在主仓根目录运行。切屏脚本需要 Xvfb，它仅在临时副本里关闭 Playwright 的强制焦点模拟。测试服务使用临时状态。截图写进脚本所在目录，看完就删，不提交。

```sh
export PYTHONDONTWRITEBYTECODE=1
d=tools/test/robust-check
python "$d/acts.py"
python "$d/tabs.py"
python "$d/check.py" offline
python "$d/idle_room.py"
python "$d/idle.py"
python "$d/buttons.py"
python "$d/interfaces.py"
python tools/test/frontend_acceptance_test.py
```

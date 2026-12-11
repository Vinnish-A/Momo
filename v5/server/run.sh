#!/usr/bin/env bash
# 启动后端：静态站 + /api，只监听 127.0.0.1:8970。人声服务另开：server/tts/run.sh
cd "$(dirname "$0")"
export PYDANTIC_AI_NO_BANNER=1
exec ~/.venvs/ww5-server/bin/python app.py

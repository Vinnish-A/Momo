#!/bin/bash
# Start her voice service on 127.0.0.1:8971 (CosyVoice3, ~3.7 GB VRAM).
#   ./run.sh            foreground
#   ./run.sh --bg       background, log in ./tts.log, pid in ./tts.pid
set -e
cd "$(dirname "$0")"
PY="${TTS_PY:-$HOME/tts/venv/bin/python}"
export PYTHONUNBUFFERED=1
if [ "$1" = "--bg" ]; then
  nohup "$PY" service.py > tts.log 2>&1 &
  echo $! > tts.pid
  echo "started pid $(cat tts.pid); log: $(pwd)/tts.log"
  echo "wait for ready:  until curl -sf 127.0.0.1:${TTS_PORT:-8971}/health | grep -q '\"ready\":true'; do sleep 1; done"
else
  exec "$PY" service.py
fi

#!/usr/bin/env bash
# 一键启动库存看板（静态服务器，无需安装任何依赖）
# 用法：
#   bash start.sh            # 默认 8000 端口
#   bash start.sh 9000       # 指定端口
set -e
cd "$(dirname "$0")"

PORT="${1:-8000}"

# 优先使用 python3，其次 python
if command -v python3 >/dev/null 2>&1; then
  PY=python3
elif command -v python >/dev/null 2>&1; then
  PY=python
else
  echo "未找到 Python，请先安装 Python 3，或直接用任意静态服务器打开本目录。"
  exit 1
fi

LAN_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
echo "=================================================="
echo " 库存看板已启动，请勿关闭本窗口（Ctrl+C 停止）"
echo " 本机访问：   http://localhost:${PORT}"
if [ -n "$LAN_IP" ]; then
  echo " 局域网访问： http://${LAN_IP}:${PORT}  （同一 Wi-Fi/内网的手机、电脑可打开）"
fi
echo "=================================================="
echo ""

exec "$PY" -m http.server "$PORT" --bind 0.0.0.0

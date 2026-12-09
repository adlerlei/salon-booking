#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SANDBOX_DIR="$ROOT_DIR/.sandbox-data"
PID_FILE="$SANDBOX_DIR/sandbox.pid"
LOG_FILE="$SANDBOX_DIR/sandbox.log"
PORT="${SANDBOX_PORT:-4173}"
HOST="${SANDBOX_HOST:-127.0.0.1}"
BASE_URL="http://${HOST}:${PORT}"
CMD="${1:-start}"

stop_server() {
  if [[ -f "$PID_FILE" ]]; then
    local pid
    pid="$(cat "$PID_FILE" 2>/dev/null || true)"
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
      sleep 0.5
      if kill -0 "$pid" 2>/dev/null; then
        kill -9 "$pid" 2>/dev/null || true
      fi
    fi
    rm -f "$PID_FILE"
  fi
}

case "$CMD" in
  stop)
    stop_server
    echo "✅ 已停止本機 Node + SQLite3 測試沙盒"
    exit 0
    ;;
  status)
    if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE" 2>/dev/null || echo 0)" 2>/dev/null; then
      echo "🟢 本機測試沙盒運行中（PID=$(cat "$PID_FILE")）-> $BASE_URL"
    else
      echo "⚪ 本機測試沙盒未啟動"
    fi
    exit 0
    ;;
  reset)
    stop_server
    rm -rf "$SANDBOX_DIR"
    echo "✅ 已清空本機測試沙盒資料（.sandbox-data），下次啟動將自動重建乾淨 SQLite3 資料庫。"
    exit 0
    ;;
  start)
    stop_server
    mkdir -p "$SANDBOX_DIR"
    echo "📦 [1/2] 建置 Node.js 伺服器..."
    npm --prefix "$ROOT_DIR" run build

    echo "🚀 [2/2] 啟動本機 SQLite3 測試伺服器 (${BASE_URL})..."
    env \
      HOST="$HOST" \
      PORT="$PORT" \
      ORIGIN="$BASE_URL" \
      SALON_DATA_DIR="$SANDBOX_DIR" \
      LINE_SESSION_SECRET="${LINE_SESSION_SECRET:-sandbox-local-secret-0123456789abcdef}" \
      ADMIN_USERNAME="${ADMIN_USERNAME:-owner}" \
      ADMIN_PASSWORD="${ADMIN_PASSWORD:-owner1234}" \
      SUPER_ADMIN_USERNAME="${SUPER_ADMIN_USERNAME:-superadmin}" \
      SUPER_ADMIN_PASSWORD="${SUPER_ADMIN_PASSWORD:-super1234}" \
      node "$ROOT_DIR/build/index.js" >"$LOG_FILE" 2>&1 &
    echo $! >"$PID_FILE"

    for _ in {1..40}; do
      if curl -fsS "${BASE_URL}/home" >/dev/null 2>&1; then
        break
      fi
      sleep 0.25
    done

    cat <<EOF
=============================================================
🧪 Salon Booking 本機 Node + SQLite3 隔離沙盒已就緒
-------------------------------------------------------------
• 平台官網 ： ${BASE_URL}/platform
• 自助註冊 ： ${BASE_URL}/register
• 超管後台 ： ${BASE_URL}/superadmin  (帳號：${SUPER_ADMIN_USERNAME:-superadmin} / ${SUPER_ADMIN_PASSWORD:-super1234})
• 示範門市 ： ${BASE_URL}/home  |  ${BASE_URL}/admin  (老闆：${ADMIN_USERNAME:-owner} / ${ADMIN_PASSWORD:-owner1234})
• 資料位置 ： ${SANDBOX_DIR}
• 停止／重置： npm run sandbox:stop | npm run sandbox:reset
=============================================================
EOF
    ;;
  *)
    echo "用法：$0 {start|stop|status|reset}" >&2
    exit 1
    ;;
esac

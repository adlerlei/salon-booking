#!/usr/bin/env bash
# Ubuntu 主機安全安裝 salon-booking systemd 常駐服務與 Caddy 反向代理
# 安全原則：絕不覆蓋既有 store.jianyinlyu.com Caddyfile 與 x-ui VPN 設定
# 用法：sudo ./scripts/install-ubuntu-caddy-systemd.sh

set -euo pipefail

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "請使用 sudo 執行：sudo $0" >&2
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_USER="${SUDO_USER:-$(whoami)}"
USER_HOME="$(eval echo "~${APP_USER}")"
DOMAINS="${DOMAINS:-jo-salon.jianyinlyu.com salon.jianyinlyu.com}"
APP_PORT="${PORT:-8789}"
SERVER_ENTRY="$ROOT_DIR/build/index.js"
SERVER_ENV="$ROOT_DIR/.server.env"
CADDYFILE="/etc/caddy/Caddyfile"

echo "=========================================================="
echo "  Salon Booking Ubuntu 常駐 (systemd) + Caddy 安裝程式"
echo "  網域: ${DOMAINS} -> 127.0.0.1:${APP_PORT}"
echo "=========================================================="

if systemctl list-unit-files | grep -q "^x-ui\.service"; then
  XUI_STATE="$(systemctl is-active x-ui || true)"
  echo "[1/5] 檢查 x-ui VPN 狀態：$XUI_STATE"
  if [[ "$XUI_STATE" != "active" ]]; then
    echo "⚠️ x-ui 服務非 active，暫停安裝以免影響既有連線。" >&2
    exit 1
  fi
fi

if [[ ! -f "$SERVER_ENTRY" ]]; then
  echo "❌ 找不到 $SERVER_ENTRY，請先在 $ROOT_DIR 執行 npm run build。" >&2
  exit 1
fi

NODE_BIN=""
for cand in "$USER_HOME"/.nvm/versions/node/v22*/bin/node "$USER_HOME"/.nvm/versions/node/v20*/bin/node /usr/local/bin/node /usr/bin/node; do
  if [[ -x "$cand" ]]; then
    NODE_BIN="$cand"
    break
  fi
done
if [[ -z "$NODE_BIN" ]]; then
  echo "❌ 找不到 Node.js 執行檔。" >&2
  exit 1
fi
echo "[2/5] Node 執行檔：$NODE_BIN ($($NODE_BIN -v))"

mkdir -p "$ROOT_DIR/backups" "$ROOT_DIR/data"
chown -R "${APP_USER}:${APP_USER}" "$ROOT_DIR/backups" "$ROOT_DIR/data"

echo "[3/5] 寫入 /etc/systemd/system/salon-booking.service ..."
cat > /etc/systemd/system/salon-booking.service <<EOF
[Unit]
Description=Salon Booking Multi-Tenant Node + SQLite3 Server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${APP_USER}
WorkingDirectory=${ROOT_DIR}
EnvironmentFile=-${SERVER_ENV}
Environment=PORT=${APP_PORT}
Environment=HOST=127.0.0.1
ExecStart=${NODE_BIN} --no-warnings ${SERVER_ENTRY}
Restart=always
RestartSec=2
LimitNOFILE=65535
StandardOutput=append:${ROOT_DIR}/backups/server.log
StandardError=append:${ROOT_DIR}/backups/server.log

[Install]
WantedBy=multi-user.target
EOF

echo "[4/5] 啟動並設定 salon-booking 開機自動啟動..."
systemctl daemon-reload
systemctl enable --now salon-booking

echo "[5/5] 安全附加 ${DOMAINS} 至 ${CADDYFILE}（保留現有站台如 store.jianyinlyu.com）..."
touch "$CADDYFILE"
for domain in $DOMAINS; do
  if grep -qE "^[[:space:]]*${domain}[[:space:]]*\\{" "$CADDYFILE"; then
    echo "  -> ${CADDYFILE} 已有 ${domain} 設定，略過修改。"
  else
    cat >> "$CADDYFILE" <<EOF

${domain} {
	encode zstd gzip
	request_body {
		max_size 25MB
	}
	reverse_proxy 127.0.0.1:${APP_PORT} {
		header_up X-Forwarded-Proto {scheme}
		header_up X-Forwarded-Host {host}
	}
}
EOF
  fi
done

caddy validate --config "$CADDYFILE"
systemctl enable --now caddy
systemctl reload caddy

echo " ✅ 安裝與啟動完成！"
echo " • salon-booking ：$(systemctl is-active salon-booking)"
echo " • caddy         ：$(systemctl is-active caddy)"
echo " • 健康檢查      ：curl -fsS http://127.0.0.1:${APP_PORT}/home >/dev/null && echo OK || echo FAILED"

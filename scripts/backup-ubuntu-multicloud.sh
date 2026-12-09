#!/usr/bin/env bash
# Ubuntu SQLite3 無損快照 + AES-256 加密三重異地備份（Cloudflare R2 + Google Drive + GitHub 私有庫）
# 用法：
#   ./scripts/backup-ubuntu-multicloud.sh --hourly
#   ./scripts/backup-ubuntu-multicloud.sh --nightly
#   ./scripts/backup-ubuntu-multicloud.sh --install-cron

set -euo pipefail

if [[ -d "$HOME/.nvm/versions/node" ]]; then
  LATEST_NODE_BIN="$(ls -d "$HOME"/.nvm/versions/node/*/bin 2>/dev/null | tail -n 1 || true)"
  [[ -n "$LATEST_NODE_BIN" ]] && export PATH="$LATEST_NODE_BIN:$PATH"
fi
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -f "$ROOT_DIR/.backup.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.backup.env"
  set +a
fi

DATA_DIR="${SALON_DATA_DIR:-$ROOT_DIR/data}"
SNAP_BASE_DIR="${SNAP_BASE_DIR:-$ROOT_DIR/backups/local-snapshots}"
ARCHIVE_DIR="${ARCHIVE_DIR:-$ROOT_DIR/backups/encrypted-archives}"
LOCAL_RETENTION_DAYS="${LOCAL_RETENTION_DAYS:-30}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
CMD="${1:---hourly}"

get_mtime() {
  local f="$1"
  [[ ! -e "$f" ]] && { echo "0"; return; }
  if stat -c %Y "$f" >/dev/null 2>&1; then stat -c %Y "$f"; else stat -f %m "$f"; fi
}

snapshot_one_db() {
  local label="$1"
  local src_db="$2"
  local dest_dir="$SNAP_BASE_DIR/$label"
  [[ ! -f "$src_db" ]] && return 0

  mkdir -p "$dest_dir"
  local latest_link="$dest_dir/latest.sqlite3"
  local db_m wal_m max_m snap_m
  db_m="$(get_mtime "$src_db")"
  wal_m="$(get_mtime "${src_db}-wal")"
  max_m="$db_m"
  [[ "$wal_m" -gt "$max_m" ]] && max_m="$wal_m"
  snap_m="$(get_mtime "$latest_link")"

  if [[ -f "$latest_link" && "$snap_m" -ge "$max_m" ]]; then
    echo "[$label] 資料庫無異動，略過快照"
    return 0
  fi

  local ts tmp_snap final_snap check_res
  ts="$(date +%Y%m%d-%H%M%S)"
  tmp_snap="$dest_dir/.tmp-${ts}.sqlite3"
  final_snap="$dest_dir/${label}-${ts}.sqlite3"
  rm -f "$tmp_snap"

  sqlite3 "$src_db" "PRAGMA busy_timeout=5000; VACUUM INTO '$tmp_snap';"
  check_res="$(sqlite3 "$tmp_snap" "PRAGMA integrity_check;" 2>/dev/null | head -n 1 || true)"
  if [[ "$check_res" != "ok" ]]; then
    rm -f "$tmp_snap"
    echo "[FAIL] [$label] SQLite integrity_check 失敗: $check_res" >&2
    return 1
  fi

  mv -f "$tmp_snap" "$final_snap"
  ln -sfn "$final_snap" "$latest_link"
  find "$dest_dir" -maxdepth 1 -type f -name "*.sqlite3" -mtime +"$LOCAL_RETENTION_DAYS" -delete 2>/dev/null || true
  echo "[PASS] [$label] 快照完成 -> $final_snap"
}

run_hourly() {
  mkdir -p "$SNAP_BASE_DIR"
  [[ -f "$DATA_DIR/platform.db" ]] && snapshot_one_db "platform" "$DATA_DIR/platform.db"
  if [[ -d "$DATA_DIR/shops" ]]; then
    for shop_dir in "$DATA_DIR/shops"/*; do
      [[ ! -d "$shop_dir" ]] && continue
      local sid db_file
      sid="$(basename "$shop_dir")"
      db_file="$shop_dir/salon.db"
      [[ -f "$db_file" ]] && snapshot_one_db "shop-${sid}" "$db_file"
    done
  fi
}

run_nightly() {
  run_hourly
  if [[ -z "${BACKUP_ENCRYPTION_KEY:-}" ]]; then
    echo "❌ 請先於 .backup.env 設定 BACKUP_ENCRYPTION_KEY" >&2
    exit 1
  fi

  mkdir -p "$ARCHIVE_DIR"
  local ts tar_file enc_file
  ts="$(date +%Y%m%d-%H%M%S)"
  tar_file="$ARCHIVE_DIR/salon-dbs-${ts}.tar.gz"
  enc_file="${tar_file}.enc"

  local stage_dir="$ARCHIVE_DIR/.stage-${ts}"
  mkdir -p "$stage_dir"
  for snap_dir in "$SNAP_BASE_DIR"/*; do
    [[ ! -d "$snap_dir" ]] && continue
    local lbl latest
    lbl="$(basename "$snap_dir")"
    latest="$snap_dir/latest.sqlite3"
    [[ -f "$latest" ]] && cp -L "$latest" "$stage_dir/${lbl}.sqlite3"
  done

  tar -czf "$tar_file" -C "$stage_dir" .
  openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt -in "$tar_file" -out "$enc_file" -pass env:BACKUP_ENCRYPTION_KEY
  rm -rf "$stage_dir" "$tar_file"
  find "$ARCHIVE_DIR" -maxdepth 1 -type f -name "*.enc" -mtime +"$LOCAL_RETENTION_DAYS" -delete 2>/dev/null || true

  if command -v rclone >/dev/null 2>&1; then
    if [[ -n "${RCLONE_R2_REMOTE:-}" ]]; then
      rclone copy "$enc_file" "$RCLONE_R2_REMOTE"
      rclone delete "$RCLONE_R2_REMOTE" --min-age "${RETENTION_DAYS}d" >/dev/null 2>&1 || true
      echo "[PASS] 已上傳加密備份至 Cloudflare R2 ($RCLONE_R2_REMOTE)"
    fi
    if [[ -n "${RCLONE_GDRIVE_REMOTE:-}" ]]; then
      rclone copy "$enc_file" "$RCLONE_GDRIVE_REMOTE"
      rclone delete "$RCLONE_GDRIVE_REMOTE" --min-age "${RETENTION_DAYS}d" >/dev/null 2>&1 || true
      echo "[PASS] 已上傳加密備份至 Google Drive ($RCLONE_GDRIVE_REMOTE)"
    fi
  fi

  if [[ -n "${BACKUP_GITHUB_REPO:-}" ]]; then
    local vault_dir="$ROOT_DIR/backups/github-vault"
    if [[ ! -d "$vault_dir/.git" ]]; then
      git clone "$BACKUP_GITHUB_REPO" "$vault_dir"
    fi
    cp -f "$enc_file" "$vault_dir/latest-salon-dbs.tar.gz.enc"
    (
      cd "$vault_dir"
      git add latest-salon-dbs.tar.gz.enc
      if ! git diff --cached --quiet; then
        git commit -m "backup(salon): encrypted sqlite snapshot ${ts}"
        git push
      fi
    )
    echo "[PASS] 已同步加密快照至 GitHub 私有備份庫"
  fi
}

install_cron() {
  local hourly_cmd="${ROOT_DIR}/scripts/backup-ubuntu-multicloud.sh --hourly >> ${ROOT_DIR}/backups/backup.log 2>&1"
  local nightly_cmd="${ROOT_DIR}/scripts/backup-ubuntu-multicloud.sh --nightly >> ${ROOT_DIR}/backups/backup.log 2>&1"
  local existing
  existing="$(crontab -l 2>/dev/null || true)"
  {
    printf '%s\n' "$existing" | grep -v "backup-ubuntu-multicloud.sh" || true
    echo "0 * * * * $hourly_cmd"
    echo "15 3 * * * $nightly_cmd"
  } | crontab -
  echo "✅ 已註冊每小時快照 + 每日 03:15 異地加密備份排程。"
}

case "$CMD" in
  --hourly) run_hourly ;;
  --nightly) run_nightly ;;
  --install-cron) install_cron ;;
  *) echo "用法：$0 {--hourly|--nightly|--install-cron}" >&2; exit 1 ;;
esac

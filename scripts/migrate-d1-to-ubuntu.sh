#!/usr/bin/env bash
# 從 Cloudflare D1 匯出 JO造型髮藝正式資料庫並匯入 Ubuntu 本機 SQLite3 (data/shops/default/salon.db)
# 用法：./scripts/migrate-d1-to-ubuntu.sh

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR="${SALON_DATA_DIR:-$ROOT_DIR/data}"
BACKUP_DIR="$ROOT_DIR/backups"
TS="$(date +%Y%m%d-%H%M%S)"
DUMP_SQL="$BACKUP_DIR/d1-export-${TS}.sql"
TARGET_DIR="$DATA_DIR/shops/default"
TARGET_DB="$TARGET_DIR/salon.db"
TMP_DB="$TARGET_DIR/.tmp-import-${TS}.db"

if ! command -v sqlite3 >/dev/null 2>&1; then
  echo "❌ 找不到 sqlite3 CLI，請先安裝 sqlite3。" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR" "$TARGET_DIR"

echo "⬇️  [1/4] 從 Cloudflare D1 (salon-booking-db) 匯出完整資料..."
npx wrangler d1 export salon-booking-db --remote --output="$DUMP_SQL"

echo "🗄️  [2/4] 匯入暫存 SQLite3 資料庫..."
rm -f "$TMP_DB"
sqlite3 "$TMP_DB" <"$DUMP_SQL"
sqlite3 "$TMP_DB" "PRAGMA journal_mode=WAL; PRAGMA integrity_check;"

echo "🔁 [3/4] 補齊權限遷移紀錄（0013_stylist_rbac）..."
if sqlite3 "$TMP_DB" "SELECT name FROM sqlite_master WHERE type='table' AND name='d1_migrations';" | grep -q d1_migrations; then
  sqlite3 "$TMP_DB" "CREATE TABLE IF NOT EXISTS _salon_migrations (tag TEXT PRIMARY KEY, applied_at INTEGER NOT NULL);"
  sqlite3 "$TMP_DB" "INSERT OR IGNORE INTO _salon_migrations (tag, applied_at) SELECT replace(name, '.sql', ''), strftime('%s','now') * 1000 FROM d1_migrations;"
fi

HAS_STYLIST_COL="$(sqlite3 "$TMP_DB" "SELECT COUNT(*) FROM pragma_table_info('admin_accounts') WHERE name='stylist_id';" || echo 0)"
if [[ "$HAS_STYLIST_COL" == "0" ]]; then
  sqlite3 "$TMP_DB" <"$ROOT_DIR/drizzle/0013_stylist_rbac.sql"
fi
sqlite3 "$TMP_DB" "INSERT OR IGNORE INTO _salon_migrations (tag, applied_at) VALUES ('0013_stylist_rbac', strftime('%s','now') * 1000);"

echo "🏢 [4/4] 切換至正式路徑：$TARGET_DB"
if [[ -f "$TARGET_DB" ]]; then
  cp -f "$TARGET_DB" "$BACKUP_DIR/pre-d1-import-${TS}.salon.db"
fi
rm -f "${TARGET_DB}-wal" "${TARGET_DB}-shm"
mv -f "$TMP_DB" "$TARGET_DB"

echo "✅ D1 -> SQLite3 匯入完成！"
echo "   • SQL 匯出備份：$DUMP_SQL"
echo "   • 正式資料庫  ：$TARGET_DB"

# 待你申請／設定的項目（簡化版）

> 定案：**LINE 熟客不變**＋**訪客（名稱＋手機）**＋**LINE／PWA 雙通道通知**。  
> **不做** Google 登入、**不做** Telegram。  
> 正式網址：`https://jo-salon.jianyinlyu.com`

---

## 已完成

### Web Push VAPID

- 正式環境已有 `WEB_PUSH_VAPID_PUBLIC_KEY`、`WEB_PUSH_VAPID_PRIVATE_KEY`、`WEB_PUSH_VAPID_SUBJECT`
- 實機已確認：新預約可以成功推播

### 遠端 D1

- migration 已套用，沒有待套用的變更

### 自訂網域

- `https://jo-salon.jianyinlyu.com` 已掛在 Pages 專案 `salon-booking`
- `https://salon-booking-1uu.pages.dev` 仍可用

### Google 商家連結（訪客）

- 已填並實機確認訪客預約正常
- 網站：`https://jo-salon.jianyinlyu.com/home`
- 預約：`https://jo-salon.jianyinlyu.com/`
- 線上預訂若開到 `/book`：`https://jo-salon.jianyinlyu.com/book` 會轉到同一套預約頁

### LINE 熟客

- 圖文選單預約已實機確認正常
- 取消在「取消預約」頁：`https://jo-salon.jianyinlyu.com/my-bookings`（LINE 圖文選單仍可用 `https://liff.line.me/2009342816-q0rukZhq/my-bookings`）
- 同一瀏覽器的訪客也在該頁取消；換裝置仍用成功頁專屬連結 `/manage/[token]`

---

## 尚未完成

### 1. Cloudflare Turnstile（訪客防機器人）— 先緩做

- **用途**：網頁訪客預約防濫用。未設金鑰時程式會跳過驗證，預約仍可用
- **現況**：先不做。官網自適應與取消預約完成後再申請
- **申請**：Cloudflare Dashboard → Turnstile
- **網域**：`jo-salon.jianyinlyu.com`（本機測試可再加 `localhost`）
- **變數**：
  - `PUBLIC_TURNSTILE_SITE_KEY`
  - `TURNSTILE_SECRET_KEY`
- 要做時跟我說「Turnstile 好了」

### 2. LINE 自動通知 — 維持現況

- 不減少 LINE 通知。新預約繼續走 LINE（每月額度保護）與 PWA 雙通道
- 圖文選單不必改

---

## 變數總表

| 變數 | 狀態 | 用途 |
|------|------|------|
| `WEB_PUSH_VAPID_PUBLIC_KEY` | 正式環境已有 | Web Push |
| `WEB_PUSH_VAPID_PRIVATE_KEY` | 正式環境已有 | Web Push |
| `WEB_PUSH_VAPID_SUBJECT` | 正式環境已有 | 如 mailto |
| `PUBLIC_TURNSTILE_SITE_KEY` | 尚未設定 | Turnstile |
| `TURNSTILE_SECRET_KEY` | 尚未設定 | Turnstile |
| `LINE_SESSION_SECRET` | 已有 | Session |
| `LINE_CHANNEL_ACCESS_TOKEN` | 已有 | LINE 管理員通知 |

~~已取消申請：Google OAuth、Telegram Bot~~

設定位置：本機 `.env`；正式用 Cloudflare Pages Environment variables／Secrets。

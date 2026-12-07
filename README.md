# JO造型髮藝 — LINE 美髮沙龍預約系統

掛載於 LINE 官方帳號的美髮預約 Web App（LIFF），透過 LINE 圖形選單進入，全程手機操作。

版本：`0.2.16`（與 `package.json` 相同。）

改版任務、問題與解法、階段清單 → 見 [`ROADMAP.md`](./ROADMAP.md)（以此為唯一來源，勿在本檔重複維護規劃細節）。  
外部申請／金鑰待辦 → 見 [`SETUP-TODO.md`](./SETUP-TODO.md)。

---

## 技術架構

| 層級              | 技術                                  |
| ----------------- | ------------------------------------- |
| 前端框架          | SvelteKit                             |
| 樣式              | Tailwind CSS                          |
| 後端 / Serverless | Cloudflare Pages + Workers            |
| 資料庫            | Cloudflare D1 (SQLite)                |
| ORM               | Drizzle ORM                           |
| 身份驗證          | LINE LIFF（LINE Front-end Framework） |
| 部署              | Cloudflare Pages                      |

---

## 開發環境

```sh
# 安裝依賴
npm install

# 啟動本地開發伺服器
npm run dev

# 建置
npm run build
```

---

## 開發工作流程

### 任務完成流程

- 任務完成後，先執行必要測試與檢查
- 確認測試結果正常後，直接自動 `commit` 與 `push`
- 不需要再次詢問是否要 `commit` / `push`
- 完成後直接部署到正式環境

### 分支規則

- 新功能開發或問題修復時，先建立新分支
- 開發與測試完成後，必須合併回 `develop`
- 合併完成後，刪除這次建立的功能分支
- `develop` 作為主要整合分支

### 大改版與線上系統保護原則

- 目前正式預約系統已有真實客人使用，進行大型改版（如獨立 Web App、品牌官網、三軌預約、推播與簡易營業管理）時，**必須建立獨立開發分支**進行實作，絕不可直接覆蓋或破壞現行線上系統
- 改版開發期間，資料庫結構變更（Migration）僅先於本地或測試／預覽環境驗證，並維持向後相容，避免影響正式 D1 資料庫與既有預約資料
- 大改版階段不套用「完成後直接自動部署正式環境」流程；須先於獨立分支與預覽環境完整測試並確認不影響既有官方 LINE 預約流程，經人工確認無誤後，才合併回主分支並執行 `npm run deploy:prod` 上線

### 部署規則

- 任務完成且測試通過後，直接部署
- 正式部署固定使用：

```sh
npm run deploy:prod
```

---

## 頁面路由

| 路徑               | 說明                                                     |
| ------------------ | -------------------------------------------------------- |
| `/`                | 預約主頁面（三步驟：選服務 → 選日期 → 選時段）           |
| `/book`            | Google 商家線上預訂入口，轉到 `/`                        |
| `/home`            | 官網首頁                                                 |
| `/services`        | 服務項目                                                 |
| `/faq`             | 常見問題                                                 |
| `/booking-success` | 預約成功頁（✅ 已完成）                                  |
| `/my-bookings`     | 取消預約：LINE 登入，或同一瀏覽器的訪客（✅）            |
| `/manage/[token]`  | 訪客專屬管理／取消連結（✅ 已實機確認）                  |
| `/announcements`   | 公告列表（✅ 已完成）                                    |
| `/column`          | 髮藝專欄列表與文章（✅ 已完成）                          |
| `/admin`           | 管理後台（✅ LINE 登入 + 管理員白名單）                  |

---

## 🔗 重要網址與整合設定

- **顧客專屬預約網址 (綁定於 LINE 圖文選單)**:
  `https://liff.line.me/2009342816-q0rukZhq/`
- **顧客個人預約紀錄網址 (綁定於 LINE 圖文選單)**:
  `https://liff.line.me/2009342816-q0rukZhq/my-bookings`
- **官網**:
  `https://jo-salon.jianyinlyu.com/home`
- **網頁訪客預約**（與 LINE 同一套）:
  `https://jo-salon.jianyinlyu.com/`
- **Google 商家線上預訂**（轉到上面的預約頁）:
  `https://jo-salon.jianyinlyu.com/book`
- **管理員專屬後台 (需加入權限白名單)**:
  `https://jo-salon.jianyinlyu.com/admin`
- **Pages 預設網址**（仍可用）:
  `https://salon-booking-1uu.pages.dev`
- **公告**:
  `https://liff.line.me/2009342816-q0rukZhq/announcements`
- **髮藝專欄**:
  `https://liff.line.me/2009342816-q0rukZhq/column`

---

## 功能現況

### ✅ 已完成

- LINE LIFF 登入，取得用戶 Profile（displayName、userId）
- 三步驟預約流程（選服務、選日期、選時段）
- 即時時段衝突檢查（本地計算，不撈資料庫）
- 預約資料寫入 Cloudflare D1
- Admin 後台查看所有預約（分頁式查看、每 30 秒自動更新）
- **預約成功頁面 `/booking-success`** ✅
  - 預約完成後立即跳轉（前端 `goto()` 導頁），不再停留在時間選擇頁
  - 顯示預約摘要（顧客、服務、日期、時段）
  - 溫馨提醒文案（告知如需更改請聯繫沙龍）
  - 「查看我的預約」按鈕（前往 `/my-bookings` 查看個人預約紀錄）
  - 「返回 LINE 聊天」按鈕（`liff.closeWindow()` 關閉 LIFF，回到官方帳號對話視窗）
- **個人預約清單與取消功能 `/my-bookings`** ✅
  - 支援 LINE 登入自動識別用戶
  - 依照時間分為「即將到來」與「歷史/取消」紀錄
  - 管理與釋出取消的預約時段
  - Admin 後台同步顯示取消狀態
  - 確認預約按鈕有 loading 動畫防止遞交重複
  - 全手機優化設計
- **Admin 後台管理介面優化 `/admin`** ✅
  - 已改成更適合店家快速掃讀的極簡管理視圖
  - `/admin` 目前改為分頁式切換：`今日`、`接下來`、`統計`、`紀錄`
  - `今日` 分頁只保留重點數字、下一位客人、今日預約清單
  - `接下來` 分頁集中顯示未來預約，依日期分組
  - `統計` 與 `紀錄` 拆成獨立分頁，不再和主要操作資訊混在同一頁
  - 主畫面只保留重點標題、數字與預約清單，移除大部分介紹與提示文字
  - 全面 RWD 響應式設計
- **管理員權限漏洞修正 `/admin`** ✅
  - 已修正非管理員短暫看見後台內容的授權顯示漏洞
  - `/admin` 現在只有在 `authorized` 狀態下才會渲染後台資料
  - 已完成實機測試確認修復成功
- **管理後台預約統計** ✅
  - 已上線每日 / 每週 / 每月「預約來客數」統計
  - 已上線各期間的服務項目摘要統計
  - 目前統計以非取消預約為基準，不包含金額統計
- **護髮服務** ✅
  - 護髮+洗髮（約 30 分鐘）
  - 護髮+剪髮+洗髮（約 1 小時）
- **公休設定功能** ✅
  - 管理員可在後台「公休」tab 設定公休日
  - 支援整天公休與指定時段公休
  - 可填寫公休原因（選填），原因會顯示給客人看
  - 整天公休：預約頁該日期 disable，顯示公休原因標籤
  - 時段公休：日期可選但標示「部分時段休息」，對應時段無法預約
  - 後端預約驗證同步檢查公休衝突，防止繞過前端提交
  - DB 新增 `closures` 資料表
- **多人預約** ✅
  - 預約時可選擇 1～4 人同行
  - 每位各自選擇服務項目
  - 系統自動加總所有服務時長作為衝突檢查依據
  - 後台顯示人數 badge 與各服務明細
  - DB 新增 `party_size`、`services_json` 欄位
- **後台 Agenda 視圖** ✅
  - 以行事曆行程格式呈現，依日期分組、依時間排序
  - 一頁滾動瀏覽今日與未來所有預約
  - Tab 結構：預約（Agenda）/ 統計 / 紀錄
- **管理員新預約通知** ✅
  - 新預約建立成功後，會透過 LINE Messaging API 通知 `admins` 白名單中的管理員
  - 通知會送到管理員自己的 LINE 與官方帳號聊天視窗
  - 已加入本月通知額度檢查，避免超過免費額度後持續嘗試發送
  - 額度接近用完時，系統會先送出最後提醒，然後暫停本月後續自動通知
  - 需設定 `LINE_CHANNEL_ACCESS_TOKEN` 與通知相關環境變數後才會啟用
- **資訊安全與驗證機制 (Security & Access)** ✅
  - `/admin` 頁面強制進行 LINE 登入
  - 前端透過 LIFF 取得 LINE Access Token，後端向 LINE Profile API 驗證身份
  - 驗證成功後由伺服器建立 HttpOnly Session Cookie
  - `/admin` 會再透過 `admins` 資料表做白名單驗證
  - `/my-bookings` 與取消預約改為依據伺服器 Session 驗證，不再信任前端傳入 `userId`
  - 無權限者會清楚顯示「存取被拒」錯誤畫面，並印出開發者可用之 `ID`
  - 移除就版 HTTP Basic Auth 彈出視窗阻擋問題
  - 支援 LINE 權杖過期時的自動重新登入與重新驗證機制
- **LINE 圖文選單無縫整合** ✅
  - 使用專屬 `liff.line.me` 網址綁定圖文選單，實現免手動登入、自動身份識別的絲滑體驗
- **公休資料即時更新** ✅
  - 新增公開 API `/api/closures`，回傳今日起的公休資料
  - 前端 `onMount` 時透過 API 拉取最新公休，不再只依賴 SSR 一次性載入
  - 管理員設定公休後，客戶重新進入或返回預約頁即可看到最新狀態
- **伺服器端日期時區修正** ✅
  - `+page.server.ts` 的公休查詢日期改用 `toTaipeiNowString()` 取台北日期
  - 修正 UTC 與台北時間最多 8 小時落差導致跨日時公休查詢條件錯誤
- **預約頁 Cache-Control 設定** ✅
  - 在 `hooks.server.ts` 對預約頁 `/` 與 `/api/closures` 加上 `Cache-Control: no-store`
  - 防止瀏覽器或 LINE WebView 快取頁面導致公休、時段資料過期
- **公休日期複選** ✅
  - 後台公休設定改用自製月曆元件，支援一次選取多天
  - 選好多天後填一次原因即可批次新增，不需重複操作
  - 後端 API 同步支援 `dates` 陣列批次寫入
- **預約日期改為月曆視圖** ✅
  - 預約頁日期選擇從 7 天按鈕列改為完整月曆格式
  - 可瀏覽未來 30 天，左右切換月份
  - 整天公休日標「休」並 disable、時段公休標「部分休」提示
  - 週日自動 disable、今日外框標示、已選日期綠色高亮
  - 底部圖例說明各顏色含義
- **時間 12 小時制顯示** ✅
  - 預約時段顯示改為「上午/下午」格式（如 下午 1:00）
  - 後台公休時間下拉選單與列表同步改為 12 小時制
  - 公休時段選擇改為下拉選單，限制在營業時間 11:00-21:00 內
  - 後端 API 加上營業時間範圍驗證
- **後台版本號顯示** ✅
  - 管理後台標題旁顯示目前版本號
  - 版本號自動從 `package.json` 讀取（build time 注入），只需維護一處
- **公告與髮藝專欄** ✅
  - 公告頁 `/announcements`、專欄 `/column`
  - 後台「內容」分頁可草稿或發布
  - 勾了顯示於預約頁的公告，會出現在預約頁上方
- **預約頁公告一打開就看得到** ✅ `0.2.5`
  - 公告跟頁面一起出現，不再等 LINE 登入
  - 修正 Android 窄螢幕上跑馬燈先空白數秒的問題
- **品牌更名、營業時間延伸與後台穩定性修正** ✅ `0.2.6`
  - 店名改為「JO造型髮藝」，後台名稱改為「JO造型髮藝 預約管理」，專欄改為「髮藝專欄」
  - 營業時間調整為 `11:00 ~ 21:00`，最晚可預約時段調整為 `20:30`
  - 修正預約頁短公告不會滾動的問題，改以連續 CSS 跑馬燈並加上暫停/播放控制與 `prefers-reduced-motion` 支援
  - 縮小預約與後台 DB 查詢範圍、改用台北時區統計並加上 DB/LIFF 驗證錯誤容錯，避免後台登入直接噴出未處理的 500 錯誤頁

---

### 📋 規劃與待辦

改版問題、解法、第一／二階段任務、外部設定與切換檢查 → **一律維護於 [`ROADMAP.md`](./ROADMAP.md)**。

摘要（細節以 ROADMAP 為準）：

- 一套系統、兩種入口：LINE 圖文選單，以及網頁訪客（名稱＋手機）。不做 Google 登入
- 管理員通知：LINE（額度保護）＋ PWA Web Push。不做 Telegram。Web Push 已實機成功
- 自訂網域 `https://jo-salon.jianyinlyu.com` 已上線；Google 商家訪客預約已測過
- 取消預約在導覽與 `/my-bookings`。LINE 可登入後取消；同一瀏覽器的訪客也能取消；換裝置仍用專屬連結
- `0.2.9`：電腦／平板／手機版面、較粗中文字、莫蘭迪配色、每個頁面的氛圍圖片
- `0.2.10`：SEO（sitemap、robots、JSON-LD、llms.txt）；店名 JO造型髮藝；地址新北市泰山區福興二街72號
- `0.2.11`：Google 商家線上預訂 `/book` 轉到 `/`
- `0.2.12`：網頁訪客預約加上 Turnstile。勾選確認是真人，不用輸入驗證碼
- `0.2.13`：網站圖示改為 JO，不再使用 Svelte 預設標誌
- `0.2.14`：淺底點綴；黏土公仔只在首頁、服務頁、常見問題。服務頁分剪髮、染燙、護髮・頭皮三欄；首頁只顯示三類時長
- `0.2.15`：全站與管理後台重構為暖白編輯感 Bento UI；統一暖炭灰＋晴空霧霾藍＋暖香檳摩卡＋珊瑚粉＋奶油橘＋薰衣草紫配色，服務選擇改為分類呈現並新增專屬連結一鍵複製
- `0.2.16`：重繪首頁／服務／常見問題 3 張 4:3 霧面黏土公仔插畫、修正 `llms.txt` 型別錯誤並清理無用圖片與元件
- 尚未完成：（目前無）
- LINE 通知維持雙通道，不減少

### 🐛 待修復

（目前無）

---

## 目前後台方向（線上現況）

- 目前不做金額 / 業績統計
- 目前不要求店家手動點擊 `completed`
- 目前以「預約來客數」與「服務項目摘要」作為後台統計基準
- `/admin` 目前以店家每日操作為主，優先讓使用者先看到「今日」與「下一位」
- 未來簡化與第二階段營業管理 → 見 [`ROADMAP.md`](./ROADMAP.md)

---

## 注意事項

- **現行線上**：LINE 圖文選單（LIFF）與網頁訪客預約都已在 `https://jo-salon.jianyinlyu.com`；設計以手機為主（見 `ROADMAP.md`）
- `liff.closeWindow()` → 關閉 LIFF 視窗，回到 LINE 對話視窗
- LIFF App 需能取得 Access Token 與 Profile 權限
- 後端需設定 `LINE_SESSION_SECRET`

---

## 環境變數

```sh
DATABASE_URL=local.db
LINE_SESSION_SECRET=請填一組足夠長的隨機字串
LINE_CHANNEL_ACCESS_TOKEN=LINE Messaging API Channel Access Token
LINE_NOTIFICATION_MONTHLY_LIMIT=200
LINE_NOTIFICATION_ADMIN_URL=https://jo-salon.jianyinlyu.com/admin
```

- `LINE_SESSION_SECRET`：後端簽署 Session Cookie 用，不要和其他專案共用
- `LINE_CHANNEL_ACCESS_TOKEN`：用來呼叫 LINE Messaging API 發送管理員通知
- `LINE_NOTIFICATION_MONTHLY_LIMIT`：通知安全上限；若官方 quota API 無法提供明確上限時，會以這個數字作為保護值
- `LINE_NOTIFICATION_ADMIN_URL`：通知訊息內附上的後台連結

Cloudflare Pages / Workers 也要同步設定以上變數。

---

## 🛡️ 如何新增管理員 (Admin 白名單)

因為 `/admin` 頁面有白名單保護，所以要讓店家本人、店員或設計師進入後台，必須先把他的 LINE `userId` 加進 `admins` 資料表。

最簡單的做法就是：

1. 先請對方用自己的 LINE 打開預約頁
2. 隨便完成一次測試預約
3. 你去資料庫查出他的 `line_user_id`
4. 把這個 `line_user_id` 寫進 `admins`
5. 他之後再用自己的 LINE 打開 `/admin`，就能進入後台

### 步驟 1：取得新管理員的 LINE ID

請新管理員先透過 LINE LIFF 預約頁，用自己的 LINE 帳號**完成一次隨意的測試預約**。

接著執行以下指令，查看最近預約名單，找出他的 `line_user_id`：

```sh
npx wrangler d1 execute salon-booking-db --remote --command="SELECT line_user_id, customer_name, appointment_date FROM appointments ORDER BY created_at DESC LIMIT 10;"
```

你會看到最近幾筆預約資料：

- `customer_name`：顧客名稱
- `appointment_date`：預約時間
- `line_user_id`：LINE 使用者 ID

找到店家本人那一筆，把 `line_user_id` 複製下來。

> `line_user_id` 通常會是 `U` 開頭的一長串字串。

### 步驟 2：將新管理員加入白名單

拿到他的 `line_user_id` 後，執行以下指令把他加入 `admins` 資料表：

```sh
npx wrangler d1 execute salon-booking-db --remote --command="INSERT INTO admins (line_user_id, name, created_at) VALUES ('請換成店家的LINE_USER_ID', '請換成店家名字', strftime('%s', 'now') * 1000);"
```

例如：

```sh
npx wrangler d1 execute salon-booking-db --remote --command="INSERT INTO admins (line_user_id, name, created_at) VALUES ('Uxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', '王小姐', strftime('%s', 'now') * 1000);"
```

### 步驟 3：確認有沒有加入成功

你可以再查一次目前管理員名單：

```sh
npx wrangler d1 execute salon-booking-db --remote --command="SELECT line_user_id, name, created_at FROM admins ORDER BY created_at DESC;"
```

如果店家的 `line_user_id` 已經在裡面，就代表白名單加入成功。

### 步驟 4：請店家重新打開 `/admin`

加入成功後，請店家：

1. 用自己的 LINE 帳號
2. 重新打開 LIFF 或 `/admin`
3. 系統就會自動辨識他是管理員並讓他進入後台

如果還是進不去，優先檢查：

- 他是不是用同一個 LINE 帳號在測試
- 你加入的 `line_user_id` 有沒有貼錯
- 是否有多個測試帳號混在一起

---

## 部署到 Cloudflare

### 前置需求

- Cloudflare 帳號（免費方案即可）
- 安裝並登入 Wrangler CLI：

```sh
# 全域安裝（若尚未安裝）
npm install -g wrangler

# 登入 Cloudflare 帳號
wrangler login
```

---

### 首次部署流程

#### 第 1 步：建立 D1 資料庫

```sh
# 在 Cloudflare 建立 D1 資料庫
wrangler d1 create salon-booking-db
```

> 執行後會輸出 `database_id`，複製貼到 `wrangler.jsonc` 的 `database_id` 欄位。

#### 第 2 步：初始化遠端資料庫結構（Migrate）

```sh
# 產生 migration 檔案（若尚未產生）
npm run db:generate

# 推送 schema 到本地測試資料庫
npm run db:push

# 套用到 Cloudflare D1 遠端資料庫
wrangler d1 migrations apply salon-booking-db --remote
```

#### 第 2.5 步：設定 Cloudflare 環境變數

```sh
wrangler pages secret put LINE_SESSION_SECRET
```

> `LINE_SESSION_SECRET` 請填一組高強度隨機字串。

#### 第 3 步：建置專案

```sh
npm run build
```

> 輸出目錄為 `.svelte-kit/cloudflare`（已設定在 `wrangler.jsonc`）

#### 第 4 步：部署到 Cloudflare Pages

```sh
npm run deploy:prod
```

> 這個指令會先執行 build，然後以 `--branch salon-booking` 直接部署到正式環境。  
> 首次執行若尚未建立 Pages 專案，Wrangler 會提示你完成設定。

---

### 日常部署（更新程式碼後）

```sh
npm run deploy:prod
```

> ⚠️ `deploy:prod` 內部固定使用 `--branch salon-booking`。  
> 若你改用其他 `wrangler pages deploy` 指令且省略這個參數，很可能只會部署到預覽環境，正式網域 `jo-salon.jianyinlyu.com`（以及 `salon-booking-1uu.pages.dev`）不會更新。

---

### 本地預覽 Cloudflare 環境（含 D1 綁定）

```sh
# 先建置，再用 wrangler 模擬 Cloudflare 執行環境
npm run build
npm run preview
# 等同於：wrangler pages dev .svelte-kit/cloudflare --port 4173
```

> `npm run dev` 是一般 Vite 開發伺服器，不包含 D1 綁定，適合 UI 開發。  
> `npm run preview` 才會綁定 D1，用於完整功能測試。

---

### DB Schema 有異動時

```sh
# 產生新的 migration 檔案
npm run db:generate

# 套用到遠端 Cloudflare D1
wrangler d1 migrations apply salon-booking-db --remote
```

---

### 環境說明

| 指令                                        | 用途                              |
| ------------------------------------------- | --------------------------------- |
| `npm run dev`                               | 本地開發（Vite，無 D1 綁定）      |
| `npm run build`                             | 建置 Cloudflare Pages 產物        |
| `npm run preview`                           | 本地模擬 Cloudflare 環境（含 D1） |
| `npm run deploy:prod`                       | 直接部署到正式 Cloudflare Pages   |
| `npm run db:generate`                       | 產生 Drizzle migration 檔案       |
| `npm run db:push`                           | 推送 schema 到本地 SQLite         |
| `wrangler d1 migrations apply ... --remote` | 套用 migration 到遠端 D1          |

---

## 重新建立此專案

```sh
npx sv@0.12.5 create --template minimal --types ts \
  --add prettier eslint tailwindcss="plugins:forms" \
  sveltekit-adapter="adapter:cloudflare+cfTarget:pages" \
  drizzle="database:sqlite+sqlite:better-sqlite3" \
  --install npm salon-booking
```

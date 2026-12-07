# JO造型髮藝 — 改版任務與解法

版本對應：現行線上 `0.2.12`（與 `package.json` 相同）  
分支：`main`／`develop`  
正式網址：`https://jo-salon.jianyinlyu.com`（Pages 預設網址 `https://salon-booking-1uu.pages.dev` 仍可用）  
原則：一套預約系統、兩種入口；LINE 圖文選單與熟客預約流程維持可用。

> 本檔為改版規劃與任務的**唯一來源**。  
> 外部金鑰／設定 → [`SETUP-TODO.md`](./SETUP-TODO.md)。

---

## 定案架構（客戶確認後）

```
同一套預約系統
├── 入口 A：LINE 圖文選單 → LIFF（熟客預約已實機確認）
├── 入口 B：Google 商家／官網 → 訪客預約（名稱 + 手機；已實機確認）
├── Google 線上預訂網址 `/book` 轉到同一套 `/`
├── 正式網域：https://jo-salon.jianyinlyu.com
├── 店名：JO造型髮藝；地址：新北市泰山區福興二街72號
├── 共用：同一資料庫、同一時段池、防重複預約
├── 訪客取消：專屬管理／取消連結（已實機確認）
├── 取消預約：LINE 與同一瀏覽器的訪客都在「取消預約」/my-bookings；訪客跨裝置用專屬連結
├── 店家通知：LINE（保留額度保護）+ 後台 PWA Web Push（推播已實機成功）
└── 成功頁可溫和引導加入官方 LINE（不強制）
```

### 已拍板

1. **不做** Google 登入  
2. **不做** Telegram  
3. 外部客人：**名稱 + 手機**寫入 DB；取消靠**專屬連結**  
4. 管理員通知：**LINE + PWA** 雙通道，不減少 LINE 通知  
5. 預約系統只有一套  
6. 取消預約集中在 `/my-bookings`（圖文選單網址不變）。訪客若換裝置，仍用成功頁的專屬連結

---

## 問題與解法（對應定案）

| 問題 | 解法 |
|------|------|
| 非 LINE 客人進不來 | 網頁訪客預約：名稱＋手機；`line_user_id` 可空 |
| 訪客如何取消／查詢 | 預約成功產生專屬 `manageToken` 連結；可輔以同瀏覽器 Session |
| 只靠手機查全部預約不安全 | **不做**；手機僅聯絡與後台查詢用 |
| LINE 通知 200 則上限 | 後台 PWA Web Push；LINE 作過渡／有額度再用 |
| Google 商家要網站 | 同站 `/home` 等頁；預約仍指向同一套 `/` |
| 時段撞車 | 同一時段池；寫入前複檢＋短時間重複提交拒收 |

---

## 第一階段任務

### A. 預約雙入口

- [x] 獨立分支、多身份 schema（LINE／訪客；Google 登入已撤銷）
- [x] LINE LIFF 維持自動登入
- [x] 網頁入口僅訪客：名稱（必填）＋手機（必填）
- [x] 名稱、手機、來源寫入 DB
- [x] 專屬管理／取消連結（`manageToken` → `/manage/[token]`）
- [x] 訪客手機已有未來預約則限制再約
- [x] Turnstile 可選（未設金鑰則跳過）
- [x] 逾時 10 分鐘文案
- [x] 防短時間重複送單

### B. 店家通知

- [x] PWA + Web Push（VAPID 已寫入正式環境）
- [x] LINE 通知保留額度保護
- [x] 通知可帶來源／手機
- [x] **已移除** Telegram
- [x] VAPID 實機驗證：新預約可成功推播

### C. 官網（給 Google 商家）

- [x] `/home`、`/services`、`/faq`
- [x] 自訂網域 `https://jo-salon.jianyinlyu.com`
- [x] Google 商家連結已填；訪客預約已實機確認正常
- [x] SEO／sitemap／JSON-LD／llms.txt

### D. 上線

- [x] 遠端 D1 migration 已套用（含 `push_subscriptions`、`manage_token`）
- [x] 實機確認：LINE 熟客預約、Google 商家訪客預約、訪客專屬取消、PWA 推播
- [x] 已合併 `main`／`develop` 並正式部署 `0.2.8`

---

## 尚未完成

（目前無）

## `0.2.12` 已完成

- [x] 網頁訪客預約加上 Cloudflare Turnstile（受管理模式）。勾選確認是真人，不用輸入驗證碼。LINE 熟客不會看到

## `0.2.11` 已完成

- [x] Google 商家線上預訂 `/book` 轉到同一套預約頁 `/`（先前會 404）

## `0.2.10` 已完成

- [x] SEO：`/sitemap.xml`、`/robots.txt`、HairSalon／Article JSON-LD、`/llms.txt`
- [x] 店名 JO造型髮藝；地址新北市泰山區福興二街72號寫入搜尋資料、llms.txt、首頁、頁尾與常見問題
- [x] LINE 自動通知維持不變，與 PWA 繼續雙通道

## `0.2.9` 已完成

- [x] 官網與顧客頁面支援電腦、平板、手機
- [x] 字體改為較粗的 Noto Sans TC；配色為莫蘭迪（黑灰、鼠尾草綠、灰霧藍、咖啡）
- [x] 每個頁面都有氛圍圖片（不是店內實拍，之後可換）
- [x] 明確取消預約
  - 導覽與預約頁都有「取消預約」，進入 `/my-bookings`
  - LINE 熟客可在該頁用 LINE 登入，對即將到來的預約按「取消這筆預約」
  - 同一瀏覽器的訪客也在該頁取消
  - 換裝置的訪客仍用成功頁專屬連結；連結頁會先確認再取消

---

## 明確不做（本階段）

- Google OAuth 登入  
- Telegram 通知  
- 只靠手機號碼跨裝置查全部預約  
- 第二套預約系統  
- 完整 POS／多設計師排班  
- 商店購物  
- 只用手機號碼查出全部預約再取消

---

## 實作順序

1. 收斂程式：移除 Google／Telegram  
2. 訪客名稱必填＋`manageToken` 專屬取消頁  
3. 成功頁顯示管理連結＋可選引導加 LINE  
4. VAPID、遠端 migration、自訂網域、正式部署與實機確認（已完成）  
5. SEO、店名與地址在 `0.2.10`。Google `/book` 轉址在 `0.2.11`。Turnstile 在 `0.2.12`。LINE 通知維持雙通道  
6. 官網自適應、莫蘭迪配色、全站圖像與明確取消預約（`0.2.9`）

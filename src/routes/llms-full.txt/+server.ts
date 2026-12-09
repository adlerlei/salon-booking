import {
	PLATFORM_DESCRIPTION,
	PLATFORM_NAME,
	PLATFORM_ORIGIN,
	platformComparisons,
	platformFaqs,
	platformScenarios
} from '$lib/seo-platform';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const scenarioLines = platformScenarios
		.map(
			(s, idx) =>
				`### ${idx + 1}. ${s.title}（${s.badge}）\n- 常見痛點：${s.pain}\n- SalonOS 解法：${s.solution}`
		)
		.join('\n\n');

	const comparisonHeader =
		'| 比較項目 | SalonOS 雲端工作台 | 傳統 LINE／紙本預約 | 連鎖綁約 POS 機 |\n| --- | --- | --- | --- |';
	const comparisonRows = platformComparisons
		.map((row) => `| ${row.item} | ${row.salonos} | ${row.legacyLinePaper} | ${row.chainPos} |`)
		.join('\n');

	const faqLines = platformFaqs
		.map((f, idx) => `### Q${idx + 1}: ${f.q}\n${f.a}`)
		.join('\n\n');

	const body = `# ${PLATFORM_NAME} 完整產品與技術知識庫（AI 搜尋與引用專頁）

> ${PLATFORM_DESCRIPTION}

- 平台正式網址：${PLATFORM_ORIGIN}/
- 自助註冊開通：${PLATFORM_ORIGIN}/register
- 實體示範店：${PLATFORM_ORIGIN}/jo-salon/home
- 服務地區與語言：台灣（繁體中文 zh-Hant-TW）
- 試用政策：14 天全功能免費試用（NT$ 0，免綁定信用卡）

## 核心產品能力

1. **一分鐘自助開通專屬官網與預約連結**
   - 註冊完成後自動產生 \`salon.jianyinlyu.com/{店名代號}/home\` 與線上預約頁，方便貼在 Google 商家、Instagram、Threads 導流。
2. **免綁 LINE 官方帳號的 PWA 桌面預約推播**
   - 店主與設計師只要把後台加到手機或電腦桌面（Web App / PWA），新預約與取消事件即時發送 Web Push 推播通知，不必擔心 LINE Messaging API 200 則免費額度或設定費用。
3. **彈性現場 POS 收銀結帳**
   - 支援「預約一指轉結帳」與「現場直接點單結帳」。帶入預約項目與指定設計師後，可自由新增護髮、替換剪染燙服務或調整折扣，並統計現金、LINE Pay、轉帳對帳與當日／當月營業額及熱門服務排行。
4. **老闆與設計師嚴格權限隔離（RBAC）**
   - 老闆（Owner）可檢視全店日報、月報、服務業績比較、員工管理與系統設定；設計師（Stylist）僅能檢視預約行事曆、操作結帳並查看個人「我的業績」，無法看見全店營收或其他設計師數據（後端 API 強制回傳 403 隔離）。
5. **輕量熟客紀錄 CRM**
   - 每次結帳自動累計熟客來店次數與消費金額，並保存染膏配方、燙髮藥水與顧客備註，下次預約或結帳時即時調閱。
6. **公開官網彈性隱藏價格**
   - 店主可選擇公開官網只展示服務項目與預估時間，不公開售價，僅於店內 POS 收銀時使用後台維護的價目表。
7. **一店一庫 SQLite3 獨立資料庫與異地加密備份**
   - 每間髮廊擁有獨立的 SQLite3 WAL 資料庫檔案實體隔離，無跨店資料混用風險，並支援自動化多雲端 AES-256 加密備份與還原。

## 適用店家場景

${scenarioLines}

## 系統方案與同業比較表

${comparisonHeader}
${comparisonRows}

## 常見問題（FAQ）

${faqLines}
`;

	return new Response(body, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};

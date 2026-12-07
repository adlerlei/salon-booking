import { absoluteUrl, publicPages, SITE_ADDRESS, SITE_DESCRIPTION, SITE_NAME } from '$lib/seo';
import { salonServices } from '$lib/services';
import { listPublishedArticles, type ArticleRecord } from '$lib/server/news';
import type { RequestHandler } from './$types';

const pageLines = publicPages
	.map((page) => `- [${page.title}](${absoluteUrl(page.path)}): ${page.detail}`)
	.join('\n');

const serviceLines = salonServices.map((service) => `- ${service.name}（${service.desc}）`).join('\n');

export const GET: RequestHandler = async ({ platform }) => {
	let articles = '';
	try {
		const published = await listPublishedArticles(platform);
		if (published.length > 0) {
			articles =
				'\n## 已發布專欄\n\n' +
				published
					.map((article: ArticleRecord) => `- [${article.title}](${absoluteUrl(`/column/${article.slug}`)}): ${article.excerpt}`)
					.join('\n') +
				'\n';
		}
	} catch (error) {
		console.error('llms.txt article lookup failed', error);
	}

	const body = `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

同一套預約系統。熟客從官方 LINE 圖文選單進入；新客人在網頁填姓名與手機即可預約。

## 頁面

${pageLines}
${articles}
## 營業

- 店名：${SITE_NAME}
- 地址：${SITE_ADDRESS}
- 時間：11:00–21:00
- 週日公休。臨時公休會標在預約日曆上。
- 超過預約時間 10 分鐘，預約不予保留。

## 服務與預估時間

${serviceLines}

## 取消

- LINE 熟客與同一瀏覽器的訪客：${absoluteUrl('/my-bookings')}
- 換了裝置的訪客：使用預約成功頁的專屬連結，路徑為 /manage/ 加上當時的 token。
- 不提供只用手機號碼查全部預約。

## 通知

- 新預約會同時通知店家：LINE（有每月額度保護）與後台 PWA Web Push。
`;

	return new Response(body, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};

import { salonServices } from '$lib/services';

export const SITE_ORIGIN = 'https://jo-salon.jianyinlyu.com';

export const SITE_NAME = 'JO造型髮藝';

export const SITE_ADDRESS = '新北市泰山區福興二街72號';

export const SITE_DESCRIPTION =
	'JO造型髮藝位於新北市泰山區福興二街72號，提供剪髮、染燙、護髮與頭皮保養。可線上預約，營業時間 11:00–21:00（週日公休）。';

/** 給搜尋引擎與 llms.txt 的公開頁。不含後台、個資與專屬取消連結。 */
export const publicPages = [
	{ path: '/home', title: '官網首頁', detail: '品牌介紹、營業時間與預約方式。' },
	{ path: '/', title: '線上預約', detail: 'LINE 熟客與網頁訪客使用同一套預約。' },
	{ path: '/services', title: '服務項目', detail: '剪髮、染燙、護髮與頭皮保養的預估時間。' },
	{ path: '/faq', title: '常見問題', detail: '預約、取消、遲到與營業時間。' },
	{ path: '/announcements', title: '公告', detail: '店家最新公告。' },
	{ path: '/column', title: '髮藝專欄', detail: '已發布的髮型與保養文章。' },
	{ path: '/my-bookings', title: '取消預約', detail: 'LINE 登入或同一瀏覽器的訪客可取消即將到來的預約。' }
] as const;

export const absoluteUrl = (path: string) => {
	if (path === '/') return `${SITE_ORIGIN}/`;
	return `${SITE_ORIGIN}${path}`;
};

const weekday = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const hairSalonJsonLd = {
	'@context': 'https://schema.org',
	'@type': 'HairSalon',
	name: SITE_NAME,
	url: absoluteUrl('/home'),
	description: SITE_DESCRIPTION,
	address: {
		'@type': 'PostalAddress',
		streetAddress: '福興二街72號',
		addressLocality: '泰山區',
		addressRegion: '新北市',
		addressCountry: 'TW'
	},
	openingHoursSpecification: [
		{
			'@type': 'OpeningHoursSpecification',
			dayOfWeek: weekday,
			opens: '11:00',
			closes: '21:00'
		}
	],
	hasOfferCatalog: {
		'@type': 'OfferCatalog',
		name: '服務項目',
		itemListElement: salonServices.map((service, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			item: {
				'@type': 'Service',
				name: service.name,
				description: service.desc
			}
		}))
	}
};

export const articleJsonLd = (article: {
	title: string;
	excerpt: string;
	slug: string;
	publishedAt?: string | null;
}) => ({
	'@context': 'https://schema.org',
	'@type': 'Article',
	headline: article.title,
	description: article.excerpt,
	mainEntityOfPage: absoluteUrl(`/column/${article.slug}`),
	author: { '@type': 'Organization', name: SITE_NAME },
	publisher: { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl('/home') },
	...(article.publishedAt ? { datePublished: article.publishedAt } : {})
});

export const jsonLdScript = (data: unknown) =>
	JSON.stringify(data).replace(/</g, '\\u003c');

export const xmlEscape = (value: string) =>
	value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');

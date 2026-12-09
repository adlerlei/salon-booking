import { absoluteUrl, publicPages, xmlEscape } from '$lib/seo';
import { isPlatformScope, PLATFORM_ORIGIN } from '$lib/seo-platform';
import { listPublishedArticles } from '$lib/server/news';
import type { RequestHandler } from './$types';

const toLastMod = (value: Date | string | number | null | undefined) => {
	if (!value) return '';
	const date =
		value instanceof Date
			? value
			: new Date(typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value);
	if (Number.isNaN(date.getTime())) return '';
	return date.toISOString().slice(0, 10);
};

const urlEntry = (loc: string, lastmod = '', changefreq = '', priority = '') => {
	const lastmodTag = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : '';
	const changefreqTag = changefreq ? `\n    <changefreq>${changefreq}</changefreq>` : '';
	const priorityTag = priority ? `\n    <priority>${priority}</priority>` : '';
	return `  <url>\n    <loc>${xmlEscape(loc)}</loc>${lastmodTag}${changefreqTag}${priorityTag}\n  </url>`;
};

export const GET: RequestHandler = async ({ platform, url }) => {
	if (isPlatformScope(url)) {
		const today = new Date().toISOString().slice(0, 10);
		const platformEntries = [
			urlEntry(`${PLATFORM_ORIGIN}/`, today, 'weekly', '1.0'),
			urlEntry(`${PLATFORM_ORIGIN}/register`, today, 'monthly', '0.9'),
			urlEntry(`${PLATFORM_ORIGIN}/jo-salon/home`, today, 'weekly', '0.7')
		];

		const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${platformEntries.join('\n')}
</urlset>
`;

		return new Response(body, {
			headers: {
				'content-type': 'application/xml; charset=utf-8',
				'cache-control': 'public, max-age=3600'
			}
		});
	}

	const entries = publicPages.map((page) => urlEntry(absoluteUrl(page.path)));

	try {
		const articles = await listPublishedArticles(platform);
		for (const article of articles) {
			entries.push(
				urlEntry(
					absoluteUrl(`/column/${encodeURIComponent(article.slug)}`),
					toLastMod(article.updatedAt ?? article.publishedAt)
				)
			);
		}
	} catch (error) {
		console.error('sitemap article lookup failed', error);
	}

	const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`;

	return new Response(body, {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};

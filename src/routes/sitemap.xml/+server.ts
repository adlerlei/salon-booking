import { absoluteUrl, publicPages, xmlEscape } from '$lib/seo';
import { listPublishedArticles } from '$lib/server/news';

const toLastMod = (value: Date | string | number | null | undefined) => {
	if (!value) return '';
	const date =
		value instanceof Date
			? value
			: new Date(typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value);
	if (Number.isNaN(date.getTime())) return '';
	return date.toISOString().slice(0, 10);
};

const urlEntry = (loc: string, lastmod = '') => {
	const lastmodTag = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : '';
	return `  <url>\n    <loc>${xmlEscape(loc)}</loc>${lastmodTag}\n  </url>`;
};

export const GET = async ({ platform }) => {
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

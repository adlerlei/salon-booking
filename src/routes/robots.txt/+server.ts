import { isPlatformScope, PLATFORM_ORIGIN } from '$lib/seo-platform';
import { SITE_ORIGIN } from '$lib/seo';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	if (isPlatformScope(url)) {
		const body = `User-agent: *
Allow: /
Allow: /register
Allow: /jo-salon/home
Allow: /llms.txt
Allow: /llms-full.txt
Disallow: /admin
Disallow: /*/admin
Disallow: /superadmin
Disallow: /api/
Disallow: /manage/
Disallow: /my-bookings

User-agent: OAI-SearchBot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${PLATFORM_ORIGIN}/sitemap.xml
`;
		return new Response(body, {
			headers: {
				'content-type': 'text/plain; charset=utf-8',
				'cache-control': 'public, max-age=3600'
			}
		});
	}

	const body = `User-agent: *
Allow: /

Disallow: /admin
Disallow: /superadmin
Disallow: /api/
Disallow: /manage/

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;

	return new Response(body, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};

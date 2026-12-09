import type { Handle } from '@sveltejs/kit';
import {
	adminSessionCookieName,
	readAuthSession,
	superAdminSessionCookieName,
	userSessionCookieName
} from '$lib/server/auth/session';
import { getShopByDomain, getShopBySlug, getShopPlatformMeta } from '$lib/server/db/sqlite';
import { RESERVED_SLUGS, runWithTenantContext } from '$lib/server/tenant';

const getFirstSegment = (pathname: string) => {
	const parts = pathname.split('/').filter(Boolean);
	return parts[0] || '';
};

const isShopSlugCandidate = (segment: string) =>
	Boolean(segment) && !RESERVED_SLUGS.has(segment) && !segment.includes('.');

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	const hasCloudflareD1 = Boolean(event.platform?.env?.salon_booking_db);

	let shopMeta = {
		id: 'default',
		slug: 'jo-salon',
		name: 'JO造型髮藝',
		lineEnabled: true,
		isActive: true
	};
	let shopBasePath = '';

	const isPlatformHostRoot = event.url.hostname === 'salon.jianyinlyu.com' && path === '/';
	const isPlatformOrStatic =
		isPlatformHostRoot ||
		path === '/robots.txt' ||
		path === '/sitemap.xml' ||
		path === '/llms.txt' ||
		path === '/llms-full.txt' ||
		path.startsWith('/_app/') ||
		path.startsWith('/api/platform/') ||
		path.startsWith('/api/superadmin/') ||
		path === '/platform' ||
		path.startsWith('/platform/') ||
		path === '/register' ||
		path.startsWith('/register/') ||
		path === '/superadmin' ||
		path.startsWith('/superadmin/');

	if (!hasCloudflareD1 && !isPlatformOrStatic) {
		const firstSeg = getFirstSegment(path);
		if (isShopSlugCandidate(firstSeg)) {
			const matched = getShopBySlug(firstSeg);
			if (!matched) {
				return new Response('找不到此髮廊頁面，請確認預約連結是否正確。', { status: 404 });
			}
			if (!matched.isActive) {
				return new Response('此髮廊目前暫停服務，請聯繫店家或平台管理員。', { status: 403 });
			}
			shopMeta = matched;
			shopBasePath = `/${matched.slug}`;
		} else if (path.startsWith('/api/')) {
			const headerShop = event.request.headers.get('x-salon-shop')?.trim().toLowerCase() || '';
			let refShop = '';
			const referer = event.request.headers.get('referer');
			if (referer) {
				try {
					const refSeg = getFirstSegment(new URL(referer).pathname);
					if (isShopSlugCandidate(refSeg)) refShop = refSeg;
				} catch {
					// ignore malformed referer
				}
			}
			const candidate = headerShop || refShop;
			if (candidate) {
				const matched = getShopBySlug(candidate);
				if (matched) {
					if (!matched.isActive) {
						return new Response('此髮廊目前暫停服務', { status: 403 });
					}
					shopMeta = matched;
					shopBasePath = `/${matched.slug}`;
				}
			} else {
				const byHost = getShopByDomain(event.url.hostname);
				if (byHost) shopMeta = byHost;
				else shopMeta = getShopPlatformMeta('default');
			}
		} else {
			const byHost = getShopByDomain(event.url.hostname);
			if (byHost) {
				if (!byHost.isActive) {
					return new Response('此髮廊目前暫停服務', { status: 403 });
				}
				shopMeta = byHost;
			} else {
				shopMeta = getShopPlatformMeta('default');
			}
		}
	}

	const [userIdentity, adminIdentity, superAdminIdentity] = await Promise.all([
		readAuthSession(event.cookies.get(userSessionCookieName), event.platform?.env),
		readAuthSession(event.cookies.get(adminSessionCookieName), event.platform?.env),
		readAuthSession(event.cookies.get(superAdminSessionCookieName), event.platform?.env)
	]);

	event.locals.auth =
		userIdentity && (userIdentity.provider === 'line' || userIdentity.provider === 'guest')
			? { ...userIdentity, provider: userIdentity.provider }
			: null;
	event.locals.adminAuth =
		adminIdentity && adminIdentity.provider === 'admin_password' ? adminIdentity : null;
	event.locals.superAdminAuth =
		superAdminIdentity && superAdminIdentity.provider === 'superadmin' ? superAdminIdentity : null;
	event.locals.shopId = shopMeta.id;
	event.locals.shopSlug = shopMeta.slug;
	event.locals.shopBasePath = shopBasePath;
	event.locals.lineEnabled = shopMeta.lineEnabled;
	event.locals.lineUserId =
		shopMeta.lineEnabled && event.locals.auth?.provider === 'line' ? event.locals.auth.subject : null;

	const response = await runWithTenantContext(
		{
			shopId: shopMeta.id,
			shopSlug: shopMeta.slug,
			basePath: shopBasePath,
			lineEnabled: shopMeta.lineEnabled,
			shopName: shopMeta.name,
			shopAddress: ''
		},
		() => resolve(event)
	);

	if (
		(path === '/' && !isPlatformHostRoot) ||
		path.startsWith('/api/') ||
		path.startsWith('/admin') ||
		path.includes('/admin') ||
		path.includes('/api/') ||
		path.startsWith('/superadmin') ||
		path.startsWith('/register')
	) {
		response.headers.set('Cache-Control', 'no-store');
	} else if ((isPlatformHostRoot || path === '/platform') && !response.headers.has('Cache-Control')) {
		response.headers.set('Cache-Control', 'public, max-age=300');
	}

	return response;
};

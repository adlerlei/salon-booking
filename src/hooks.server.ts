import type { Handle } from '@sveltejs/kit';
import {
	adminSessionCookieName,
	readAuthSession,
	userSessionCookieName
} from '$lib/server/auth/session';

export const handle: Handle = async ({ event, resolve }) => {
	const [userIdentity, adminIdentity] = await Promise.all([
		readAuthSession(event.cookies.get(userSessionCookieName), event.platform?.env),
		readAuthSession(event.cookies.get(adminSessionCookieName), event.platform?.env)
	]);

	event.locals.auth =
		userIdentity && (userIdentity.provider === 'line' || userIdentity.provider === 'guest')
			? { ...userIdentity, provider: userIdentity.provider }
			: null;
	event.locals.adminAuth =
		adminIdentity && adminIdentity.provider === 'admin_password' ? adminIdentity : null;
	event.locals.shopId = 'default';
	event.locals.lineUserId = event.locals.auth?.provider === 'line' ? event.locals.auth.subject : null;

	const response = await resolve(event);

	const path = event.url.pathname;
	if (path === '/' || path.startsWith('/api/') || path.startsWith('/admin')) {
		response.headers.set('Cache-Control', 'no-store');
	}

	return response;
};

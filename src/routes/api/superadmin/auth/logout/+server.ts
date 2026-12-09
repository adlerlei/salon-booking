import { json } from '@sveltejs/kit';
import { sessionCookieOptions, superAdminSessionCookieName } from '$lib/server/auth/session';

export async function POST({ cookies, url }) {
	cookies.delete(superAdminSessionCookieName, { ...sessionCookieOptions(url), maxAge: 0 });
	return json({ success: true });
}

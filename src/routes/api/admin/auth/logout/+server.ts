import { json } from '@sveltejs/kit';
import { adminSessionCookieName, userSessionCookieName } from '$lib/server/auth/session';

export async function POST({ cookies }) {
	cookies.delete(adminSessionCookieName, { path: '/' });
	cookies.delete(userSessionCookieName, { path: '/' });
	return json({ success: true });
}

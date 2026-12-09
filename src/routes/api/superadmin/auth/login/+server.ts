import { json } from '@sveltejs/kit';
import {
	createAuthSession,
	sessionCookieOptions,
	superAdminSessionCookieName
} from '$lib/server/auth/session';
import { verifySuperAdminLogin } from '$lib/server/superadmin';

export async function POST({ request, platform, cookies, url }) {
	try {
		const body = (await request.json()) as { username?: unknown; password?: unknown };
		const username = typeof body.username === 'string' ? body.username : '';
		const password = typeof body.password === 'string' ? body.password : '';

		const verified = await verifySuperAdminLogin(username, password, platform?.env);
		if (!verified) {
			return json({ success: false, message: '超級管理員帳號或密碼錯誤' }, { status: 401 });
		}

		const token = await createAuthSession(
			{
				provider: 'superadmin',
				subject: verified.subject,
				name: verified.displayName
			},
			platform?.env
		);
		cookies.set(superAdminSessionCookieName, token, sessionCookieOptions(url));

		return json({ success: true, displayName: verified.displayName });
	} catch (err) {
		console.error('Superadmin login failed:', err);
		return json({ success: false, message: '登入失敗，請稍後再試' }, { status: 500 });
	}
}

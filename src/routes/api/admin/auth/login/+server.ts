import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { getEnvAdminCredentials } from '$lib/server/admin';
import { constantTimeTextEqual, verifyPassword } from '$lib/server/auth/password';
import {
	adminSessionCookieName,
	createAuthSession,
	sessionCookieOptions
} from '$lib/server/auth/session';
import { getDbErrorMessage, initDb } from '$lib/server/db';
import { adminAccounts } from '$lib/server/db/schema';

export async function POST({ request, platform, cookies, url }) {
	try {
		const body = (await request.json()) as {
			username?: unknown;
			password?: unknown;
		};
		const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
		const password = typeof body.password === 'string' ? body.password : '';

		if (!username || !password) {
			return json({ success: false, message: '請輸入帳號與密碼' }, { status: 400 });
		}

		const db = initDb(platform);
		const [account] = await db
			.select()
			.from(adminAccounts)
			.where(eq(adminAccounts.username, username));

		if (account) {
			if (!account.isActive) {
				return json({ success: false, message: '此帳號已停用' }, { status: 403 });
			}
			const valid = await verifyPassword(password, account.passwordHash);
			if (!valid) {
				return json({ success: false, message: '帳號或密碼錯誤' }, { status: 401 });
			}

			const sessionCookie = await createAuthSession(
				{
					provider: 'admin_password',
					subject: account.username,
					name: account.displayName
				},
				platform?.env
			);
			cookies.set(adminSessionCookieName, sessionCookie, sessionCookieOptions(url));
			return json({ success: true, adminName: account.displayName });
		}

		const envCreds = getEnvAdminCredentials(platform?.env);
		if (
			envCreds &&
			constantTimeTextEqual(username, envCreds.username.toLowerCase()) &&
			constantTimeTextEqual(password, envCreds.password)
		) {
			const sessionCookie = await createAuthSession(
				{
					provider: 'admin_password',
					subject: `env:${envCreds.username}`,
					name: envCreds.username
				},
				platform?.env
			);
			cookies.set(adminSessionCookieName, sessionCookie, sessionCookieOptions(url));
			return json({ success: true, adminName: envCreds.username });
		}

		return json({ success: false, message: '帳號或密碼錯誤' }, { status: 401 });
	} catch (err) {
		console.error('Admin password login failed:', err);
		return json(
			{ success: false, message: getDbErrorMessage(err, '登入失敗，請稍後再試') },
			{ status: 500 }
		);
	}
}

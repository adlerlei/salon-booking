import { json } from '@sveltejs/kit';
import {
	createGuestSubject,
	isValidTaiwanMobile,
	normalizeTaiwanMobile
} from '$lib/server/auth/guest';
import { createAuthSession, sessionCookieOptions, userSessionCookieName } from '$lib/server/auth/session';
import { verifyTurnstileToken } from '$lib/server/turnstile';

export async function POST({ request, cookies, platform, url }) {
	try {
		const body = (await request.json()) as { phone?: string; name?: string; turnstileToken?: string };
		const phone = normalizeTaiwanMobile(body.phone || '');
		const name = (body.name || '').trim();

		const turnstile = await verifyTurnstileToken(
			body.turnstileToken,
			platform?.env,
			request.headers.get('cf-connecting-ip')
		);
		if (!turnstile.ok) {
			return json(
				{ success: false, message: turnstile.message || '防機器人驗證失敗，請重試' },
				{ status: 400 }
			);
		}

		if (!name) {
			return json({ success: false, message: '請填寫稱呼／姓名' }, { status: 400 });
		}

		if (!isValidTaiwanMobile(phone)) {
			return json(
				{ success: false, message: '請輸入有效的台灣手機號碼（09 開頭共 10 碼）' },
				{ status: 400 }
			);
		}

		const sessionValue = await createAuthSession(
			{
				provider: 'guest',
				subject: createGuestSubject(),
				name,
				phone
			},
			platform?.env
		);

		cookies.set(userSessionCookieName, sessionValue, sessionCookieOptions(url));

		return json({
			success: true,
			provider: 'guest',
			name,
			phone
		});
	} catch (err) {
		console.error('Guest auth failed:', err);
		const detail = err instanceof Error ? err.message : '';
		const message =
			detail.includes('LINE_SESSION_SECRET') || detail.includes('not configured')
				? '系統尚未完成登入設定，請稍後再試'
				: '訪客登入失敗，請稍後再試';
		return json({ success: false, message }, { status: 500 });
	}
}

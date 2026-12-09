import { json } from '@sveltejs/kit';
import {
	adminSessionCookieName,
	createAuthSession,
	sessionCookieOptions
} from '$lib/server/auth/session';
import { getDbErrorMessage } from '$lib/server/db';
import { registerNewShop } from '$lib/server/platform';
import { verifyTurnstileToken } from '$lib/server/turnstile';

export async function POST({ request, platform, cookies, url }) {
	try {
		const body = (await request.json()) as {
			slug?: unknown;
			shopName?: unknown;
			address?: unknown;
			ownerName?: unknown;
			ownerEmail?: unknown;
			username?: unknown;
			password?: unknown;
			turnstileToken?: unknown;
		};

		const turnstileToken = typeof body.turnstileToken === 'string' ? body.turnstileToken : '';
		const turnstile = await verifyTurnstileToken(
			turnstileToken,
			platform?.env,
			request.headers.get('cf-connecting-ip')
		);
		if (!turnstile.ok) {
			return json(
				{ success: false, message: turnstile.message || '防機器人驗證失敗，請重試' },
				{ status: 400 }
			);
		}

		const slug = typeof body.slug === 'string' ? body.slug : '';
		const shopName = typeof body.shopName === 'string' ? body.shopName : '';
		const address = typeof body.address === 'string' ? body.address : '';
		const ownerName = typeof body.ownerName === 'string' ? body.ownerName : '';
		const ownerEmail = typeof body.ownerEmail === 'string' ? body.ownerEmail : '';
		const username = typeof body.username === 'string' ? body.username : '';
		const password = typeof body.password === 'string' ? body.password : '';

		const shop = await registerNewShop({
			slug,
			shopName,
			address,
			ownerName,
			ownerEmail,
			username,
			password
		});

		const sessionCookie = await createAuthSession(
			{
				provider: 'admin_password',
				subject: username.trim().toLowerCase(),
				name: ownerName.trim() || shop.name,
				shopId: shop.id
			},
			platform?.env
		);
		cookies.set(adminSessionCookieName, sessionCookie, sessionCookieOptions(url));

		return json({
			success: true,
			shop: {
				id: shop.id,
				slug: shop.slug,
				name: shop.name
			},
			urls: {
				admin: `/${shop.slug}/admin`,
				home: `/${shop.slug}/home`,
				booking: `/${shop.slug}`
			}
		});
	} catch (err) {
		const message = err instanceof Error ? err.message : '開通門市失敗，請稍後再試';
		return json({ success: false, message: getDbErrorMessage(err, message) }, { status: 400 });
	}
}

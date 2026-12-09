import { json } from '@sveltejs/kit';
import { requireOwner } from '$lib/server/admin';
import { getDbErrorMessage } from '$lib/server/db';
import {
	getShopSettings,
	listAdminAccountSummaries,
	updateShopSettings,
	upsertAdminAccount
} from '$lib/server/shop';

export async function GET({ locals, platform }) {
	try {
		const auth = await requireOwner(locals, platform);
		if ('error' in auth) return auth.error;

		const [shopSettings, adminAccounts] = await Promise.all([
			getShopSettings(platform, auth.actor.shopId),
			listAdminAccountSummaries(platform, auth.actor.shopId)
		]);
		return json({ success: true, shopSettings, adminAccounts });
	} catch (err) {
		return json(
			{ success: false, message: getDbErrorMessage(err, '讀取店家設定失敗') },
			{ status: 500 }
		);
	}
}

export async function PATCH({ request, locals, platform }) {
	try {
		const auth = await requireOwner(locals, platform);
		if ('error' in auth) return auth.error;

		const body = (await request.json()) as {
			type?: unknown;
			name?: unknown;
			address?: unknown;
			enableLinePay?: unknown;
			enableTransfer?: unknown;
			username?: unknown;
			displayName?: unknown;
			password?: unknown;
			role?: unknown;
			stylistId?: unknown;
			isActive?: unknown;
		};

		if (body.type === 'account') {
			const username = typeof body.username === 'string' ? body.username.trim() : '';
			const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
			const password = typeof body.password === 'string' ? body.password : '';
			const role = body.role === 'owner' ? 'owner' : 'stylist';
			const stylistId =
				typeof body.stylistId === 'string' && body.stylistId.trim()
					? body.stylistId.trim()
					: null;
			if (!username) {
				return json({ success: false, message: '請填寫登入帳號' }, { status: 400 });
			}
			if (password && password.length < 6) {
				return json({ success: false, message: '密碼至少需 6 個字元' }, { status: 400 });
			}

			const adminAccounts = await upsertAdminAccount(
				platform,
				{
					username,
					displayName: displayName || username,
					password: password || undefined,
					role,
					stylistId: role === 'stylist' ? stylistId : null,
					isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined
				},
				auth.actor.shopId
			);
			return json({ success: true, adminAccounts });
		}

		const shopSettings = await updateShopSettings(
			platform,
			{
				name: typeof body.name === 'string' ? body.name : undefined,
				address: typeof body.address === 'string' ? body.address : undefined,
				enableLinePay:
					typeof body.enableLinePay === 'boolean' ? body.enableLinePay : undefined,
				enableTransfer:
					typeof body.enableTransfer === 'boolean' ? body.enableTransfer : undefined
			},
			auth.actor.shopId
		);
		return json({ success: true, shopSettings });
	} catch (err) {
		const msg = err instanceof Error ? err.message : '儲存設定失敗';
		return json({ success: false, message: getDbErrorMessage(err, msg) }, { status: 500 });
	}
}

import { json } from '@sveltejs/kit';
import {
	getShopLiveMetrics,
	listAllShops,
	updateShopPlatformRecord
} from '$lib/server/db/sqlite';
import { requireSuperAdmin } from '$lib/server/superadmin';

const buildShopOverviewList = () =>
	listAllShops().map((shop) => ({
		...shop,
		metrics: getShopLiveMetrics(shop.id, shop.name)
	}));

export async function GET({ locals, platform }) {
	const auth = requireSuperAdmin(locals, platform?.env);
	if ('error' in auth) return auth.error;

	return json({
		success: true,
		shops: buildShopOverviewList()
	});
}

export async function PATCH({ request, locals, platform }) {
	const auth = requireSuperAdmin(locals, platform?.env);
	if ('error' in auth) return auth.error;

	let body: {
		shopId?: unknown;
		plan?: unknown;
		subscriptionStatus?: unknown;
		isActive?: unknown;
		lineEnabled?: unknown;
		extendTrialDays?: unknown;
	};
	try {
		body = await request.json();
	} catch {
		return json({ success: false, message: '請求格式錯誤' }, { status: 400 });
	}

	const shopId = typeof body.shopId === 'string' ? body.shopId.trim() : '';
	if (!shopId) {
		return json({ success: false, message: '缺少店家 ID' }, { status: 400 });
	}

	if (shopId === 'default' && body.isActive === false) {
		return json({ success: false, message: '旗艦示範門市不可停權' }, { status: 400 });
	}

	const validPlans = new Set(['trial', 'free', 'pro']);
	const validStatuses = new Set(['trialing', 'active', 'suspended']);

	let trialEndsAt: number | undefined;
	if (typeof body.extendTrialDays === 'number' && body.extendTrialDays > 0) {
		const target = listAllShops().find((s) => s.id === shopId);
		const baseMs = Math.max(Date.now(), target?.trialEndsAt || 0);
		trialEndsAt = baseMs + Math.round(body.extendTrialDays) * 24 * 60 * 60 * 1000;
	}

	try {
		updateShopPlatformRecord(shopId, {
			plan: typeof body.plan === 'string' && validPlans.has(body.plan) ? body.plan : undefined,
			subscriptionStatus:
				typeof body.subscriptionStatus === 'string' && validStatuses.has(body.subscriptionStatus)
					? body.subscriptionStatus
					: body.isActive === false
						? 'suspended'
						: body.isActive === true
							? 'active'
							: undefined,
			isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
			lineEnabled: typeof body.lineEnabled === 'boolean' ? body.lineEnabled : undefined,
			trialEndsAt
		});

		return json({
			success: true,
			shops: buildShopOverviewList()
		});
	} catch (err) {
		const msg = err instanceof Error ? err.message : '更新店家狀態失敗';
		return json({ success: false, message: msg }, { status: 400 });
	}
}

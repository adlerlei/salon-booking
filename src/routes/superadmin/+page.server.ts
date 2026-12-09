import type { PageServerLoad } from './$types';
import { getShopLiveMetrics, listAllShops } from '$lib/server/db/sqlite';
import { requireSuperAdmin } from '$lib/server/superadmin';

export const load: PageServerLoad = async ({ locals, platform }) => {
	const auth = requireSuperAdmin(locals, platform?.env);
	if ('error' in auth) {
		return {
			authorized: false as const,
			adminName: '',
			shops: []
		};
	}

	const shops = listAllShops().map((shop) => ({
		...shop,
		metrics: getShopLiveMetrics(shop.id, shop.name)
	}));

	return {
		authorized: true as const,
		adminName: auth.actor.displayName,
		shops
	};
};

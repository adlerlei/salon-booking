import type { LayoutServerLoad } from './$types';
import { getShopSettings } from '$lib/server/shop';

export const load: LayoutServerLoad = async ({ locals, platform, url }) => {
	const pathname = url.pathname;
	const isPlatformRoute =
		(url.hostname === 'salon.jianyinlyu.com' && pathname === '/') ||
		pathname === '/platform' ||
		pathname.startsWith('/platform/') ||
		pathname === '/register' ||
		pathname.startsWith('/register/') ||
		pathname === '/superadmin' ||
		pathname.startsWith('/superadmin/');

	if (isPlatformRoute) {
		return {
			shopContext: {
				id: 'platform',
				slug: 'platform',
				name: 'SalonOS',
				address: '',
				basePath: '',
				lineEnabled: false,
				isDefaultShop: false,
				isPlatformRoute: true
			}
		};
	}

	let shopName = 'JO造型髮藝';
	let shopAddress = '新北市泰山區福興二街72號';

	try {
		const settings = await getShopSettings(platform, locals.shopId || 'default');
		if (settings?.name) shopName = settings.name;
		if (settings?.address !== undefined) shopAddress = settings.address;
	} catch {
		// safe fallback if DB isn't initialized yet
	}

	return {
		shopContext: {
			id: locals.shopId || 'default',
			slug: locals.shopSlug || 'jo-salon',
			name: shopName,
			address: shopAddress,
			basePath: locals.shopBasePath || '',
			lineEnabled: locals.lineEnabled ?? true,
			isDefaultShop: (locals.shopId || 'default') === 'default',
			isPlatformRoute: false
		}
	};
};

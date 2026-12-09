import type { PageServerLoad } from './$types';
import {
	buildAdminDashboardStats,
	getEnvAdminCredentials,
	listAdminBookings,
	resolveAdminActor
} from '$lib/server/admin';
import { getDbErrorMessage, initDb } from '$lib/server/db';
import { adminAccounts } from '$lib/server/db/schema';
import { isWebPushConfigured } from '$lib/server/notifications/webpush';
import { listCustomers } from '$lib/server/customers';
import { getPosDashboardReport } from '$lib/server/pos';
import {
	ensureShopDefaults,
	getShopSettings,
	listAdminAccountSummaries,
	listCatalogItems,
	listStylists
} from '$lib/server/shop';

export const load: PageServerLoad = async ({ locals, platform }) => {
	const webPushConfigured = isWebPushConfigured(platform?.env);

	let hasPasswordLoginConfigured = Boolean(getEnvAdminCredentials(platform?.env));
	if (!hasPasswordLoginConfigured) {
		try {
			const db = initDb(platform);
			const rows = await db.select({ id: adminAccounts.id }).from(adminAccounts).limit(1);
			hasPasswordLoginConfigured = rows.length > 0;
		} catch {
			// safe fallback if migration not yet applied
		}
	}

	const isAdminSession = Boolean(locals.adminAuth) || locals.auth?.provider === 'line';

	if (!isAdminSession) {
		return {
			authState: 'needs-session' as const,
			authMethod: null,
			hasPasswordLoginConfigured,
			lineUserId: null,
			adminName: '',
			records: [],
			stats: null,
			posReport: null,
			customers: [],
			shopSettings: null,
			stylists: [],
			catalogItems: [],
			adminAccounts: [],
			errorMessage: '',
			webPushConfigured
		};
	}

	try {
		const actor = await resolveAdminActor(locals, platform);

		if (!actor) {
			if (locals.adminAuth?.provider === 'admin_password') {
				return {
					authState: 'needs-session' as const,
					authMethod: null,
					hasPasswordLoginConfigured,
					lineUserId: null,
					adminName: '',
					records: [],
					stats: null,
					shopSettings: null,
					stylists: [],
					catalogItems: [],
					adminAccounts: [],
					errorMessage: '',
					webPushConfigured
				};
			}

			return {
				authState: 'forbidden' as const,
				authMethod: 'line' as const,
				hasPasswordLoginConfigured,
				lineUserId: locals.lineUserId,
				adminName: '',
				records: [],
				stats: null,
				shopSettings: null,
				stylists: [],
				catalogItems: [],
				adminAccounts: [],
				errorMessage: '',
				webPushConfigured
			};
		}

		await ensureShopDefaults(platform, actor.shopId);

		const [records, shopSettings, stylists, catalogItems, adminAccountList, posReport, customers] =
			await Promise.all([
				listAdminBookings(platform),
				getShopSettings(platform, actor.shopId),
				listStylists(platform, actor.shopId),
				listCatalogItems(platform, actor.shopId),
				listAdminAccountSummaries(platform, actor.shopId),
				getPosDashboardReport(platform, actor.shopId),
				listCustomers(platform, actor.shopId)
			]);

		return {
			authState: 'authorized' as const,
			authMethod: actor.authMethod,
			hasPasswordLoginConfigured,
			lineUserId: actor.lineUserId,
			adminName: actor.adminName,
			records,
			stats: buildAdminDashboardStats(records),
			posReport,
			customers,
			shopSettings,
			stylists,
			catalogItems,
			adminAccounts: adminAccountList,
			errorMessage: '',
			webPushConfigured
		};
	} catch (err) {
		console.error('Failed to load admin dashboard:', err);
		return {
			authState: 'error' as const,
			authMethod: null,
			hasPasswordLoginConfigured,
			lineUserId: locals.lineUserId,
			adminName: '',
			records: [],
			stats: null,
			posReport: null,
			customers: [],
			shopSettings: null,
			stylists: [],
			catalogItems: [],
			adminAccounts: [],
			errorMessage: getDbErrorMessage(err, '後台資料載入失敗，請稍後再試。'),
			webPushConfigured
		};
	}
};

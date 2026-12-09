import { drizzle } from 'drizzle-orm/d1';
import { getCurrentShopId } from '$lib/server/tenant';
import { getShopPlatformMeta, getShopSqliteDb, type ShopPlatformMeta } from './sqlite';

export { getCurrentShopId };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export let db: any;

const collectErrorMessages = (error: unknown): string[] => {
	const messages: string[] = [];
	const seen = new Set<unknown>();
	let current: unknown = error;

	while (current && !seen.has(current)) {
		seen.add(current);
		if (current instanceof Error) {
			if (current.message) messages.push(current.message);
			current = (current as Error & { cause?: unknown }).cause;
		} else if (typeof current === 'object' && 'message' in current) {
			const msg = (current as { message?: unknown; cause?: unknown }).message;
			if (typeof msg === 'string' && msg) messages.push(msg);
			current = (current as { cause?: unknown }).cause;
		} else {
			messages.push(String(current));
			break;
		}
	}

	return messages;
};

export const isD1QuotaExceededError = (error: unknown) => {
	const combined = collectErrorMessages(error).join(' | ').toLowerCase();
	return (
		combined.includes('7500') ||
		combined.includes('daily row read limit') ||
		combined.includes('row read limit') ||
		(combined.includes('d1') && combined.includes('limit'))
	);
};

export const getDbErrorMessage = (error: unknown, fallback: string) => {
	if (isD1QuotaExceededError(error)) {
		return 'Cloudflare D1 資料庫已達今日免費讀取上限（帳號層級 500 萬列/日），請檢查同帳號下其他資料庫用量、升級方案，或待 UTC 午夜重置後再試。';
	}
	const causeMsg = collectErrorMessages(error).find((m) => !m.startsWith('Failed query:'));
	return causeMsg ? `${fallback}（${causeMsg}）` : fallback;
};

export const getShopMetaSafe = (
	platform: Readonly<App.Platform> | undefined,
	shopId = getCurrentShopId()
): ShopPlatformMeta => {
	if (platform?.env?.salon_booking_db) {
		return {
			id: shopId,
			slug: 'jo-salon',
			name: 'JO造型髮藝',
			customDomain: 'jo-salon.jianyinlyu.com',
			plan: 'pro',
			subscriptionStatus: 'active',
			lineEnabled: true,
			isActive: true
		};
	}
	return getShopPlatformMeta(shopId);
};

export const initDb = (platform: Readonly<App.Platform> | undefined, shopId = getCurrentShopId()) => {
	if (platform?.env?.salon_booking_db) {
		db = drizzle(platform.env.salon_booking_db);
		return db;
	}

	db = getShopSqliteDb(shopId);
	return db;
};

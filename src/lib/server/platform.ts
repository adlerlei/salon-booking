import fs from 'node:fs';
import path from 'node:path';
import {
	createShopPlatformRecord,
	deleteShopPlatformRecord,
	getSalonDataDir,
	getShopBySlug,
	getShopSqliteDb
} from '$lib/server/db/sqlite';
import { shopSettings, stylists } from '$lib/server/db/schema';
import { ensureShopDefaults, upsertAdminAccount } from '$lib/server/shop';
import { RESERVED_SLUGS } from '$lib/server/tenant';

export type RegisterShopInput = {
	slug: string;
	shopName: string;
	address?: string;
	ownerName: string;
	ownerEmail?: string;
	username: string;
	password: string;
};

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;
const USERNAME_REGEX = /^[a-z0-9][a-z0-9_-]{1,22}[a-z0-9]$/;
const TRIAL_DAYS = 14;

export const normalizeSlug = (raw: string) =>
	raw
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9-]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 30);

export const registerNewShop = async (input: RegisterShopInput) => {
	const slug = input.slug.trim().toLowerCase();
	const shopName = input.shopName.trim();
	const address = (input.address || '').trim();
	const ownerName = input.ownerName.trim() || `${shopName} 主理人`;
	const ownerEmail = (input.ownerEmail || '').trim().toLowerCase();
	const username = input.username.trim().toLowerCase();
	const password = input.password;

	if (!SLUG_REGEX.test(slug)) {
		throw new Error('商店網址代號需為 3～30 碼小寫英文、數字或連字號（不可用 - 開頭或結尾）');
	}
	if (RESERVED_SLUGS.has(slug)) {
		throw new Error(`「${slug}」為系統保留字，請更換其他網址代號`);
	}
	if (shopName.length < 2) {
		throw new Error('請填寫店家名稱（至少 2 個字元）');
	}
	if (!USERNAME_REGEX.test(username)) {
		throw new Error('登入帳號需為 3～24 碼英文、數字、底線或連字號');
	}
	if (!password || password.length < 6) {
		throw new Error('密碼至少需要 6 個字元');
	}
	if (getShopBySlug(slug)) {
		throw new Error(`網址代號「${slug}」已被使用，請改用其他代號`);
	}

	const trialEndsAt = Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000;
	const createdShop = createShopPlatformRecord({
		id: slug,
		slug,
		name: shopName,
		plan: 'trial',
		subscriptionStatus: 'trialing',
		trialEndsAt,
		lineEnabled: false,
		ownerEmail: ownerEmail || null
	});

	try {
		const db = getShopSqliteDb(slug);
		const now = new Date();

		await db
			.insert(shopSettings)
			.values({
				shopId: slug,
				name: shopName,
				address,
				openTime: '11:00',
				closeTime: '21:00',
				enableLinePay: false,
				enableTransfer: false,
				updatedAt: now
			})
			.onConflictDoNothing();

		await db
			.insert(stylists)
			.values({
				id: `${slug}-stylist-1`,
				shopId: slug,
				name: ownerName,
				isActive: true,
				sortOrder: 0,
				createdAt: now,
				updatedAt: now
			})
			.onConflictDoNothing();

		await ensureShopDefaults(undefined, slug);
		await upsertAdminAccount(
			undefined,
			{
				username,
				displayName: ownerName,
				password,
				role: 'owner',
				isActive: true
			},
			slug
		);
	} catch (err) {
		deleteShopPlatformRecord(slug);
		const shopDir = path.join(getSalonDataDir(), 'shops', slug);
		fs.rmSync(shopDir, { recursive: true, force: true });
		throw err;
	}

	return createdShop;
};

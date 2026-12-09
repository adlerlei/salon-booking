import { and, asc, eq } from 'drizzle-orm';
import { getCurrentShopId } from '$lib/server/tenant';
import { hashPassword } from '$lib/server/auth/password';
import { initDb } from '$lib/server/db';
import { adminAccounts, catalogItems, shopSettings, stylists } from '$lib/server/db/schema';
import { serviceGroups } from '$lib/services';

export type ShopSettingsRecord = typeof shopSettings.$inferSelect;
export type StylistRecord = typeof stylists.$inferSelect;
export type CatalogItemRecord = typeof catalogItems.$inferSelect;
export type AdminAccountSummary = {
	id: string;
	shopId: string;
	username: string;
	displayName: string;
	role: 'owner' | 'stylist';
	stylistId: string | null;
	stylistName: string | null;
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
};

export const ensureShopDefaults = async (
	platform: Readonly<App.Platform> | undefined,
	shopId = getCurrentShopId()
) => {
	const db = initDb(platform, shopId);
	const now = new Date();

	const [existingSettings] = await db
		.select()
		.from(shopSettings)
		.where(eq(shopSettings.shopId, shopId));

	if (!existingSettings) {
		await db
			.insert(shopSettings)
			.values({
				shopId,
				name: 'JO造型髮藝',
				address: '新北市泰山區福興二街72號',
				openTime: '11:00',
				closeTime: '21:00',
				enableLinePay: false,
				enableTransfer: false,
				updatedAt: now
			})
			.onConflictDoNothing();
	}

	const existingStylists = await db
		.select({ id: stylists.id })
		.from(stylists)
		.where(eq(stylists.shopId, shopId));

	if (existingStylists.length === 0) {
		await db
			.insert(stylists)
			.values({
				id: `${shopId}-stylist-default`,
				shopId,
				name: 'JO 設計師',
				isActive: true,
				sortOrder: 0,
				createdAt: now,
				updatedAt: now
			})
			.onConflictDoNothing();
	}

	const existingCatalog = await db
		.select({ id: catalogItems.id })
		.from(catalogItems)
		.where(eq(catalogItems.shopId, shopId));

	if (existingCatalog.length === 0) {
		const seedRows: (typeof catalogItems.$inferInsert)[] = [];
		let sortOrder = 0;
		for (const group of serviceGroups) {
			for (const item of group.items) {
				const idx = sortOrder++;
				seedRows.push({
					id: `${shopId}-svc-${idx}`,
					shopId,
					itemType: 'service',
					category: group.id,
					name: item.name,
					durationMinutes: item.duration,
					defaultPrice: 0,
					isActive: true,
					sortOrder: idx,
					createdAt: now,
					updatedAt: now
				});
			}
		}
		// D1 limits bound SQL parameters to 100 per query; insert in chunks of 4 rows (<= 40 params)
		for (let i = 0; i < seedRows.length; i += 4) {
			await db
				.insert(catalogItems)
				.values(seedRows.slice(i, i + 4))
				.onConflictDoNothing();
		}
	}
};

export const getShopSettings = async (
	platform: Readonly<App.Platform> | undefined,
	shopId = getCurrentShopId()
): Promise<ShopSettingsRecord> => {
	await ensureShopDefaults(platform, shopId);
	const db = initDb(platform, shopId);
	const [row] = await db.select().from(shopSettings).where(eq(shopSettings.shopId, shopId));
	return row;
};

export const updateShopSettings = async (
	platform: Readonly<App.Platform> | undefined,
	input: {
		name?: string;
		address?: string;
		openTime?: string;
		closeTime?: string;
		enableLinePay?: boolean;
		enableTransfer?: boolean;
	},
	shopId = getCurrentShopId()
): Promise<ShopSettingsRecord> => {
	await ensureShopDefaults(platform, shopId);
	const db = initDb(platform, shopId);
	const updateFields: Partial<typeof shopSettings.$inferInsert> = {
		updatedAt: new Date()
	};
	if (typeof input.name === 'string' && input.name.trim()) updateFields.name = input.name.trim();
	if (typeof input.address === 'string' && input.address.trim()) {
		updateFields.address = input.address.trim();
	}
	if (typeof input.openTime === 'string' && /^\d{2}:\d{2}$/.test(input.openTime)) {
		updateFields.openTime = input.openTime;
	}
	if (typeof input.closeTime === 'string' && /^\d{2}:\d{2}$/.test(input.closeTime)) {
		updateFields.closeTime = input.closeTime;
	}
	if (typeof input.enableLinePay === 'boolean') updateFields.enableLinePay = input.enableLinePay;
	if (typeof input.enableTransfer === 'boolean') updateFields.enableTransfer = input.enableTransfer;

	await db.update(shopSettings).set(updateFields).where(eq(shopSettings.shopId, shopId));
	return getShopSettings(platform, shopId);
};

export const listStylists = async (
	platform: Readonly<App.Platform> | undefined,
	shopId = getCurrentShopId()
): Promise<StylistRecord[]> => {
	await ensureShopDefaults(platform, shopId);
	const db = initDb(platform, shopId);
	return db
		.select()
		.from(stylists)
		.where(eq(stylists.shopId, shopId))
		.orderBy(asc(stylists.sortOrder), asc(stylists.createdAt));
};

export const createStylist = async (
	platform: Readonly<App.Platform> | undefined,
	name: string,
	shopId = getCurrentShopId()
) => {
	await ensureShopDefaults(platform, shopId);
	const db = initDb(platform, shopId);
	const existing = await listStylists(platform, shopId);
	const now = new Date();
	await db.insert(stylists).values({
		shopId,
		name: name.trim(),
		isActive: true,
		sortOrder: existing.length,
		createdAt: now,
		updatedAt: now
	});
	return listStylists(platform, shopId);
};

export const updateStylist = async (
	platform: Readonly<App.Platform> | undefined,
	id: string,
	input: { name?: string; isActive?: boolean; sortOrder?: number },
	shopId = getCurrentShopId()
) => {
	const db = initDb(platform, shopId);
	const patch: Partial<typeof stylists.$inferInsert> = { updatedAt: new Date() };
	if (typeof input.name === 'string' && input.name.trim()) patch.name = input.name.trim();
	if (typeof input.isActive === 'boolean') patch.isActive = input.isActive;
	if (typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)) {
		patch.sortOrder = input.sortOrder;
	}
	await db
		.update(stylists)
		.set(patch)
		.where(and(eq(stylists.id, id), eq(stylists.shopId, shopId)));
	return listStylists(platform, shopId);
};

export const listCatalogItems = async (
	platform: Readonly<App.Platform> | undefined,
	shopId = getCurrentShopId()
): Promise<CatalogItemRecord[]> => {
	await ensureShopDefaults(platform, shopId);
	const db = initDb(platform, shopId);
	return db
		.select()
		.from(catalogItems)
		.where(eq(catalogItems.shopId, shopId))
		.orderBy(asc(catalogItems.sortOrder), asc(catalogItems.createdAt));
};

export const createCatalogItem = async (
	platform: Readonly<App.Platform> | undefined,
	input: {
		name: string;
		itemType: 'service' | 'product';
		category: 'cut' | 'color' | 'care' | 'product';
		durationMinutes: number;
		defaultPrice: number;
	},
	shopId = getCurrentShopId()
) => {
	await ensureShopDefaults(platform, shopId);
	const db = initDb(platform, shopId);
	const existing = await listCatalogItems(platform, shopId);
	const now = new Date();
	await db.insert(catalogItems).values({
		shopId,
		itemType: input.itemType,
		category: input.category,
		name: input.name.trim(),
		durationMinutes: input.durationMinutes,
		defaultPrice: input.defaultPrice,
		isActive: true,
		sortOrder: existing.length,
		createdAt: now,
		updatedAt: now
	});
	return listCatalogItems(platform, shopId);
};

export const updateCatalogItem = async (
	platform: Readonly<App.Platform> | undefined,
	id: string,
	input: {
		name?: string;
		itemType?: 'service' | 'product';
		category?: 'cut' | 'color' | 'care' | 'product';
		durationMinutes?: number;
		defaultPrice?: number;
		isActive?: boolean;
		sortOrder?: number;
	},
	shopId = getCurrentShopId()
) => {
	const db = initDb(platform, shopId);
	const patch: Partial<typeof catalogItems.$inferInsert> = { updatedAt: new Date() };
	if (typeof input.name === 'string' && input.name.trim()) patch.name = input.name.trim();
	if (input.itemType) patch.itemType = input.itemType;
	if (input.category) patch.category = input.category;
	if (typeof input.durationMinutes === 'number' && Number.isFinite(input.durationMinutes)) {
		patch.durationMinutes = Math.max(0, Math.round(input.durationMinutes));
	}
	if (typeof input.defaultPrice === 'number' && Number.isFinite(input.defaultPrice)) {
		patch.defaultPrice = Math.max(0, Math.round(input.defaultPrice));
	}
	if (typeof input.isActive === 'boolean') patch.isActive = input.isActive;
	if (typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)) {
		patch.sortOrder = input.sortOrder;
	}

	await db
		.update(catalogItems)
		.set(patch)
		.where(and(eq(catalogItems.id, id), eq(catalogItems.shopId, shopId)));
	return listCatalogItems(platform, shopId);
};

export const deleteCatalogItem = async (
	platform: Readonly<App.Platform> | undefined,
	id: string,
	shopId = getCurrentShopId()
) => {
	const db = initDb(platform, shopId);
	await db
		.delete(catalogItems)
		.where(and(eq(catalogItems.id, id), eq(catalogItems.shopId, shopId)));
	return listCatalogItems(platform, shopId);
};

export const listAdminAccountSummaries = async (
	platform: Readonly<App.Platform> | undefined,
	shopId = getCurrentShopId()
): Promise<AdminAccountSummary[]> => {
	const db = initDb(platform, shopId);
	const [accounts, shopStylists] = await Promise.all([
		db
			.select({
				id: adminAccounts.id,
				shopId: adminAccounts.shopId,
				username: adminAccounts.username,
				displayName: adminAccounts.displayName,
				role: adminAccounts.role,
				stylistId: adminAccounts.stylistId,
				isActive: adminAccounts.isActive,
				createdAt: adminAccounts.createdAt,
				updatedAt: adminAccounts.updatedAt
			})
			.from(adminAccounts)
			.where(eq(adminAccounts.shopId, shopId))
			.orderBy(asc(adminAccounts.createdAt)),
		listStylists(platform, shopId)
	]);

	const stylistNameMap = new Map(shopStylists.map((s) => [s.id, s.name]));
	return accounts.map(
		(acc: {
			id: string;
			shopId: string;
			username: string;
			displayName: string;
			role: string;
			stylistId: string | null;
			isActive: boolean;
			createdAt: Date;
			updatedAt: Date;
		}) => {
			const normalizedRole = acc.role === 'owner' ? 'owner' : 'stylist';
			const cleanStylistId = normalizedRole === 'stylist' ? (acc.stylistId ?? null) : null;
			return {
				...acc,
				role: normalizedRole,
				stylistId: cleanStylistId,
				stylistName: cleanStylistId ? (stylistNameMap.get(cleanStylistId) ?? null) : null
			};
		}
	);
};

export const upsertAdminAccount = async (
	platform: Readonly<App.Platform> | undefined,
	input: {
		username: string;
		displayName: string;
		password?: string;
		role?: 'owner' | 'stylist' | 'staff';
		stylistId?: string | null;
		isActive?: boolean;
	},
	shopId = getCurrentShopId()
) => {
	const db = initDb(platform, shopId);
	const cleanUsername = input.username.trim().toLowerCase();
	const cleanName = input.displayName.trim();
	const now = new Date();
	const targetRole = input.role ? (input.role === 'owner' ? 'owner' : 'stylist') : undefined;

	let resolvedStylistId: string | null | undefined = undefined;
	if (targetRole === 'owner') {
		resolvedStylistId = null;
	} else if (input.stylistId !== undefined) {
		const trimmed = typeof input.stylistId === 'string' ? input.stylistId.trim() : '';
		if (!trimmed) {
			resolvedStylistId = null;
		} else {
			const [stylistRow] = await db
				.select({ id: stylists.id })
				.from(stylists)
				.where(and(eq(stylists.id, trimmed), eq(stylists.shopId, shopId)));
			if (!stylistRow) {
				throw new Error('選擇的設計師不存在');
			}
			resolvedStylistId = stylistRow.id;
		}
	}

	const [existing] = await db
		.select()
		.from(adminAccounts)
		.where(eq(adminAccounts.username, cleanUsername));

	if (existing) {
		const patch: Partial<typeof adminAccounts.$inferInsert> = {
			displayName: cleanName || existing.displayName,
			updatedAt: now
		};
		if (input.password) {
			patch.passwordHash = await hashPassword(input.password);
		}
		if (targetRole) patch.role = targetRole;
		if (resolvedStylistId !== undefined) patch.stylistId = resolvedStylistId;
		if (typeof input.isActive === 'boolean') patch.isActive = input.isActive;
		await db
			.update(adminAccounts)
			.set(patch)
			.where(and(eq(adminAccounts.id, existing.id), eq(adminAccounts.shopId, shopId)));
	} else {
		if (!input.password) {
			throw new Error('建立新帳號時必須設定密碼');
		}
		const passwordHash = await hashPassword(input.password);
		await db.insert(adminAccounts).values({
			shopId,
			username: cleanUsername,
			displayName: cleanName || cleanUsername,
			passwordHash,
			role: targetRole || 'owner',
			stylistId: targetRole === 'stylist' ? (resolvedStylistId ?? null) : null,
			isActive: input.isActive ?? true,
			createdAt: now,
			updatedAt: now
		});
	}

	return listAdminAccountSummaries(platform, shopId);
};

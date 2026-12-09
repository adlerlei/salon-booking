import { json } from '@sveltejs/kit';
import { requireAdmin, requireOwner } from '$lib/server/admin';
import { getDbErrorMessage } from '$lib/server/db';
import {
	createCatalogItem,
	deleteCatalogItem,
	listCatalogItems,
	updateCatalogItem
} from '$lib/server/shop';

const VALID_CATEGORIES = new Set(['cut', 'color', 'care', 'product']);
const VALID_TYPES = new Set(['service', 'product']);

export async function GET({ locals, platform }) {
	try {
		const auth = await requireAdmin(locals, platform);
		if ('error' in auth) return auth.error;

		const items = await listCatalogItems(platform, auth.actor.shopId);
		return json({ success: true, items });
	} catch (err) {
		return json({ success: false, message: getDbErrorMessage(err, '讀取價目失敗') }, { status: 500 });
	}
}

export async function POST({ request, locals, platform }) {
	try {
		const auth = await requireOwner(locals, platform);
		if ('error' in auth) return auth.error;

		const body = (await request.json()) as {
			name?: unknown;
			itemType?: unknown;
			category?: unknown;
			durationMinutes?: unknown;
			defaultPrice?: unknown;
		};

		const name = typeof body.name === 'string' ? body.name.trim() : '';
		if (!name) return json({ success: false, message: '請填寫項目名稱' }, { status: 400 });

		const category =
			typeof body.category === 'string' && VALID_CATEGORIES.has(body.category)
				? (body.category as 'cut' | 'color' | 'care' | 'product')
				: 'cut';
		const itemType =
			typeof body.itemType === 'string' && VALID_TYPES.has(body.itemType)
				? (body.itemType as 'service' | 'product')
				: category === 'product'
					? 'product'
					: 'service';
		const durationMinutes =
			typeof body.durationMinutes === 'number' && Number.isFinite(body.durationMinutes)
				? Math.max(0, Math.round(body.durationMinutes))
				: itemType === 'product'
					? 0
					: 30;
		const defaultPrice =
			typeof body.defaultPrice === 'number' && Number.isFinite(body.defaultPrice)
				? Math.max(0, Math.round(body.defaultPrice))
				: 0;

		const items = await createCatalogItem(
			platform,
			{ name, itemType, category, durationMinutes, defaultPrice },
			auth.actor.shopId
		);
		return json({ success: true, items });
	} catch (err) {
		return json({ success: false, message: getDbErrorMessage(err, '新增項目失敗') }, { status: 500 });
	}
}

export async function PATCH({ request, locals, platform }) {
	try {
		const auth = await requireOwner(locals, platform);
		if ('error' in auth) return auth.error;

		const body = (await request.json()) as {
			id?: unknown;
			name?: unknown;
			itemType?: unknown;
			category?: unknown;
			durationMinutes?: unknown;
			defaultPrice?: unknown;
			isActive?: unknown;
		};

		const id = typeof body.id === 'string' ? body.id.trim() : '';
		if (!id) return json({ success: false, message: '缺少項目 ID' }, { status: 400 });

		const items = await updateCatalogItem(
			platform,
			id,
			{
				name: typeof body.name === 'string' ? body.name : undefined,
				itemType:
					typeof body.itemType === 'string' && VALID_TYPES.has(body.itemType)
						? (body.itemType as 'service' | 'product')
						: undefined,
				category:
					typeof body.category === 'string' && VALID_CATEGORIES.has(body.category)
						? (body.category as 'cut' | 'color' | 'care' | 'product')
						: undefined,
				durationMinutes:
					typeof body.durationMinutes === 'number' ? body.durationMinutes : undefined,
				defaultPrice: typeof body.defaultPrice === 'number' ? body.defaultPrice : undefined,
				isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined
			},
			auth.actor.shopId
		);
		return json({ success: true, items });
	} catch (err) {
		return json({ success: false, message: getDbErrorMessage(err, '更新項目失敗') }, { status: 500 });
	}
}

export async function DELETE({ request, locals, platform }) {
	try {
		const auth = await requireOwner(locals, platform);
		if ('error' in auth) return auth.error;

		const body = (await request.json()) as { id?: unknown };
		const id = typeof body.id === 'string' ? body.id.trim() : '';
		if (!id) return json({ success: false, message: '缺少項目 ID' }, { status: 400 });

		const items = await deleteCatalogItem(platform, id, auth.actor.shopId);
		return json({ success: true, items });
	} catch (err) {
		return json({ success: false, message: getDbErrorMessage(err, '刪除項目失敗') }, { status: 500 });
	}
}

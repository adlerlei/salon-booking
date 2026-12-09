import { json } from '@sveltejs/kit';
import { requireAdmin, requireOwner } from '$lib/server/admin';
import { getDbErrorMessage } from '$lib/server/db';
import { createStylist, listStylists, updateStylist } from '$lib/server/shop';

export async function GET({ locals, platform }) {
	try {
		const auth = await requireAdmin(locals, platform);
		if ('error' in auth) return auth.error;

		const stylists = await listStylists(platform, auth.actor.shopId);
		return json({ success: true, stylists });
	} catch (err) {
		return json(
			{ success: false, message: getDbErrorMessage(err, '讀取設計師失敗') },
			{ status: 500 }
		);
	}
}

export async function POST({ request, locals, platform }) {
	try {
		const auth = await requireOwner(locals, platform);
		if ('error' in auth) return auth.error;

		const body = (await request.json()) as { name?: unknown };
		const name = typeof body.name === 'string' ? body.name.trim() : '';
		if (!name) return json({ success: false, message: '請填寫設計師名稱' }, { status: 400 });

		const stylists = await createStylist(platform, name, auth.actor.shopId);
		return json({ success: true, stylists });
	} catch (err) {
		return json(
			{ success: false, message: getDbErrorMessage(err, '新增設計師失敗') },
			{ status: 500 }
		);
	}
}

export async function PATCH({ request, locals, platform }) {
	try {
		const auth = await requireOwner(locals, platform);
		if ('error' in auth) return auth.error;

		const body = (await request.json()) as {
			id?: unknown;
			name?: unknown;
			isActive?: unknown;
		};
		const id = typeof body.id === 'string' ? body.id.trim() : '';
		if (!id) return json({ success: false, message: '缺少設計師 ID' }, { status: 400 });

		const stylists = await updateStylist(
			platform,
			id,
			{
				name: typeof body.name === 'string' ? body.name : undefined,
				isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined
			},
			auth.actor.shopId
		);
		return json({ success: true, stylists });
	} catch (err) {
		return json(
			{ success: false, message: getDbErrorMessage(err, '更新設計師失敗') },
			{ status: 500 }
		);
	}
}

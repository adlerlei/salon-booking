import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireAdmin } from '$lib/server/admin';
import {
	getCustomerDetail,
	listCustomers,
	updateCustomerProfile
} from '$lib/server/customers';

export const GET: RequestHandler = async ({ locals, platform, url }) => {
	const authResult = await requireAdmin(locals, platform);
	if ('error' in authResult) return authResult.error;

	const id = url.searchParams.get('id')?.trim();

	try {
		if (id) {
			const detail = await getCustomerDetail(platform, id, authResult.actor.shopId);
			if (!detail) {
				return json({ success: false, message: '找不到熟客資料' }, { status: 404 });
			}
			return json({ success: true, detail });
		}

		const customers = await listCustomers(platform, authResult.actor.shopId);
		return json({ success: true, customers });
	} catch (err) {
		const message = err instanceof Error ? err.message : '讀取熟客紀錄失敗';
		return json({ success: false, message }, { status: 500 });
	}
};

export const PATCH: RequestHandler = async ({ request, locals, platform }) => {
	const authResult = await requireAdmin(locals, platform);
	if ('error' in authResult) return authResult.error;

	let body: {
		id?: string;
		name?: string;
		phone?: string | null;
		preferences?: string | null;
	};

	try {
		body = await request.json();
	} catch {
		return json({ success: false, message: '請求格式錯誤' }, { status: 400 });
	}

	if (!body.id?.trim()) {
		return json({ success: false, message: '缺少熟客 ID' }, { status: 400 });
	}

	try {
		const result = await updateCustomerProfile(
			platform,
			body.id.trim(),
			{
				name: body.name,
				phone: body.phone,
				preferences: body.preferences
			},
			authResult.actor.shopId
		);
		return json({ success: true, detail: result.detail, customers: result.customers });
	} catch (err) {
		const message = err instanceof Error ? err.message : '更新熟客資料失敗';
		return json({ success: false, message }, { status: 400 });
	}
};

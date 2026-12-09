import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireAdmin, requireOwner } from '$lib/server/admin';
import { listCustomers } from '$lib/server/customers';
import {
	createTransaction,
	getPosDashboardReport,
	voidTransaction,
	type PaymentMethod,
	type TransactionItemInput
} from '$lib/server/pos';

export const GET: RequestHandler = async ({ locals, platform, url }) => {
	const authResult = await requireAdmin(locals, platform);
	if ('error' in authResult) return authResult.error;

	const date = url.searchParams.get('date') ?? undefined;
	const month = url.searchParams.get('month') ?? undefined;

	const stylistIdFilter =
		authResult.actor.role === 'stylist' ? (authResult.actor.stylistId ?? '') : undefined;

	try {
		const report = await getPosDashboardReport(platform, authResult.actor.shopId, {
			date,
			month,
			stylistIdFilter
		});
		return json({ success: true, report });
	} catch (err) {
		const message = err instanceof Error ? err.message : '讀取營業報表失敗';
		return json({ success: false, message }, { status: 500 });
	}
};

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	const authResult = await requireAdmin(locals, platform);
	if ('error' in authResult) return authResult.error;

	let body: {
		appointmentId?: string | null;
		customerId?: string | null;
		lineUserId?: string | null;
		customerName?: string;
		customerPhone?: string | null;
		stylistId?: string | null;
		paymentMethod?: PaymentMethod;
		adjustment?: number;
		note?: string | null;
		paidDate?: string;
		items?: TransactionItemInput[];
		reportDate?: string;
		reportMonth?: string;
	};

	try {
		body = await request.json();
	} catch {
		return json({ success: false, message: '請傳入正確的結帳資料格式' }, { status: 400 });
	}

	const stylistIdFilter =
		authResult.actor.role === 'stylist' ? (authResult.actor.stylistId ?? '') : undefined;
	const enforcedStylistId =
		authResult.actor.role === 'stylist' && authResult.actor.stylistId
			? authResult.actor.stylistId
			: body.stylistId;

	try {
		const transaction = await createTransaction(
			platform,
			{
				appointmentId: body.appointmentId,
				customerId: body.customerId,
				lineUserId: body.lineUserId,
				customerName: body.customerName,
				customerPhone: body.customerPhone,
				stylistId: enforcedStylistId,
				paymentMethod: body.paymentMethod ?? 'cash',
				adjustment: body.adjustment,
				note: body.note,
				paidDate: body.paidDate,
				items: body.items ?? []
			},
			authResult.actor.actorId,
			authResult.actor.shopId
		);

		const [report, customers] = await Promise.all([
			getPosDashboardReport(platform, authResult.actor.shopId, {
				date: body.reportDate,
				month: body.reportMonth,
				stylistIdFilter
			}),
			listCustomers(platform, authResult.actor.shopId)
		]);

		return json({ success: true, transaction, report, customers });
	} catch (err) {
		const message = err instanceof Error ? err.message : '結帳儲存失敗';
		return json({ success: false, message }, { status: 400 });
	}
};

export const PATCH: RequestHandler = async ({ request, locals, platform }) => {
	const authResult = await requireOwner(locals, platform);
	if ('error' in authResult) return authResult.error;

	let body: {
		action?: string;
		transactionId?: string;
		reason?: string;
		reportDate?: string;
		reportMonth?: string;
	};

	try {
		body = await request.json();
	} catch {
		return json({ success: false, message: '無效的請求格式' }, { status: 400 });
	}

	if (body.action !== 'void' || !body.transactionId?.trim()) {
		return json({ success: false, message: '請指定要作廢的結帳單' }, { status: 400 });
	}

	try {
		await voidTransaction(
			platform,
			body.transactionId.trim(),
			body.reason,
			authResult.actor.shopId
		);
		const [report, customers] = await Promise.all([
			getPosDashboardReport(platform, authResult.actor.shopId, {
				date: body.reportDate,
				month: body.reportMonth
			}),
			listCustomers(platform, authResult.actor.shopId)
		]);
		return json({ success: true, report, customers });
	} catch (err) {
		const message = err instanceof Error ? err.message : '作廢結帳單失敗';
		return json({ success: false, message }, { status: 400 });
	}
};

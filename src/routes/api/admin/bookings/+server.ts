import { json } from '@sveltejs/kit';
import { and, eq, like } from 'drizzle-orm';
import { buildAdminDashboardStats, listAdminBookings, requireAdmin } from '$lib/server/admin';
import { getDbErrorMessage, initDb, isD1QuotaExceededError } from '$lib/server/db';
import { appointments, closures } from '$lib/server/db/schema';

const OPEN_MINUTES = 11 * 60;
const LATEST_BOOKING_MINUTES = 20 * 60 + 30;
const CLOSE_MINUTES = 21 * 60;

const timeToMinutes = (timeStr: string) => {
	const [hours, minutes] = timeStr.split(':').map(Number);
	return hours * 60 + minutes;
};

export async function GET({ locals, platform }) {
	try {
		const auth = await requireAdmin(locals, platform);
		if ('error' in auth) return auth.error;

		const records = await listAdminBookings(platform);
		return json({
			success: true,
			records,
			stats: auth.actor.role === 'owner' ? buildAdminDashboardStats(records) : null
		});
	} catch (err) {
		console.error('Failed to fetch admin bookings:', err);
		return json(
			{
				success: false,
				message: getDbErrorMessage(err, '後台資料更新失敗'),
				records: []
			},
			{ status: isD1QuotaExceededError(err) ? 503 : 500 }
		);
	}
}

export async function POST({ request, locals, platform }) {
	try {
		const auth = await requireAdmin(locals, platform);
		if ('error' in auth) return auth.error;

		const body = (await request.json()) as {
			customerName?: unknown;
			phone?: unknown;
			appointmentDate?: unknown;
			partySize?: unknown;
			serviceItems?: unknown;
			stylistId?: unknown;
			note?: unknown;
		};

		const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
		const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
		const appointmentDate =
			typeof body.appointmentDate === 'string' ? body.appointmentDate.trim() : '';
		const partySize =
			typeof body.partySize === 'number' && Number.isFinite(body.partySize)
				? Math.max(1, Math.min(5, Math.round(body.partySize)))
				: 1;
		const stylistId =
			typeof body.stylistId === 'string' && body.stylistId.trim() ? body.stylistId.trim() : null;
		const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null;

		if (!customerName) {
			return json({ success: false, message: '請填寫顧客姓名／稱呼' }, { status: 400 });
		}
		if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(appointmentDate)) {
			return json({ success: false, message: '預約日期或時間格式錯誤' }, { status: 400 });
		}

		const rawItems = Array.isArray(body.serviceItems) ? body.serviceItems : [];
		const serviceItems = rawItems
			.map((item) => {
				if (!item || typeof item !== 'object') return null;
				const rec = item as { service?: unknown; duration?: unknown };
				const service = typeof rec.service === 'string' ? rec.service.trim() : '';
				const duration =
					typeof rec.duration === 'number' && Number.isFinite(rec.duration)
						? Math.max(10, Math.round(rec.duration))
						: 30;
				return service ? { service, duration } : null;
			})
			.filter((x): x is { service: string; duration: number } => x !== null);

		if (serviceItems.length === 0) {
			return json({ success: false, message: '請至少選擇一項服務' }, { status: 400 });
		}

		const durationMinutes = serviceItems.reduce((sum, item) => sum + item.duration, 0);
		const serviceType = serviceItems.map((item) => item.service).join('・');
		const servicesJson = JSON.stringify(serviceItems);

		const [selectedDate, selectedTime] = appointmentDate.split('T');
		const selectedStartMinutes = timeToMinutes(selectedTime);
		const selectedEndMinutes = selectedStartMinutes + durationMinutes;

		if (
			selectedStartMinutes < OPEN_MINUTES ||
			selectedStartMinutes > LATEST_BOOKING_MINUTES ||
			selectedEndMinutes > CLOSE_MINUTES
		) {
			return json(
				{ success: false, message: '請選擇營業時間（11:00–21:00）內可完成的時段' },
				{ status: 400 }
			);
		}

		const db = initDb(platform);

		const dateClosures = await db
			.select({ startTime: closures.startTime, endTime: closures.endTime })
			.from(closures)
			.where(eq(closures.date, selectedDate));

		const closureBlocked = dateClosures.some(
			(c: { startTime: string | null; endTime: string | null }) => {
				if (!c.startTime || !c.endTime) return true;
				const cStart = timeToMinutes(c.startTime);
				const cEnd = timeToMinutes(c.endTime);
				return selectedStartMinutes < cEnd && selectedEndMinutes > cStart;
			}
		);

		if (closureBlocked) {
			return json({ success: false, message: '此時段已設定公休' }, { status: 400 });
		}

		const sameDayBookings = await db
			.select({
				appointmentDate: appointments.appointmentDate,
				durationMinutes: appointments.durationMinutes
			})
			.from(appointments)
			.where(
				and(
					eq(appointments.status, 'confirmed'),
					like(appointments.appointmentDate, `${selectedDate}T%`)
				)
			);

		const hasOverlap = sameDayBookings.some(
			(app: { appointmentDate: string; durationMinutes: number }) => {
				const appTime = app.appointmentDate.split('T')[1];
				if (!appTime) return false;
				const appStart = timeToMinutes(appTime);
				const appEnd = appStart + app.durationMinutes;
				return selectedStartMinutes < appEnd && selectedEndMinutes > appStart;
			}
		);

		if (hasOverlap) {
			return json({ success: false, message: '此時段與現有預約重疊' }, { status: 409 });
		}

		await db.insert(appointments).values({
			customerName,
			phone: phone || null,
			serviceType,
			durationMinutes,
			appointmentDate,
			partySize,
			servicesJson,
			authProvider: 'guest',
			authSubject: `admin-manual:${crypto.randomUUID()}`,
			source: 'guest',
			status: 'confirmed',
			stylistId,
			note
		});

		const records = await listAdminBookings(platform);
		return json({
			success: true,
			records,
			stats: auth.actor.role === 'owner' ? buildAdminDashboardStats(records) : null
		});
	} catch (err) {
		console.error('Failed to create manual booking:', err);
		return json(
			{ success: false, message: getDbErrorMessage(err, '新增預約失敗') },
			{ status: isD1QuotaExceededError(err) ? 503 : 500 }
		);
	}
}

export async function PATCH({ request, locals, platform }) {
	try {
		const auth = await requireAdmin(locals, platform);
		if ('error' in auth) return auth.error;

		const body = (await request.json()) as {
			appointmentId?: unknown;
			action?: unknown;
		};

		const appointmentId = typeof body.appointmentId === 'string' ? body.appointmentId.trim() : '';
		if (!appointmentId || body.action !== 'cancel') {
			return json({ success: false, message: '無效的操作參數' }, { status: 400 });
		}

		const db = initDb(platform);
		await db
			.update(appointments)
			.set({ status: 'cancelled' })
			.where(eq(appointments.id, appointmentId));

		const records = await listAdminBookings(platform);
		return json({
			success: true,
			records,
			stats: auth.actor.role === 'owner' ? buildAdminDashboardStats(records) : null
		});
	} catch (err) {
		console.error('Failed to update admin booking:', err);
		return json(
			{ success: false, message: getDbErrorMessage(err, '更新預約失敗') },
			{ status: isD1QuotaExceededError(err) ? 503 : 500 }
		);
	}
}

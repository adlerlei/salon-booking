import { json } from '@sveltejs/kit';
import { and, eq, gte } from 'drizzle-orm';
import { initDb } from '$lib/server/db';
import { adminAccounts, admins, appointments } from '$lib/server/db/schema';
import { getCurrentShopId } from '$lib/server/tenant';
import { getTaipeiNowParts } from '$lib/server/time';

export const DEFAULT_SHOP_ID = 'default';

type AdminBookingRecord = typeof appointments.$inferSelect;
export type AdminRecord = typeof admins.$inferSelect;

export type AdminRole = 'owner' | 'stylist';

export type AdminActor = {
	actorId: string;
	lineUserId: string;
	adminName: string;
	authMethod: 'line' | 'password';
	role: AdminRole;
	stylistId: string | null;
	shopId: string;
	adminRecord: AdminRecord;
};

type ServiceStat = {
	serviceType: string;
	count: number;
};

type PeriodStats = {
	label: string;
	visitorCount: number;
	serviceStats: ServiceStat[];
};

export type AdminDashboardStats = {
	day: PeriodStats;
	week: PeriodStats;
	month: PeriodStats;
};

const parseAppointmentDate = (dateTime: string) => {
	const [datePart, timePart = '00:00'] = dateTime.split('T');
	const [year, month, day] = datePart.split('-').map(Number);
	const [hour, minute] = timePart.split(':').map(Number);
	return new Date(year, month - 1, day, hour, minute);
};

const startOfDay = (date: Date) =>
	new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);

const endOfDay = (date: Date) =>
	new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const startOfWeek = (date: Date) => {
	const current = startOfDay(date);
	const day = current.getDay();
	const diff = day === 0 ? -6 : 1 - day;
	current.setDate(current.getDate() + diff);
	return current;
};

const endOfWeek = (date: Date) => {
	const current = startOfWeek(date);
	current.setDate(current.getDate() + 6);
	current.setHours(23, 59, 59, 999);
	return current;
};

const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);

const endOfMonth = (date: Date) =>
	new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);

const toTaipeiWallDate = (now = new Date()) => {
	const parts = getTaipeiNowParts(now);
	return new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
};

const formatDateKey = (date: Date) =>
	`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const formatServiceStats = (records: AdminBookingRecord[]): ServiceStat[] => {
	const counts = new Map<string, number>();

	for (const record of records) {
		if (record.servicesJson) {
			try {
				const items = JSON.parse(record.servicesJson) as { service?: unknown }[];
				if (Array.isArray(items) && items.length > 0) {
					for (const item of items) {
						const name =
							typeof item?.service === 'string' && item.service.trim()
								? item.service
								: record.serviceType;
						counts.set(name, (counts.get(name) || 0) + 1);
					}
					continue;
				}
			} catch {
				// fallthrough to serviceType
			}
		}
		counts.set(record.serviceType, (counts.get(record.serviceType) || 0) + 1);
	}

	return [...counts.entries()]
		.map(([serviceType, count]) => ({ serviceType, count }))
		.sort(
			(left, right) => right.count - left.count || left.serviceType.localeCompare(right.serviceType)
		);
};

const buildPeriodStats = (
	label: string,
	records: AdminBookingRecord[],
	rangeStart: Date,
	rangeEnd: Date
): PeriodStats => {
	const filtered = records.filter((record) => {
		if (record.status === 'cancelled') return false;

		const appointmentDate = parseAppointmentDate(record.appointmentDate);
		return appointmentDate >= rangeStart && appointmentDate <= rangeEnd;
	});

	return {
		label,
		visitorCount: filtered.length,
		serviceStats: formatServiceStats(filtered)
	};
};

export const getEnvAdminCredentials = (env: Env | undefined) => {
	const username = (env?.ADMIN_USERNAME || process.env.ADMIN_USERNAME || '').trim();
	const password = env?.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '';
	if (!username || !password) return null;
	return { username, password };
};

export const getAdminRecord = async (
	platform: Readonly<App.Platform> | undefined,
	lineUserId: string | null
) => {
	if (!lineUserId) return null;

	const db = initDb(platform);
	const [adminRecord] = await db.select().from(admins).where(eq(admins.lineUserId, lineUserId));

	return adminRecord ?? null;
};

export const resolveAdminActor = async (
	locals: App.Locals,
	platform: Readonly<App.Platform> | undefined
): Promise<AdminActor | null> => {
	const currentShopId = locals.shopId || getCurrentShopId();

	if (locals.adminAuth?.provider === 'admin_password') {
		const auth = locals.adminAuth;
		if (auth.subject.startsWith('env:')) {
			if (currentShopId !== DEFAULT_SHOP_ID) {
				return null;
			}
			const envCreds = getEnvAdminCredentials(platform?.env);
			if (!envCreds || auth.subject !== `env:${envCreds.username}`) {
				return null;
			}
			const actorId = `admin:${envCreds.username}`;
			return {
				actorId,
				lineUserId: actorId,
				adminName: auth.name || envCreds.username,
				authMethod: 'password',
				role: 'owner',
				stylistId: null,
				shopId: currentShopId,
				adminRecord: {
					lineUserId: actorId,
					name: auth.name || envCreds.username,
					createdAt: new Date()
				}
			};
		}

		// Multi-tenant session isolation: Shop A's cookie cannot open Shop B
		if (auth.shopId && auth.shopId !== currentShopId) {
			return null;
		}

		const db = initDb(platform, currentShopId);
		const [account] = await db
			.select()
			.from(adminAccounts)
			.where(
				and(
					eq(adminAccounts.username, auth.subject),
					eq(adminAccounts.shopId, currentShopId),
					eq(adminAccounts.isActive, true)
				)
			);
		if (!account) return null;

		const actorId = `admin:${account.username}`;
		return {
			actorId,
			lineUserId: actorId,
			adminName: account.displayName,
			authMethod: 'password',
			role: account.role === 'owner' ? 'owner' : 'stylist',
			stylistId: account.role === 'owner' ? null : (account.stylistId ?? null),
			shopId: account.shopId || currentShopId,
			adminRecord: {
				lineUserId: actorId,
				name: account.displayName,
				createdAt: account.createdAt
			}
		};
	}

	if (locals.lineEnabled !== false && locals.auth?.provider === 'line') {
		const adminRecord = await getAdminRecord(platform, locals.auth.subject);
		if (!adminRecord) return null;
		return {
			actorId: locals.auth.subject,
			lineUserId: locals.auth.subject,
			adminName: adminRecord.name,
			authMethod: 'line',
			role: 'owner',
			stylistId: null,
			shopId: currentShopId,
			adminRecord
		};
	}

	return null;
};

export const requireAdmin = async (
	locals: App.Locals,
	platform: Readonly<App.Platform> | undefined
): Promise<
	| {
			lineUserId: string;
			adminRecord: AdminRecord;
			actor: AdminActor;
	  }
	| { error: Response }
> => {
	if (!locals.adminAuth && locals.auth?.provider !== 'line') {
		return { error: json({ success: false, message: '請先登入管理員帳號' }, { status: 401 }) };
	}

	const actor = await resolveAdminActor(locals, platform);
	if (!actor) {
		return { error: json({ success: false, message: '沒有管理員權限' }, { status: 403 }) };
	}

	return { lineUserId: actor.lineUserId, adminRecord: actor.adminRecord, actor };
};

export const requireOwner = async (
	locals: App.Locals,
	platform: Readonly<App.Platform> | undefined
) => {
	const auth = await requireAdmin(locals, platform);
	if ('error' in auth) return auth;
	if (auth.actor.role !== 'owner') {
		return { error: json({ success: false, message: '此功能僅限店家老闆操作' }, { status: 403 }) };
	}
	return auth;
};

export const listAdminRecords = async (platform: Readonly<App.Platform> | undefined) => {
	const db = initDb(platform);
	return db.select().from(admins) as Promise<AdminRecord[]>;
};

export const listAdminBookings = async (
	platform: Readonly<App.Platform> | undefined,
	now = new Date()
) => {
	const { purgeExpiredCancelledAppointments } = await import('$lib/server/bookings/purge');
	await purgeExpiredCancelledAppointments(platform).catch((error) => {
		console.error('Failed to purge expired cancelled appointments', error);
	});

	const db = initDb(platform);
	const taipeiNow = toTaipeiWallDate(now);
	const weekStart = startOfWeek(taipeiNow);
	const monthStart = startOfMonth(taipeiNow);
	const earliest = weekStart < monthStart ? weekStart : monthStart;

	return db
		.select()
		.from(appointments)
		.where(gte(appointments.appointmentDate, formatDateKey(earliest)));
};

export const buildAdminDashboardStats = (
	records: AdminBookingRecord[],
	now = new Date()
): AdminDashboardStats => {
	const taipeiNow = toTaipeiWallDate(now);
	return {
		day: buildPeriodStats('今日', records, startOfDay(taipeiNow), endOfDay(taipeiNow)),
		week: buildPeriodStats('本週', records, startOfWeek(taipeiNow), endOfWeek(taipeiNow)),
		month: buildPeriodStats('本月', records, startOfMonth(taipeiNow), endOfMonth(taipeiNow))
	};
};

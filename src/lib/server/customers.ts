import { and, desc, eq, inArray, isNotNull, isNull, ne, or } from 'drizzle-orm';
import { getCurrentShopId } from '$lib/server/tenant';
import { initDb } from '$lib/server/db';
import { appointments, customers, transactionItems, transactions } from '$lib/server/db/schema';
import type {
	TransactionItemRecord,
	TransactionRecord,
	TransactionWithItems
} from '$lib/server/pos';

export type CustomerRecord = typeof customers.$inferSelect;

export type CustomerDetail = CustomerRecord & {
	transactions: TransactionWithItems[];
};

export const normalizePhone = (phone?: string | null): string | null => {
	if (typeof phone !== 'string') return null;
	const cleaned = phone.replace(/[\s\-()]/g, '').trim();
	return cleaned.length > 0 ? cleaned : null;
};

const isGenericName = (name?: string | null): boolean => {
	const clean = typeof name === 'string' ? name.trim() : '';
	return !clean || clean === '現場客';
};

export const findOrCreateCustomerForCheckout = async (
	platform: Readonly<App.Platform> | undefined,
	shopId: string,
	input: {
		customerId?: string | null;
		lineUserId?: string | null;
		phone?: string | null;
		name?: string | null;
	}
): Promise<string | null> => {
	const cleanId =
		typeof input.customerId === 'string' && input.customerId.trim()
			? input.customerId.trim()
			: null;
	const cleanLineUserId =
		typeof input.lineUserId === 'string' && input.lineUserId.trim()
			? input.lineUserId.trim()
			: null;
	const cleanPhone = normalizePhone(input.phone);
	const cleanName =
		typeof input.name === 'string' && input.name.trim() ? input.name.trim() : '現場客';

	if (!cleanId && !cleanLineUserId && !cleanPhone && isGenericName(cleanName)) {
		return null;
	}

	const db = initDb(platform, shopId);
	let existing: CustomerRecord | undefined;

	if (cleanId) {
		[existing] = await db
			.select()
			.from(customers)
			.where(and(eq(customers.id, cleanId), eq(customers.shopId, shopId)))
			.limit(1);
	}

	if (!existing && cleanLineUserId) {
		[existing] = await db
			.select()
			.from(customers)
			.where(and(eq(customers.shopId, shopId), eq(customers.lineUserId, cleanLineUserId)))
			.limit(1);
	}

	if (!existing && cleanPhone) {
		[existing] = await db
			.select()
			.from(customers)
			.where(and(eq(customers.shopId, shopId), eq(customers.phone, cleanPhone)))
			.limit(1);
	}

	if (!existing && !isGenericName(cleanName)) {
		[existing] = await db
			.select()
			.from(customers)
			.where(and(eq(customers.shopId, shopId), eq(customers.name, cleanName)))
			.limit(1);
	}

	const now = new Date();
	if (existing) {
		const patch: Partial<typeof customers.$inferInsert> = { updatedAt: now };
		let changed = false;

		if (!existing.lineUserId && cleanLineUserId) {
			patch.lineUserId = cleanLineUserId;
			changed = true;
		}
		if (!existing.phone && cleanPhone) {
			patch.phone = cleanPhone;
			changed = true;
		}
		if (isGenericName(existing.name) && !isGenericName(cleanName)) {
			patch.name = cleanName;
			changed = true;
		}

		if (changed) {
			await db
				.update(customers)
				.set(patch)
				.where(and(eq(customers.id, existing.id), eq(customers.shopId, shopId)));
		}

		return existing.id;
	}

	const id = crypto.randomUUID();
	await db.insert(customers).values({
		id,
		shopId,
		lineUserId: cleanLineUserId,
		phone: cleanPhone,
		name: cleanName,
		preferences: null,
		visitCount: 0,
		totalSpent: 0,
		lastVisitDate: null,
		lastServiceSummary: null,
		lastNote: null,
		createdAt: now,
		updatedAt: now
	});

	return id;
};

export const recalculateCustomerMetrics = async (
	platform: Readonly<App.Platform> | undefined,
	shopId: string,
	customerId: string
) => {
	const db = initDb(platform, shopId);
	const completed: TransactionRecord[] = await db
		.select()
		.from(transactions)
		.where(
			and(
				eq(transactions.shopId, shopId),
				eq(transactions.customerId, customerId),
				eq(transactions.status, 'completed')
			)
		)
		.orderBy(desc(transactions.paidAt), desc(transactions.createdAt));

	const visitCount = completed.length;
	const totalSpent = completed.reduce((sum, tx) => sum + tx.totalAmount, 0);
	const latest = completed[0] ?? null;

	let lastVisitDate: string | null = null;
	let lastServiceSummary: string | null = null;
	let lastNote: string | null = null;

	if (latest) {
		lastVisitDate = latest.paidDate;
		const latestItems: TransactionItemRecord[] = await db
			.select()
			.from(transactionItems)
			.where(eq(transactionItems.transactionId, latest.id));

		if (latestItems.length > 0) {
			lastServiceSummary = latestItems
				.map((item) => (item.quantity > 1 ? `${item.itemName}×${item.quantity}` : item.itemName))
				.join('、');
		}

		const latestWithNote = completed.find((tx) => typeof tx.note === 'string' && tx.note.trim());
		lastNote = latestWithNote?.note?.trim() ?? null;
	}

	await db
		.update(customers)
		.set({
			visitCount,
			totalSpent,
			lastVisitDate,
			lastServiceSummary,
			lastNote,
			updatedAt: new Date()
		})
		.where(and(eq(customers.id, customerId), eq(customers.shopId, shopId)));
};

export const backfillUnlinkedTransactions = async (
	platform: Readonly<App.Platform> | undefined,
	shopId = getCurrentShopId()
) => {
	const db = initDb(platform, shopId);
	const unlinked: TransactionRecord[] = await db
		.select()
		.from(transactions)
		.where(
			and(
				eq(transactions.shopId, shopId),
				eq(transactions.status, 'completed'),
				isNull(transactions.customerId),
				or(ne(transactions.customerName, '現場客'), isNotNull(transactions.customerPhone))
			)
		)
		.limit(50);

	if (unlinked.length === 0) return;

	const appointmentIds = unlinked
		.map((tx) => tx.appointmentId)
		.filter((id): id is string => typeof id === 'string' && id.length > 0);

	const appointmentMap = new Map<string, { lineUserId: string | null; phone: string | null }>();
	for (let i = 0; i < appointmentIds.length; i += 50) {
		const chunk = appointmentIds.slice(i, i + 50);
		const rows: { id: string; lineUserId: string | null; phone: string | null }[] = await db
			.select({
				id: appointments.id,
				lineUserId: appointments.lineUserId,
				phone: appointments.phone
			})
			.from(appointments)
			.where(inArray(appointments.id, chunk));
		for (const row of rows) {
			appointmentMap.set(row.id, { lineUserId: row.lineUserId, phone: row.phone });
		}
	}

	const touchedCustomerIds = new Set<string>();
	for (const tx of unlinked) {
		const linkedAppt = tx.appointmentId ? appointmentMap.get(tx.appointmentId) : undefined;
		const resolvedPhone = tx.customerPhone || linkedAppt?.phone || null;
		const customerId = await findOrCreateCustomerForCheckout(platform, shopId, {
			lineUserId: linkedAppt?.lineUserId ?? null,
			phone: resolvedPhone,
			name: tx.customerName
		});
		if (!customerId) continue;

		await db
			.update(transactions)
			.set({
				customerId,
				customerPhone: tx.customerPhone || normalizePhone(resolvedPhone)
			})
			.where(and(eq(transactions.id, tx.id), eq(transactions.shopId, shopId)));
		touchedCustomerIds.add(customerId);
	}

	for (const customerId of touchedCustomerIds) {
		await recalculateCustomerMetrics(platform, shopId, customerId);
	}
};

export const listCustomers = async (
	platform: Readonly<App.Platform> | undefined,
	shopId = getCurrentShopId()
): Promise<CustomerRecord[]> => {
	await backfillUnlinkedTransactions(platform, shopId);
	const db = initDb(platform, shopId);
	return db
		.select()
		.from(customers)
		.where(eq(customers.shopId, shopId))
		.orderBy(
			desc(customers.lastVisitDate),
			desc(customers.totalSpent),
			desc(customers.updatedAt)
		);
};

export const getCustomerDetail = async (
	platform: Readonly<App.Platform> | undefined,
	customerId: string,
	shopId = getCurrentShopId()
): Promise<CustomerDetail | null> => {
	const db = initDb(platform, shopId);
	const [customer] = await db
		.select()
		.from(customers)
		.where(and(eq(customers.id, customerId), eq(customers.shopId, shopId)))
		.limit(1);

	if (!customer) return null;

	const txRows: TransactionRecord[] = await db
		.select()
		.from(transactions)
		.where(and(eq(transactions.shopId, shopId), eq(transactions.customerId, customerId)))
		.orderBy(desc(transactions.paidAt), desc(transactions.createdAt));

	const itemRows: TransactionItemRecord[] = [];
	const txIds = txRows.map((tx) => tx.id);
	for (let i = 0; i < txIds.length; i += 50) {
		const chunk = txIds.slice(i, i + 50);
		const rows = await db
			.select()
			.from(transactionItems)
			.where(inArray(transactionItems.transactionId, chunk));
		itemRows.push(...rows);
	}

	const itemsByTx = new Map<string, TransactionItemRecord[]>();
	for (const item of itemRows) {
		const list = itemsByTx.get(item.transactionId);
		if (list) {
			list.push(item);
		} else {
			itemsByTx.set(item.transactionId, [item]);
		}
	}

	return {
		...customer,
		transactions: txRows.map((tx) => ({
			...tx,
			items: itemsByTx.get(tx.id) ?? []
		}))
	};
};

export const updateCustomerProfile = async (
	platform: Readonly<App.Platform> | undefined,
	customerId: string,
	input: {
		name?: string;
		phone?: string | null;
		preferences?: string | null;
	},
	shopId = getCurrentShopId()
) => {
	const db = initDb(platform, shopId);
	const [existing] = await db
		.select()
		.from(customers)
		.where(and(eq(customers.id, customerId), eq(customers.shopId, shopId)))
		.limit(1);

	if (!existing) {
		throw new Error('找不到這位熟客資料');
	}

	const patch: Partial<typeof customers.$inferInsert> = {
		updatedAt: new Date()
	};

	if (typeof input.name === 'string') {
		const cleanName = input.name.trim();
		if (!cleanName) {
			throw new Error('熟客姓名／稱呼不可為空');
		}
		patch.name = cleanName;
	}
	if (input.phone !== undefined) {
		patch.phone = normalizePhone(input.phone);
	}
	if (input.preferences !== undefined) {
		patch.preferences =
			typeof input.preferences === 'string' && input.preferences.trim()
				? input.preferences.trim()
				: null;
	}

	await db
		.update(customers)
		.set(patch)
		.where(and(eq(customers.id, customerId), eq(customers.shopId, shopId)));

	const [detail, customerList] = await Promise.all([
		getCustomerDetail(platform, customerId, shopId),
		listCustomers(platform, shopId)
	]);

	return { detail, customers: customerList };
};

import { and, desc, eq, gte, inArray, isNotNull, lte, or } from 'drizzle-orm';
import { getCurrentShopId } from '$lib/server/tenant';
import {
	findOrCreateCustomerForCheckout,
	normalizePhone,
	recalculateCustomerMetrics
} from '$lib/server/customers';
import { initDb } from '$lib/server/db';
import { appointments, stylists, transactionItems, transactions } from '$lib/server/db/schema';
import { getTaipeiNowParts, toTaipeiDateString } from '$lib/server/time';

export type PaymentMethod = 'cash' | 'line_pay' | 'transfer';
export type CatalogCategory = 'cut' | 'color' | 'care' | 'product';
export type CatalogItemType = 'service' | 'product';

export type TransactionItemInput = {
	catalogItemId?: string | null;
	itemType: CatalogItemType;
	category: CatalogCategory;
	itemName: string;
	quantity: number;
	unitPrice: number;
};

export type TransactionRecord = typeof transactions.$inferSelect;
export type TransactionItemRecord = typeof transactionItems.$inferSelect;

export type TransactionWithItems = TransactionRecord & {
	items: TransactionItemRecord[];
};

export type PaymentBreakdown = Record<PaymentMethod, number>;

export type CategoryRevenueStat = {
	category: CatalogCategory;
	label: string;
	revenue: number;
	count: number;
	sharePercent: number;
};

export type ServiceRevenueStat = {
	itemName: string;
	category: CatalogCategory;
	itemType: CatalogItemType;
	revenue: number;
	count: number;
	orderCount: number;
};

export type StylistRevenueStat = {
	stylistId: string | null;
	stylistName: string;
	revenue: number;
	orderCount: number;
	avgTicket: number;
	topServices: { itemName: string; count: number; revenue: number }[];
};

export type PosDashboardReport = {
	scope: 'shop' | 'stylist';
	scopedStylistId: string | null;
	day: {
		date: string;
		revenue: number;
		orderCount: number;
		avgTicket: number;
		byPayment: PaymentBreakdown;
		transactions: TransactionWithItems[];
	};
	month: {
		month: string;
		prevMonth: string;
		revenue: number;
		orderCount: number;
		avgTicket: number;
		prevMonthSamePeriodRevenue: number;
		prevMonthTotalRevenue: number;
		growthPercent: number | null;
		byPayment: PaymentBreakdown;
		byCategory: CategoryRevenueStat[];
		byService: ServiceRevenueStat[];
		byStylist: StylistRevenueStat[];
		recentTransactions: TransactionWithItems[];
	};
	checkedOutAppointmentIds: string[];
};

const CATEGORY_LABELS: Record<CatalogCategory, string> = {
	cut: '剪髮',
	color: '染燙',
	care: '護髮・頭皮',
	product: '店販商品'
};

const VALID_PAYMENT_METHODS = new Set<string>(['cash', 'line_pay', 'transfer']);
const VALID_CATEGORIES = new Set<string>(['cut', 'color', 'care', 'product']);
const VALID_ITEM_TYPES = new Set<string>(['service', 'product']);

const emptyPaymentBreakdown = (): PaymentBreakdown => ({
	cash: 0,
	line_pay: 0,
	transfer: 0
});

const getDaysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();

const getMonthBounds = (ym: string) => {
	const [yearStr, monthStr] = ym.split('-');
	const year = Number(yearStr);
	const month = Number(monthStr);
	const lastDay = getDaysInMonth(year, month);
	return {
		year,
		month,
		start: `${ym}-01`,
		end: `${ym}-${String(lastDay).padStart(2, '0')}`,
		lastDay
	};
};

const getPrevMonth = (ym: string) => {
	const [yearStr, monthStr] = ym.split('-');
	const year = Number(yearStr);
	const month = Number(monthStr);
	if (month === 1) return `${year - 1}-12`;
	return `${year}-${String(month - 1).padStart(2, '0')}`;
};

const attachItemsToTransactions = async (
	platform: Readonly<App.Platform> | undefined,
	txRows: TransactionRecord[],
	shopId = getCurrentShopId()
): Promise<TransactionWithItems[]> => {
	if (txRows.length === 0) return [];
	const db = initDb(platform, shopId);
	const txIds = txRows.map((tx) => tx.id);
	const itemRows: TransactionItemRecord[] = [];

	// Keep well under Cloudflare D1's 100 SQL bound parameter limit
	for (let i = 0; i < txIds.length; i += 50) {
		const chunk = txIds.slice(i, i + 50);
		const rows = await db
			.select()
			.from(transactionItems)
			.where(inArray(transactionItems.transactionId, chunk));
		itemRows.push(...rows);
	}

	const itemsByTxId = new Map<string, TransactionItemRecord[]>();
	for (const item of itemRows) {
		const list = itemsByTxId.get(item.transactionId);
		if (list) {
			list.push(item);
		} else {
			itemsByTxId.set(item.transactionId, [item]);
		}
	}

	return txRows.map((tx) => ({
		...tx,
		items: itemsByTxId.get(tx.id) ?? []
	}));
};

export const createTransaction = async (
	platform: Readonly<App.Platform> | undefined,
	input: {
		appointmentId?: string | null;
		customerId?: string | null;
		lineUserId?: string | null;
		customerName?: string;
		customerPhone?: string | null;
		stylistId?: string | null;
		paymentMethod: PaymentMethod;
		adjustment?: number;
		note?: string | null;
		paidDate?: string;
		items: TransactionItemInput[];
	},
	actorId: string,
	shopId = getCurrentShopId()
): Promise<TransactionWithItems> => {
	if (!VALID_PAYMENT_METHODS.has(input.paymentMethod)) {
		throw new Error('不支援的收款方式');
	}
	if (!Array.isArray(input.items) || input.items.length === 0) {
		throw new Error('請至少加入一項服務或商品再結帳');
	}

	const db = initDb(platform, shopId);
	const cleanAppointmentId =
		typeof input.appointmentId === 'string' && input.appointmentId.trim()
			? input.appointmentId.trim()
			: null;

	if (cleanAppointmentId) {
		const [existingCompleted] = await db
			.select({ id: transactions.id })
			.from(transactions)
			.where(
				and(
					eq(transactions.shopId, shopId),
					eq(transactions.appointmentId, cleanAppointmentId),
					eq(transactions.status, 'completed')
				)
			)
			.limit(1);

		if (existingCompleted) {
			throw new Error('這筆預約已經結帳過，如需重結請先至營業統計作廢原紀錄');
		}
	}

	const normalizedItems: {
		catalogItemId: string | null;
		itemType: CatalogItemType;
		category: CatalogCategory;
		itemName: string;
		quantity: number;
		unitPrice: number;
		lineTotal: number;
	}[] = [];

	for (const raw of input.items) {
		const itemName = typeof raw.itemName === 'string' ? raw.itemName.trim() : '';
		if (!itemName) {
			throw new Error('項目名稱不可為空');
		}
		const quantity = Math.max(1, Math.round(Number(raw.quantity) || 1));
		const unitPrice = Math.max(0, Math.round(Number(raw.unitPrice) || 0));
		const category: CatalogCategory = VALID_CATEGORIES.has(raw.category)
			? raw.category
			: 'cut';
		const itemType: CatalogItemType = VALID_ITEM_TYPES.has(raw.itemType)
			? raw.itemType
			: category === 'product'
				? 'product'
				: 'service';

		normalizedItems.push({
			catalogItemId:
				typeof raw.catalogItemId === 'string' && raw.catalogItemId.trim()
					? raw.catalogItemId.trim()
					: null,
			itemType,
			category,
			itemName,
			quantity,
			unitPrice,
			lineTotal: quantity * unitPrice
		});
	}

	const cleanStylistId =
		typeof input.stylistId === 'string' && input.stylistId.trim() ? input.stylistId.trim() : null;
	let stylistName = '未指定';
	if (cleanStylistId) {
		const [stylistRow] = await db
			.select({ name: stylists.name })
			.from(stylists)
			.where(and(eq(stylists.id, cleanStylistId), eq(stylists.shopId, shopId)))
			.limit(1);
		if (stylistRow?.name) {
			stylistName = stylistRow.name;
		}
	}

	const subtotal = normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0);
	const rawAdjustment = Number(input.adjustment ?? 0);
	const adjustment = Number.isFinite(rawAdjustment) ? Math.round(rawAdjustment) : 0;
	const totalAmount = Math.max(0, subtotal + adjustment);

	const nowParts = getTaipeiNowParts();
	const paidDate =
		typeof input.paidDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.paidDate)
			? input.paidDate
			: nowParts.dateString;
	const paidAt =
		paidDate === nowParts.dateString ? nowParts.dateTimeString : `${paidDate}T12:00`;

	const now = new Date();
	const txId = crypto.randomUUID();
	const cleanCustomerName =
		typeof input.customerName === 'string' && input.customerName.trim()
			? input.customerName.trim()
			: '現場客';

	let appointmentLineUserId: string | null = null;
	let appointmentPhone: string | null = null;
	if (cleanAppointmentId) {
		const [apptRow] = await db
			.select({ lineUserId: appointments.lineUserId, phone: appointments.phone })
			.from(appointments)
			.where(eq(appointments.id, cleanAppointmentId))
			.limit(1);
		appointmentLineUserId = apptRow?.lineUserId ?? null;
		appointmentPhone = apptRow?.phone ?? null;
	}

	const cleanPhone = normalizePhone(input.customerPhone) || normalizePhone(appointmentPhone);
	const resolvedLineUserId =
		(typeof input.lineUserId === 'string' && input.lineUserId.trim()
			? input.lineUserId.trim()
			: null) || appointmentLineUserId;
	const cleanNote =
		typeof input.note === 'string' && input.note.trim() ? input.note.trim() : null;

	const linkedCustomerId = await findOrCreateCustomerForCheckout(platform, shopId, {
		customerId: input.customerId,
		lineUserId: resolvedLineUserId,
		phone: cleanPhone,
		name: cleanCustomerName
	});

	await db.insert(transactions).values({
		id: txId,
		shopId,
		appointmentId: cleanAppointmentId,
		customerId: linkedCustomerId,
		customerName: cleanCustomerName,
		customerPhone: cleanPhone,
		stylistId: cleanStylistId,
		stylistName,
		paymentMethod: input.paymentMethod,
		subtotal,
		adjustment,
		totalAmount,
		note: cleanNote,
		status: 'completed',
		voidReason: null,
		paidDate,
		paidAt,
		createdBy: actorId,
		createdAt: now,
		voidedAt: null
	});

	const itemInsertRows: (typeof transactionItems.$inferInsert)[] = normalizedItems.map((item) => ({
		id: crypto.randomUUID(),
		transactionId: txId,
		shopId,
		catalogItemId: item.catalogItemId,
		itemType: item.itemType,
		category: item.category,
		itemName: item.itemName,
		quantity: item.quantity,
		unitPrice: item.unitPrice,
		lineTotal: item.lineTotal
	}));

	// D1 limit: 100 SQL bound params per query (10 cols * 6 rows = 60 params)
	for (let i = 0; i < itemInsertRows.length; i += 6) {
		await db.insert(transactionItems).values(itemInsertRows.slice(i, i + 6));
	}

	if (linkedCustomerId) {
		await recalculateCustomerMetrics(platform, shopId, linkedCustomerId);
	}

	const [createdTx] = await db
		.select()
		.from(transactions)
		.where(and(eq(transactions.id, txId), eq(transactions.shopId, shopId)))
		.limit(1);

	const [withItems] = await attachItemsToTransactions(platform, createdTx ? [createdTx] : []);
	return withItems;
};

export const voidTransaction = async (
	platform: Readonly<App.Platform> | undefined,
	transactionId: string,
	voidReason?: string,
	shopId = getCurrentShopId()
) => {
	const db = initDb(platform, shopId);
	const [existing] = await db
		.select()
		.from(transactions)
		.where(and(eq(transactions.id, transactionId), eq(transactions.shopId, shopId)))
		.limit(1);

	if (!existing) {
		throw new Error('找不到這筆結帳紀錄');
	}
	if (existing.status === 'voided') {
		return existing;
	}

	const cleanReason =
		typeof voidReason === 'string' && voidReason.trim() ? voidReason.trim() : '櫃檯作廢重開';

	await db
		.update(transactions)
		.set({
			status: 'voided',
			voidReason: cleanReason,
			voidedAt: new Date()
		})
		.where(and(eq(transactions.id, transactionId), eq(transactions.shopId, shopId)));

	if (existing.customerId) {
		await recalculateCustomerMetrics(platform, shopId, existing.customerId);
	}

	return existing;
};

export const getPosDashboardReport = async (
	platform: Readonly<App.Platform> | undefined,
	shopId = getCurrentShopId(),
	options?: { date?: string; month?: string; stylistIdFilter?: string | null }
): Promise<PosDashboardReport> => {
	const db = initDb(platform, shopId);
	const todayParts = getTaipeiNowParts();
	const todayStr = todayParts.dateString;
	const currentMonthStr = todayStr.slice(0, 7);

	const targetDate =
		options?.date && /^\d{4}-\d{2}-\d{2}$/.test(options.date) ? options.date : todayStr;
	const targetMonth =
		options?.month && /^\d{4}-\d{2}$/.test(options.month)
			? options.month
			: targetDate.slice(0, 7);

	const prevMonth = getPrevMonth(targetMonth);
	const targetBounds = getMonthBounds(targetMonth);
	const prevBounds = getMonthBounds(prevMonth);

	const cutoffDay =
		targetMonth === currentMonthStr
			? Math.min(todayParts.day, prevBounds.lastDay)
			: prevBounds.lastDay;
	const prevCutoffDate = `${prevMonth}-${String(cutoffDay).padStart(2, '0')}`;

	const isStylistScoped = options?.stylistIdFilter !== undefined;
	const scopedStylistId =
		typeof options?.stylistIdFilter === 'string' && options.stylistIdFilter.trim()
			? options.stylistIdFilter.trim()
			: null;

	const txConditions = [
		eq(transactions.shopId, shopId),
		or(
			and(
				gte(transactions.paidDate, prevBounds.start),
				lte(transactions.paidDate, targetBounds.end)
			),
			eq(transactions.paidDate, targetDate)
		)
	];
	if (scopedStylistId) {
		txConditions.push(eq(transactions.stylistId, scopedStylistId));
	}

	const [rawTransactions, completedAppointmentRows] = await Promise.all([
		isStylistScoped && !scopedStylistId
			? Promise.resolve([] as TransactionRecord[])
			: db
					.select()
					.from(transactions)
					.where(and(...txConditions))
					.orderBy(desc(transactions.paidAt), desc(transactions.createdAt)),
		db
			.select({ appointmentId: transactions.appointmentId })
			.from(transactions)
			.where(
				and(
					eq(transactions.shopId, shopId),
					eq(transactions.status, 'completed'),
					isNotNull(transactions.appointmentId)
				)
			)
	]);

	const allTransactions = await attachItemsToTransactions(platform, rawTransactions, shopId);

	const dayTransactions = allTransactions.filter((tx) => tx.paidDate === targetDate);
	const dayCompleted = dayTransactions.filter((tx) => tx.status === 'completed');
	const dayByPayment = emptyPaymentBreakdown();
	let dayRevenue = 0;
	for (const tx of dayCompleted) {
		dayRevenue += tx.totalAmount;
		dayByPayment[tx.paymentMethod] += tx.totalAmount;
	}

	const monthTransactions = allTransactions.filter(
		(tx) => tx.paidDate >= targetBounds.start && tx.paidDate <= targetBounds.end
	);
	const monthCompleted = monthTransactions.filter((tx) => tx.status === 'completed');
	const monthByPayment = emptyPaymentBreakdown();
	let monthRevenue = 0;

	const categoryMap = new Map<CatalogCategory, { revenue: number; count: number }>();
	for (const key of ['cut', 'color', 'care', 'product'] as CatalogCategory[]) {
		categoryMap.set(key, { revenue: 0, count: 0 });
	}

	const serviceMap = new Map<
		string,
		{
			itemName: string;
			category: CatalogCategory;
			itemType: CatalogItemType;
			revenue: number;
			count: number;
			orderIds: Set<string>;
		}
	>();

	const stylistMap = new Map<
		string,
		{
			stylistId: string | null;
			stylistName: string;
			revenue: number;
			orderCount: number;
			services: Map<string, { itemName: string; count: number; revenue: number }>;
		}
	>();

	let totalCatalogItemRevenue = 0;

	for (const tx of monthCompleted) {
		monthRevenue += tx.totalAmount;
		monthByPayment[tx.paymentMethod] += tx.totalAmount;

		const stylistKey = tx.stylistId || '__unassigned__';
		let stylistEntry = stylistMap.get(stylistKey);
		if (!stylistEntry) {
			stylistEntry = {
				stylistId: tx.stylistId ?? null,
				stylistName: tx.stylistName || '未指定',
				revenue: 0,
				orderCount: 0,
				services: new Map()
			};
			stylistMap.set(stylistKey, stylistEntry);
		}
		stylistEntry.revenue += tx.totalAmount;
		stylistEntry.orderCount += 1;

		for (const item of tx.items) {
			totalCatalogItemRevenue += item.lineTotal;

			const catBucket = categoryMap.get(item.category);
			if (catBucket) {
				catBucket.revenue += item.lineTotal;
				catBucket.count += item.quantity;
			}

			const svcKey = `${item.category}::${item.itemName}`;
			let svcBucket = serviceMap.get(svcKey);
			if (!svcBucket) {
				svcBucket = {
					itemName: item.itemName,
					category: item.category,
					itemType: item.itemType,
					revenue: 0,
					count: 0,
					orderIds: new Set()
				};
				serviceMap.set(svcKey, svcBucket);
			}
			svcBucket.revenue += item.lineTotal;
			svcBucket.count += item.quantity;
			svcBucket.orderIds.add(tx.id);

			const stylistSvc = stylistEntry.services.get(item.itemName);
			if (stylistSvc) {
				stylistSvc.count += item.quantity;
				stylistSvc.revenue += item.lineTotal;
			} else {
				stylistEntry.services.set(item.itemName, {
					itemName: item.itemName,
					count: item.quantity,
					revenue: item.lineTotal
				});
			}
		}
	}

	const prevMonthCompleted = allTransactions.filter(
		(tx) =>
			tx.status === 'completed' &&
			tx.paidDate >= prevBounds.start &&
			tx.paidDate <= prevBounds.end
	);
	let prevMonthTotalRevenue = 0;
	let prevMonthSamePeriodRevenue = 0;
	for (const tx of prevMonthCompleted) {
		prevMonthTotalRevenue += tx.totalAmount;
		if (tx.paidDate <= prevCutoffDate) {
			prevMonthSamePeriodRevenue += tx.totalAmount;
		}
	}

	const growthPercent =
		prevMonthSamePeriodRevenue > 0
			? Math.round(((monthRevenue - prevMonthSamePeriodRevenue) / prevMonthSamePeriodRevenue) * 1000) /
				10
			: null;

	const shareDenominator = totalCatalogItemRevenue > 0 ? totalCatalogItemRevenue : 1;
	const byCategory: CategoryRevenueStat[] = (['cut', 'color', 'care', 'product'] as CatalogCategory[])
		.map((cat) => {
			const data = categoryMap.get(cat) ?? { revenue: 0, count: 0 };
			return {
				category: cat,
				label: CATEGORY_LABELS[cat],
				revenue: data.revenue,
				count: data.count,
				sharePercent:
					totalCatalogItemRevenue > 0 ? Math.round((data.revenue / shareDenominator) * 100) : 0
			};
		})
		.sort((a, b) => b.revenue - a.revenue || b.count - a.count);

	const byService: ServiceRevenueStat[] = [...serviceMap.values()]
		.map((entry) => ({
			itemName: entry.itemName,
			category: entry.category,
			itemType: entry.itemType,
			revenue: entry.revenue,
			count: entry.count,
			orderCount: entry.orderIds.size
		}))
		.sort((a, b) => b.revenue - a.revenue || b.count - a.count);

	const byStylist: StylistRevenueStat[] = [...stylistMap.values()]
		.map((entry) => ({
			stylistId: entry.stylistId,
			stylistName: entry.stylistName,
			revenue: entry.revenue,
			orderCount: entry.orderCount,
			avgTicket: entry.orderCount > 0 ? Math.round(entry.revenue / entry.orderCount) : 0,
			topServices: [...entry.services.values()]
				.sort((a, b) => b.revenue - a.revenue || b.count - a.count)
				.slice(0, 3)
		}))
		.sort((a, b) => b.revenue - a.revenue || b.orderCount - a.orderCount);

	const checkedOutAppointmentIds = (completedAppointmentRows as { appointmentId: string | null }[])
		.map((row) => row.appointmentId)
		.filter((id): id is string => typeof id === 'string' && id.length > 0);

	return {
		scope: isStylistScoped ? 'stylist' : 'shop',
		scopedStylistId: isStylistScoped ? scopedStylistId : null,
		day: {
			date: targetDate,
			revenue: dayRevenue,
			orderCount: dayCompleted.length,
			avgTicket: dayCompleted.length > 0 ? Math.round(dayRevenue / dayCompleted.length) : 0,
			byPayment: dayByPayment,
			transactions: dayTransactions
		},
		month: {
			month: targetMonth,
			prevMonth,
			revenue: monthRevenue,
			orderCount: monthCompleted.length,
			avgTicket: monthCompleted.length > 0 ? Math.round(monthRevenue / monthCompleted.length) : 0,
			prevMonthSamePeriodRevenue,
			prevMonthTotalRevenue,
			growthPercent,
			byPayment: monthByPayment,
			byCategory,
			byService,
			byStylist,
			recentTransactions: monthTransactions.slice(0, 30)
		},
		checkedOutAppointmentIds
	};
};

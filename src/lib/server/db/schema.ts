import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const appointments = sqliteTable('appointments', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	lineUserId: text('line_user_id'), // LINE 預約填入；Google／訪客可為 null
	customerName: text('customer_name').notNull(),
	serviceType: text('service_type').notNull(), // 例如：剪髮、染髮
	durationMinutes: integer('duration_minutes').notNull(), // The length of the service in minutes (e.g. 30, 60, 180)
	appointmentDate: text('appointment_date').notNull(), // 格式：YYYY-MM-DD HH:MM
	status: text('status', { enum: ['confirmed', 'cancelled'] })
		.notNull()
		.default('confirmed'),
	partySize: integer('party_size').notNull().default(1),
	servicesJson: text('services_json'), // JSON array: [{service, duration}, ...] for multi-person bookings
	authProvider: text('auth_provider', { enum: ['line', 'guest'] })
		.notNull()
		.default('line'),
	authSubject: text('auth_subject').notNull().default(''),
	phone: text('phone'),
	email: text('email'),
	source: text('source', { enum: ['line', 'guest'] })
		.notNull()
		.default('line'),
	/** 訪客專屬管理／取消連結用；LINE 預約可為空 */
	manageToken: text('manage_token').unique(),
	stylistId: text('stylist_id'),
	note: text('note'),
	createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
});

export const admins = sqliteTable('admins', {
	lineUserId: text('line_user_id').primaryKey(), // LINE User ID 為主鍵
	name: text('name').notNull(), // 管理員名稱或備註
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const closures = sqliteTable('closures', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	date: text('date').notNull(),
	startTime: text('start_time'),
	endTime: text('end_time'),
	reason: text('reason'),
	createdBy: text('created_by').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const notificationStates = sqliteTable('notification_states', {
	key: text('key').primaryKey(),
	period: text('period').notNull(),
	isPaused: integer('is_paused', { mode: 'boolean' }).notNull().default(false),
	warningSentAt: integer('warning_sent_at', { mode: 'timestamp' }),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const announcements = sqliteTable('announcements', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	title: text('title').notNull(),
	content: text('content').notNull(),
	status: text('status', { enum: ['draft', 'published'] })
		.notNull()
		.default('draft'),
	startsAt: text('starts_at'),
	endsAt: text('ends_at'),
	isPinned: integer('is_pinned', { mode: 'boolean' }).notNull().default(false),
	showOnBooking: integer('show_on_booking', { mode: 'boolean' }).notNull().default(false),
	createdBy: text('created_by').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const pushSubscriptions = sqliteTable('push_subscriptions', {
	endpoint: text('endpoint').primaryKey(),
	p256dh: text('p256dh').notNull(),
	auth: text('auth').notNull(),
	userAgent: text('user_agent'),
	createdBy: text('created_by').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const articles = sqliteTable('articles', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	slug: text('slug').notNull().unique(),
	title: text('title').notNull(),
	excerpt: text('excerpt').notNull(),
	content: text('content').notNull(),
	coverImageUrl: text('cover_image_url'),
	status: text('status', { enum: ['draft', 'published'] })
		.notNull()
		.default('draft'),
	publishedAt: text('published_at'),
	createdBy: text('created_by').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const shopSettings = sqliteTable('shop_settings', {
	shopId: text('shop_id').primaryKey().default('default'),
	name: text('name').notNull().default('JO造型髮藝'),
	address: text('address').notNull().default('新北市泰山區福興二街72號'),
	openTime: text('open_time').notNull().default('11:00'),
	closeTime: text('close_time').notNull().default('21:00'),
	enableLinePay: integer('enable_line_pay', { mode: 'boolean' }).notNull().default(false),
	enableTransfer: integer('enable_transfer', { mode: 'boolean' }).notNull().default(false),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const stylists = sqliteTable('stylists', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	shopId: text('shop_id').notNull().default('default'),
	name: text('name').notNull(),
	isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
	sortOrder: integer('sort_order').notNull().default(0),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const catalogItems = sqliteTable('catalog_items', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	shopId: text('shop_id').notNull().default('default'),
	itemType: text('item_type', { enum: ['service', 'product'] })
		.notNull()
		.default('service'),
	category: text('category', { enum: ['cut', 'color', 'care', 'product'] })
		.notNull()
		.default('cut'),
	name: text('name').notNull(),
	durationMinutes: integer('duration_minutes').notNull().default(30),
	defaultPrice: integer('default_price').notNull().default(0),
	isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
	sortOrder: integer('sort_order').notNull().default(0),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const adminAccounts = sqliteTable('admin_accounts', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	shopId: text('shop_id').notNull().default('default'),
	username: text('username').notNull().unique(),
	displayName: text('display_name').notNull(),
	passwordHash: text('password_hash').notNull(),
	role: text('role', { enum: ['owner', 'stylist', 'staff'] })
		.notNull()
		.default('owner'),
	stylistId: text('stylist_id'),
	isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const transactions = sqliteTable('transactions', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	shopId: text('shop_id').notNull().default('default'),
	appointmentId: text('appointment_id'),
	customerId: text('customer_id'),
	customerName: text('customer_name').notNull().default('現場客'),
	customerPhone: text('customer_phone'),
	stylistId: text('stylist_id'),
	stylistName: text('stylist_name').notNull().default('未指定'),
	paymentMethod: text('payment_method', { enum: ['cash', 'line_pay', 'transfer'] })
		.notNull()
		.default('cash'),
	subtotal: integer('subtotal').notNull().default(0),
	adjustment: integer('adjustment').notNull().default(0),
	totalAmount: integer('total_amount').notNull().default(0),
	note: text('note'),
	status: text('status', { enum: ['completed', 'voided'] })
		.notNull()
		.default('completed'),
	voidReason: text('void_reason'),
	paidDate: text('paid_date').notNull(), // YYYY-MM-DD (Asia/Taipei)
	paidAt: text('paid_at').notNull(), // YYYY-MM-DDTHH:MM (Asia/Taipei)
	createdBy: text('created_by').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
	voidedAt: integer('voided_at', { mode: 'timestamp' })
});

export const transactionItems = sqliteTable('transaction_items', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	transactionId: text('transaction_id').notNull(),
	shopId: text('shop_id').notNull().default('default'),
	catalogItemId: text('catalog_item_id'),
	itemType: text('item_type', { enum: ['service', 'product'] })
		.notNull()
		.default('service'),
	category: text('category', { enum: ['cut', 'color', 'care', 'product'] })
		.notNull()
		.default('cut'),
	itemName: text('item_name').notNull(),
	quantity: integer('quantity').notNull().default(1),
	unitPrice: integer('unit_price').notNull().default(0),
	lineTotal: integer('line_total').notNull().default(0)
});

export const customers = sqliteTable('customers', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	shopId: text('shop_id').notNull().default('default'),
	lineUserId: text('line_user_id'),
	phone: text('phone'),
	name: text('name').notNull(),
	preferences: text('preferences'),
	visitCount: integer('visit_count').notNull().default(0),
	totalSpent: integer('total_spent').notNull().default(0),
	lastVisitDate: text('last_visit_date'),
	lastServiceSummary: text('last_service_summary'),
	lastNote: text('last_note'),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date())
});

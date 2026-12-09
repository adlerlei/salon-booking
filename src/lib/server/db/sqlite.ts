import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { drizzle } from 'drizzle-orm/better-sqlite3';

export type ShopPlatformMeta = {
	id: string;
	slug: string;
	name: string;
	customDomain: string | null;
	plan: string;
	subscriptionStatus: string;
	lineEnabled: boolean;
	isActive: boolean;
};

const DEFAULT_JO_SHOP_META: ShopPlatformMeta = {
	id: 'default',
	slug: 'jo-salon',
	name: 'JO造型髮藝',
	customDomain: 'jo-salon.jianyinlyu.com',
	plan: 'pro',
	subscriptionStatus: 'active',
	lineEnabled: true,
	isActive: true
};

type SqliteDbEntry = {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	sqlite: any;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	db: any;
};

const shopDbCache = new Map<string, SqliteDbEntry>();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let platformSqliteCache: any = null;
let cachedDataDir = '';

const require = createRequire(import.meta.url);

const getBetterSqliteConstructor = () => {
	const mod = require('better-sqlite3');
	return mod.default || mod;
};

export const getSalonDataDir = () => path.resolve(process.env.SALON_DATA_DIR || './data');

const resetCachesIfDataDirChanged = (currentDir: string) => {
	if (cachedDataDir && cachedDataDir !== currentDir) {
		for (const entry of shopDbCache.values()) {
			try {
				entry.sqlite?.close?.();
			} catch {
				// ignore close error
			}
		}
		shopDbCache.clear();
		try {
			platformSqliteCache?.close?.();
		} catch {
			// ignore close error
		}
		platformSqliteCache = null;
	}
	cachedDataDir = currentDir;
};

export const sanitizeShopId = (shopId: string | null | undefined) => {
	const raw = (shopId || '').trim();
	if (!raw) return 'default';
	const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '');
	return cleaned || 'default';
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const configureWalPragmas = (sqlite: any) => {
	sqlite.pragma('journal_mode = WAL');
	sqlite.pragma('synchronous = NORMAL');
	sqlite.pragma('foreign_keys = ON');
	sqlite.pragma('busy_timeout = 5000');
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const applyDrizzleMigrations = (sqlite: any) => {
	const migrationsDir = path.resolve(process.env.SALON_MIGRATIONS_DIR || path.join(process.cwd(), 'drizzle'));
	const journalPath = path.join(migrationsDir, 'meta', '_journal.json');
	if (!fs.existsSync(journalPath)) {
		return;
	}

	sqlite.exec(`
		CREATE TABLE IF NOT EXISTS _salon_migrations (
			tag TEXT PRIMARY KEY,
			applied_at INTEGER NOT NULL
		);
	`);

	const appliedRows = sqlite.prepare('SELECT tag FROM _salon_migrations').all() as Array<{
		tag: string;
	}>;
	const appliedTags = new Set(appliedRows.map((row) => row.tag));

	// 若是由 Cloudflare D1 匯入的現有資料庫，先同步 d1_migrations 已執行紀錄避免重複套用舊腳本
	if (appliedTags.size === 0) {
		const hasD1Table = sqlite
			.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'd1_migrations'")
			.get() as { name?: string } | undefined;

		if (hasD1Table) {
			const d1Rows = sqlite.prepare('SELECT name FROM d1_migrations').all() as Array<{
				name: string;
			}>;
			const insertLegacy = sqlite.prepare(
				'INSERT OR IGNORE INTO _salon_migrations (tag, applied_at) VALUES (?, ?)'
			);
			const now = Date.now();
			for (const row of d1Rows) {
				const tag = row.name.replace(/\.sql$/i, '');
				insertLegacy.run(tag, now);
				appliedTags.add(tag);
			}
		}
	}

	const journal = JSON.parse(fs.readFileSync(journalPath, 'utf-8')) as {
		entries?: Array<{ tag: string }>;
	};
	const entries = Array.isArray(journal.entries) ? journal.entries : [];

	const markApplied = sqlite.prepare(
		'INSERT OR IGNORE INTO _salon_migrations (tag, applied_at) VALUES (?, ?)'
	);

	for (const entry of entries) {
		if (!entry.tag || appliedTags.has(entry.tag)) continue;

		const sqlPath = path.join(migrationsDir, `${entry.tag}.sql`);
		if (!fs.existsSync(sqlPath)) {
			throw new Error(`找不到資料庫遷移檔：${sqlPath}`);
		}

		const rawSql = fs.readFileSync(sqlPath, 'utf-8');
		const statements = rawSql
			.split('--> statement-breakpoint')
			.map((stmt) => stmt.trim())
			.filter(Boolean);

		const runMigration = sqlite.transaction(() => {
			for (const statement of statements) {
				sqlite.exec(statement);
			}
			markApplied.run(entry.tag, Date.now());
		});
		runMigration();
		appliedTags.add(entry.tag);
	}
};

export const getShopSqliteDb = (shopId = 'default') => {
	const dataDir = getSalonDataDir();
	resetCachesIfDataDirChanged(dataDir);

	const safeShopId = sanitizeShopId(shopId);
	const cached = shopDbCache.get(safeShopId);
	if (cached) {
		return cached.db;
	}

	const shopDir = path.join(dataDir, 'shops', safeShopId);
	fs.mkdirSync(shopDir, { recursive: true });
	const dbPath = path.join(shopDir, 'salon.db');

	const BetterSqlite3 = getBetterSqliteConstructor();
	const sqlite = new BetterSqlite3(dbPath);
	configureWalPragmas(sqlite);
	applyDrizzleMigrations(sqlite);

	const db = drizzle(sqlite);
	shopDbCache.set(safeShopId, { sqlite, db });
	return db;
};

export const getPlatformSqlite = () => {
	const dataDir = getSalonDataDir();
	resetCachesIfDataDirChanged(dataDir);

	if (platformSqliteCache) {
		return platformSqliteCache;
	}

	fs.mkdirSync(dataDir, { recursive: true });
	const platformDbPath = path.join(dataDir, 'platform.db');

	const BetterSqlite3 = getBetterSqliteConstructor();
	const sqlite = new BetterSqlite3(platformDbPath);
	configureWalPragmas(sqlite);

	sqlite.exec(`
		CREATE TABLE IF NOT EXISTS shops (
			id TEXT PRIMARY KEY,
			slug TEXT NOT NULL UNIQUE,
			name TEXT NOT NULL,
			custom_domain TEXT UNIQUE,
			plan TEXT NOT NULL DEFAULT 'trial',
			subscription_status TEXT NOT NULL DEFAULT 'active',
			trial_ends_at INTEGER,
			current_period_end INTEGER,
			line_enabled INTEGER NOT NULL DEFAULT 0,
			owner_email TEXT,
			is_active INTEGER NOT NULL DEFAULT 1,
			created_at INTEGER NOT NULL,
			updated_at INTEGER NOT NULL
		);

		CREATE TABLE IF NOT EXISTS platform_admins (
			id TEXT PRIMARY KEY,
			username TEXT NOT NULL UNIQUE,
			display_name TEXT NOT NULL,
			password_hash TEXT NOT NULL,
			is_active INTEGER NOT NULL DEFAULT 1,
			created_at INTEGER NOT NULL,
			updated_at INTEGER NOT NULL
		);
	`);

	const now = Date.now();
	sqlite
		.prepare(
			`INSERT OR IGNORE INTO shops (
				id, slug, name, custom_domain, plan, subscription_status,
				line_enabled, is_active, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
		)
		.run(
			DEFAULT_JO_SHOP_META.id,
			DEFAULT_JO_SHOP_META.slug,
			DEFAULT_JO_SHOP_META.name,
			DEFAULT_JO_SHOP_META.customDomain,
			DEFAULT_JO_SHOP_META.plan,
			DEFAULT_JO_SHOP_META.subscriptionStatus,
			1,
			1,
			now,
			now
		);

	platformSqliteCache = sqlite;
	return sqlite;
};

export const getShopPlatformMeta = (shopId = 'default'): ShopPlatformMeta => {
	const safeShopId = sanitizeShopId(shopId);
	const sqlite = getPlatformSqlite();
	const row = sqlite
		.prepare(
			`SELECT id, slug, name, custom_domain, plan, subscription_status, line_enabled, is_active
			 FROM shops WHERE id = ? LIMIT 1`
		)
		.get(safeShopId) as
		| {
				id: string;
				slug: string;
				name: string;
				custom_domain: string | null;
				plan: string;
				subscription_status: string;
				line_enabled: number;
				is_active: number;
		  }
		| undefined;

	if (!row) {
		if (safeShopId === 'default') return DEFAULT_JO_SHOP_META;
		return {
			id: safeShopId,
			slug: safeShopId,
			name: safeShopId,
			customDomain: null,
			plan: 'trial',
			subscriptionStatus: 'active',
			lineEnabled: false,
			isActive: true
		};
	}

	return {
		id: row.id,
		slug: row.slug,
		name: row.name,
		customDomain: row.custom_domain,
		plan: row.plan,
		subscriptionStatus: row.subscription_status,
		lineEnabled: Boolean(row.line_enabled),
		isActive: Boolean(row.is_active)
	};
};

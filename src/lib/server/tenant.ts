import { AsyncLocalStorage } from 'node:async_hooks';

export type TenantContext = {
	shopId: string;
	shopSlug: string;
	basePath: string;
	lineEnabled: boolean;
	shopName: string;
	shopAddress: string;
};

export const RESERVED_SLUGS = new Set([
	'home',
	'services',
	'faq',
	'announcements',
	'column',
	'my-bookings',
	'manage',
	'book',
	'booking-success',
	'admin',
	'api',
	'platform',
	'register',
	'superadmin',
	'sitemap.xml',
	'robots.txt',
	'llms.txt',
	'llms-full.txt',
	'manifest.webmanifest',
	'service-worker.js',
	'_app',
	'images',
	'icons',
	'favicon.ico',
	'favicon.svg'
]);

const tenantStorage = new AsyncLocalStorage<TenantContext>();

export const runWithTenantContext = <T>(ctx: TenantContext, fn: () => T): T =>
	tenantStorage.run(ctx, fn);

export const getTenantContext = () => tenantStorage.getStore() ?? null;

export const getCurrentShopId = () => tenantStorage.getStore()?.shopId || 'default';

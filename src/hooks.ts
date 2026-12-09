import type { Reroute } from '@sveltejs/kit';

const RESERVED_PREFIXES = new Set([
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

export const reroute: Reroute = ({ url }) => {
	if (url.hostname === 'salon.jianyinlyu.com' && url.pathname === '/') {
		return '/platform';
	}

	const segments = url.pathname.split('/').filter(Boolean);
	if (segments.length === 0) {
		return url.pathname;
	}

	const first = segments[0];
	if (RESERVED_PREFIXES.has(first) || first.includes('.')) {
		return url.pathname;
	}

	const rest = segments.slice(1).join('/');
	return rest ? `/${rest}` : '/';
};

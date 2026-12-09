export type PublicShopContext = {
	id: string;
	slug: string;
	name: string;
	address: string;
	basePath: string;
	lineEnabled: boolean;
	isDefaultShop: boolean;
	isPlatformRoute?: boolean;
};

export const shopHref = (basePath: string | null | undefined, path: string): string => {
	const prefix = (basePath || '').replace(/\/+$/, '');
	const cleanPath = path.startsWith('/') ? path : `/${path}`;
	if (!prefix) return cleanPath;
	return cleanPath === '/' ? prefix : `${prefix}${cleanPath}`;
};

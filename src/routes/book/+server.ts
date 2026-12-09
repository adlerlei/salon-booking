import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Google 商家「線上預訂」或 LINE 圖文選單會開 /book，轉到所屬店家的預約頁。 */
export const GET: RequestHandler = ({ url, locals }) => {
	const target = locals.shopBasePath || '/';
	redirect(308, url.search ? `${target}${url.search}` : target);
};

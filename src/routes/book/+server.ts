import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Google 商家「線上預訂」會開 /book，轉到同一套預約頁。 */
export const GET: RequestHandler = ({ url }) => {
	redirect(308, url.search ? `/${url.search}` : '/');
};

import { getTenantContext } from '$lib/server/tenant';
import { notifyAdminsAboutNewBooking as notifyLineAboutNewBooking } from './line';
import { notifyWebPushAboutNewBooking } from './webpush';
import type { BookingNotificationPayload } from './message';

export type { BookingNotificationPayload } from './message';

/**
 * 雙通道：PWA Web Push（全店家支援）+ LINE（僅 lineEnabled 店家如 JO造型髮藝，受月額度保護）。
 */
export const notifyAdminsAboutNewBooking = async (
	platform: Readonly<App.Platform> | undefined,
	payload: BookingNotificationPayload
) => {
	const tenant = getTenantContext();
	const allowLine = tenant ? tenant.lineEnabled : true;

	const results = await Promise.allSettled([
		notifyWebPushAboutNewBooking(platform, payload),
		allowLine
			? notifyLineAboutNewBooking(platform, payload)
			: Promise.resolve({ sent: false, reason: 'line_disabled_for_shop' as const })
	]);

	const [webpush, line] = results.map((result) =>
		result.status === 'fulfilled'
			? result.value
			: { sent: false, reason: 'exception' as const, error: String(result.reason) }
	);

	return { webpush, line };
};

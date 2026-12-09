import type { PageServerLoad } from './$types';
import { getTurnstileSiteKey, isTurnstileConfigured } from '$lib/server/turnstile';

export const load: PageServerLoad = async ({ platform }) => {
	return {
		turnstileEnabled: isTurnstileConfigured(platform?.env),
		turnstileSiteKey: getTurnstileSiteKey(platform?.env)
	};
};

import adapterNode from '@sveltejs/adapter-node';
import adapterCloudflare from '@sveltejs/adapter-cloudflare';

const useCloudflare = process.env.SVELTE_ADAPTER === 'cloudflare';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		adapter: useCloudflare ? adapterCloudflare() : adapterNode({ out: 'build' }),
		paths: {
			relative: false
		}
	}
};

export default config;

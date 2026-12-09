<script lang="ts">
	import { page } from '$app/state';
	import JsonLd from '$lib/components/JsonLd.svelte';
	import { hairSalonJsonLd } from '$lib/seo';
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';

	let { children } = $props();

	const path = $derived(page.url.pathname);
	const isPlatformRoute = $derived(Boolean(page.data?.shopContext?.isPlatformRoute));
	const showBusinessJsonLd = $derived(
		!isPlatformRoute &&
			(path === '/' ||
				path === '/home' ||
				path === '/services' ||
				path === '/faq' ||
				path === '/announcements' ||
				path === '/column' ||
				path.startsWith('/column/'))
	);
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href="/favicon.svg" />
</svelte:head>
{#if showBusinessJsonLd}
	<JsonLd data={hairSalonJsonLd} />
{/if}
{@render children()}

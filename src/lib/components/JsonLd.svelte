<script lang="ts">
	import { jsonLdScript } from '$lib/seo';

	let { data }: { data: unknown } = $props();
</script>

<svelte:head>
	{@html `<script type="application/ld+json">${jsonLdScript(data)}</script>`}
</svelte:head>

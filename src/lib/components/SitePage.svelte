<script lang="ts">
	import SiteFooter from './SiteFooter.svelte';
	import SiteHeader from './SiteHeader.svelte';
	import type { Snippet } from 'svelte';

	let { current = '', children }: { current?: string; children: Snippet } = $props();
</script>

<div class="salon-shell flex min-h-screen flex-col text-[#2B2D30]">
	<SiteHeader {current} />
	<div class="flex-1">{@render children()}</div>
	<SiteFooter />
</div>

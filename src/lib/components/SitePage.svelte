<script lang="ts">
	import SiteFooter from './SiteFooter.svelte';
	import SiteHeader from './SiteHeader.svelte';
	import type { Snippet } from 'svelte';

	let { current = '', children }: { current?: string; children: Snippet } = $props();
</script>

<div class="flex min-h-screen flex-col bg-[#f3f1ed] text-[#3a3f3e]">
	<SiteHeader {current} />
	<div class="flex-1">{@render children()}</div>
	<SiteFooter />
</div>

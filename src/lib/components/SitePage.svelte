<script lang="ts">
	import SiteFooter from './SiteFooter.svelte';
	import SiteHeader from './SiteHeader.svelte';
	import type { Snippet } from 'svelte';

	let {
		current = '',
		userDisplayName = '',
		userPictureUrl = '',
		hideFooter = false,
		children
	}: {
		current?: string;
		userDisplayName?: string;
		userPictureUrl?: string;
		hideFooter?: boolean;
		children: Snippet;
	} = $props();
</script>

<div class="salon-shell flex min-h-screen flex-col text-[#2B2D30] selection:bg-[#2B2D30] selection:text-white">
	<SiteHeader {current} {userDisplayName} {userPictureUrl} />
	<div class="flex-1">{@render children()}</div>
	{#if !hideFooter}
		<SiteFooter />
	{/if}
</div>

<script lang="ts">
	import SitePage from '$lib/components/SitePage.svelte';
	import type { PageData } from './$types';

	export let data: PageData;

	const formatTaiwanDate = (value: Date | string | number) => {
		const date = new Date(typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value);
		return `${date.getFullYear() - 1911}年${date.getMonth() + 1}月${date.getDate()}日`;
	};
</script>

<svelte:head>
	<title>公告 — JO造型髮藝</title>
	<meta name="description" content="JO造型髮藝最新公告。" />
</svelte:head>

<SitePage>
	<main class="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:max-w-4xl lg:py-14">
		<h1 class="font-serif text-4xl">公告</h1>
		{#if data.announcements.length > 0}
			<div class="mt-6 divide-y divide-[#D4CDC3] rounded-3xl border border-[#D4CDC3] bg-white px-5 sm:px-8">
				{#each data.announcements as announcement (announcement.id)}
					<article class="py-6">
						<p class="text-sm font-semibold tracking-wide text-[#5B85A6]">
							{formatTaiwanDate(announcement.createdAt)}
						</p>
						<p class="mt-3 text-base leading-8 whitespace-pre-line text-[#2B2D30]">
							{announcement.content}
						</p>
					</article>
				{/each}
			</div>
		{:else}
			<div class="mt-6 rounded-3xl border border-dashed border-[#dcc9b8] bg-white px-5 py-10 text-sm text-[#5C6368]">
				目前沒有公告
			</div>
		{/if}
	</main>
</SitePage>

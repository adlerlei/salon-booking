<script lang="ts">
	import { page } from '$app/state';
	import SitePage from '$lib/components/SitePage.svelte';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';
	import type { PageData } from './$types';

	export let data: PageData;
	$: shop = (page.data?.shopContext as PublicShopContext | undefined) ?? null;
	$: basePath = shop?.basePath || '';
	$: shopName = shop?.name || 'JO造型髮藝';

	const formatTaiwanDate = (value: Date | string | number) => {
		const date = new Date(typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value);
		return `${date.getFullYear() - 1911}年${date.getMonth() + 1}月${date.getDate()}日`;
	};
</script>

<svelte:head>
	<title>最新公告 — {shopName}</title>
	<meta name="description" content="{shopName}最新公告。" />
</svelte:head>

<SitePage current="announcements">
	<main class="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-12">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<span class="inline-flex items-center gap-1.5 rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-medium text-[#3F6686]">
					<span class="h-1.5 w-1.5 rounded-full bg-[#5B85A6]" aria-hidden="true"></span>
					Announcements
				</span>
				<h1 class="mt-3 text-3xl font-bold tracking-tight text-[#2B2D30] sm:text-4xl">最新公告</h1>
			</div>
			<a
				href={shopHref(basePath, '/')}
				class="inline-flex items-center rounded-2xl bg-[#2B2D30] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#1B1D1F]"
			>
				立即線上預約
			</a>
		</div>

		{#if data.announcements.length > 0}
			<div class="mt-6 space-y-4">
				{#each data.announcements as announcement (announcement.id)}
					<article class="bento-card overflow-hidden">
						<div class="h-1 w-full bg-[#5B85A6]/70"></div>
						<div class="p-6 sm:px-8">
							<span class="inline-flex items-center rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-medium text-[#3F6686]">
								{formatTaiwanDate(announcement.createdAt)}
							</span>
							<p class="mt-4 text-base leading-8 whitespace-pre-line text-[#2B2D30]">
								{announcement.content}
							</p>
						</div>
					</article>
				{/each}
			</div>
		{:else}
			<div class="bento-card mt-6 border-dashed px-6 py-14 text-center text-sm text-[#5E636A]">
				目前沒有最新公告
			</div>
		{/if}
	</main>
</SitePage>

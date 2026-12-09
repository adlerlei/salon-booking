<script lang="ts">
	import { page } from '$app/state';
	import SitePage from '$lib/components/SitePage.svelte';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';
	import type { PageData } from './$types';

	export let data: PageData;
	$: shop = (page.data?.shopContext as PublicShopContext | undefined) ?? null;
	$: basePath = shop?.basePath || '';
	$: shopName = shop?.name || 'JO造型髮藝';

	const formatDate = (value: string | null) => {
		if (!value) return '';
		return new Date(value).toLocaleDateString('zh-TW', {
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		});
	};
</script>

<svelte:head>
	<title>髮藝專欄 — {shopName}</title>
	<meta name="description" content="{shopName}髮型保養與技術文章。" />
</svelte:head>

<SitePage current="column">
	<main class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<span class="inline-flex items-center gap-1.5 rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-3 py-1 text-xs font-medium text-[#6A5D93]">
					<span class="h-1.5 w-1.5 rounded-full bg-[#8E82B5]" aria-hidden="true"></span>
					Hair Care Journal
				</span>
				<h1 class="mt-3 text-3xl font-bold tracking-tight text-[#2B2D30] sm:text-4xl">髮藝專欄</h1>
				<p class="mt-2 text-sm text-[#5E636A]">整理日常護髮、頭皮保養與造型整理的小知識。</p>
			</div>
		</div>

		{#if data.articles.length > 0}
			<div class="mt-8 grid gap-5 md:grid-cols-2">
				{#each data.articles as article (article.id)}
					<a
						href={shopHref(basePath, `/column/${article.slug}`)}
						class="bento-card bento-card-hover group flex flex-col overflow-hidden"
					>
						<div class="h-1 w-full bg-[#8E82B5]/70"></div>
						<div class="flex flex-1 flex-col p-6">
							{#if article.publishedAt}
								<span class="w-fit rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-3 py-1 text-xs font-medium text-[#6A5D93]">
									{formatDate(article.publishedAt)}
								</span>
							{/if}
							<h2 class="mt-3 text-xl font-bold text-[#2B2D30] transition-colors group-hover:text-[#6A5D93]">
								{article.title}
							</h2>
							<p class="mt-2 text-sm leading-7 text-[#5E636A]">{article.excerpt}</p>
							<span class="mt-auto pt-5 text-sm font-medium text-[#6A5D93]">閱讀全文 →</span>
						</div>
					</a>
				{/each}
			</div>
		{:else}
			<div class="bento-card mt-8 border-dashed px-6 py-14 text-center text-sm text-[#5E636A]">
				專欄文章準備中
			</div>
		{/if}
	</main>
</SitePage>

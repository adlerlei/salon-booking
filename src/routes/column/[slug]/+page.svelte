<script lang="ts">
	import { page } from '$app/state';
	import JsonLd from '$lib/components/JsonLd.svelte';
	import SitePage from '$lib/components/SitePage.svelte';
	import { articleJsonLd } from '$lib/seo';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';
	import type { PageData } from './$types';

	export let data: PageData;
	$: basePath = ((page.data?.shopContext as PublicShopContext | undefined)?.basePath) || '';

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
	<title>{data.article.title} — 髮藝專欄</title>
	<meta name="description" content={data.article.excerpt} />
</svelte:head>

<JsonLd
	data={articleJsonLd({
		title: data.article.title,
		excerpt: data.article.excerpt,
		slug: data.article.slug,
		publishedAt: data.article.publishedAt
	})}
/>

<SitePage current="column">
	<main class="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-12">
		<a
			href={shopHref(basePath, '/column')}
			class="inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D8] bg-white px-4 py-2 text-sm font-medium text-[#5E636A] transition-colors hover:bg-[#F4F0E8] hover:text-[#2B2D30]"
		>
			← 返回髮藝專欄
		</a>

		<article class="bento-card mt-5 overflow-hidden">
			<div class="h-1.5 w-full bg-[#8E82B5]"></div>
			<div class="p-6 sm:p-9">
				{#if data.article.publishedAt}
					<span class="inline-flex rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-3 py-1 text-xs font-medium text-[#6A5D93]">
						{formatDate(data.article.publishedAt)}
					</span>
				{/if}
				<h1 class="mt-4 text-3xl leading-snug font-bold text-[#2B2D30] md:text-4xl">
					{data.article.title}
				</h1>
				<p class="mt-4 text-base leading-7 text-[#5E636A] md:text-lg">{data.article.excerpt}</p>
				<div class="mt-7 border-t border-[#EFEBE3] pt-7 text-base leading-8 whitespace-pre-line text-[#2B2D30] md:text-lg">
					{data.article.content}
				</div>
			</div>
		</article>
	</main>
</SitePage>

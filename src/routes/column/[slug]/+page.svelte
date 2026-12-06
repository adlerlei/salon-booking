<script lang="ts">
	import { resolve } from '$app/paths';
	import JsonLd from '$lib/components/JsonLd.svelte';
	import PagePhoto from '$lib/components/PagePhoto.svelte';
	import SitePage from '$lib/components/SitePage.svelte';
	import { articleJsonLd } from '$lib/seo';
	import type { PageData } from './$types';

	export let data: PageData;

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

<SitePage>
	<main class="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
		<PagePhoto
			src="/images/salon-still.jpg"
			alt="亞麻布上的剪刀、木梳與咖啡杯"
		/>
		<a href={resolve('/column')} class="mt-6 inline-flex text-sm text-[#6e7c68] underline">返回髮藝專欄</a>
		<article class="mt-4 rounded-3xl border border-[#e3d5c8] bg-white p-5 shadow-sm sm:p-8">
			<p class="text-xs text-[#8e9a86]">{formatDate(data.article.publishedAt)}</p>
			<h1 class="mt-2 text-3xl leading-snug font-semibold text-[#3a3f3e] md:text-4xl">
				{data.article.title}
			</h1>
			<p class="mt-4 text-base leading-7 text-[#6a706c] md:text-lg">{data.article.excerpt}</p>
			<div
				class="mt-6 border-t border-[#e7ddd3] pt-5 text-base leading-8 whitespace-pre-line text-[#3a3f3e] md:text-lg"
			>
				{data.article.content}
			</div>
		</article>
	</main>
</SitePage>

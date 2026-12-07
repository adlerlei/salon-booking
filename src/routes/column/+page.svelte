<script lang="ts">
	import { resolve } from '$app/paths';
	import SitePage from '$lib/components/SitePage.svelte';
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
	<title>髮藝專欄 — JO造型髮藝</title>
	<meta name="description" content="JO造型髮藝髮型保養與技術文章。" />
</svelte:head>

<SitePage>
	<main class="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
		<h1 class="font-serif text-4xl">髮藝專欄</h1>
		{#if data.articles.length > 0}
			<div class="mt-6 grid gap-4 md:grid-cols-2">
				{#each data.articles as article (article.id)}
					<a
						href={resolve(`/column/${article.slug}`)}
						class="block rounded-2xl border border-[#D4CDC3] bg-white p-5 shadow-sm transition-colors hover:border-[#3D6B54]"
					>
						<p class="text-xs text-[#3D6B54]">{formatDate(article.publishedAt)}</p>
						<h2 class="mt-2 text-xl font-semibold text-[#2B2D30]">{article.title}</h2>
						<p class="mt-2 text-sm leading-7 text-[#6a706c]">{article.excerpt}</p>
					</a>
				{/each}
			</div>
		{:else}
			<div
				class="mt-6 rounded-2xl border border-dashed border-[#dcc9b8] bg-white/70 px-4 py-10 text-center text-sm text-[#5C6368]"
			>
				文章準備中
			</div>
		{/if}
	</main>
</SitePage>

<script lang="ts">
	import PagePhoto from '$lib/components/PagePhoto.svelte';
	import SitePage from '$lib/components/SitePage.svelte';
	import type { PageData } from './$types';

	export let data: PageData;

	const formatTaiwanDate = (value: Date | string | number) => {
		const date = new Date(typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value);
		return `${date.getFullYear() - 1911}年${date.getMonth() + 1}月${date.getDate()}日`;
	};
</script>

<svelte:head>
	<title>公告 — Jo造型髮藝</title>
	<meta name="description" content="Jo造型髮藝最新公告。" />
</svelte:head>

<SitePage>
	<main class="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:max-w-4xl lg:py-14">
		<PagePhoto
			src="/images/salon-interior.jpg"
			alt="安靜的沙龍座位，木椅、鼠尾草綠布與灰霧藍花瓶"
		/>
		<h1 class="mt-8 font-serif text-4xl">公告</h1>
		{#if data.announcements.length > 0}
			<div class="mt-6 divide-y divide-[#e3d5c8] rounded-3xl border border-[#e3d5c8] bg-white px-5 sm:px-8">
				{#each data.announcements as announcement (announcement.id)}
					<article class="py-6">
						<p class="text-sm font-semibold tracking-wide text-[#8fa3b0]">
							{formatTaiwanDate(announcement.createdAt)}
						</p>
						<p class="mt-3 text-base leading-8 whitespace-pre-line text-[#3a3f3e]">
							{announcement.content}
						</p>
					</article>
				{/each}
			</div>
		{:else}
			<div class="mt-6 rounded-3xl border border-dashed border-[#dcc9b8] bg-white px-5 py-10 text-sm text-[#7c827e]">
				目前沒有公告
			</div>
		{/if}
	</main>
</SitePage>

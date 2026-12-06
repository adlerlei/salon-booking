<script lang="ts">
	import { resolve } from '$app/paths';
	import PagePhoto from '$lib/components/PagePhoto.svelte';
	import SitePage from '$lib/components/SitePage.svelte';
	import { salonServices } from '$lib/services';
</script>

<svelte:head>
	<title>服務項目｜Jo造型髮藝</title>
	<meta name="description" content="Jo造型髮藝剪髮、染燙、護髮與頭皮保養項目與預估時間。" />
</svelte:head>

<SitePage current="services">
	<main class="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
		<PagePhoto
			src="/images/hair-texture.jpg"
			alt="從後方整理深色髮絲，背景是暖色牆面"
			tall
		/>
		<div class="mt-8 max-w-2xl">
			<h1 class="font-serif text-4xl tracking-wide">
				服務與預估時間
			</h1>
			<p class="mt-3 text-sm leading-relaxed text-[#7c827e] md:text-base">
				實際施作時間依髮況調整。線上預約會依下列時長檢查時段是否可安排。
			</p>
		</div>

		<ul class="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
			{#each salonServices as service}
				<li class="rounded-2xl border border-[#e3d5c8] bg-white px-5 py-5">
					<div class="flex items-start justify-between gap-4">
						<div>
							<p class="text-lg font-medium">{service.name}</p>
							<p class="mt-1 text-sm text-[#8a908c]">{service.desc}</p>
						</div>
						<span class="shrink-0 rounded-full bg-[#e4ebf0] px-3 py-1 text-sm text-[#6e8494]">
							{service.duration} 分
						</span>
					</div>
				</li>
			{/each}
		</ul>

		<a
			href={resolve('/')}
			class="mt-8 inline-flex rounded-full bg-[#8e9a86] px-6 py-3 text-sm font-medium text-white"
		>
			前往預約
		</a>
	</main>
</SitePage>

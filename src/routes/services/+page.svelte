<script lang="ts">
	import { resolve } from '$app/paths';
	import ServiceMenu from '$lib/components/ServiceMenu.svelte';
	import SitePage from '$lib/components/SitePage.svelte';
</script>

<svelte:head>
	<title>服務項目｜JO造型髮藝</title>
	<meta name="description" content="JO造型髮藝剪髮、染燙、護髮與頭皮保養項目與預估時間。" />
</svelte:head>

<SitePage current="services">
	<main class="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
		<div class="grid items-center gap-8 lg:grid-cols-[1fr_0.8fr]">
			<div>
				<h1 class="font-serif text-4xl tracking-wide">服務與預估時間</h1>
				<p class="mt-3 text-sm leading-relaxed text-[#5C6368] md:text-base">
					實際施作時間依髮況調整。線上預約會依下列時長檢查時段是否可安排。
				</p>
			</div>
			<figure class="overflow-hidden rounded-3xl bg-white shadow-sm">
				<img
					src="/images/mascot-services.jpg"
					alt="黏土公仔站在毛巾凳旁"
					class="aspect-square w-full object-cover"
				/>
			</figure>
		</div>

		<div class="mt-12">
			<ServiceMenu />
		</div>

		<a
			href={resolve('/')}
			class="mt-8 inline-flex rounded-2xl bg-[#3D6B54] px-6 py-3 text-sm font-medium text-white"
		>
			前往預約
		</a>
	</main>
</SitePage>

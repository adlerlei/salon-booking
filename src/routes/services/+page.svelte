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
	<main class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
		<!-- Compact Warm Editorial Banner Bento -->
		<section class="bento-card overflow-hidden p-6 sm:p-8">
			<div class="grid items-center gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:gap-10">
				<div>
					<span class="inline-flex items-center gap-1.5 rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-medium text-[#3F6686]">
						<span class="h-1.5 w-1.5 rounded-full bg-[#5B85A6]" aria-hidden="true"></span>
						Service Menu
					</span>
					<h1 class="mt-3 text-3xl font-bold tracking-tight text-[#2B2D30] sm:text-4xl">
						服務項目與預估時間
					</h1>
					<p class="mt-3 max-w-xl text-sm leading-relaxed text-[#5E636A] md:text-base">
						實際施作時間依髮長與髮況微調。線上預約系統會依據下列時長自動計算並保留專屬時段，支援 1～5 人同行分開挑選項目。
					</p>
					<div class="mt-5 flex flex-wrap items-center gap-3">
						<a
							href={resolve('/')}
							class="inline-flex items-center gap-2 rounded-2xl bg-[#2B2D30] px-5 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#1B1D1F]"
						>
							<span>立即線上預約</span>
							<span aria-hidden="true">→</span>
						</a>
						<a
							href={resolve('/faq')}
							class="inline-flex items-center rounded-2xl border border-[#E5E0D8] bg-[#F9F7F3] px-5 py-3 text-sm font-medium text-[#2B2D30] transition-colors hover:bg-[#F4F0E8]"
						>
							查看預約說明
						</a>
					</div>
				</div>

				<figure class="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-[#F9F7F3]">
					<img
						src="/images/mascot-services.jpg"
						alt="黏土公仔站在毛巾凳旁"
						class="h-52 w-full object-cover object-[50%_22%] sm:h-56"
					/>
				</figure>
			</div>
		</section>

		<div class="mt-8">
			<ServiceMenu />
		</div>
	</main>
</SitePage>

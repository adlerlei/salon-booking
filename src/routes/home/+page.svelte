<script lang="ts">
	import { resolve } from '$app/paths';
	import SitePage from '$lib/components/SitePage.svelte';
	import { serviceGroups } from '$lib/services';

	function durationLabel(minutes: number) {
		if (minutes % 60 === 0) return `${minutes / 60} 小時`;
		if (minutes > 60 && minutes % 30 === 0) return `${minutes / 60} 小時`;
		return `${minutes} 分鐘`;
	}

	function durationSpan(durations: number[]) {
		const min = Math.min(...durations);
		const max = Math.max(...durations);
		if (min === max) return durationLabel(min);
		return `${durationLabel(min)} – ${durationLabel(max)}`;
	}
</script>

<svelte:head>
	<title>JO造型髮藝｜新北泰山美髮沙龍</title>
	<meta
		name="description"
		content="JO造型髮藝位於新北市泰山區福興二街72號，提供剪髮、染燙、護髮與頭皮保養。可線上預約，營業時間 11:00–21:00（週日公休）。"
	/>
</svelte:head>

<SitePage current="home">
	<section class="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-14">
		<div>
			<p class="text-xs font-medium tracking-[0.22em] text-[#5B85A6]">JO造型髮藝</p>
			<h1 class="mt-3 max-w-xl font-serif text-4xl leading-tight text-[#2B2D30] md:text-5xl">
				剪、染、燙、護<br />一站完成的日常質感
			</h1>
			<p class="mt-5 max-w-lg text-base leading-relaxed text-[#3F4348] md:text-lg">
				熟客從官方 LINE 圖文選單預約。新朋友在網頁填姓名與手機即可，不必先加入 LINE。
			</p>
			<div class="mt-8 flex flex-wrap gap-3">
				<a
					href={resolve('/')}
					class="rounded-2xl bg-[#3D6B54] px-6 py-3 text-sm font-medium text-white shadow-sm"
				>
					立即線上預約
				</a>
				<a
					href={resolve('/services')}
					class="rounded-2xl border border-[#D4CDC3] bg-white px-6 py-3 text-sm font-medium text-[#2B2D30]"
				>
					查看服務項目
				</a>
			</div>
		</div>
		<figure class="overflow-hidden rounded-3xl bg-white shadow-[0_18px_50px_rgba(43,45,48,0.08)]">
			<img
				src="/images/mascot-hero.jpg"
				alt="黏土公仔坐在沙龍木椅上"
				class="aspect-[4/3] w-full object-cover"
			/>
		</figure>
	</section>

	<section class="mx-auto grid max-w-6xl gap-4 px-4 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
		<article class="rounded-3xl bg-[#E7F0F6] p-5 md:col-span-2">
			<p class="text-xs font-medium tracking-[0.16em] text-[#3E6482]">營業時間</p>
			<p class="mt-2 font-serif text-3xl text-[#2B2D30]">11:00 – 21:00</p>
			<p class="mt-2 text-sm text-[#3F4348]">週日公休。臨時公休會標在預約日曆。</p>
		</article>
		<article class="rounded-3xl bg-[#F8EFE4] p-5">
			<p class="text-xs font-medium tracking-[0.16em] text-[#A56A38]">地址</p>
			<p class="mt-2 text-sm leading-relaxed text-[#2B2D30]">新北市泰山區福興二街72號</p>
		</article>
		<article class="rounded-3xl bg-[#F8E8EA] p-5">
			<p class="text-xs font-medium tracking-[0.16em] text-[#A3565E]">遲到</p>
			<p class="mt-2 text-sm leading-relaxed text-[#2B2D30]">超過 10 分鐘不予保留。改時間請先取消再約。</p>
		</article>
		<article class="rounded-3xl border border-[#D4CDC3] bg-white p-5 shadow-sm">
			<p class="text-xs font-medium tracking-[0.16em] text-[#3D6B54]">LINE 熟客</p>
			<h2 class="mt-2 text-lg font-semibold">圖文選單直接約</h2>
			<p class="mt-2 text-sm leading-relaxed text-[#3F4348]">自動帶入 LINE 身分，不用再填姓名。</p>
		</article>
		<article class="rounded-3xl border border-[#D4CDC3] bg-white p-5 shadow-sm md:col-span-2 lg:col-span-2">
			<p class="text-xs font-medium tracking-[0.16em] text-[#655888]">網頁訪客</p>
			<h2 class="mt-2 text-lg font-semibold">姓名與手機就能約</h2>
			<p class="mt-2 text-sm leading-relaxed text-[#3F4348]">
				從 Google 商家或本站進來。成功後會給專屬連結，方便之後取消。
			</p>
			<a href={resolve('/')} class="mt-3 inline-flex text-sm font-medium text-[#3D6B54] underline">
				前往預約
			</a>
		</article>
		<article class="rounded-3xl bg-[#EEEAF6] p-5">
			<p class="text-xs font-medium tracking-[0.16em] text-[#655888]">取消</p>
			<p class="mt-2 text-sm leading-relaxed text-[#2B2D30]">同一瀏覽器可直接取消。換裝置請用專屬連結。</p>
			<a href={resolve('/my-bookings')} class="mt-3 inline-flex text-sm font-medium text-[#655888] underline">
				前往取消預約
			</a>
		</article>
	</section>

	<section class="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
		<div class="flex flex-wrap items-end justify-between gap-3">
			<div>
				<h2 class="font-serif text-3xl">三種服務</h2>
				<p class="mt-2 text-sm text-[#5C6368]">這裡只看分類與大概時長。每一項的預估時間在服務頁。</p>
			</div>
		</div>
		<div class="mt-6 grid gap-4 md:grid-cols-3">
			{#each serviceGroups as group}
				<a
					href="{resolve('/services')}#{group.id}"
					class="flex min-h-44 flex-col rounded-3xl p-5 transition hover:-translate-y-0.5"
					style="background: {group.wash}"
				>
					<p class="text-xs font-medium tracking-[0.18em]" style="color: {group.ink}">{group.label}</p>
					<p class="mt-3 font-serif text-3xl text-[#2B2D30]">
						{durationSpan(group.items.map((service) => service.duration))}
					</p>
					<p class="mt-2 text-sm text-[#3F4348]">{group.note}</p>
					<p class="mt-auto pt-6 text-sm font-medium" style="color: {group.ink}">看這一類的項目</p>
				</a>
			{/each}
		</div>
	</section>
</SitePage>

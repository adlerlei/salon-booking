<script lang="ts">
	import { resolve } from '$app/paths';
	import SitePage from '$lib/components/SitePage.svelte';
	import { salonServices } from '$lib/services';

	const preview = salonServices.slice(0, 6);
</script>

<svelte:head>
	<title>JO造型髮藝｜新北泰山美髮沙龍</title>
	<meta
		name="description"
		content="JO造型髮藝位於新北市泰山區福興二街72號，提供剪髮、染燙、護髮與頭皮保養。可線上預約，營業時間 11:00–21:00（週日公休）。"
	/>
</svelte:head>

<SitePage current="home">
	<section class="relative overflow-hidden">
		<div
			class="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(143,163,176,0.32),transparent_46%),radial-gradient(circle_at_88%_8%,rgba(164,132,108,0.2),transparent_40%),radial-gradient(circle_at_70%_90%,rgba(142,154,134,0.18),transparent_42%)]"
		></div>
		<div
			class="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[0.92fr_1.08fr] lg:px-8 lg:py-16"
		>
			<div>
				<p class="text-xs tracking-[0.28em] text-[#8fa3b0] uppercase">JO造型髮藝</p>
				<h1
					class="mt-4 max-w-xl font-serif text-4xl leading-tight tracking-wide md:text-5xl lg:text-6xl"
				>
					剪、染、燙、護<br />一站完成的日常質感
				</h1>
				<p class="mt-5 max-w-lg text-base leading-relaxed text-[#5c615e] md:text-lg">
					熟客可從官方 LINE 圖文選單預約。新朋友在網頁填寫姓名與手機即可預約，不必先加入 LINE。
				</p>
				<div class="mt-8 flex flex-wrap gap-3">
					<a
						href={resolve('/')}
						class="rounded-full bg-[#3a3f3e] px-6 py-3 text-sm font-medium text-white"
					>
						立即線上預約
					</a>
					<a
						href={resolve('/services')}
						class="rounded-full border border-[#d4c4b6] bg-white/80 px-6 py-3 text-sm font-medium text-[#3a3f3e]"
					>
						查看服務項目
					</a>
				</div>
			</div>

			<figure class="overflow-hidden rounded-[28px] shadow-[0_24px_60px_rgba(58,63,62,0.12)]">
				<img
					src="/images/salon-interior.jpg"
					alt="安靜的沙龍座位，木椅、鼠尾草綠布與灰霧藍花瓶"
					class="aspect-[4/3] h-full w-full object-cover"
					width="1600"
					height="1200"
				/>
			</figure>
		</div>
		<div
			class="relative mx-auto grid max-w-6xl gap-4 px-4 pb-8 sm:px-6 sm:grid-cols-2 lg:px-8"
		>
			<aside class="contents">
				<div class="rounded-3xl border border-[#d5e0e8] bg-[#eef3f6]/90 p-6 shadow-sm">
					<p class="text-xs tracking-[0.2em] text-[#6e8494] uppercase">營業時間</p>
					<p class="mt-3 text-3xl font-medium">11:00 – 21:00</p>
					<p class="mt-2 text-sm text-[#7c827e]">新北市泰山區福興二街72號</p>
					<p class="mt-1 text-sm text-[#7c827e]">週日公休。臨時公休會標在預約日曆上。</p>
				</div>
				<div class="rounded-3xl border border-[#e3d5c8] bg-[#f6f1eb]/95 p-6 shadow-sm">
					<p class="text-xs tracking-[0.2em] text-[#a4846c] uppercase">遲到</p>
					<p class="mt-3 text-sm leading-relaxed text-[#5c615e]">
						超過預約時間 10 分鐘，預約不予保留。若要改時間，請先取消原預約再重新約。
					</p>
				</div>
			</aside>
		</div>
	</section>

	<section class="mx-auto grid max-w-6xl gap-4 px-4 py-2 sm:px-6 lg:grid-cols-[1.7fr_0.9fr] lg:px-8">
		<figure class="overflow-hidden rounded-[28px]">
			<img
				src="/images/hair-texture.jpg"
				alt="從後方整理深色髮絲，背景是暖色牆面"
				class="h-64 w-full object-cover sm:h-80 lg:h-[28rem]"
				width="1800"
				height="1012"
				loading="lazy"
			/>
		</figure>
		<figure class="overflow-hidden rounded-[28px]">
			<img
				src="/images/salon-still.jpg"
				alt="亞麻布上的剪刀、木梳與咖啡杯"
				class="h-64 w-full object-cover sm:h-80 lg:h-[28rem]"
				width="1000"
				height="1000"
				loading="lazy"
			/>
		</figure>
	</section>

	<section class="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:px-6 md:grid-cols-2 lg:px-8">
		<article class="rounded-3xl border border-[#dce6d8] bg-white p-6">
			<p class="text-xs tracking-[0.2em] text-[#6e7c68] uppercase">LINE 熟客</p>
			<h2 class="mt-2 text-xl font-semibold">圖文選單直接預約</h2>
			<p class="mt-3 text-sm leading-relaxed text-[#5c615e]">
				用官方帳號的圖文選單開啟，會自動帶入 LINE 身分，不用再填姓名。
			</p>
		</article>
		<article class="rounded-3xl border border-[#d5e0e8] bg-white p-6">
			<p class="text-xs tracking-[0.2em] text-[#6e8494] uppercase">網頁訪客</p>
			<h2 class="mt-2 text-xl font-semibold">姓名與手機就能約</h2>
			<p class="mt-3 text-sm leading-relaxed text-[#5c615e]">
				從 Google 商家或本站進來，填寫稱呼與手機。成功後會給一條專屬連結，用來查看或取消。
			</p>
			<a href={resolve('/')} class="mt-4 inline-flex text-sm font-medium text-[#3a3f3e] underline">
				前往預約
			</a>
		</article>
	</section>

	<section class="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
		<div class="flex flex-wrap items-end justify-between gap-3">
			<div>
				<h2 class="font-serif text-3xl">服務項目</h2>
				<p class="mt-2 text-sm text-[#7c827e]">線上預約依下列時長檢查時段。實際施作會依髮況調整。</p>
			</div>
			<a href={resolve('/services')} class="text-sm font-medium text-[#3a3f3e] underline">看全部服務</a>
		</div>
		<ul class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each preview as service}
				<li class="rounded-2xl border border-[#e3d5c8] bg-white px-5 py-4">
					<p class="font-medium">{service.name}</p>
					<p class="mt-1 text-sm text-[#8a908c]">{service.desc}</p>
				</li>
			{/each}
		</ul>
	</section>

	<section class="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
		<div class="rounded-3xl bg-[#3a3f3e] px-6 py-8 text-white md:px-10 md:py-10">
			<h2 class="font-serif text-3xl">要取消預約</h2>
			<div class="mt-6 grid gap-6 md:grid-cols-2">
				<div>
					<p class="text-sm font-medium text-[#d5e1e8]">LINE 熟客</p>
					<p class="mt-2 text-sm leading-relaxed text-white/80">
						開啟「取消預約」，用 LINE 登入後，在即將到來的預約上按「取消這筆預約」。
					</p>
				</div>
				<div>
					<p class="text-sm font-medium text-[#d5e1e8]">網頁訪客</p>
					<p class="mt-2 text-sm leading-relaxed text-white/80">
						同一瀏覽器可直接打開「取消預約」。換了手機或電腦，請用預約成功頁保存的專屬連結。
					</p>
				</div>
			</div>
			<a
				href={resolve('/my-bookings')}
				class="mt-6 inline-flex rounded-full bg-white px-6 py-3 text-sm font-medium text-[#3a3f3e]"
			>
				前往取消預約
			</a>
		</div>
	</section>
</SitePage>

<script lang="ts">
	import { resolve } from '$app/paths';
	import SitePage from '$lib/components/SitePage.svelte';

	const faqs = [
		{
			q: '要怎麼預約？',
			a: '官方 LINE 熟客點圖文選單即可預約。新朋友開啟本站預約頁，填寫姓名與手機號碼。'
		},
		{
			q: '可以取消預約嗎？',
			a: '可以。請打開「取消預約」。LINE 熟客用 LINE 登入後，在即將到來的預約按「取消這筆預約」。網頁訪客若還在當初預約的瀏覽器，也會看到自己的預約；若換了裝置，請用預約成功頁的專屬連結。'
		},
		{
			q: '沒有保存專屬連結怎麼辦？',
			a: '專屬連結只在預約成功時出現，請當時先收藏。系統不會只用手機號碼把全部預約列出來。同一瀏覽器若還留著訪客登入，可直接開「取消預約」。'
		},
		{
			q: '遲到會怎樣？',
			a: '若超過預約時間 10 分鐘，預約將不予保留。如需更改時間，請先取消原預約再重新約。'
		},
		{
			q: '店在哪裡？',
			a: '新北市泰山區福興二街72號。'
		},
		{
			q: '營業時間？',
			a: '每日 11:00–21:00，週日公休。另有臨時公休時，預約日曆會標示。'
		},
		{
			q: '沒有加入 LINE 可以預約嗎？',
			a: '可以。請使用網頁預約並填寫姓名與手機。成功後請保存專屬連結，方便之後取消。也歡迎之後加入官方 LINE。'
		}
	];
</script>

<svelte:head>
	<title>常見問題｜JO造型髮藝</title>
	<meta name="description" content="JO造型髮藝預約方式、遲到規定、營業時間與取消說明。" />
</svelte:head>

<SitePage current="faq">
	<main class="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
		<div class="grid items-center gap-6 lg:grid-cols-[1fr_0.8fr]">
			<h1 class="font-serif text-4xl tracking-wide">常見問題</h1>
			<figure class="overflow-hidden rounded-3xl bg-white shadow-sm">
				<img src="/images/mascot-faq.jpg" alt="黏土公仔抱著圓靠墊" class="aspect-square w-full object-cover" />
			</figure>
		</div>

		<div class="mt-8 grid gap-4 lg:grid-cols-2">
			{#each faqs as item}
				<details class="rounded-2xl border border-[#D4CDC3] bg-white px-5 py-4">
					<summary class="cursor-pointer list-none text-base font-medium">{item.q}</summary>
					<p class="mt-3 text-sm leading-relaxed text-[#3F4348] md:text-base">{item.a}</p>
				</details>
			{/each}
		</div>

		<div class="mt-8 flex flex-wrap gap-3">
			<a
				href={resolve('/')}
				class="inline-flex rounded-full bg-[#2B2D30] px-6 py-3 text-sm font-medium text-white"
			>
				立即預約
			</a>
			<a
				href={resolve('/my-bookings')}
				class="inline-flex rounded-full border border-[#D4CDC3] bg-white px-6 py-3 text-sm font-medium"
			>
				取消預約
			</a>
		</div>
	</main>
</SitePage>

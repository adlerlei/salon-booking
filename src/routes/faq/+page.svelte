<script lang="ts">
	import { page } from '$app/state';
	import SitePage from '$lib/components/SitePage.svelte';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';

	const shop = $derived((page.data?.shopContext as PublicShopContext | undefined) ?? null);
	const basePath = $derived(shop?.basePath || '');

	const faqs = [
		{
			tag: '預約方式',
			wash: '#F6F1EC',
			ink: '#735E4D',
			border: '#E3D7CB',
			q: '要怎麼預約？',
			a: '官方 LINE 熟客點圖文選單即可預約。新朋友開啟本站預約頁，填寫姓名與手機號碼就能完成。'
		},
		{
			tag: '取消預約',
			wash: '#FAF0F1',
			ink: '#B05E65',
			border: '#EBCFD2',
			q: '可以取消預約嗎？',
			a: '可以。請打開「取消預約」。LINE 熟客用 LINE 登入後，在即將到來的預約按「取消這筆預約」。網頁訪客若還在當初預約的瀏覽器，也會看到自己的預約；若換了裝置，請用預約成功頁的專屬連結。'
		},
		{
			tag: '專屬連結',
			wash: '#F2EFF9',
			ink: '#6A5D93',
			border: '#D7D0EA',
			q: '沒有保存專屬連結怎麼辦？',
			a: '專屬連結只在預約成功時出現，請當時先收藏或複製保存。為保護隱私，系統不會只用手機號碼把全部預約列出來。同一瀏覽器若還留著訪客登入狀態，可直接開「取消預約」。'
		},
		{
			tag: '到店規定',
			wash: '#FBF3EA',
			ink: '#B2723E',
			border: '#ECD6BF',
			q: '遲到會怎樣？',
			a: '若超過預約時間 10 分鐘，預約將不予保留。如需更改時間，請先取消原預約再重新選擇時段。'
		},
		{
			tag: '門市資訊',
			wash: '#EDF3F8',
			ink: '#3F6686',
			border: '#C9DAE8',
			q: '店在哪裡？',
			a: '新北市泰山區福興二街72號。'
		},
		{
			tag: '營業時間',
			wash: '#EDF3F8',
			ink: '#3F6686',
			border: '#C9DAE8',
			q: '營業時間？',
			a: '每日 11:00–21:00，週日固定公休。若有臨時公休或調整，預約日曆上都會提前標示。'
		},
		{
			tag: '訪客預約',
			wash: '#F6F1EC',
			ink: '#735E4D',
			border: '#E3D7CB',
			q: '沒有加入 LINE 可以預約嗎？',
			a: '可以。請使用網頁預約並填寫姓名與手機。成功後請保存專屬連結，方便之後取消。也歡迎之後加入官方 LINE，下次預約更方便。'
		}
	];
</script>

<svelte:head>
	<title>常見問題｜JO造型髮藝</title>
	<meta name="description" content="JO造型髮藝預約方式、遲到規定、營業時間與取消說明。" />
</svelte:head>

<SitePage current="faq">
	<main class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
		<!-- Compact Warm Editorial Banner -->
		<section class="bento-card overflow-hidden p-6 sm:p-8">
			<div class="grid items-center gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:gap-10">
				<div>
					<span class="inline-flex items-center gap-1.5 rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-3 py-1 text-xs font-medium text-[#6A5D93]">
						<span class="h-1.5 w-1.5 rounded-full bg-[#8E82B5]" aria-hidden="true"></span>
						Help &amp; FAQ
					</span>
					<h1 class="mt-3 text-3xl font-bold tracking-tight text-[#2B2D30] sm:text-4xl">
						常見問題與預約須知
					</h1>
					<p class="mt-3 max-w-xl text-sm leading-relaxed text-[#5E636A] md:text-base">
						整理了預約方式、訪客專屬連結保存、取消規則與門市營業資訊，點擊下方問題即可展開說明。
					</p>
					<div class="mt-5 flex flex-wrap items-center gap-3">
						<a
							href={shopHref(basePath, '/')}
							class="inline-flex items-center rounded-2xl bg-[#2B2D30] px-5 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#1B1D1F]"
						>
							立即預約
						</a>
						<a
							href={shopHref(basePath, '/my-bookings')}
							class="inline-flex items-center rounded-2xl border border-[#EBCFD2] bg-[#FAF0F1] px-5 py-3 text-sm font-medium text-[#B05E65] transition-colors hover:bg-[#F5E3E5]"
						>
							前往取消預約
						</a>
					</div>
				</div>

				<figure class="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-[#F9F7F3]">
					<img
						src="/images/mascot-faq.jpg"
						alt="黏土公仔抱著圓靠墊"
						class="aspect-[4/3] w-full object-cover"
					/>
				</figure>
			</div>
		</section>

		<section class="faq-accordion mt-8 grid gap-4 lg:grid-cols-2" aria-labelledby="faq-list-heading">
			<h2 id="faq-list-heading" class="sr-only">常見問題清單</h2>
			{#each faqs as item}
				<details class="bento-card group h-fit overflow-hidden transition-colors open:border-[#C9DAE8]">
					<summary class="flex cursor-pointer items-center justify-between gap-3 px-6 py-4.5 transition-colors hover:bg-[#FCFBF8]">
						<div class="flex min-w-0 items-center gap-3">
							<span
								class="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
								style="background-color: {item.wash}; color: {item.ink}; border: 1px solid {item.border}"
							>
								{item.tag}
							</span>
							<span class="text-base font-medium text-[#2B2D30]">{item.q}</span>
						</div>
						<span
							class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F4F0E8] text-[#5E636A] transition-transform duration-200 group-open:rotate-180"
							aria-hidden="true"
						>
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
								<path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
							</svg>
						</span>
					</summary>
					<div class="border-t border-[#EFEBE3] bg-[#FCFBF8] px-6 py-4 text-sm leading-relaxed text-[#5E636A] md:text-base">
						{item.a}
					</div>
				</details>
			{/each}
		</section>
	</main>
</SitePage>

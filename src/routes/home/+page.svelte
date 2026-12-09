<script lang="ts">
	import { page } from '$app/state';
	import SitePage from '$lib/components/SitePage.svelte';
	import { serviceGroups } from '$lib/services';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';

	const shop = $derived((page.data?.shopContext as PublicShopContext | undefined) ?? null);
	const basePath = $derived(shop?.basePath || '');
	const shopName = $derived(shop?.name || 'JO造型髮藝');
	const shopAddress = $derived(shop?.address || '新北市泰山區福興二街72號');
	const lineEnabled = $derived(shop?.lineEnabled ?? true);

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
	<title>{shopName}｜預約制美髮沙龍</title>
	<meta
		name="description"
		content="{shopName}{shopAddress ? `位於${shopAddress}，` : ' '}提供剪髮、染燙、護髮與頭皮保養。可線上預約，營業時間 11:00–21:00（週日公休）。"
	/>
</svelte:head>

<SitePage current="home">
	<main class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
		<!-- Hero Bento -->
		<section class="grid items-center gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
			<div>
				<div class="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] bg-white px-3.5 py-1.5 text-xs font-medium text-[#5E636A]">
					<span class="h-1.5 w-1.5 rounded-full bg-[#5B85A6]" aria-hidden="true"></span>
					{shopName} · 預約制美髮沙龍
				</div>

				<h1 class="mt-4 max-w-xl text-4xl leading-[1.18] font-bold tracking-tight text-[#2B2D30] sm:text-5xl">
					剪、染、燙、護<br />
					<span class="text-[#5B85A6]">一站完成的日常質感</span>
				</h1>

				<p class="mt-5 max-w-lg text-base leading-relaxed text-[#5E636A] md:text-lg">
					{#if lineEnabled}
						熟客從官方 LINE 圖文選單即可一鍵預約；新朋友在網頁填寫姓名與手機就能立即預訂，不必先加入好友。
					{:else}
						不用下載 App 或加入好友，在網頁填寫姓名與手機就能立即預約時段，完成後馬上取得專屬管理連結。
					{/if}
				</p>

				<div class="mt-7 flex flex-wrap items-center gap-3">
					<a
						href={shopHref(basePath, '/')}
						class="inline-flex items-center gap-2 rounded-2xl bg-[#2B2D30] px-6 py-3.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#1B1D1F] hover:shadow-md"
					>
						<span>立即線上預約</span>
						<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
							<path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
						</svg>
					</a>
					<a
						href={shopHref(basePath, '/services')}
						class="inline-flex items-center rounded-2xl border border-[#E5E0D8] bg-white px-6 py-3.5 text-sm font-medium text-[#2B2D30] transition-colors hover:bg-[#F4F0E8]"
					>
						查看服務項目
					</a>
				</div>

				<div class="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#848990]">
					<span class="inline-flex items-center gap-1.5">
						<span class="h-1.5 w-1.5 rounded-full bg-[#5B85A6]" aria-hidden="true"></span>
						11:00–21:00 營業
					</span>
					<span class="inline-flex items-center gap-1.5">
						<span class="h-1.5 w-1.5 rounded-full bg-[#D4848A]" aria-hidden="true"></span>
						週日固定公休
					</span>
					<span class="inline-flex items-center gap-1.5">
						<span class="h-1.5 w-1.5 rounded-full bg-[#8E82B5]" aria-hidden="true"></span>
						{lineEnabled ? 'LINE / 網頁雙入口同步' : '網頁免登入快速預約'}
					</span>
				</div>
			</div>

			<div class="bento-card overflow-hidden p-2.5 sm:p-3">
				<div class="relative overflow-hidden rounded-[16px] bg-[#F4F0E8]">
					<img
						src="/images/mascot-hero.jpg"
						alt="黏土公仔坐在沙龍木椅上"
						class="aspect-[4/3] w-full object-cover"
					/>
					<div class="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2 rounded-2xl border border-white/70 bg-white/88 px-4 py-2.5 backdrop-blur-md">
						<div class="flex items-center gap-2 min-w-0">
							<span class="h-2 w-2 shrink-0 rounded-full bg-[#5B85A6]" aria-hidden="true"></span>
							<span class="truncate text-xs font-medium text-[#2B2D30]">線上即時計算可約時段</span>
						</div>
						<span class="shrink-0 rounded-full bg-[#EDF3F8] px-2.5 py-0.5 text-[11px] font-medium text-[#3F6686]">
							1–5 人同行
						</span>
					</div>
				</div>
			</div>
		</section>

		<!-- Editorial Bento Info Grid -->
		<section class="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
			<!-- 營業時間 (Blue, 2 cols) -->
			<article class="bento-card flex flex-col justify-between p-6 lg:col-span-2">
				<div>
					<div class="flex items-center justify-between gap-3">
						<span class="inline-flex items-center gap-1.5 rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-medium text-[#3F6686]">
							營業時間
						</span>
						<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDF3F8] text-[#3F6686]" aria-hidden="true">
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
								<path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
							</svg>
						</span>
					</div>
					<p class="mt-4 text-3xl font-bold tracking-tight text-[#2B2D30]">11:00 – 21:00</p>
					<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
						週一至週六營業，週日公休。臨時公休會即時標示於預約日曆。
					</p>
				</div>
				<div class="mt-4 flex flex-wrap gap-1.5 border-t border-[#EFEBE3] pt-3">
					<span class="rounded-lg bg-[#F4F0E8] px-2.5 py-1 text-xs font-medium text-[#5E636A]">週一至週六</span>
					<span class="rounded-lg bg-[#FAF0F1] px-2.5 py-1 text-xs font-medium text-[#B05E65]">週日公休</span>
				</div>
			</article>

			<!-- 門市地址 (Apricot, 2 cols) -->
			<article class="bento-card flex flex-col justify-between p-6 lg:col-span-2">
				<div>
					<div class="flex items-center justify-between gap-3">
						<span class="inline-flex items-center gap-1.5 rounded-full border border-[#ECD6BF] bg-[#FBF3EA] px-3 py-1 text-xs font-medium text-[#B2723E]">
							門市地址
						</span>
						<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBF3EA] text-[#B2723E]" aria-hidden="true">
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
								<path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
								<path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
							</svg>
						</span>
					</div>
					<p class="mt-4 text-lg font-bold text-[#2B2D30]">{shopAddress || '預約制美髮工作室'}</p>
					<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
						建議提前 5 分鐘抵達門市準備造型諮詢。
					</p>
				</div>
				{#if shopAddress}
					<div class="mt-4 border-t border-[#EFEBE3] pt-3">
						<a
							href={`https://maps.google.com/?q=${encodeURIComponent(shopAddress)}`}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-1 text-sm font-medium text-[#B2723E] transition-opacity hover:opacity-80"
						>
							<span>開啟 Google 地圖導覽</span>
							<svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
								<path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
							</svg>
						</a>
					</div>
				{/if}
			</article>

			<!-- 遲到規定 (Coral, 2 cols) -->
			<article class="bento-card flex flex-col justify-between p-6 lg:col-span-2">
				<div>
					<div class="flex items-center justify-between gap-3">
						<span class="inline-flex items-center gap-1.5 rounded-full border border-[#EBCFD2] bg-[#FAF0F1] px-3 py-1 text-xs font-medium text-[#B05E65]">
							預約提醒
						</span>
						<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF0F1] text-[#B05E65]" aria-hidden="true">
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
								<path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
							</svg>
						</span>
					</div>
					<p class="mt-4 text-lg font-bold text-[#2B2D30]">逾時 10 分鐘不予保留</p>
					<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
						為維護每位客人的施作時間，若臨時需調整時間，請先取消原預約再重新選擇時段。
					</p>
				</div>
				<div class="mt-4 border-t border-[#EFEBE3] pt-3">
					<a href={shopHref(basePath, '/faq')} class="inline-flex items-center gap-1 text-sm font-medium text-[#B05E65] hover:opacity-80">
						閱讀常見問題 →
					</a>
				</div>
			</article>

			{#if lineEnabled}
				<!-- LINE 熟客 (Warm Mocha, 2 cols) -->
				<article class="bento-card flex flex-col justify-between p-6 lg:col-span-2">
					<div>
						<div class="flex items-center justify-between gap-3">
							<span class="inline-flex items-center gap-1.5 rounded-full border border-[#E3D7CB] bg-[#F6F1EC] px-3 py-1 text-xs font-medium text-[#735E4D]">
								LINE 熟客
							</span>
							<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F1EC] text-[#735E4D]" aria-hidden="true">
								<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
									<path stroke-linecap="round" stroke-linejoin="round" d="M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
								</svg>
							</span>
						</div>
						<h2 class="mt-4 text-lg font-bold text-[#2B2D30]">圖文選單直接預約</h2>
						<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
							從官方 LINE 開啟自動帶入身分，不用再次輸入姓名與聯絡資訊。
						</p>
					</div>
					<div class="mt-4 border-t border-[#EFEBE3] pt-3">
						<a href={shopHref(basePath, '/')} class="inline-flex items-center gap-1 text-sm font-medium text-[#735E4D] hover:opacity-80">
							開啟預約頁面 →
						</a>
					</div>
				</article>
			{/if}

			<!-- 網頁訪客 -->
			<article class={`bento-card flex flex-col justify-between p-6 ${lineEnabled ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
				<div>
					<div class="flex items-center justify-between gap-3">
						<span class="inline-flex items-center gap-1.5 rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-3 py-1 text-xs font-medium text-[#6A5D93]">
							網頁預約
						</span>
						<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2EFF9] text-[#6A5D93]" aria-hidden="true">
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
								<path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
							</svg>
						</span>
					</div>
					<h2 class="mt-4 text-lg font-bold text-[#2B2D30]">姓名與手機就能約</h2>
					<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
						從 Google 商家或瀏覽器進來皆可使用。完成後會產生專屬連結方便後續管理。
					</p>
				</div>
				<div class="mt-4 border-t border-[#EFEBE3] pt-3">
					<a href={shopHref(basePath, '/')} class="inline-flex items-center gap-1 text-sm font-medium text-[#6A5D93] hover:opacity-80">
						前往線上預約 →
					</a>
				</div>
			</article>

			<!-- 取消預約 -->
			<article class={`bento-card flex flex-col justify-between p-6 md:col-span-2 ${lineEnabled ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
				<div>
					<div class="flex items-center justify-between gap-3">
						<span class="inline-flex items-center gap-1.5 rounded-full border border-[#EBCFD2] bg-[#FAF0F1] px-3 py-1 text-xs font-medium text-[#B05E65]">
							管理與取消
						</span>
						<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF0F1] text-[#B05E65]" aria-hidden="true">
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
								<path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
							</svg>
						</span>
					</div>
					<h2 class="mt-4 text-lg font-bold text-[#2B2D30]">隨時線上取消與釋出</h2>
					<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
						同瀏覽器訪客可直接前往取消；若更換裝置請使用預約成功頁的專屬連結。
					</p>
				</div>
				<div class="mt-4 border-t border-[#EFEBE3] pt-3">
					<a href={shopHref(basePath, '/my-bookings')} class="inline-flex items-center gap-1 text-sm font-medium text-[#B05E65] hover:opacity-80">
						前往取消預約 →
					</a>
				</div>
			</article>
		</section>

		<!-- Three Service Categories Preview -->
		<section class="mt-14">
			<div class="flex flex-wrap items-end justify-between gap-4">
				<div>
					<span class="text-xs font-medium tracking-[0.2em] text-[#5B85A6] uppercase">Service Categories</span>
					<h2 class="mt-1.5 text-3xl font-bold text-[#2B2D30]">三種服務分類</h2>
					<p class="mt-1.5 text-sm text-[#5E636A]">
						先看大分類與預估時長區間，點進卡片查看每一項完整明細。
					</p>
				</div>
				<a
					href={shopHref(basePath, '/services')}
					class="inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D8] bg-white px-4 py-2 text-sm font-medium text-[#2B2D30] transition-colors hover:bg-[#F4F0E8]"
				>
					<span>完整服務價目時長</span>
					<span aria-hidden="true">→</span>
				</a>
			</div>

			<div class="mt-6 grid gap-5 md:grid-cols-3">
				{#each serviceGroups as group}
					<a
						href="{shopHref(basePath, '/services')}#{group.id}"
						class="bento-card bento-card-hover group flex flex-col overflow-hidden"
					>
						<div class="h-1.5 w-full" style="background-color: {group.accent}"></div>
						<div class="flex flex-1 flex-col p-6">
							<div class="flex items-center justify-between gap-2">
								<span
									class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
									style="background-color: {group.wash}; color: {group.ink}; border: 1px solid {group.border}"
								>
									<span class="h-1.5 w-1.5 rounded-full" style="background-color: {group.accent}"></span>
									{group.label}
								</span>
								<span class="text-xs text-[#848990]">{group.items.length} 項服務</span>
							</div>

							<p class="mt-4 text-3xl font-bold tracking-tight text-[#2B2D30]">
								{durationSpan(group.items.map((service) => service.duration))}
							</p>
							<p class="mt-1.5 text-sm text-[#5E636A]">{group.note}</p>

							<div class="mt-4 flex flex-wrap gap-1.5">
								{#each group.items.slice(0, 3) as item}
									<span class="rounded-lg bg-[#F9F7F3] px-2.5 py-1 text-xs text-[#5E636A]">
										{item.name}
									</span>
								{/each}
								{#if group.items.length > 3}
									<span class="rounded-lg bg-[#F9F7F3] px-2.5 py-1 text-xs text-[#848990]">
										+{group.items.length - 3}
									</span>
								{/if}
							</div>

							<div
								class="mt-auto flex items-center gap-1.5 pt-6 text-sm font-medium transition-transform group-hover:translate-x-0.5"
								style="color: {group.ink}"
							>
								<span>看這一類的項目</span>
								<span aria-hidden="true">→</span>
							</div>
						</div>
					</a>
				{/each}
			</div>
		</section>
	</main>
</SitePage>

<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { fade, fly, scale } from 'svelte/transition';
	import { elasticOut, cubicOut } from 'svelte/easing';
	import SitePage from '$lib/components/SitePage.svelte';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';

	$: basePath = (($page.data?.shopContext as PublicShopContext | undefined)?.basePath) || '';
	const service = $page.url.searchParams.get('service') || '';
	const dateTimeStr = $page.url.searchParams.get('date') || '';
	const customerName = $page.url.searchParams.get('name') || '';
	const duration = parseInt($page.url.searchParams.get('duration') || '60');
	const manageToken = $page.url.searchParams.get('token') || '';
	$: manageUrl = manageToken ? shopHref(basePath, `/manage/${manageToken}`) : '';

	const parseBookingInfo = () => {
		if (!dateTimeStr) return { dateDisplay: '', timeStart: '', timeEnd: '' };

		const [datePart, timePart] = dateTimeStr.split('T');
		if (!datePart || !timePart) return { dateDisplay: '', timeStart: '', timeEnd: '' };

		const [year, month, day] = datePart.split('-').map(Number);
		const d = new Date(year, month - 1, day);
		const dateDisplay = d.toLocaleDateString('zh-TW', {
			month: 'long',
			day: 'numeric',
			weekday: 'short'
		});

		const [h, m] = timePart.split(':').map(Number);
		const endTotal = h * 60 + m + duration;
		const endH = Math.floor(endTotal / 60);
		const endM = endTotal % 60;
		const timeEnd = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

		return {
			dateDisplay,
			timeStart: timePart,
			timeEnd
		};
	};

	const { dateDisplay, timeStart, timeEnd } = parseBookingInfo();

	let showCheck = false;
	let showContent = false;
	let showButtons = false;
	let copied = false;

	const copyManageLink = async () => {
		if (!manageUrl || typeof window === 'undefined') return;
		try {
			await navigator.clipboard.writeText(`${window.location.origin}${manageUrl}`);
			copied = true;
			setTimeout(() => (copied = false), 2200);
		} catch {
			copied = false;
		}
	};

	onMount(() => {
		setTimeout(() => (showCheck = true), 80);
		setTimeout(() => (showContent = true), 260);
		setTimeout(() => (showButtons = true), 420);
	});
</script>

<svelte:head>
	<title>預約成功 — JO造型髮藝 專屬預約</title>
</svelte:head>

<SitePage current="book">
	<main class="mx-auto flex w-full max-w-lg flex-col items-center px-4 py-10 sm:px-6 lg:py-14">
		<!-- Booking Ticket Bento Card -->
		<article class="bento-card w-full overflow-hidden">
			<!-- Top Pastel Morandi Ticket Header -->
			<div
				class="relative px-6 pt-9 pb-7 text-center"
				style="background: linear-gradient(135deg, #EDF3F8 0%, #F9F7F3 52%, #FBF3EA 100%)"
			>
				{#if showCheck}
					<div
						class="mx-auto flex h-18 w-18 items-center justify-center rounded-3xl bg-[#2B2D30] text-white shadow-[0_14px_30px_-8px_rgba(43,45,48,0.35)]"
						in:scale={{ duration: 450, easing: elasticOut, start: 0.55 }}
					>
						<svg class="h-9 w-9" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
							<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
						</svg>
					</div>
				{:else}
					<div class="h-18"></div>
				{/if}

				<h1 class="mt-4 text-2xl font-bold tracking-tight text-[#2B2D30]">預約已成立！</h1>
				<p class="mt-1 text-sm text-[#5E636A]">JO造型髮藝期待您的光臨</p>
			</div>

			<!-- Ticket Perforation Divider -->
			<div class="relative flex items-center bg-white">
				<span class="-ml-3 h-6 w-6 rounded-full border border-[#E5E0D8] bg-[#F9F7F3]" aria-hidden="true"></span>
				<div class="mx-2 flex-1 border-t border-dashed border-[#E5E0D8]"></div>
				<span class="-mr-3 h-6 w-6 rounded-full border border-[#E5E0D8] bg-[#F9F7F3]" aria-hidden="true"></span>
			</div>

			{#if showContent}
				<div class="px-6 py-4" in:fly={{ y: 16, duration: 350, easing: cubicOut }}>
					<p class="mb-2 text-xs font-bold tracking-[0.18em] text-[#3F6686] uppercase">預約明細</p>
					<div class="divide-y divide-[#EFEBE3]">
						<div class="flex items-center justify-between gap-4 py-3.5">
							<span class="flex items-center gap-2 text-sm text-[#5E636A]">
								<span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F2EFF9] text-[#6A5D93]" aria-hidden="true">
									<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
										<path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
									</svg>
								</span>
								顧客
							</span>
							<span class="text-sm font-bold text-[#2B2D30]">{customerName || '貴賓'}</span>
						</div>

						<div class="flex items-center justify-between gap-4 py-3.5">
							<span class="flex items-center gap-2 text-sm text-[#5E636A]">
								<span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EDF3F8] text-[#3F6686]" aria-hidden="true">
									<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
										<path stroke-linecap="round" stroke-linejoin="round" d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243 4.243 3 3 0 004.243-4.243zm0-5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z" />
									</svg>
								</span>
								服務項目
							</span>
							<span class="text-right text-sm font-bold text-[#2B2D30]">{service}</span>
						</div>

						<div class="flex items-center justify-between gap-4 py-3.5">
							<span class="flex items-center gap-2 text-sm text-[#5E636A]">
								<span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F6F1EC] text-[#735E4D]" aria-hidden="true">
									<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
										<path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
									</svg>
								</span>
								預約日期
							</span>
							<span class="text-sm font-bold text-[#2B2D30]">{dateDisplay}</span>
						</div>

						<div class="flex items-center justify-between gap-4 py-3.5">
							<span class="flex items-center gap-2 text-sm text-[#5E636A]">
								<span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FBF3EA] text-[#B2723E]" aria-hidden="true">
									<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
										<path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
									</svg>
								</span>
								預約時段
							</span>
							<div class="flex items-center gap-1.5">
								<span class="text-sm font-bold text-[#2B2D30]">{timeStart}</span>
								<span class="text-xs text-[#848990]">→</span>
								<span class="text-sm font-bold text-[#2B2D30]">{timeEnd}</span>
							</div>
						</div>
					</div>
				</div>
			{/if}

			{#if showButtons}
				<div class="space-y-3 border-t border-[#EFEBE3] bg-[#FCFBF8] px-6 py-5" in:fade={{ duration: 250 }}>
					<p class="rounded-xl border border-[#ECD6BF] bg-[#FBF3EA] px-4 py-3 text-center text-xs leading-relaxed text-[#B2723E] sm:text-sm">
						溫馨提醒：若超過預約時間 10 分鐘，預約將不予保留。如需更改請先取消再約。
					</p>

					{#if manageUrl}
						<div class="grid gap-2.5 sm:grid-cols-2">
							<button
								type="button"
								on:click={copyManageLink}
								class="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D7D0EA] bg-[#F2EFF9] px-4 py-3 text-sm font-medium text-[#6A5D93] transition-colors hover:bg-[#EAE5F5]"
							>
								{#if copied}
									<span>已複製專屬連結！</span>
								{:else}
									<span>複製專屬連結</span>
								{/if}
							</button>
							<a
								href={manageUrl}
								class="flex w-full items-center justify-center rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-3 text-sm font-medium text-[#B05E65] transition-colors hover:bg-[#F5E2E4]"
							>
								管理／取消這筆預約
							</a>
						</div>
						<p class="text-center text-xs leading-relaxed text-[#848990]">
							請立刻收藏這條專屬連結；若更換手機或瀏覽器，需用該連結才能取消預約。
						</p>
					{:else}
						<a
							href={shopHref(basePath, '/my-bookings')}
							class="flex w-full items-center justify-center rounded-xl bg-[#2B2D30] px-5 py-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#1B1D1F]"
						>
							查看我的預約紀錄
						</a>
					{/if}

					<a
						href={shopHref(basePath, '/home')}
						class="flex w-full items-center justify-center rounded-xl border border-[#E5E0D8] bg-white px-5 py-3 text-sm font-medium text-[#2B2D30] transition-colors hover:bg-[#F4F0E8]"
					>
						回到官網首頁
					</a>
				</div>
			{/if}
		</article>
	</main>
</SitePage>

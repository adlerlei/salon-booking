<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import SitePage from '$lib/components/SitePage.svelte';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';
	import type { ActionData, PageData } from './$types';

	export let data: PageData;
	export let form: ActionData;
	$: basePath = ((page.data?.shopContext as PublicShopContext | undefined)?.basePath) || '';

	let cancelling = false;
	let confirming = false;

	$: booking = data.booking;
	$: isCancelled = booking.status === 'cancelled' || form?.success;

	const formatDateTime = (dateStr: string) => {
		try {
			const [datePart, timePart] = dateStr.split('T');
			const [y, m, d] = datePart.split('-');
			const date = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
			const weekday = ['日', '一', '二', '三', '四', '五', '六'][date.getDay()];
			return `${y}/${m}/${d} (週${weekday}) ${timePart}`;
		} catch {
			return dateStr;
		}
	};
</script>

<svelte:head>
	<title>取消預約｜JO造型髮藝</title>
</svelte:head>

<SitePage current="cancel">
	<main class="mx-auto w-full max-w-xl px-4 py-10 sm:px-6 lg:max-w-2xl lg:py-14">
		<article class="bento-card overflow-hidden">
			<div class="h-1.5 w-full {isCancelled ? 'bg-[#D4848A]' : 'bg-[#8E82B5]'}"></div>
			<div class="p-6 sm:p-8">
				<span
					class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium {isCancelled
						? 'border-[#EBCFD2] bg-[#FAF0F1] text-[#B05E65]'
						: 'border-[#D7D0EA] bg-[#F2EFF9] text-[#6A5D93]'}"
				>
					專屬取消連結
				</span>

				<h1 class="mt-3 text-3xl font-bold tracking-tight text-[#2B2D30]">
					{isCancelled ? '預約已取消' : '取消這筆預約'}
				</h1>
				<p class="mt-2 text-sm text-[#5E636A]">
					{isCancelled ? '此時段已即時釋出，歡迎隨時再回來預約。' : '請先核對以下預約資訊，確認無誤後再進行取消。'}
				</p>

				<div class="mt-6 divide-y divide-[#EFEBE3] rounded-2xl border border-[#EFEBE3] bg-[#FCFBF8] px-5 text-sm sm:text-base">
					<div class="flex justify-between gap-3 py-3.5">
						<span class="text-[#848990]">顧客</span>
						<span class="font-medium text-[#2B2D30]">{booking.customerName}</span>
					</div>
					<div class="flex justify-between gap-3 py-3.5">
						<span class="text-[#848990]">服務</span>
						<span class="text-right font-medium text-[#2B2D30]">{booking.serviceType}</span>
					</div>
					<div class="flex justify-between gap-3 py-3.5">
						<span class="text-[#848990]">時間</span>
						<span class="text-right font-medium text-[#2B2D30]">{formatDateTime(booking.appointmentDate)}</span>
					</div>
					{#if booking.phone}
						<div class="flex justify-between gap-3 py-3.5">
							<span class="text-[#848990]">手機</span>
							<span class="font-medium text-[#2B2D30]">{booking.phone}</span>
						</div>
					{/if}
					{#if (booking.partySize ?? 1) > 1}
						<div class="flex justify-between gap-3 py-3.5">
							<span class="text-[#848990]">人數</span>
							<span class="font-medium text-[#2B2D30]">{booking.partySize} 人</span>
						</div>
					{/if}
				</div>

				{#if form && 'message' in form && form.message}
					<p class="mt-4 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-2.5 text-sm text-[#B05E65]">
						{form.message}
					</p>
				{/if}

				{#if !isCancelled}
					{#if !confirming}
						<button
							type="button"
							class="mt-6 w-full rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-3 text-sm font-medium text-[#B05E65] transition-colors hover:bg-[#F5E2E4]"
							on:click={() => (confirming = true)}
						>
							取消這筆預約
						</button>
					{:else}
						<form
							method="POST"
							action="?/cancel"
							class="mt-6 rounded-2xl border border-[#EBCFD2] bg-[#FAF0F1] p-4 sm:p-5"
							use:enhance={() => {
								cancelling = true;
								return async ({ update }) => {
									await update();
									cancelling = false;
								};
							}}
						>
							<p class="text-sm font-medium text-[#B05E65]">
								確定要取消這筆預約嗎？確認後時段會立刻釋出。
							</p>
							<div class="mt-4 grid gap-3 sm:grid-cols-2">
								<button
									type="button"
									class="rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm font-medium text-[#2B2D30] transition-colors hover:bg-[#F4F0E8]"
									on:click={() => (confirming = false)}
									disabled={cancelling}
								>
									先不要
								</button>
								<button
									type="submit"
									disabled={cancelling}
									class="rounded-xl bg-[#B05E65] px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-[#984A51] disabled:opacity-50"
								>
									{cancelling ? '取消中…' : '確認取消'}
								</button>
							</div>
						</form>
					{/if}
				{/if}

				<a
					href={shopHref(basePath, '/')}
					class="mt-4 flex w-full items-center justify-center rounded-xl bg-[#2B2D30] px-4 py-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#1B1D1F]"
				>
					回到預約頁
				</a>
			</div>
		</article>
	</main>
</SitePage>

<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import PagePhoto from '$lib/components/PagePhoto.svelte';
	import SitePage from '$lib/components/SitePage.svelte';
	import type { ActionData, PageData } from './$types';

	export let data: PageData;
	export let form: ActionData;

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
			return `${y}/${m}/${d} (${weekday}) ${timePart}`;
		} catch {
			return dateStr;
		}
	};
</script>

<svelte:head>
	<title>取消預約｜JO造型髮藝</title>
</svelte:head>

<SitePage current="cancel">
	<main class="mx-auto w-full max-w-xl px-4 py-10 sm:px-6 lg:max-w-2xl lg:py-16">
		<PagePhoto
			src="/images/salon-still.jpg"
			alt="亞麻布上的剪刀、木梳與咖啡杯"
		/>
		<div class="mt-6 rounded-3xl border border-[#e3d5c8] bg-white p-6 shadow-sm sm:p-8">
			<p class="text-xs tracking-[0.2em] text-[#8e9a86] uppercase">專屬取消連結</p>
			<h1 class="mt-2 font-serif text-3xl">
				{isCancelled ? '預約已取消' : '取消這筆預約'}
			</h1>
			<p class="mt-2 text-sm text-[#7c827e]">
				{isCancelled ? '此時段已釋出。' : '確認下面的預約無誤後，再按取消。'}
			</p>

			<div class="mt-6 space-y-3 text-sm sm:text-base">
				<div class="flex justify-between gap-3">
					<span class="text-[#8a908c]">顧客</span>
					<span class="font-medium">{booking.customerName}</span>
				</div>
				<div class="flex justify-between gap-3">
					<span class="text-[#8a908c]">服務</span>
					<span class="text-right font-medium">{booking.serviceType}</span>
				</div>
				<div class="flex justify-between gap-3">
					<span class="text-[#8a908c]">時間</span>
					<span class="text-right font-medium">{formatDateTime(booking.appointmentDate)}</span>
				</div>
				{#if booking.phone}
					<div class="flex justify-between gap-3">
						<span class="text-[#8a908c]">手機</span>
						<span class="font-medium">{booking.phone}</span>
					</div>
				{/if}
				{#if (booking.partySize ?? 1) > 1}
					<div class="flex justify-between gap-3">
						<span class="text-[#8a908c]">人數</span>
						<span class="font-medium">{booking.partySize} 人</span>
					</div>
				{/if}
			</div>

			{#if form && 'message' in form && form.message}
				<p class="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{form.message}</p>
			{/if}

			{#if !isCancelled}
				{#if !confirming}
					<button
						type="button"
						class="mt-6 w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
						on:click={() => (confirming = true)}
					>
						取消這筆預約
					</button>
				{:else}
					<form
						method="POST"
						action="?/cancel"
						class="mt-6 rounded-2xl border border-red-100 bg-red-50/60 p-4"
						use:enhance={() => {
							cancelling = true;
							return async ({ update }) => {
								await update();
								cancelling = false;
							};
						}}
					>
						<p class="text-sm font-medium text-[#8f5e52]">確定要取消這筆預約嗎？時段會立刻釋出。</p>
						<div class="mt-4 grid gap-3 sm:grid-cols-2">
							<button
								type="button"
								class="rounded-xl border border-[#e3d5c8] bg-white px-4 py-3 text-sm"
								on:click={() => (confirming = false)}
								disabled={cancelling}
							>
								先不要
							</button>
							<button
								type="submit"
								disabled={cancelling}
								class="rounded-xl bg-red-600 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
							>
								{cancelling ? '取消中…' : '確認取消'}
							</button>
						</div>
					</form>
				{/if}
			{:else}
				<p class="mt-6 text-sm text-[#7c827e]">歡迎重新預約。</p>
			{/if}

			<a
				href={resolve('/')}
				class="mt-4 flex w-full items-center justify-center rounded-xl bg-[#8e9a86] px-4 py-3 text-sm font-medium text-white"
			>
				回到預約頁
			</a>
		</div>
	</main>
</SitePage>

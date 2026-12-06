<script lang="ts">
	import { onMount } from 'svelte';
	import { fade, slide, scale } from 'svelte/transition';
	import { resolve } from '$app/paths';
	import PagePhoto from '$lib/components/PagePhoto.svelte';
	import SitePage from '$lib/components/SitePage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let profile = $state<{ displayName?: string } | null>(null);
	let accessToken = $state('');
	let error = $state('');
	let bookings = $state<any[]>([]);
	let loading = $state(true);
	let authMode = $state<'loading' | 'line' | 'web'>('loading');

	let cancellingId = $state<string | null>(null);
	let showConfirmModal = $state(false);
	let appointmentToCancel = $state<any>(null);
	let cancelNotice = $state('');
	let lineLiff = $state<{ login: (options?: { redirectUri?: string }) => void } | null>(null);

	const displayName = $derived(profile?.displayName || data.auth?.name || '');
	const isAuthed = $derived(
		Boolean(profile || data.auth?.provider === 'line' || data.auth?.provider === 'guest')
	);
	const isGuest = $derived(data.auth?.provider === 'guest' && !profile);

	const syncLineSession = async () => {
		if (!accessToken) {
			throw new Error('缺少 LINE access token，請重新登入後再試。');
		}

		const res = await fetch('/api/auth/session', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ accessToken })
		});
		const json = (await res.json()) as { success: boolean; message?: string };
		if (!res.ok || !json.success) {
			throw new Error(json.message || 'LINE 驗證失敗');
		}
	};

	const fetchBookings = async () => {
		try {
			const res = await fetch('/api/bookings');
			const json = (await res.json()) as { bookings: any[] };
			bookings = json.bookings || [];
		} catch (err) {
			console.error('Failed to fetch bookings:', err);
		} finally {
			loading = false;
		}
	};

	const loginWithLine = () => {
		lineLiff?.login({ redirectUri: window.location.href });
	};

	onMount(async () => {
		if (data.auth?.provider === 'line' || data.auth?.provider === 'guest') {
			authMode = data.auth.provider === 'line' ? 'line' : 'web';
			await fetchBookings();
		}

		try {
			const liffModule = await import('@line/liff');
			const liff = liffModule.default;
			lineLiff = liff;
			await liff.init({ liffId: '2009342816-q0rukZhq' });

			if (liff.isInClient() || liff.isLoggedIn()) {
				authMode = 'line';
				if (liff.isLoggedIn()) {
					profile = await liff.getProfile();
					accessToken = liff.getAccessToken() || '';
					await syncLineSession();
					await fetchBookings();
				} else {
					liff.login();
				}
				return;
			}

			authMode = 'web';
			if (!isAuthed) loading = false;
		} catch (err: any) {
			authMode = 'web';
			loading = false;
			if (!data.auth) error = err.message;
		}
	});

	const cancelBooking = async (appointmentId: string) => {
		cancellingId = appointmentId;
		cancelNotice = '';
		try {
			const res = await fetch('/api/bookings', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ appointmentId })
			});
			const result = (await res.json()) as { success: boolean; message?: string };
			if (!res.ok || !result.success) {
				throw new Error(result.message || '取消失敗，請稍後再試');
			}
			bookings = bookings.map((b) =>
				b.id === appointmentId ? { ...b, status: 'cancelled' } : b
			);
			cancelNotice = '預約已取消，時段已釋出。';
		} catch (err: any) {
			console.error('Failed to cancel booking:', err);
			cancelNotice = err?.message || '取消失敗，請稍後再試';
		} finally {
			cancellingId = null;
			showConfirmModal = false;
			appointmentToCancel = null;
		}
	};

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

	const isPast = (dateStr: string) => {
		const now = new Date();
		const [datePart, timePart] = dateStr.split('T');
		const [y, m, d] = datePart.split('-').map(Number);
		const [hh, mm] = timePart.split(':').map(Number);
		const appointmentTime = new Date(y, m - 1, d, hh, mm);
		return appointmentTime < now;
	};

	const upcomingBookings = $derived(
		bookings
			.filter((b) => !isPast(b.appointmentDate) && b.status === 'confirmed')
			.sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate))
	);

	const pastBookings = $derived(
		bookings
			.filter((b) => isPast(b.appointmentDate) || b.status === 'cancelled')
			.sort((a, b) => b.appointmentDate.localeCompare(a.appointmentDate))
	);

	const openConfirmModal = (booking: any) => {
		appointmentToCancel = booking;
		showConfirmModal = true;
	};

	const closeConfirmModal = () => {
		if (cancellingId) return;
		showConfirmModal = false;
		appointmentToCancel = null;
	};
</script>

<svelte:head>
	<title>取消預約 | Jo造型髮藝</title>
</svelte:head>

<SitePage current="cancel">
	<main class="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
		<PagePhoto
			src="/images/salon-interior.jpg"
			alt="安靜的沙龍座位，木椅、鼠尾草綠布與灰霧藍花瓶"
		/>
		<div class="mt-8 flex flex-wrap items-end justify-between gap-3">
			<div>
				<h1
					class="font-serif text-3xl font-semibold tracking-wide md:text-4xl"
				>
					取消預約
				</h1>
				<p class="mt-2 max-w-2xl text-sm leading-relaxed text-[#7c827e]">
					{#if isGuest}
						這是此瀏覽器的訪客預約。換了手機或電腦時，請改用預約成功頁的專屬連結。
					{:else if profile || data.auth?.provider === 'line'}
						選擇即將到來的預約，按「取消這筆預約」。確認後時段才會釋出。
					{:else}
						LINE 熟客請用 LINE 登入。網頁訪客請使用當初的瀏覽器，或預約成功頁的專屬連結。
					{/if}
				</p>
			</div>
			{#if displayName}
				<span class="text-sm text-gray-600">{displayName}</span>
			{/if}
		</div>
		{#if authMode === 'loading' || (loading && isAuthed)}
			<div class="flex flex-col items-center justify-center py-20 text-gray-500">
				<div
					class="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-[#8e9a86] border-t-transparent"
				></div>
				<p>載入中...</p>
			</div>
		{:else if error && !isAuthed}
			<div class="mb-6 rounded-xl border border-red-100 bg-red-50 p-4 text-red-600">
				<p class="font-medium">發生錯誤</p>
				<p class="text-sm opacity-90">{error}</p>
			</div>
		{:else if !isAuthed}
			<div class="mt-6 grid gap-4 md:grid-cols-2">
				<section class="rounded-2xl border border-[#e3d5c8] bg-white p-6 shadow-sm">
					<h2 class="text-lg font-semibold">LINE 熟客</h2>
					<p class="mt-2 text-sm leading-relaxed text-[#7c827e]">
						用官方帳號圖文選單的「我的預約」開啟，或在這裡用 LINE 登入。登入後就能取消即將到來的預約。
					</p>
					<button
						type="button"
						class="mt-4 rounded-xl bg-[#3a3f3e] px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
						onclick={loginWithLine}
						disabled={!lineLiff}
					>
						{lineLiff ? '用 LINE 登入後取消' : '正在準備 LINE 登入…'}
					</button>
				</section>
				<section class="rounded-2xl border border-[#e3d5c8] bg-white p-6 shadow-sm">
					<h2 class="text-lg font-semibold">網頁訪客</h2>
					<p class="mt-2 text-sm leading-relaxed text-[#7c827e]">
						若還是當初預約的瀏覽器，重新整理後會列出預約。換了裝置時，請打開預約成功頁保存的專屬連結，連結裡就能取消。
					</p>
					<p class="mt-3 text-sm text-[#8a908c]">系統不會只用手機號碼把預約列出來。</p>
				</section>
			</div>
		{:else}
			{#if cancelNotice}
				<div
					class="mb-4 rounded-2xl border border-[#d5e0d2] bg-[#e7ede4] px-4 py-3 text-sm text-[#5f6e58]"
					transition:fade
				>
					<p>{cancelNotice}</p>
					<a href={resolve('/')} class="mt-2 inline-flex text-sm font-medium text-[#3a3f3e] underline">
						重新預約
					</a>
				</div>
			{/if}

			{#if upcomingBookings.length === 0 && pastBookings.length === 0}
				<div
					class="rounded-2xl border border-dashed border-[#e3d5c8] bg-white p-10 text-center text-[#7c827e]"
				>
					目前沒有預約紀錄
				</div>
			{/if}

			{#if upcomingBookings.length > 0}
				<section class="mb-8" transition:fade>
					<h2 class="text-sm font-semibold tracking-wide text-[#6e7c68]">即將到來</h2>
					<div class="mt-3 grid gap-3 lg:grid-cols-2">
						{#each upcomingBookings as booking (booking.id)}
							<div class="rounded-2xl border border-[#e3d5c8] bg-white p-5 shadow-sm" transition:slide>
								<h3 class="text-base font-medium">{booking.serviceType}</h3>
								<p class="mt-1 text-sm text-[#7c827e]">
									{formatDateTime(booking.appointmentDate)}
								</p>
								{#if booking.partySize > 1}
									<p class="mt-1 text-xs text-[#949a96]">{booking.partySize} 人</p>
								{/if}
								<button
									type="button"
									class="mt-4 w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 sm:w-auto"
									onclick={() => openConfirmModal(booking)}
									disabled={cancellingId === booking.id}
								>
									取消這筆預約
								</button>
							</div>
						{/each}
					</div>
				</section>
			{/if}

			{#if pastBookings.length > 0}
				<section class="space-y-3" transition:fade>
					<h2 class="text-sm font-semibold tracking-wide text-[#6e7c68]">歷史／已取消</h2>
					{#each pastBookings as booking (booking.id)}
						<div class="rounded-2xl border border-[#e7ddd3] bg-[#fbf9f6] p-4" transition:slide>
							<div class="flex items-start justify-between gap-3">
								<div>
									<h3
										class="text-sm font-medium text-gray-600"
										class:line-through={booking.status === 'cancelled'}
									>
										{booking.serviceType}
									</h3>
									<p class="mt-1 text-sm text-[#949a96]">
										{formatDateTime(booking.appointmentDate)}
									</p>
								</div>
								{#if booking.status === 'cancelled'}
									<span class="text-xs text-red-500">已取消</span>
								{/if}
							</div>
						</div>
					{/each}
				</section>
			{/if}

			<div class="mt-8 grid gap-3 sm:max-w-xl sm:grid-cols-2">
				<a
					href={resolve('/')}
					class="rounded-xl bg-[#3a3f3e] px-4 py-3 text-center text-sm font-medium text-white"
				>
					前往預約
				</a>
				<a
					href={resolve('/home')}
					class="rounded-xl border border-[#e3d5c8] bg-white px-4 py-3 text-center text-sm font-medium text-[#3a3f3e]"
				>
					回到官網首頁
				</a>
			</div>
		{/if}
	</main>
</SitePage>

{#if showConfirmModal && appointmentToCancel}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6"
		transition:fade
		onclick={closeConfirmModal}
		onkeydown={(e) => e.key === 'Escape' && closeConfirmModal()}
		role="presentation"
	>
		<div
			class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
			transition:scale
			onclick={(e) => e.stopPropagation()}
			onkeydown={(e) => e.stopPropagation()}
			role="dialog"
			aria-modal="true"
			tabindex="-1"
		>
			<h3 class="text-lg font-semibold">確認取消預約？</h3>
			<p class="mt-2 text-sm text-[#7c827e]">
				{appointmentToCancel.serviceType}<br />
				{formatDateTime(appointmentToCancel.appointmentDate)}
			</p>
			<div class="mt-6 flex gap-3">
				<button
					type="button"
					class="flex-1 rounded-xl border border-[#e3d5c8] px-4 py-3 text-sm"
					onclick={closeConfirmModal}
					disabled={Boolean(cancellingId)}
				>
					返回
				</button>
				<button
					type="button"
					class="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm text-white disabled:opacity-50"
					onclick={() => cancelBooking(appointmentToCancel.id)}
					disabled={cancellingId === appointmentToCancel.id}
				>
					{cancellingId === appointmentToCancel.id ? '取消中…' : '確認取消'}
				</button>
			</div>
		</div>
	</div>
{/if}

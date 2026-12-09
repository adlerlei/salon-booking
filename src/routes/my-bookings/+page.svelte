<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { fade, slide } from 'svelte/transition';
	import SitePage from '$lib/components/SitePage.svelte';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const shop = $derived((page.data?.shopContext as PublicShopContext | undefined) ?? null);
	const basePath = $derived(shop?.basePath || '');
	const lineEnabled = $derived(shop?.lineEnabled ?? true);

	let profile = $state<{ displayName?: string; pictureUrl?: string } | null>(null);
	let accessToken = $state('');
	let error = $state('');
	let bookings = $state<any[]>([]);
	let loading = $state(true);
	let authMode = $state<'loading' | 'line' | 'web'>('loading');

	let cancellingId = $state<string | null>(null);
	let appointmentToCancel = $state<any>(null);
	let cancelNotice = $state('');
	let cancelNoticeIsError = $state(false);
	let lineLiff = $state<{ login: (options?: { redirectUri?: string }) => void } | null>(null);
	let confirmDialogEl = $state<HTMLDialogElement | null>(null);
	let pressedOutsideDialog = false;

	const displayName = $derived(profile?.displayName || data.auth?.name || '');
	const isAuthed = $derived(
		Boolean(profile || data.auth?.provider === 'line' || data.auth?.provider === 'guest')
	);
	const isGuest = $derived(data.auth?.provider === 'guest' && !profile);

	const syncLineSession = async () => {
		if (!accessToken) {
			throw new Error('缺少 LINE access token，請重新登入後再試。');
		}

		const res = await fetch(shopHref(basePath, '/api/auth/session'), {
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
			const res = await fetch(shopHref(basePath, '/api/bookings'));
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

		if (!lineEnabled) {
			authMode = 'web';
			loading = false;
			return;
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
		cancelNoticeIsError = false;
		try {
			const res = await fetch(shopHref(basePath, '/api/bookings'), {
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
			cancelNotice = '預約已取消，該時段已即時釋出。';
		} catch (err: any) {
			console.error('Failed to cancel booking:', err);
			cancelNotice = err?.message || '取消失敗，請稍後再試';
			cancelNoticeIsError = true;
		} finally {
			cancellingId = null;
			confirmDialogEl?.close();
			appointmentToCancel = null;
		}
	};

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
		confirmDialogEl?.showModal();
	};

	const closeConfirmModal = () => {
		if (cancellingId) return;
		confirmDialogEl?.close();
	};

	const isOutsideDialog = (e: PointerEvent, dialog: HTMLDialogElement) => {
		const r = dialog.getBoundingClientRect();
		return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
	};
</script>

<svelte:head>
	<title>取消預約 | JO造型髮藝</title>
</svelte:head>

<SitePage
	current="cancel"
	userDisplayName={displayName}
	userPictureUrl={profile?.pictureUrl || ''}
>
	<main class="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<span class="inline-flex items-center gap-1.5 rounded-full border border-[#EBCFD2] bg-[#FAF0F1] px-3 py-1 text-xs font-medium text-[#B05E65]">
					<span class="h-1.5 w-1.5 rounded-full bg-[#D4848A]" aria-hidden="true"></span>
					Manage Bookings
				</span>
				<h1 class="mt-3 text-3xl font-bold tracking-tight text-[#2B2D30] sm:text-4xl">
					取消預約
				</h1>
				<p class="mt-2 max-w-2xl text-sm leading-relaxed text-[#5E636A]">
					{#if isGuest}
						這是此瀏覽器的訪客預約紀錄。若更換手機或電腦，請改用預約成功頁保存的專屬連結。
					{:else if profile || data.auth?.provider === 'line'}
						選擇即將到來的預約並點選「取消這筆預約」，確認後時段將立即釋出。
					{:else}
						LINE 熟客請用 LINE 登入。網頁訪客請使用當初預約的瀏覽器，或開啟專屬管理連結。
					{/if}
				</p>
			</div>
		</div>

		<div class="mt-8">
			{#if authMode === 'loading' || (loading && isAuthed)}
				<div class="bento-card flex flex-col items-center justify-center py-20 text-[#5E636A]">
					<div
						class="mb-4 h-9 w-9 animate-spin rounded-full border-[3px] border-[#5B85A6] border-t-transparent"
					></div>
					<p class="text-sm font-medium">正在載入您的預約紀錄...</p>
				</div>
			{:else if error && !isAuthed}
				<div class="bento-card border-[#EBCFD2] bg-[#FAF0F1] p-5 text-[#B05E65]">
					<p class="font-bold">發生錯誤</p>
					<p class="mt-1 text-sm">{error}</p>
				</div>
			{:else if !isAuthed}
				<div class="grid gap-5 md:grid-cols-2">
					<section class="bento-card overflow-hidden">
						<div class="h-1.5 w-full bg-[#5B85A6]"></div>
						<div class="p-6">
							<span class="inline-flex rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-medium text-[#3F6686]">
								LINE 熟客
							</span>
							<h2 class="mt-3 text-xl font-bold text-[#2B2D30]">LINE 登入查詢與取消</h2>
							<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
								透過官方帳號圖文選單「我的預約」開啟，或直接在此登入 LINE 帳號，即可取消即將到來的預約。
							</p>
							<button
								type="button"
								class="mt-5 inline-flex items-center rounded-2xl bg-[#2B2D30] px-5 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#1B1D1F] disabled:opacity-50"
								onclick={loginWithLine}
								disabled={!lineLiff}
							>
								{lineLiff ? '用 LINE 登入後取消' : '正在準備 LINE 登入…'}
							</button>
						</div>
					</section>

					<section class="bento-card overflow-hidden">
						<div class="h-1.5 w-full bg-[#8E82B5]"></div>
						<div class="p-6">
							<span class="inline-flex rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-3 py-1 text-xs font-medium text-[#6A5D93]">
								網頁訪客
							</span>
							<h2 class="mt-3 text-xl font-bold text-[#2B2D30]">瀏覽器或專屬連結取消</h2>
							<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
								若仍使用當初預約的同一瀏覽器，重新整理即可列出預約。若換了裝置，請打開預約成功頁保存的專屬管理連結。
							</p>
							<p class="mt-4 rounded-xl bg-[#F9F7F3] px-3.5 py-2.5 text-xs text-[#848990]">
								為保障隱私，系統不會只用手機號碼公開列出全部預約。
							</p>
						</div>
					</section>
				</div>
			{:else}
				{#if cancelNotice}
					<div
						class="mb-6 rounded-2xl border px-5 py-4 text-sm {cancelNoticeIsError
							? 'border-[#EBCFD2] bg-[#FAF0F1] text-[#B05E65]'
							: 'border-[#C9DAE8] bg-[#EDF3F8] text-[#3F6686]'}"
						transition:fade
					>
						<p class="font-medium">{cancelNotice}</p>
						{#if !cancelNoticeIsError}
							<a href={shopHref(basePath, '/')} class="mt-2 inline-flex font-medium text-[#2B2D30] underline">
								重新預約其他時段 →
							</a>
						{/if}
					</div>
				{/if}

				{#if upcomingBookings.length === 0 && pastBookings.length === 0}
					<div class="bento-card border-dashed px-6 py-14 text-center text-sm text-[#5E636A]">
						目前沒有任何預約紀錄
					</div>
				{/if}

				{#if upcomingBookings.length > 0}
					<section class="mb-10" transition:fade>
						<div class="mb-3 flex items-center gap-2">
							<span class="h-2 w-2 rounded-full bg-[#5B85A6]"></span>
							<h2 class="text-sm font-bold tracking-wide text-[#3F6686]">即將到來的預約</h2>
						</div>
						<div class="grid gap-4 lg:grid-cols-2">
							{#each upcomingBookings as booking (booking.id)}
								<div class="bento-card overflow-hidden" transition:slide>
									<div class="h-1 w-full bg-[#5B85A6]"></div>
									<div class="p-5 sm:p-6">
										<div class="flex items-start justify-between gap-3">
											<div>
												<h3 class="text-lg font-bold text-[#2B2D30]">{booking.serviceType}</h3>
												<p class="mt-1.5 text-sm text-[#5E636A]">
													{formatDateTime(booking.appointmentDate)}
												</p>
											</div>
											{#if booking.partySize > 1}
												<span class="shrink-0 rounded-full border border-[#E3D7CB] bg-[#F6F1EC] px-2.5 py-0.5 text-xs font-medium text-[#735E4D]">
													{booking.partySize} 人同行
												</span>
											{/if}
										</div>
										<button
											type="button"
											class="mt-5 w-full rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-2.5 text-sm font-medium text-[#B05E65] transition-colors hover:bg-[#F5E2E4] sm:w-auto"
											onclick={() => openConfirmModal(booking)}
											disabled={cancellingId === booking.id}
										>
											取消這筆預約
										</button>
									</div>
								</div>
							{/each}
						</div>
					</section>
				{/if}

				{#if pastBookings.length > 0}
					<section class="space-y-3" transition:fade>
						<div class="mb-3 flex items-center gap-2">
							<span class="h-2 w-2 rounded-full bg-[#848990]"></span>
							<h2 class="text-sm font-bold tracking-wide text-[#5E636A]">歷史／已取消</h2>
						</div>
						<div class="grid gap-3 md:grid-cols-2">
							{#each pastBookings as booking (booking.id)}
								<div class="rounded-2xl border border-[#E5E0D8] bg-[#FCFBF8] p-4" transition:slide>
									<div class="flex items-start justify-between gap-3">
										<div>
											<h3
												class="text-sm font-medium text-[#5E636A]"
												class:line-through={booking.status === 'cancelled'}
											>
												{booking.serviceType}
											</h3>
											<p class="mt-1 text-xs text-[#848990]">
												{formatDateTime(booking.appointmentDate)}
											</p>
										</div>
										{#if booking.status === 'cancelled'}
											<span class="shrink-0 rounded-full border border-[#EBCFD2] bg-[#FAF0F1] px-2.5 py-0.5 text-[11px] font-medium text-[#B05E65]">
												已取消
											</span>
										{:else}
											<span class="shrink-0 rounded-full bg-[#F4F0E8] px-2.5 py-0.5 text-[11px] font-medium text-[#848990]">
												已結束
											</span>
										{/if}
									</div>
								</div>
							{/each}
						</div>
					</section>
				{/if}

				<div class="mt-8 flex flex-wrap gap-3">
					<a
						href={shopHref(basePath, '/')}
						class="rounded-2xl bg-[#2B2D30] px-6 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#1B1D1F]"
					>
						前往線上預約
					</a>
					<a
						href={shopHref(basePath, '/home')}
						class="rounded-2xl border border-[#E5E0D8] bg-white px-6 py-3 text-sm font-medium text-[#2B2D30] transition-colors hover:bg-[#F4F0E8]"
					>
						回到官網首頁
					</a>
				</div>
			{/if}
		</div>
	</main>
</SitePage>

<dialog
	bind:this={confirmDialogEl}
	aria-labelledby="cancel-dialog-title"
	oncancel={(e) => {
		if (cancellingId) e.preventDefault();
	}}
	onclose={() => {
		if (!cancellingId) appointmentToCancel = null;
	}}
	onpointerdown={(e) => {
		if (confirmDialogEl) pressedOutsideDialog = isOutsideDialog(e, confirmDialogEl);
	}}
	onpointerup={(e) => {
		if (confirmDialogEl && pressedOutsideDialog && isOutsideDialog(e, confirmDialogEl) && !cancellingId) {
			confirmDialogEl.close();
		}
		pressedOutsideDialog = false;
	}}
	class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl border border-[#E5E0D8] bg-white p-6 text-[#2B2D30] shadow-xl"
>
	{#if appointmentToCancel}
		<span class="inline-flex rounded-full border border-[#EBCFD2] bg-[#FAF0F1] px-2.5 py-0.5 text-xs font-medium text-[#B05E65]">
			取消確認
		</span>
		<h2 id="cancel-dialog-title" class="mt-3 text-lg font-bold text-[#2B2D30]">
			確定要取消這筆預約？
		</h2>
		<p class="mt-2 rounded-xl bg-[#F9F7F3] p-3.5 text-sm leading-relaxed text-[#5E636A]">
			<strong class="block font-medium text-[#2B2D30]">{appointmentToCancel.serviceType}</strong>
			{formatDateTime(appointmentToCancel.appointmentDate)}
		</p>
		<p class="mt-3 text-xs text-[#848990]">確認後該時段將立即釋出給其他顧客預約。</p>
		<div class="mt-6 flex gap-3">
			<!-- svelte-ignore a11y_autofocus -->
			<button
				type="button"
				autofocus
				class="flex-1 rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm font-medium text-[#2B2D30] transition-colors hover:bg-[#F4F0E8]"
				onclick={closeConfirmModal}
				disabled={Boolean(cancellingId)}
			>
				先不要
			</button>
			<button
				type="button"
				class="flex-1 rounded-xl bg-[#B05E65] px-4 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#984A51] disabled:opacity-50"
				onclick={() => cancelBooking(appointmentToCancel.id)}
				disabled={cancellingId === appointmentToCancel.id}
			>
				{cancellingId === appointmentToCancel.id ? '取消中…' : '確認取消'}
			</button>
		</div>
	{/if}
</dialog>

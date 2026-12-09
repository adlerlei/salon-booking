<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { fade, slide } from 'svelte/transition';
	import SitePage from '$lib/components/SitePage.svelte';
	import { salonServices, serviceGroups } from '$lib/services';
	import { shopHref } from '$lib/shopPath';
	import type { PageData } from './$types';

	export let data: PageData;

	type AuthMode = 'loading' | 'line' | 'web';
	type WebProfile = {
		provider: 'guest' | 'line';
		displayName: string;
		pictureUrl?: string;
		phone?: string;
	};

	let authMode: AuthMode = 'loading';
	let profile: any = null;
	let webProfile: WebProfile | null = null;
	let accessToken = '';
	let guestPhone = '';
	let guestName = '';
	let guestSubmitting = false;
	let error = '';
	let isSubmitting = false;
	let isMarqueePaused = false;

	$: activeDisplayName =
		profile?.displayName || webProfile?.displayName || data.auth?.name || '';
	$: authProviderValue = profile
		? 'line'
		: webProfile?.provider || data.auth?.provider || '';
	$: canSubmitBooking = Boolean(
		(authProviderValue === 'line' && accessToken) ||
			(authProviderValue === 'guest' &&
				guestName &&
				(guestPhone || data.auth?.phone || webProfile?.phone)) ||
			(data.auth?.provider === 'line' || data.auth?.provider === 'guest')
	);
	$: showBookingForm = Boolean(profile || webProfile || data.auth);

	const handleEnhance = () => {
		isSubmitting = true;
		return async ({ result }: { result: any }) => {
			if (result.type === 'success' && result.data?.success) {
				const d = result.data;
				const params = new URLSearchParams({
					service: d.service,
					date: d.date,
					name: d.name,
					duration: d.duration,
					partySize: d.partySize || '1'
				});
				if (d.manageToken) params.set('token', d.manageToken);
				await goto(`${shopHref(data.shopBasePath, '/booking-success')}?${params.toString()}`);
			} else {
				error = result.data?.message || '預約失敗，請稍後再試。';
				isSubmitting = false;
			}
		};
	};

	const applyServerAuth = () => {
		if (!data.auth) return;
		if (data.auth.provider !== 'line' && data.auth.provider !== 'guest') return;
		webProfile = {
			provider: data.auth.provider,
			displayName: data.auth.name || (data.auth.provider === 'guest' ? '訪客' : 'LINE 使用者'),
			phone: data.auth.phone || undefined
		};
		if (data.auth.phone) guestPhone = data.auth.phone;
		if (data.auth.name) guestName = data.auth.name;
	};

	const loadTurnstile = async (siteKey: string) => {
		if (!siteKey || typeof window === 'undefined') return;
		await new Promise<void>((resolve, reject) => {
			if (document.getElementById('cf-turnstile-script')) {
				resolve();
				return;
			}
			const script = document.createElement('script');
			script.id = 'cf-turnstile-script';
			script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
			script.async = true;
			script.onload = () => resolve();
			script.onerror = () => reject(new Error('Turnstile 載入失敗'));
			document.head.appendChild(script);
		});

		const turnstile = (window as any).turnstile;
		const mount = document.getElementById('turnstile-guest');
		if (!turnstile || !mount) return;
		mount.innerHTML = '';
		turnstile.render(mount, {
			sitekey: siteKey,
			callback: (token: string) => {
				turnstileToken = token;
			},
			'expired-callback': () => {
				turnstileToken = '';
			}
		});
	};

	const submitGuestAuth = async () => {
		guestSubmitting = true;
		error = '';
		try {
			if (!guestName.trim()) {
				throw new Error('請填寫稱呼／姓名');
			}
			if (data.turnstileEnabled && !turnstileToken) {
				throw new Error('請先完成防機器人驗證');
			}
			const res = await fetch(shopHref(data.shopBasePath, '/api/auth/guest'), {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					phone: guestPhone,
					name: guestName.trim(),
					turnstileToken
				})
			});
			const json = (await res.json()) as {
				success: boolean;
				message?: string;
				name?: string;
				phone?: string;
			};
			if (!res.ok || !json.success) {
				throw new Error(json.message || '訪客驗證失敗');
			}
			webProfile = {
				provider: 'guest',
				displayName: json.name || guestName.trim(),
				phone: json.phone
			};
			turnstileToken = '';
		} catch (err: any) {
			error = err.message || '訪客驗證失敗';
		} finally {
			guestSubmitting = false;
		}
	};

	onMount(async () => {
		applyServerAuth();

		try {
			const res = await fetch(shopHref(data.shopBasePath, '/api/closures'));
			if (res.ok) {
				const json = (await res.json()) as { closures: Closure[] };
				freshClosures = json.closures;
			}
		} catch {}

		if (!data.lineEnabled) {
			authMode = 'web';
			if (!webProfile && data.turnstileEnabled && data.turnstileSiteKey) {
				try {
					await loadTurnstile(data.turnstileSiteKey);
				} catch {
					// ignore; server will enforce
				}
			}
			return;
		}

		try {
			const liffModule = await import('@line/liff');
			const liff = liffModule.default;
			await liff.init({ liffId: '2009342816-q0rukZhq' });

			if (liff.isInClient()) {
				authMode = 'line';
				if (liff.isLoggedIn()) {
					profile = await liff.getProfile();
					accessToken = liff.getAccessToken() || '';
					await fetch(shopHref(data.shopBasePath, '/api/auth/session'), {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({ accessToken })
					});
				} else {
					liff.login();
				}
				return;
			}

			authMode = 'web';
			if (liff.isLoggedIn()) {
				profile = await liff.getProfile();
				accessToken = liff.getAccessToken() || '';
				authMode = 'line';
				await fetch(shopHref(data.shopBasePath, '/api/auth/session'), {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ accessToken })
				});
				return;
			}

			if (!webProfile && data.turnstileEnabled && data.turnstileSiteKey) {
				await loadTurnstile(data.turnstileSiteKey);
			}
		} catch (err: any) {
			authMode = 'web';
			if (!webProfile) {
				console.warn('LIFF init skipped for web booking:', err?.message || err);
			}
			if (data.turnstileEnabled && data.turnstileSiteKey) {
				try {
					await loadTurnstile(data.turnstileSiteKey);
				} catch {
					// ignore; server will still enforce when configured
				}
			}
		}
	});

	const services = salonServices;
	let turnstileToken = '';

	// Party size and per-person service selection
	let partySize = 1;
	let selectedServices: ((typeof services)[0] | null)[] = [null];

	const handlePartySizeChange = (n: number) => {
		partySize = n;
		selectedServices = Array(n).fill(null);
	};

	$: allServicesSelected = selectedServices.every((s) => s !== null);
	$: totalDuration = selectedServices.reduce((sum, s) => sum + (s?.duration || 0), 0);
	$: servicesJsonValue = allServicesSelected
		? JSON.stringify(selectedServices.map((s) => ({ service: s!.name, duration: s!.duration })))
		: '';
	$: serviceSummary =
		selectedServices
			.filter((s) => s !== null)
			.map((s) => s!.name)
			.join('・') || '';

	// Closures
	type Closure = {
		date: string;
		startTime: string | null;
		endTime: string | null;
		reason: string | null;
	};
	let freshClosures: Closure[] | null = null;
	$: closureList = (freshClosures ?? data?.closures ?? []) as Closure[];

	const isFullDayClosure = (c: Closure) => !c.startTime && !c.endTime;

	// Dates — calendar view
	const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];
	const todayDate = new Date();
	todayDate.setHours(0, 0, 0, 0);

	const fmtDate = (y: number, m: number, d: number) =>
		`${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

	const todayStr = fmtDate(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());

	let calViewYear = todayDate.getFullYear();
	let calViewMonth = todayDate.getMonth();

	$: calMonthLabel = `${calViewYear} 年 ${calViewMonth + 1} 月`;

	$: calendarRows = (() => {
		const firstDay = new Date(calViewYear, calViewMonth, 1).getDay();
		const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
		const rows: (number | null)[][] = [];
		let row: (number | null)[] = [];
		for (let i = 0; i < firstDay; i++) row.push(null);
		for (let d = 1; d <= daysInMonth; d++) {
			row.push(d);
			if (row.length === 7) {
				rows.push(row);
				row = [];
			}
		}
		if (row.length > 0) {
			while (row.length < 7) row.push(null);
			rows.push(row);
		}
		return rows;
	})();

	const isDatePast = (day: number) => {
		const d = new Date(calViewYear, calViewMonth, day);
		d.setHours(0, 0, 0, 0);
		return d < todayDate;
	};

	const isSunday = (day: number) => new Date(calViewYear, calViewMonth, day).getDay() === 0;

	const calDateStr = (day: number) => fmtDate(calViewYear, calViewMonth, day);

	const calPrevMonth = () => {
		if (calViewMonth === 0) {
			calViewMonth = 11;
			calViewYear--;
		} else calViewMonth--;
	};
	const calNextMonth = () => {
		if (calViewMonth === 11) {
			calViewMonth = 0;
			calViewYear++;
		} else calViewMonth++;
	};

	$: canCalPrev = (() => {
		const prevLast =
			calViewMonth === 0
				? new Date(calViewYear - 1, 11, 31)
				: new Date(calViewYear, calViewMonth, 0);
		prevLast.setHours(0, 0, 0, 0);
		return prevLast >= todayDate;
	})();

	const MAX_FUTURE_DAYS = 30;
	const maxDate = new Date(todayDate);
	maxDate.setDate(maxDate.getDate() + MAX_FUTURE_DAYS);
	const maxDateStr = fmtDate(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate());

	const isBeyondRange = (day: number) => calDateStr(day) > maxDateStr;

	$: canCalNext = (() => {
		const firstNextMonth =
			calViewMonth === 11
				? new Date(calViewYear + 1, 0, 1)
				: new Date(calViewYear, calViewMonth + 1, 1);
		return (
			fmtDate(firstNextMonth.getFullYear(), firstNextMonth.getMonth(), firstNextMonth.getDate()) <=
			maxDateStr
		);
	})();

	let selectedDate = todayStr;
	let selectedTime = '';
	let step = 1;

	const formatSelectedDateDisplay = (ds: string) => {
		const [y, m, d] = ds.split('-').map(Number);
		if (!y || !m || !d) return ds;
		const dt = new Date(y, m - 1, d);
		const weekday = WEEKDAY_LABELS[dt.getDay()];
		return `${m} 月 ${d} 日（週${weekday}）`;
	};

	const generateSlots = () => {
		const slots = [];
		for (let hour = 11; hour <= 20; hour++) {
			slots.push(`${hour}:00`);
			slots.push(`${hour}:30`);
		}
		return slots;
	};
	const allSlots = generateSlots();

	const getCurrentDateTime = () => {
		const now = new Date();
		return {
			date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
			time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
		};
	};

	const timeToMinutes = (timeStr: string) => {
		const [h, m] = timeStr.split(':').map(Number);
		return h * 60 + m;
	};

	const formatTime12h = (timeStr: string) => {
		const [h, m] = timeStr.split(':').map(Number);
		const period = h < 12 ? '上午' : '下午';
		const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
		return `${period} ${hour12}:${String(m).padStart(2, '0')}`;
	};

	$: availableSlots = allSlots.map((slot) => {
		if (!allServicesSelected) return { time: slot, available: false };

		const slotMinutes = timeToMinutes(slot);
		const endSlotMinutes = slotMinutes + totalDuration;
		const now = getCurrentDateTime();

		if (endSlotMinutes > 21 * 60) return { time: slot, available: false };

		if (selectedDate === now.date && slotMinutes <= timeToMinutes(now.time)) {
			return { time: slot, available: false };
		}

		const dateClosures = closureList.filter((c) => c.date === selectedDate);

		if (dateClosures.some((c) => !c.startTime && !c.endTime)) {
			return { time: slot, available: false };
		}

		for (const c of dateClosures) {
			if (!c.startTime || !c.endTime) continue;
			const cStart = timeToMinutes(c.startTime);
			const cEnd = timeToMinutes(c.endTime);
			if (slotMinutes < cEnd && endSlotMinutes > cStart) {
				return { time: slot, available: false };
			}
		}

		const dateAppointments =
			data?.appointments?.filter((app: any) => app.appointmentDate.startsWith(selectedDate)) || [];

		for (const app of dateAppointments) {
			const appTime = app.appointmentDate.split('T')[1];
			const appStartMins = timeToMinutes(appTime);
			const appEndMins = appStartMins + app.durationMinutes;

			if (slotMinutes < appEndMins && endSlotMinutes > appStartMins) {
				return { time: slot, available: false };
			}
		}

		return { time: slot, available: true };
	});

	$: morningSlots = availableSlots.filter((s) => timeToMinutes(s.time) < 12 * 60);
	$: afternoonSlots = availableSlots.filter((s) => timeToMinutes(s.time) >= 12 * 60);

	$: if (
		closureList.some((c) => c.date === selectedDate && isFullDayClosure(c)) ||
		new Date(selectedDate + 'T00:00:00').getDay() === 0
	) {
		let d = new Date(todayDate);
		let found = false;
		for (let i = 0; i <= MAX_FUTURE_DAYS; i++) {
			const ds = fmtDate(d.getFullYear(), d.getMonth(), d.getDate());
			if (
				d.getDay() !== 0 &&
				!closureList.some((c) => c.date === ds && !c.startTime && !c.endTime)
			) {
				selectedDate = ds;
				found = true;
				break;
			}
			d.setDate(d.getDate() + 1);
		}
		if (!found) selectedDate = todayStr;
	}

	$: {
		if (
			selectedTime &&
			!availableSlots.some((slot) => slot.time === selectedTime && slot.available)
		) {
			selectedTime = '';
		}
	}

	$: selectedDateClosures = closureList.filter((c) => c.date === selectedDate && c.reason);
</script>

<svelte:head>
	<title>{data.shopName || 'JO造型髮藝'} 專屬預約</title>
</svelte:head>

<SitePage
	current="book"
	userDisplayName={activeDisplayName}
	userPictureUrl={profile?.pictureUrl || ''}
	hideFooter={authMode === 'line'}
>
	<main class="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
		{#if data.announcements?.[0]}
			<div
				class="bento-card mb-6 flex overflow-hidden rounded-2xl transition-colors hover:border-[#C9DAE8]"
			>
				<a
					href={shopHref(data.shopBasePath, '/announcements')}
					class="marquee-link flex min-h-12 min-w-0 flex-1 items-center"
				>
					<div class="shrink-0 pl-3 pr-2.5">
						<span class="inline-flex items-center gap-1.5 rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-2.5 py-0.5 text-xs font-medium text-[#3F6686]">
							<span class="h-1.5 w-1.5 rounded-full bg-[#5B85A6]"></span>
							公告
						</span>
					</div>
					<div
						class="marquee-track min-w-0 flex-1 border-l border-[#EFEBE3] py-3 text-sm text-[#2B2D30]"
					>
						<div class="marquee-inner" class:is-paused={isMarqueePaused}>
							<span>{data.announcements[0].content}</span>
							<span aria-hidden="true">{data.announcements[0].content}</span>
						</div>
					</div>
				</a>
				<button
					type="button"
					on:click={() => (isMarqueePaused = !isMarqueePaused)}
					aria-label={isMarqueePaused ? '播放公告輪播' : '暫停公告輪播'}
					class="flex shrink-0 items-center justify-center border-l border-[#EFEBE3] px-3.5 text-[#5E636A] transition-colors hover:bg-[#F4F0E8] hover:text-[#2B2D30]"
				>
					{#if isMarqueePaused}
						<svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
							<path d="M8 5.14v14l11-7-11-7z" />
						</svg>
					{:else}
						<svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
							<path d="M7 5h4v14H7V5zm6 0h4v14h-4V5z" />
						</svg>
					{/if}
				</button>
			</div>
		{/if}

		{#if data.loadError}
			<div class="bento-card mb-6 border-[#ECD6BF] bg-[#FBF3EA] p-5 text-[#B2723E]">
				<p class="font-bold">預約系統暫時無法連線</p>
				<p class="mt-1 text-sm">{data.loadError}</p>
			</div>
		{:else if error && !showBookingForm}
			<div class="bento-card mb-6 border-[#EBCFD2] bg-[#FAF0F1] p-5 text-[#B05E65]">
				<p class="font-bold">發生錯誤</p>
				<p class="mt-1 text-sm">{error}</p>
			</div>
		{:else if authMode === 'loading'}
			<div class="bento-card flex flex-col items-center justify-center py-20 text-[#5E636A]">
				<div
					class="mb-4 h-9 w-9 animate-spin rounded-full border-[3px] border-[#5B85A6] border-t-transparent"
				></div>
				<p class="text-sm font-medium">正在載入預約系統...</p>
			</div>
		{:else if !showBookingForm && authMode === 'web'}
			<div class="bento-card mx-auto max-w-lg overflow-hidden">
				<div class="h-1.5 w-full bg-gradient-to-r from-[#5B85A6] via-[#9A8472] to-[#8E82B5]"></div>
				<div class="p-6 sm:p-8">
					<div class="flex items-center justify-between gap-2">
						<span class="inline-flex items-center gap-1.5 rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-3 py-1 text-xs font-medium text-[#6A5D93]">
							<span class="h-1.5 w-1.5 rounded-full bg-[#8E82B5]"></span>
							網頁訪客預約
						</span>
						<span class="text-xs text-[#848990]">免加入 LINE 即可預約</span>
					</div>

					<h1 class="mt-4 text-2xl font-bold tracking-tight text-[#2B2D30]">開始線上預約</h1>
					<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
						請填寫您的稱呼與手機號碼。預約成功後會提供專屬管理連結，方便日後查看或取消。
					</p>

					{#if error}
						<div class="mt-4 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] p-3 text-sm text-[#B05E65]">
							{error}
						</div>
					{/if}

					<form class="mt-6 space-y-4" on:submit|preventDefault={submitGuestAuth}>
						<label class="block">
							<span class="text-xs font-medium text-[#5E636A]">稱呼／姓名（必填）</span>
							<input
								type="text"
								autocomplete="name"
								placeholder="例如：王小明"
								bind:value={guestName}
								class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FCFBF8] px-4 py-3 text-sm text-[#2B2D30] placeholder:text-[#848990] focus:border-[#9A8472] focus:bg-white focus:ring-2 focus:ring-[#9A8472]/15 focus:outline-none"
								required
							/>
						</label>

						<label class="block">
							<span class="text-xs font-medium text-[#5E636A]">手機號碼（必填）</span>
							<input
								type="tel"
								inputmode="numeric"
								autocomplete="tel"
								placeholder="09xxxxxxxx"
								bind:value={guestPhone}
								class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FCFBF8] px-4 py-3 text-sm text-[#2B2D30] placeholder:text-[#848990] focus:border-[#9A8472] focus:bg-white focus:ring-2 focus:ring-[#9A8472]/15 focus:outline-none"
								required
							/>
						</label>

						{#if data.turnstileEnabled && data.turnstileSiteKey}
							<div id="turnstile-guest" class="flex justify-center pt-1"></div>
						{/if}

						<button
							type="submit"
							disabled={guestSubmitting}
							class="w-full rounded-2xl bg-[#2B2D30] px-5 py-3.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#1B1D1F] disabled:cursor-not-allowed disabled:opacity-50"
						>
							{guestSubmitting ? '驗證中…' : '繼續選擇服務與時段 →'}
						</button>

						<div class="flex flex-col gap-2 border-t border-[#EFEBE3] pt-4 text-xs text-[#848990]">
							<p class="leading-relaxed">
								{#if data.lineEnabled}
									小提醒：預約成功後請保存專屬管理連結；若您是官方 LINE 熟客，可從圖文選單直接開啟，免填資料。
								{:else}
									小提醒：預約成功後請保存專屬管理連結，方便日後查看或取消。
								{/if}
							</p>
							<a href={shopHref(data.shopBasePath, '/my-bookings')} class="w-fit font-medium text-[#B05E65] hover:underline">
								已經預約，我要取消 →
							</a>
						</div>
					</form>
				</div>
			</div>
		{:else if !showBookingForm}
			<div class="bento-card flex flex-col items-center justify-center py-20 text-[#5E636A]">
				<div
					class="mb-4 h-9 w-9 animate-spin rounded-full border-[3px] border-[#5B85A6] border-t-transparent"
				></div>
				<p class="text-sm font-medium">LINE 身分同步中...</p>
			</div>
		{:else}
			{#if error}
				<div class="bento-card mb-6 border-[#EBCFD2] bg-[#FAF0F1] p-4 text-[#B05E65]">
					<p class="font-bold">發生錯誤</p>
					<p class="mt-0.5 text-sm">{error}</p>
				</div>
			{/if}

			<form method="POST" use:enhance={handleEnhance} class="space-y-6">
				<input type="hidden" name="authProvider" value={authProviderValue} />
				<input type="hidden" name="accessToken" value={accessToken} />
				<input type="hidden" name="guestPhone" value={guestPhone || webProfile?.phone || ''} />
				<input type="hidden" name="guestName" value={guestName || webProfile?.displayName || ''} />
				<input type="hidden" name="turnstileToken" value={turnstileToken} />
				<input type="hidden" name="partySize" value={partySize} />
				<input type="hidden" name="servicesJson" value={servicesJsonValue} />
				<input type="hidden" name="appointmentDate" value="{selectedDate}T{selectedTime}" />

				<!-- Progress Indicator Bento Strip -->
				<div class="bento-card mx-auto max-w-2xl px-4 py-4 sm:px-6">
					<div class="flex items-center justify-between">
						{#each [1, 2, 3] as s}
							<div class="flex items-center gap-2.5">
								<div
									class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all duration-300 {step > s
										? 'bg-[#EDF3F8] text-[#3F6686] ring-1 ring-[#C9DAE8]'
										: step === s
											? 'bg-[#2B2D30] text-white shadow-xs ring-4 ring-[#E5E0D8]'
											: 'bg-[#F4F0E8] text-[#848990]'}"
								>
									{#if step > s}
										<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
											<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
										</svg>
									{:else}
										{s}
									{/if}
								</div>
								<span
									class="text-xs font-medium sm:text-sm {step >= s ? 'text-[#2B2D30]' : 'text-[#848990]'}"
								>
									{s === 1 ? '選擇服務' : s === 2 ? '選擇日期' : '選擇時段'}
								</span>
							</div>
							{#if s < 3}
								<div
									class="mx-2 h-0.5 flex-1 rounded-full transition-colors duration-300 sm:mx-4 {step > s
										? 'bg-[#5B85A6]'
										: 'bg-[#E5E0D8]'}"
								></div>
							{/if}
						{/each}
					</div>
				</div>

				<!-- Step 1: Party size + Categorized Services -->
				{#if step === 1}
					<div class="space-y-6" in:fade={{ duration: 200 }}>
						<!-- Party size selector -->
						<section class="bento-card p-5 sm:p-6">
							<div class="flex flex-wrap items-center justify-between gap-3">
								<div>
									<h2 class="text-lg font-bold text-[#2B2D30]">幾位一起來？</h2>
									<p class="mt-0.5 text-xs text-[#5E636A]">支援 1 至 5 位同行，系統會加總所需時長</p>
								</div>
								<div class="grid w-full grid-cols-5 gap-1.5 rounded-2xl bg-[#F4F0E8] p-1 sm:w-auto sm:min-w-[300px]">
									{#each [1, 2, 3, 4, 5] as n}
										<button
											type="button"
											on:click={() => handlePartySizeChange(n)}
											class="rounded-xl py-2 text-sm font-medium transition-all duration-200 {partySize === n
												? 'bg-[#2B2D30] text-white shadow-xs'
												: 'text-[#5E636A] hover:bg-white/70 hover:text-[#2B2D30]'}"
										>
											{n}人
										</button>
									{/each}
								</div>
							</div>
						</section>

						<!-- Service selection per person -->
						{#each Array(partySize) as _, i}
							<section class="bento-card p-5 sm:p-6" in:slide={{ duration: 200 }}>
								<div class="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEBE3] pb-3.5">
									{#if partySize > 1}
										<h3 class="flex items-center gap-2.5 text-base font-bold text-[#2B2D30]">
											<span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#EDF3F8] text-xs font-bold text-[#3F6686]">
												{i + 1}
											</span>
											第 {i + 1} 位服務項目
										</h3>
									{:else}
										<h2 class="text-lg font-bold text-[#2B2D30]">請選擇服務項目</h2>
									{/if}

									{#if selectedServices[i]}
										<span class="inline-flex items-center gap-1.5 rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-medium text-[#3F6686]">
											已選：{selectedServices[i]!.name}（{selectedServices[i]!.desc}）
										</span>
									{:else}
										<span class="text-xs text-[#848990]">請從下方分類挑選一項</span>
									{/if}
								</div>

								<div class="space-y-6">
									{#each serviceGroups as group}
										<div>
											<div class="mb-2.5 flex items-center gap-2">
												<span
													class="h-2 w-2 rounded-full"
													style="background-color: {group.accent}"
													aria-hidden="true"
												></span>
												<span class="text-xs font-bold tracking-[0.14em]" style="color: {group.ink}">
													{group.label}
												</span>
												<span class="text-xs text-[#848990]">· {group.note}</span>
											</div>

											<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
												{#each group.items as item}
													{@const isPicked = selectedServices[i]?.name === item.name}
													<label class="group cursor-pointer">
														<input
															type="radio"
															name="_service_{i}"
															value={item.name}
															class="peer hidden"
															on:change={() => {
																selectedServices[i] = item;
																selectedServices = [...selectedServices];
															}}
															checked={isPicked}
														/>
														<div
															class="relative flex min-h-[5.25rem] flex-col justify-between rounded-2xl border p-3.5 text-left transition-all duration-200 {isPicked
																? 'text-white shadow-sm'
																: 'border-[#E5E0D8] bg-[#FCFBF8] text-[#2B2D30] hover:bg-white'}"
															style={isPicked
																? `background-color: ${group.ink}; border-color: ${group.ink};`
																: ''}
														>
															<div class="flex items-start justify-between gap-1.5">
																<span class="text-sm font-medium leading-snug">{item.name}</span>
																{#if isPicked}
																	<span class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/25 text-white">
																		<svg class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
																			<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
																		</svg>
																	</span>
																{/if}
															</div>
															<span
																class="mt-2 inline-block w-fit rounded-full px-2 py-0.5 text-[11px] font-medium"
																style={isPicked
																	? 'background-color: rgba(255,255,255,0.2); color: #FFFFFF;'
																	: `background-color: ${group.wash}; color: ${group.ink};`}
															>
																{item.desc}
															</span>
														</div>
													</label>
												{/each}
											</div>
										</div>
									{/each}
								</div>
							</section>
						{/each}

						{#if allServicesSelected && partySize > 1}
							<div
								class="rounded-2xl border border-[#C9DAE8] bg-[#EDF3F8] px-5 py-3.5 text-sm font-medium text-[#3F6686]"
								in:fade={{ duration: 150 }}
							>
								已選齊 {partySize} 位項目：{serviceSummary} ・ 預計總時長 {totalDuration} 分鐘
							</div>
						{/if}

						<div class="flex justify-end pt-1">
							<button
								type="button"
								disabled={!allServicesSelected}
								on:click={() => {
									step = 2;
									window.scrollTo(0, 0);
								}}
								class="rounded-2xl bg-[#2B2D30] px-7 py-3.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#1B1D1F] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-45"
							>
								下一步：選擇日期 →
							</button>
						</div>
					</div>
				{/if}

				<!-- Step 2: Date -->
				{#if step === 2}
					<div class="space-y-6" in:fade={{ duration: 200 }}>
						<div class="grid gap-6 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
							<!-- Left: Booking Summary Card -->
							<aside class="bento-card p-6 lg:sticky lg:top-24">
								<div class="flex items-center justify-between gap-2">
									<span class="inline-flex items-center gap-1.5 rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-medium text-[#3F6686]">
										預約摘要
									</span>
									<button
										type="button"
										class="text-xs font-medium text-[#3F6686] hover:underline"
										on:click={() => {
											step = 1;
											window.scrollTo(0, 0);
										}}
									>
										更改服務
									</button>
								</div>

								<div class="mt-4 space-y-3 border-t border-[#EFEBE3] pt-4 text-sm">
									<div class="flex items-start justify-between gap-3">
										<span class="text-[#848990]">預約人數</span>
										<span class="font-medium text-[#2B2D30]">{partySize} 位</span>
									</div>
									<div class="flex items-start justify-between gap-3">
										<span class="shrink-0 text-[#848990]">已選服務</span>
										<span class="text-right font-medium text-[#2B2D30]">
											{partySize > 1 ? serviceSummary : selectedServices[0]?.name}
										</span>
									</div>
									<div class="flex items-center justify-between gap-3">
										<span class="text-[#848990]">預估時長</span>
										<span class="rounded-full bg-[#EDF3F8] px-2.5 py-0.5 text-xs font-medium text-[#3F6686]">
											約 {totalDuration} 分鐘
										</span>
									</div>
									<div class="flex items-center justify-between gap-3 border-t border-[#EFEBE3] pt-3">
										<span class="text-[#848990]">目前選擇日期</span>
										<span class="font-bold text-[#2B2D30]">{formatSelectedDateDisplay(selectedDate)}</span>
									</div>
								</div>

								{#if selectedDateClosures.length > 0}
									<div class="mt-4 rounded-xl border border-[#C9DAE8] bg-[#EDF3F8] px-3.5 py-2.5 text-xs text-[#3F6686]">
										部分時段公休原因：{selectedDateClosures.map((c) => c.reason).join('、')}
									</div>
								{/if}
							</aside>

							<!-- Right: Calendar Card -->
							<section class="bento-card p-5 sm:p-6">
								<div class="mb-4 flex items-center justify-between">
									<h2 class="text-lg font-bold text-[#2B2D30]">選擇預約日期</h2>
									<span class="text-xs text-[#848990]">可預約未來 30 天內</span>
								</div>

								<!-- month nav -->
								<div class="mb-4 flex items-center justify-between rounded-2xl bg-[#F9F7F3] px-3 py-2">
									<button
										type="button"
										on:click={calPrevMonth}
										disabled={!canCalPrev}
										aria-label="上個月"
										class="rounded-xl p-1.5 text-[#5E636A] transition-colors hover:bg-white hover:text-[#2B2D30] disabled:opacity-30"
									>
										<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
										</svg>
									</button>
									<span class="text-sm font-bold text-[#2B2D30]">{calMonthLabel}</span>
									<button
										type="button"
										on:click={calNextMonth}
										disabled={!canCalNext}
										aria-label="下個月"
										class="rounded-xl p-1.5 text-[#5E636A] transition-colors hover:bg-white hover:text-[#2B2D30] disabled:opacity-30"
									>
										<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
										</svg>
									</button>
								</div>

								<!-- weekday header -->
								<div class="mb-2 grid grid-cols-7 text-center text-xs font-medium text-[#848990]">
									{#each WEEKDAY_LABELS as label}
										<div class="py-1">{label}</div>
									{/each}
								</div>

								<!-- days -->
								<div class="grid grid-cols-7 gap-1.5">
									{#each calendarRows as row}
										{#each row as day}
											{#if day === null}
												<div></div>
											{:else}
												{@const ds = calDateStr(day)}
												{@const past = isDatePast(day)}
												{@const sunday = isSunday(day)}
												{@const beyond = isBeyondRange(day)}
												{@const fullClosure = closureList.find(
													(c) => c.date === ds && !c.startTime && !c.endTime
												)}
												{@const hasTimeClosure = closureList.some(
													(c) => c.date === ds && c.startTime && c.endTime
												)}
												{@const disabled = past || sunday || beyond || !!fullClosure}
												{#if disabled}
													<div
														class="flex h-12 w-full cursor-not-allowed flex-col items-center justify-center rounded-xl text-sm {fullClosure
															? 'bg-[#FAF0F1]'
															: sunday
																? 'bg-[#F9F7F3]'
																: ''}"
													>
														<span
															class={fullClosure
																? 'font-medium text-[#B05E65]/70'
																: sunday
																	? 'text-[#C5C0B8]'
																	: 'text-[#D6D1C9]'}
														>
															{day}
														</span>
														{#if fullClosure}
															<span class="mt-0.5 text-[9px] leading-none font-medium text-[#B05E65]">休</span>
														{/if}
													</div>
												{:else}
													<button
														type="button"
														on:click={() => (selectedDate = ds)}
														class="flex h-12 w-full flex-col items-center justify-center rounded-xl text-sm transition-all {selectedDate === ds
															? 'bg-[#2B2D30] font-bold text-white shadow-xs'
															: hasTimeClosure
																? 'bg-[#EDF3F8] font-medium text-[#3F6686] hover:bg-[#E1ECF5]'
																: ds === todayStr
																	? 'font-bold text-[#3F6686] ring-1 ring-[#5B85A6]/60 hover:bg-[#EDF3F8]'
																	: 'text-[#2B2D30] hover:bg-[#F4F0E8]'}"
													>
														<span>{day}</span>
														{#if hasTimeClosure}
															<span
																class="mt-0.5 rounded-full px-1 text-[9px] leading-tight {selectedDate === ds
																	? 'bg-white/25 text-white'
																	: 'text-[#3F6686]'}"
															>
																部分休
															</span>
														{/if}
													</button>
												{/if}
											{/if}
										{/each}
									{/each}
								</div>

								<!-- legend -->
								<div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-[#EFEBE3] pt-3 text-xs text-[#5E636A]">
									<span class="flex items-center gap-1.5">
										<span class="inline-block h-2.5 w-2.5 rounded-full bg-[#2B2D30]"></span>已選日期
									</span>
									<span class="flex items-center gap-1.5">
										<span class="inline-block h-2.5 w-2.5 rounded-full border border-[#C9DAE8] bg-[#EDF3F8]"></span>部分時段休息
									</span>
									<span class="flex items-center gap-1.5">
										<span class="inline-block h-2.5 w-2.5 rounded-full border border-[#EBCFD2] bg-[#FAF0F1]"></span>公休
									</span>
									<span class="flex items-center gap-1.5">
										<span class="inline-block h-2.5 w-2.5 rounded-full border border-[#E5E0D8] bg-[#F9F7F3]"></span>週日固定休
									</span>
								</div>
							</section>
						</div>

						<div class="flex items-center justify-between pt-2">
							<button
								type="button"
								on:click={() => {
									step = 1;
									window.scrollTo(0, 0);
								}}
								class="rounded-2xl border border-[#E5E0D8] bg-white px-5 py-3 text-sm font-medium text-[#5E636A] transition-colors hover:bg-[#F4F0E8] hover:text-[#2B2D30]"
							>
								← 上一步
							</button>
							<button
								type="button"
								on:click={() => {
									step = 3;
									window.scrollTo(0, 0);
								}}
								class="rounded-2xl bg-[#2B2D30] px-7 py-3.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#1B1D1F] hover:shadow-md"
							>
								下一步：選擇時段 →
							</button>
						</div>
					</div>
				{/if}

				<!-- Step 3: Time & Submit -->
				{#if step === 3}
					<div class="space-y-5" in:fade={{ duration: 200 }}>
						<!-- Summary header pill -->
						<div class="bento-card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
							<div class="flex flex-wrap items-center gap-2 text-sm">
								<span class="rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-medium text-[#3F6686]">
									{formatSelectedDateDisplay(selectedDate)}
								</span>
								<span class="font-medium text-[#2B2D30]">
									{partySize > 1 ? `${partySize}人・${serviceSummary}` : selectedServices[0]?.name}
								</span>
								<span class="text-xs text-[#848990]">（約 {totalDuration} 分鐘）</span>
							</div>
							<button
								type="button"
								class="text-xs font-medium text-[#3F6686] hover:underline"
								on:click={() => {
									step = 2;
									window.scrollTo(0, 0);
								}}
							>
								更改日期
							</button>
						</div>

						<!-- Time Slots Card -->
						<section class="bento-card space-y-6 p-5 sm:p-6">
							<div>
								<h2 class="text-lg font-bold text-[#2B2D30]">選擇預約時段</h2>
								<p class="mt-0.5 text-xs text-[#5E636A]">反灰線段代表已滿或時段長度不足，可點選白色可約時段</p>
							</div>

							{#if morningSlots.length > 0}
								<div>
									<p class="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] text-[#3F6686]">
										<span class="h-1.5 w-1.5 rounded-full bg-[#5B85A6]"></span>
										上午時段
									</p>
									<div class="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
										{#each morningSlots as slot}
											{#if slot.available}
												<label class="cursor-pointer">
													<input
														type="radio"
														name="_time"
														value={slot.time}
														class="peer hidden"
														on:change={() => (selectedTime = slot.time)}
														checked={selectedTime === slot.time}
													/>
													<div
														class="rounded-xl border border-[#E5E0D8] bg-white py-3 text-center text-sm font-medium text-[#2B2D30] transition-all duration-150 peer-checked:border-[#2B2D30] peer-checked:bg-[#2B2D30] peer-checked:text-white peer-checked:shadow-xs hover:border-[#5B85A6] hover:bg-[#EDF3F8]/60"
													>
														{formatTime12h(slot.time)}
													</div>
												</label>
											{:else}
												<div
													class="flex cursor-not-allowed items-center justify-center rounded-xl border border-[#EFEBE3] bg-[#F4F0E8]/70 py-3 text-center text-sm text-[#B5B0A8] line-through"
												>
													{formatTime12h(slot.time)}
												</div>
											{/if}
										{/each}
									</div>
								</div>
							{/if}

							<div>
								<p class="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] text-[#B2723E]">
									<span class="h-1.5 w-1.5 rounded-full bg-[#DB9B66]"></span>
									下午・晚間時段
								</p>
								<div class="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
									{#each afternoonSlots as slot}
										{#if slot.available}
											<label class="cursor-pointer">
												<input
													type="radio"
													name="_time"
													value={slot.time}
													class="peer hidden"
													on:change={() => (selectedTime = slot.time)}
													checked={selectedTime === slot.time}
												/>
												<div
													class="rounded-xl border border-[#E5E0D8] bg-white py-3 text-center text-sm font-medium text-[#2B2D30] transition-all duration-150 peer-checked:border-[#2B2D30] peer-checked:bg-[#2B2D30] peer-checked:text-white peer-checked:shadow-xs hover:border-[#5B85A6] hover:bg-[#EDF3F8]/60"
												>
													{formatTime12h(slot.time)}
												</div>
											</label>
										{:else}
											<div
												class="flex cursor-not-allowed items-center justify-center rounded-xl border border-[#EFEBE3] bg-[#F4F0E8]/70 py-3 text-center text-sm text-[#B5B0A8] line-through"
											>
												{formatTime12h(slot.time)}
											</div>
										{/if}
									{/each}
								</div>
							</div>
						</section>

						<div class="flex items-start gap-2.5 rounded-2xl border border-[#ECD6BF] bg-[#FBF3EA] px-4 py-3.5 text-sm text-[#B2723E]">
							<svg class="mt-0.5 h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
								<path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
							</svg>
							<span>溫馨提醒：若超過預約時間 10 分鐘，預約將不予保留。</span>
						</div>

						<!-- Sticky Bottom Bar -->
						<div class="h-20"></div>
						<div
							class="fixed right-4 bottom-4 left-4 z-20 mx-auto flex max-w-5xl items-center justify-between gap-3 rounded-2xl border border-[#E5E0D8] bg-white/95 p-3.5 shadow-[0_18px_40px_-14px_rgba(43,45,48,0.2)] backdrop-blur-md sm:px-5"
						>
							<button
								type="button"
								on:click={() => {
									step = 2;
									window.scrollTo(0, 0);
								}}
								class="rounded-xl border border-[#E5E0D8] bg-[#F9F7F3] px-4 py-3 text-sm font-medium text-[#5E636A] transition-colors hover:bg-[#F4F0E8] hover:text-[#2B2D30]"
							>
								返回
							</button>
							<div class="hidden min-w-0 flex-1 text-center text-xs text-[#5E636A] sm:block">
								{#if selectedTime}
									<span class="font-medium text-[#2B2D30]">
										{formatSelectedDateDisplay(selectedDate)} · {formatTime12h(selectedTime)}
									</span>
								{:else}
									<span>請點選一個可預約時段</span>
								{/if}
							</div>
							<button
								type="submit"
								disabled={!selectedTime || !canSubmitBooking || isSubmitting}
								class="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#2B2D30] px-6 py-3 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#1B1D1F] disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none sm:px-8"
							>
								{#if isSubmitting}
									<div
										class="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
									></div>
									<span>預約送出中...</span>
								{:else}
									<span>確認預約</span>
								{/if}
							</button>
						</div>
					</div>
				{/if}
			</form>
		{/if}
	</main>
</SitePage>

<style>
	.marquee-track {
		container-type: inline-size;
		overflow: hidden;
		white-space: nowrap;
	}

	.marquee-inner {
		display: inline-flex;
		width: max-content;
	}

	@media (prefers-reduced-motion: no-preference) {
		.marquee-inner {
			animation: announcement-marquee 18s linear infinite;
		}

		.marquee-link:hover .marquee-inner,
		.marquee-link:focus-visible .marquee-inner,
		.marquee-inner.is-paused {
			animation-play-state: paused;
		}
	}

	.marquee-inner span {
		flex: none;
		min-width: 100cqi;
		padding-inline: 1.25rem 2.5rem;
	}

	@keyframes announcement-marquee {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(-50%);
		}
	}
</style>

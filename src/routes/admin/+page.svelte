<script lang="ts">
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { cubicOut } from 'svelte/easing';
	import { fade, fly, scale, slide } from 'svelte/transition';
	import { onDestroy, onMount } from 'svelte';
	import MultiDatePicker from '$lib/components/MultiDatePicker.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type AuthState = PageData['authState'];
	type BookingRecord = PageData['records'][number];
	type DashboardStats = NonNullable<PageData['stats']>;
	type AdminBookingsResponse = {
		success: boolean;
		message?: string;
		records?: BookingRecord[];
		stats?: DashboardStats;
	};
	type BookingDayGroup = {
		key: string;
		label: string;
		date: string;
		weekday: string;
		records: BookingRecord[];
	};
	type AdminTab = 'agenda' | 'stats' | 'closures' | 'content';
	type ClosureRecord = {
		id: string;
		date: string;
		startTime: string | null;
		endTime: string | null;
		reason: string | null;
		createdBy: string;
	};
	type AnnouncementRecord = {
		id: string;
		title: string;
		content: string;
		createdAt: Date | string;
		updatedAt: Date | string;
	};
	type ArticleRecord = {
		id: string;
		slug: string;
		title: string;
		excerpt: string;
		content: string;
		publishedAt: string | null;
		updatedAt: Date | string;
	};

	const liffId = '2009342816-q0rukZhq';
	let authState = $state<AuthState>('needs-session');
	let records = $state<BookingRecord[]>([]);
	let stats = $state<DashboardStats | null>(null);
	let closureRecords = $state<ClosureRecord[]>([]);
	let announcementRecords = $state<AnnouncementRecord[]>([]);
	let articleRecords = $state<ArticleRecord[]>([]);
	let loading = $state(false);
	let syncingSession = $state(false);
	let error = $state('');
	let profile = $state<{ displayName?: string; pictureUrl?: string } | null>(null);
	let interval: ReturnType<typeof setInterval> | null = null;
	let isMounted = $state(false);
	let activeTab = $state<AdminTab>('agenda');
	let contentMode = $state<'announcements' | 'articles'>('announcements');
	let contentError = $state('');
	let contentSubmitting = $state(false);

	let announcementEditingId = $state<string | null>(null);
	let announcementContent = $state('');

	let articleEditingId = $state<string | null>(null);
	let articleTitle = $state('');
	let articleExcerpt = $state('');
	let articleContent = $state('');

	// Closure form state
	const businessHours = (() => {
		const times: string[] = [];
		for (let h = 11; h <= 21; h++) {
			times.push(`${String(h).padStart(2, '0')}:00`);
			if (h < 21) times.push(`${String(h).padStart(2, '0')}:30`);
		}
		return times;
	})();
	const formatTime12h = (t: string) => {
		const [h, m] = t.split(':').map(Number);
		const p = h < 12 ? '上午' : '下午';
		return `${p} ${h === 0 ? 12 : h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}`;
	};
	const formatLocalDate = (date = new Date()) =>
		`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
	const todayStr = formatLocalDate();
	let closureDates = $state<string[]>([]);
	let closureIsFullDay = $state(true);
	let closureStartTime = $state('11:00');
	let closureEndTime = $state('21:00');
	let closureReason = $state('');
	let closureSubmitting = $state(false);
	let closureError = $state('');
	let pushStatus = $state('');
	let pushBusy = $state(false);
	let pushHint = $state('');
	let canUseWebPush = $state(false);
	let isStandalonePwa = $state(false);
	let pushEnabled = $state(false);
	let pushChecked = $state(false);

	const loadClosures = async () => {
		try {
			const res = await fetch('/api/admin/closures', { cache: 'no-store' });
			const result = (await res.json()) as { success: boolean; closures?: ClosureRecord[] };
			if (result.success) closureRecords = result.closures || [];
		} catch {
			// silent
		}
	};

	const addClosure = async () => {
		if (closureDates.length === 0) {
			closureError = '請選擇日期';
			return;
		}
		closureSubmitting = true;
		closureError = '';
		try {
			const body: Record<string, unknown> = { dates: closureDates };
			if (!closureIsFullDay) {
				body.startTime = closureStartTime;
				body.endTime = closureEndTime;
			}
			if (closureReason.trim()) body.reason = closureReason.trim();

			const res = await fetch('/api/admin/closures', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			});
			const result = (await res.json()) as {
				success: boolean;
				message?: string;
				closures?: ClosureRecord[];
			};
			if (!result.success) {
				closureError = result.message || '新增失敗';
				return;
			}
			closureRecords = result.closures || [];
			closureDates = [];
			closureReason = '';
			closureIsFullDay = true;
		} catch {
			closureError = '新增失敗，請稍後再試';
		} finally {
			closureSubmitting = false;
		}
	};

	const deleteClosure = async (id: string) => {
		try {
			const res = await fetch('/api/admin/closures', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id })
			});
			const result = (await res.json()) as { success: boolean; closures?: ClosureRecord[] };
			if (result.success) closureRecords = result.closures || [];
		} catch {
			// silent
		}
	};

	const resetAnnouncementForm = () => {
		announcementEditingId = null;
		announcementContent = '';
	};

	const resetArticleForm = () => {
		articleEditingId = null;
		articleTitle = '';
		articleExcerpt = '';
		articleContent = '';
	};

	const loadContent = async () => {
		try {
			const res = await fetch('/api/admin/content', { cache: 'no-store' });
			const result = (await res.json()) as {
				success: boolean;
				announcements?: AnnouncementRecord[];
				articles?: ArticleRecord[];
			};
			if (result.success) {
				announcementRecords = result.announcements || [];
				articleRecords = result.articles || [];
			}
		} catch {
			// silent
		}
	};

	const saveAnnouncement = async () => {
		if (!announcementContent.trim()) {
			contentError = '公告內容必填';
			return;
		}

		contentSubmitting = true;
		contentError = '';

		try {
			const payload = {
				type: 'announcement',
				id: announcementEditingId,
				content: announcementContent
			};
			const res = await fetch('/api/admin/content', {
				method: announcementEditingId ? 'PATCH' : 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});
			const result = (await res.json()) as {
				success: boolean;
				message?: string;
				announcements?: AnnouncementRecord[];
				articles?: ArticleRecord[];
			};
			if (!result.success) {
				contentError = result.message || '公告儲存失敗';
				return;
			}
			announcementRecords = result.announcements || [];
			articleRecords = result.articles || [];
			resetAnnouncementForm();
		} catch {
			contentError = '公告儲存失敗，請稍後再試';
		} finally {
			contentSubmitting = false;
		}
	};

	const editAnnouncement = (item: AnnouncementRecord) => {
		contentMode = 'announcements';
		announcementEditingId = item.id;
		announcementContent = item.content;
	};

	const deleteAnnouncement = async (id: string) => {
		const res = await fetch('/api/admin/content', {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ type: 'announcement', id })
		});
		const result = (await res.json()) as {
			success: boolean;
			announcements?: AnnouncementRecord[];
			articles?: ArticleRecord[];
		};
		if (result.success) {
			announcementRecords = result.announcements || [];
			articleRecords = result.articles || [];
			if (announcementEditingId === id) resetAnnouncementForm();
		}
	};

	const saveArticle = async () => {
		if (!articleTitle.trim() || !articleExcerpt.trim() || !articleContent.trim()) {
			contentError = '文章標題、摘要與內容必填';
			return;
		}

		contentSubmitting = true;
		contentError = '';

		try {
			const payload = {
				type: 'article',
				id: articleEditingId,
				title: articleTitle,
				excerpt: articleExcerpt,
				content: articleContent,
				publishedAt:
					articleRecords.find((item) => item.id === articleEditingId)?.publishedAt || null
			};
			const res = await fetch('/api/admin/content', {
				method: articleEditingId ? 'PATCH' : 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});
			const result = (await res.json()) as {
				success: boolean;
				message?: string;
				announcements?: AnnouncementRecord[];
				articles?: ArticleRecord[];
			};
			if (!result.success) {
				contentError = result.message || '文章儲存失敗';
				return;
			}
			announcementRecords = result.announcements || [];
			articleRecords = result.articles || [];
			resetArticleForm();
		} catch {
			contentError = '文章儲存失敗，請稍後再試';
		} finally {
			contentSubmitting = false;
		}
	};

	const editArticle = (item: ArticleRecord) => {
		contentMode = 'articles';
		articleEditingId = item.id;
		articleTitle = item.title;
		articleExcerpt = item.excerpt;
		articleContent = item.content;
	};

	const deleteArticle = async (id: string) => {
		const res = await fetch('/api/admin/content', {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ type: 'article', id })
		});
		const result = (await res.json()) as {
			success: boolean;
			announcements?: AnnouncementRecord[];
			articles?: ArticleRecord[];
		};
		if (result.success) {
			announcementRecords = result.announcements || [];
			articleRecords = result.articles || [];
			if (articleEditingId === id) resetArticleForm();
		}
	};

	const upcomingClosures = $derived(
		closureRecords
			.filter((c) => c.date >= todayStr)
			.sort(
				(a, b) =>
					a.date.localeCompare(b.date) || (a.startTime || '').localeCompare(b.startTime || '')
			)
	);

	const pastClosures = $derived(
		closureRecords.filter((c) => c.date < todayStr).sort((a, b) => b.date.localeCompare(a.date))
	);

	const parseDateTime = (dateTime: string) => {
		const [datePart, timePart = '00:00'] = dateTime.split('T');
		const [year, month, day] = datePart.split('-').map(Number);
		const [hour, minute] = timePart.split(':').map(Number);
		return new Date(year, month - 1, day, hour, minute);
	};

	const compareAsc = (left: BookingRecord, right: BookingRecord) =>
		left.appointmentDate.localeCompare(right.appointmentDate);

	const isPast = (dateTime: string) => parseDateTime(dateTime).getTime() < Date.now();

	const isSameDay = (dateTime: string, target: Date) => {
		const current = parseDateTime(dateTime);
		return (
			current.getFullYear() === target.getFullYear() &&
			current.getMonth() === target.getMonth() &&
			current.getDate() === target.getDate()
		);
	};

	const isToday = (dateTime: string) => isSameDay(dateTime, new Date());

	const isTomorrow = (dateTime: string) => {
		const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
		return isSameDay(dateTime, tomorrow);
	};

	const todayHeading = new Intl.DateTimeFormat('zh-TW', {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		weekday: 'long'
	}).format(new Date());

	const formatTime = (dateTime: string) => dateTime.split('T')[1] || '';

	const formatServiceSummary = (serviceStats: DashboardStats['day']['serviceStats']) => {
		if (serviceStats.length === 0) return '目前沒有預約服務項目';
		return serviceStats
			.slice(0, 3)
			.map((item) => `${item.serviceType} ${item.count}`)
			.join(' ・ ');
	};

	const getEndTime = (dateTime: string, durationMinutes: number) => {
		const start = parseDateTime(dateTime);
		const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
		return end.toLocaleTimeString('zh-TW', {
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		});
	};

	const getDayLabel = (dateTime: string) => {
		if (isToday(dateTime)) return '今天';
		if (isTomorrow(dateTime)) return '明天';
		const d = parseDateTime(dateTime);
		return d.toLocaleDateString('zh-TW', { month: 'short', day: 'numeric', weekday: 'short' });
	};

	type ServiceItem = { service: string; duration: number };

	const parseServicesJson = (record: BookingRecord): ServiceItem[] | null => {
		if (!record.servicesJson) return null;
		try {
			return JSON.parse(record.servicesJson) as ServiceItem[];
		} catch {
			return null;
		}
	};

	const groupBookingsByDay = (input: BookingRecord[]): BookingDayGroup[] => {
		const groups: BookingDayGroup[] = [];

		for (const record of input) {
			const key = record.appointmentDate.split('T')[0] || record.appointmentDate;
			const current = groups[groups.length - 1];

			if (current && current.key === key) {
				current.records.push(record);
				continue;
			}

			const d = parseDateTime(record.appointmentDate);
			groups.push({
				key,
				label: getDayLabel(record.appointmentDate),
				date: d.toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' }),
				weekday: d.toLocaleDateString('zh-TW', { weekday: 'short' }),
				records: [record]
			});
		}

		return groups;
	};

	const stopPolling = () => {
		if (interval) clearInterval(interval);
		interval = null;
	};

	const startPolling = () => {
		stopPolling();
		interval = setInterval(refreshBookings, 30000);
	};

	const syncSession = async (accessToken: string) => {
		if (!accessToken) {
			throw new Error('缺少 LINE access token，請重新登入後再試。');
		}

		const res = await fetch('/api/auth/session', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ accessToken })
		});
		const result = (await res.json()) as { success: boolean; message?: string };

		if (!res.ok || !result.success) {
			throw new Error(result.message || 'LINE 驗證失敗');
		}
	};

	const refreshBookings = async () => {
		if (authState !== 'authorized') return;

		try {
			const res = await fetch('/api/admin/bookings', {
				headers: { 'Cache-Control': 'no-store' }
			});
			const result = (await res.json()) as AdminBookingsResponse;

			if (!res.ok || !result.success) {
				throw new Error(result.message || '後台資料更新失敗');
			}

			records = result.records || [];
			stats = result.stats || null;
			error = '';
		} catch (err) {
			error = err instanceof Error ? err.message : '後台資料更新失敗';
			stopPolling();
		}
	};

	const REAUTH_ATTEMPTED_KEY = 'admin_liff_reauth_attempted';

	const retryLineLogin = async () => {
		loading = true;
		error = '';
		try {
			const liffModule = await import('@line/liff');
			const liff = liffModule.default;
			await liff.init({ liffId });
			if (liff.isLoggedIn()) {
				liff.logout();
			}
			liff.login({ redirectUri: window.location.href });
		} catch (err) {
			error = err instanceof Error ? err.message : '重新登入失敗，請稍後再試';
			loading = false;
		}
	};

	onMount(async () => {
		isMounted = true;
		detectPushEnvironment();

		try {
			const liffModule = await import('@line/liff');
			const liff = liffModule.default;

			await liff.init({ liffId });

			if (!liff.isLoggedIn()) {
				if (data.authState === 'needs-session') {
					loading = true;
					liff.login({ redirectUri: window.location.href });
				}
				return;
			}

			try {
				profile = await liff.getProfile();
			} catch (err) {
				if (data.authState === 'needs-session' && !sessionStorage.getItem(REAUTH_ATTEMPTED_KEY)) {
					sessionStorage.setItem(REAUTH_ATTEMPTED_KEY, '1');
					liff.logout();
					liff.login({ redirectUri: window.location.href });
					return;
				}
				throw err;
			}

			if (data.authState === 'needs-session') {
				loading = true;
				syncingSession = true;
				try {
					await syncSession(liff.getAccessToken() || '');
				} catch (err) {
					if (!sessionStorage.getItem(REAUTH_ATTEMPTED_KEY)) {
						sessionStorage.setItem(REAUTH_ATTEMPTED_KEY, '1');
						liff.logout();
						liff.login({ redirectUri: window.location.href });
						return;
					}
					throw err;
				}
				sessionStorage.removeItem(REAUTH_ATTEMPTED_KEY);
				await goto(resolve('/admin'), {
					replaceState: true,
					invalidateAll: true,
					noScroll: true
				});
				return;
			}

			sessionStorage.removeItem(REAUTH_ATTEMPTED_KEY);
		} catch (err) {
			sessionStorage.removeItem(REAUTH_ATTEMPTED_KEY);
			if (data.authState === 'needs-session') {
				error = err instanceof Error ? err.message : '管理員驗證失敗';
			}
		} finally {
			if (data.authState === 'needs-session') {
				loading = false;
				syncingSession = false;
			}
		}
	});

	onDestroy(() => {
		isMounted = false;
		stopPolling();
	});

	$effect(() => {
		authState = data.authState;
		records = [...data.records];
		stats = data.stats;

		if (data.authState === 'error') {
			error = data.errorMessage || '後台資料載入失敗，請稍後再試。';
		} else if (data.authState === 'authorized' || data.authState === 'forbidden') {
			error = '';
		}

		if (authState !== 'needs-session') {
			loading = false;
			syncingSession = false;
		}

		if (authState !== 'authorized') {
			stopPolling();
		}
	});

	$effect(() => {
		if (!isMounted) return;

		if (authState === 'authorized') {
			startPolling();
			loadClosures();
			void syncWebPushState({ autoEnable: true });
			loadContent();
			return;
		}

		stopPolling();
	});

	const confirmedBookings = $derived(
		records.filter((record) => record.status === 'confirmed').sort(compareAsc)
	);

	const upcomingBookings = $derived(
		confirmedBookings.filter((record) => !isPast(record.appointmentDate))
	);

	const agendaDayGroups = $derived(groupBookingsByDay(upcomingBookings));

	const urlBase64ToUint8Array = (base64String: string) => {
		const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
		const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
		const rawData = atob(base64);
		return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
	};

	const detectPushEnvironment = () => {
		const standalone =
			window.matchMedia('(display-mode: standalone)').matches ||
			('standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
		const supported = 'serviceWorker' in navigator && 'PushManager' in window;
		const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);

		isStandalonePwa = standalone;
		canUseWebPush = supported;

		const isAndroid = /Android/i.test(navigator.userAgent);

		if (supported) {
			if (isAndroid) {
				pushHint = standalone
					? '可直接開啟推播；LINE 通知（有額度時）會並行發送。'
					: 'Android Chrome 可直接點「開啟手機推播」。也可選單 → 加入主畫面／安裝應用程式，之後從圖示進入更方便。';
				return;
			}
			pushHint = standalone
				? '可直接開啟推播；LINE 通知（有額度時）會並行發送。'
				: '建議加入主畫面後再開啟，通知較穩定。';
			return;
		}

		if (isIos) {
			pushHint = standalone
				? '請確認 iOS 16.4 以上，並在系統設定允許此 App 通知。'
				: 'iPhone 上 Chrome／Safari 分頁都無法推播。請改用 Safari 打開本頁 → 分享 → 加入主畫面，再點桌面「Jo預約管理」進入後台開啟推播。';
			return;
		}

		pushHint = '此瀏覽器不支援 Web Push。Android 請用 Chrome 打開後台再開啟推播。';
	};

	const savePushSubscription = async (subscription: PushSubscription) => {
		const saveRes = await fetch('/api/admin/push/subscribe', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(subscription.toJSON())
		});
		const saveJson = (await saveRes.json()) as { success?: boolean; message?: string };
		if (!saveRes.ok || !saveJson.success) {
			throw new Error(saveJson.message || '儲存推播訂閱失敗');
		}
	};

	const ensurePushSubscription = async (options?: { requestPermission?: boolean }) => {
		detectPushEnvironment();
		if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
			const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
			throw new Error(
				isIos
					? 'iPhone 需先「加入主畫面」，再從桌面圖示開啟後台才能推播'
					: '此裝置不支援 Web Push'
			);
		}

		let permission = Notification.permission;
		if (permission !== 'granted') {
			if (!options?.requestPermission) {
				return false;
			}
			permission = await Notification.requestPermission();
			if (permission !== 'granted') {
				throw new Error('尚未允許通知權限');
			}
		}

		const registration = await navigator.serviceWorker.register('/service-worker.js');
		await navigator.serviceWorker.ready;

		let subscription = await registration.pushManager.getSubscription();
		if (!subscription) {
			const keyRes = await fetch('/api/admin/push/vapid-key', { cache: 'no-store' });
			const keyJson = (await keyRes.json()) as {
				configured?: boolean;
				publicKey?: string;
				message?: string;
			};
			if (!keyRes.ok || !keyJson.configured || !keyJson.publicKey) {
				throw new Error(keyJson.message || '尚未設定 VAPID 金鑰');
			}

			subscription = await registration.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey)
			});
		}

		await savePushSubscription(subscription);
		pushEnabled = true;
		return true;
	};

	const syncWebPushState = async (options?: { autoEnable?: boolean }) => {
		pushChecked = false;
		try {
			detectPushEnvironment();
			if (!canUseWebPush) {
				pushEnabled = false;
				return;
			}

			const registration = await navigator.serviceWorker.register('/service-worker.js');
			await navigator.serviceWorker.ready;
			const existing = await registration.pushManager.getSubscription();

			if (existing) {
				await savePushSubscription(existing);
				pushEnabled = true;
				return;
			}

			if (options?.autoEnable && Notification.permission === 'granted') {
				await ensurePushSubscription({ requestPermission: false });
				return;
			}

			pushEnabled = false;
		} catch (err) {
			console.warn('syncWebPushState failed', err);
			pushEnabled = false;
		} finally {
			pushChecked = true;
		}
	};

	const enableWebPush = async () => {
		pushBusy = true;
		pushStatus = '';
		try {
			await ensurePushSubscription({ requestPermission: true });
			pushStatus = '已開啟手機推播';
		} catch (err: any) {
			pushStatus = err?.message || '開啟推播失敗';
			pushEnabled = false;
		} finally {
			pushBusy = false;
		}
	};
</script>

<svelte:head>
	<title>管理後台 — JO造型髮藝</title>
	<link rel="manifest" href="/manifest.webmanifest" />
	<meta name="theme-color" content="#2B2D30" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-title" content="Jo預約管理" />
</svelte:head>

<div
	class="salon-shell min-h-screen pb-20 text-[#2B2D30] selection:bg-[#2B2D30] selection:text-white"
>
	<header class="sticky top-1 z-20 border-b border-[#E5E0D8] bg-[#F9F7F3]/92 backdrop-blur-md">
		<div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
			<div class="flex min-w-0 items-center gap-3">
				<div
					class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B2D30] text-sm font-bold tracking-wider text-[#F9F7F3] shadow-xs"
					aria-hidden="true"
				>
					JO
					<span
						class="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#F9F7F3] bg-[#DB9B66]"
					></span>
				</div>
				<div class="min-w-0">
					<p class="flex items-center gap-2 text-[11px] font-medium tracking-[0.2em] text-[#848990] uppercase">
						<span>管理後台</span>
						<span class="rounded-full border border-[#E5E0D8] bg-white px-2 py-0.5 text-[10px] tracking-normal text-[#5E636A]">
							v{__APP_VERSION__}
						</span>
					</p>
					<h1 class="truncate text-lg font-bold tracking-tight text-[#2B2D30] sm:text-xl">
						JO造型髮藝 預約管理
					</h1>
				</div>
			</div>

			<div class="flex min-w-0 items-center gap-2.5 pl-2">
				{#if profile?.pictureUrl}
					<img
						src={profile.pictureUrl}
						alt="管理員頭像"
						class="hidden h-8 w-8 rounded-full border border-[#E5E0D8] object-cover sm:block"
					/>
				{/if}
				<div class="flex min-w-0 items-center gap-2 rounded-full border border-[#E5E0D8] bg-white px-3 py-1.5 shadow-2xs">
					<span
						class={`h-2 w-2 shrink-0 rounded-full ${
							authState === 'authorized'
								? 'bg-[#5B85A6]'
								: authState === 'forbidden'
									? 'bg-[#D4848A]'
									: 'bg-[#DB9B66]'
						}`}
					></span>
					<span class="max-w-24 truncate text-xs font-medium text-[#2B2D30] sm:max-w-36 sm:text-sm">
						{data.adminName || profile?.displayName || '管理員'}
					</span>
				</div>
			</div>
		</div>
	</header>

	<main class="relative mx-auto mt-6 max-w-6xl px-4 sm:px-6 lg:px-8">
		{#if authState === 'needs-session' && loading}
			<div class="bento-card px-6 py-16 text-center" in:fade>
				<div class="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#EDF3F8]">
					<div class="h-7 w-7 animate-spin rounded-full border-[3px] border-[#5B85A6] border-t-transparent"></div>
				</div>
				<h2 class="text-xl font-bold text-[#2B2D30]">正在驗證管理員身分</h2>
				<p class="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#5E636A]">
					系統會先透過 LINE 完成身分同步，再進入管理後台。
				</p>
				{#if syncingSession}
					<p class="mt-4 text-xs font-medium tracking-[0.2em] text-[#848990]">SYNCING SESSION</p>
				{/if}
			</div>
		{:else if authState === 'error' || (authState === 'needs-session' && error && !loading)}
			<div class="bento-card overflow-hidden" in:scale={{ duration: 250 }}>
				<div class="h-1.5 w-full bg-[#DB9B66]"></div>
				<div class="mx-auto flex max-w-lg flex-col items-center px-6 py-14 text-center">
					<span class="inline-flex rounded-full border border-[#ECD6BF] bg-[#FBF3EA] px-3 py-1 text-xs font-medium text-[#B2723E]">
						連線驗證
					</span>
					<h2 class="mt-3 text-2xl font-bold text-[#2B2D30]">後台暫時無法登入</h2>
					<p class="mt-2.5 text-sm leading-relaxed text-[#5E636A]">{error}</p>
					<div class="mt-6 flex flex-wrap justify-center gap-3">
						{#if authState === 'needs-session'}
							<button
								type="button"
								onclick={retryLineLogin}
								class="rounded-2xl bg-[#2B2D30] px-6 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#1B1D1F]"
							>
								重新登入 LINE
							</button>
						{:else}
							<button
								type="button"
								onclick={() => window.location.reload()}
								class="rounded-2xl bg-[#2B2D30] px-6 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#1B1D1F]"
							>
								重新載入
							</button>
						{/if}
					</div>
				</div>
			</div>
		{:else if authState === 'forbidden'}
			<div class="bento-card overflow-hidden" in:scale={{ duration: 250 }}>
				<div class="h-1.5 w-full bg-[#D4848A]"></div>
				<div class="mx-auto flex max-w-lg flex-col items-center px-6 py-14 text-center">
					<div class="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#EBCFD2] bg-[#FAF0F1] text-[#B05E65]">
						<svg class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								d="M12 9v2m0 4h.01m-7.938 4h15.876c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L2.33 16c-.77 1.333.192 3 1.732 3z"
							/>
						</svg>
					</div>
					<h2 class="text-2xl font-bold text-[#2B2D30]">這個帳號沒有管理員權限</h2>
					<p class="mt-2.5 text-sm leading-relaxed text-[#5E636A]">
						如果你已經加入白名單，請確認目前使用的是同一個 LINE 帳號，再重新打開後台。
					</p>
					<div class="mt-6 w-full rounded-2xl border border-[#ECD6BF] bg-[#FBF3EA] px-4 py-3 text-left">
						<p class="text-[11px] font-medium tracking-[0.2em] text-[#B2723E] uppercase">LINE User ID</p>
						<p class="mt-1 font-mono text-sm break-all text-[#2B2D30]">{data.lineUserId}</p>
					</div>
				</div>
			</div>
		{:else if authState === 'authorized'}
			<!-- Top Command Bar -->
			<section class="bento-card p-5 sm:p-6" in:fly={{ y: 16, duration: 300, easing: cubicOut }}>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<div>
						<span class="text-xs font-medium tracking-[0.16em] text-[#848990] uppercase">Dashboard</span>
						<h2 class="mt-0.5 text-lg font-bold text-[#2B2D30] md:text-xl">{todayHeading}</h2>
					</div>

					<div class="flex flex-wrap items-center gap-2">
						{#if stats}
							<span class="inline-flex items-center gap-1.5 rounded-full border border-[#E3D7CB] bg-[#F6F1EC] px-3 py-1 text-xs font-medium text-[#735E4D]">
								今日 {stats.day.visitorCount} 組
							</span>
						{/if}
						<span class="inline-flex items-center gap-1.5 rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-medium text-[#3F6686]">
							待服務 {upcomingBookings.length} 筆
						</span>
						{#if error}
							<span class="rounded-full border border-[#EBCFD2] bg-[#FAF0F1] px-3 py-1 text-xs font-medium text-[#B05E65]">
								更新失敗
							</span>
						{/if}
					</div>
				</div>

				<!-- Color-coded Module Tabs -->
				<div class="mt-4 flex gap-2 overflow-x-auto border-t border-[#EFEBE3] pt-4 pb-0.5">
					<button
						type="button"
						class={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all ${
							activeTab === 'agenda'
								? 'bg-[#2B2D30] text-white shadow-xs'
								: 'border border-[#E5E0D8] bg-[#FCFBF8] text-[#5E636A] hover:bg-[#F4F0E8] hover:text-[#2B2D30]'
						}`}
						onclick={() => (activeTab = 'agenda')}
					>
						<span>預約行程</span>
						<span
							class={`rounded-full px-2 py-0.5 text-xs ${
								activeTab === 'agenda'
									? 'bg-white/20 text-white'
									: 'bg-[#F4F0E8] text-[#2B2D30]'
							}`}
						>
							{upcomingBookings.length}
						</span>
					</button>

					<button
						type="button"
						class={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-all ${
							activeTab === 'stats'
								? 'bg-[#3F6686] text-white shadow-xs'
								: 'border border-[#E5E0D8] bg-[#FCFBF8] text-[#5E636A] hover:bg-[#EDF3F8] hover:text-[#3F6686]'
						}`}
						onclick={() => (activeTab = 'stats')}
					>
						統計數據
					</button>

					<button
						type="button"
						class={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-all ${
							activeTab === 'closures'
								? 'bg-[#B05E65] text-white shadow-xs'
								: 'border border-[#E5E0D8] bg-[#FCFBF8] text-[#5E636A] hover:bg-[#FAF0F1] hover:text-[#B05E65]'
						}`}
						onclick={() => (activeTab = 'closures')}
					>
						公休設定
					</button>

					<button
						type="button"
						class={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-all ${
							activeTab === 'content'
								? 'bg-[#6A5D93] text-white shadow-xs'
								: 'border border-[#E5E0D8] bg-[#FCFBF8] text-[#5E636A] hover:bg-[#F2EFF9] hover:text-[#6A5D93]'
						}`}
						onclick={() => (activeTab = 'content')}
					>
						消息管理
					</button>
				</div>

				{#if error}
					<div
						class="mt-4 rounded-2xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-3 text-sm text-[#B05E65]"
						in:fade
					>
						{error}
					</div>
				{/if}

				{#if data.webPushConfigured && (!pushChecked || !pushEnabled)}
					<div class="mt-4 flex flex-col gap-3 rounded-2xl border border-[#C9DAE8] bg-[#EDF3F8] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
						<div class="text-sm text-[#2B2D30]">
							<p class="font-bold text-[#3F6686]">新預約手機推播通知</p>
							<p class="mt-0.5 text-xs leading-relaxed text-[#5E636A]">
								{#if pushHint}
									{pushHint}
								{:else}
									可加入主畫面並開啟推播；LINE 通知（有額度時）會並行發送。
								{/if}
							</p>
							{#if pushStatus}
								<p
									class="mt-1 text-xs font-medium {pushStatus.startsWith('已')
										? 'text-[#3F6686]'
										: 'text-[#B05E65]'}"
								>
									{pushStatus}
								</p>
							{/if}
							{#if !canUseWebPush && !isStandalonePwa}
								<p class="mt-1 text-[11px] leading-relaxed text-[#848990]">
									網址：https://jo-salon.jianyinlyu.com/admin
								</p>
							{/if}
						</div>
						<button
							type="button"
							class="shrink-0 rounded-xl bg-[#3F6686] px-4 py-2.5 text-sm font-medium text-white shadow-2xs transition-colors hover:bg-[#32526C] disabled:opacity-50"
							onclick={enableWebPush}
							disabled={pushBusy}
						>
							{pushBusy ? '開啟中…' : '開啟手機推播'}
						</button>
					</div>
				{/if}
			</section>

			<!-- Agenda Tab -->
			{#if activeTab === 'agenda'}
				<section class="bento-card mt-5 overflow-hidden" in:fly={{ y: 14, duration: 300, easing: cubicOut }}>
					<div class="h-1.5 w-full bg-[#2B2D30]"></div>
					<div class="p-5 sm:p-6">
						{#if agendaDayGroups.length > 0}
							<div class="divide-y divide-[#EFEBE3]">
								{#each agendaDayGroups as group (group.key)}
									<div class="flex flex-col gap-3 py-5 first:pt-0 last:pb-0 sm:flex-row sm:gap-5">
										<!-- Date column -->
										<div class="flex shrink-0 items-center gap-2 sm:w-18 sm:flex-col sm:items-center sm:gap-0.5 sm:text-center">
											{#if isToday(group.records[0].appointmentDate)}
												<span class="rounded-full bg-[#EDF3F8] px-2.5 py-0.5 text-[11px] font-bold text-[#3F6686]">
													今天
												</span>
												<p class="text-xl leading-tight font-bold text-[#2B2D30] sm:mt-1 sm:text-2xl">
													{group.date.split('/')[1] || group.date}
												</p>
												<p class="text-xs font-medium text-[#3F6686]">{group.weekday}</p>
											{:else if isTomorrow(group.records[0].appointmentDate)}
												<span class="rounded-full bg-[#F6F1EC] px-2.5 py-0.5 text-[11px] font-bold text-[#735E4D]">
													明天
												</span>
												<p class="text-xl leading-tight font-bold text-[#2B2D30] sm:mt-1 sm:text-2xl">
													{group.date.split('/')[1] || group.date}
												</p>
												<p class="text-xs text-[#735E4D]">{group.weekday}</p>
											{:else}
												<span class="rounded-full bg-[#F4F0E8] px-2.5 py-0.5 text-[11px] font-medium text-[#5E636A]">
													{group.date.split('/')[0]}月
												</span>
												<p class="text-xl leading-tight font-bold text-[#2B2D30] sm:mt-1 sm:text-2xl">
													{group.date.split('/')[1] || group.date}
												</p>
												<p class="text-xs text-[#848990]">{group.weekday}</p>
											{/if}
										</div>

										<!-- Bookings list -->
										<div class="min-w-0 flex-1 space-y-2.5">
											{#each group.records as record (record.id)}
												{@const serviceItems = parseServicesJson(record)}
												<div
													class="flex items-start gap-3.5 rounded-2xl border border-[#E5E0D8] bg-[#FCFBF8] px-4 py-3.5 transition-colors hover:bg-white"
													in:fade
												>
													<!-- Time -->
													<div class="shrink-0 border-r border-[#EFEBE3] pr-3.5 text-center">
														<p class="text-base font-bold text-[#2B2D30]">
															{formatTime(record.appointmentDate)}
														</p>
														<p class="text-[11px] text-[#848990]">
															→ {getEndTime(record.appointmentDate, record.durationMinutes)}
														</p>
													</div>

													<!-- Details -->
													<div class="min-w-0 flex-1">
														<div class="flex flex-wrap items-center gap-1.5">
															<p class="text-sm font-bold text-[#2B2D30]">
																{record.customerName}
															</p>
															{#if (record.partySize ?? 1) > 1}
																<span class="rounded-full border border-[#E3D7CB] bg-[#F6F1EC] px-2 py-0.5 text-[11px] font-medium text-[#735E4D]">
																	{record.partySize}人
																</span>
															{/if}
															{#if record.source === 'guest'}
																<span class="rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-2 py-0.5 text-[11px] font-medium text-[#6A5D93]">
																	訪客
																</span>
															{/if}
															{#if record.phone}
																<span class="text-xs text-[#848990]">{record.phone}</span>
															{/if}
														</div>

														{#if serviceItems && serviceItems.length > 1}
															<div class="mt-1.5 flex flex-wrap gap-1.5">
																{#each serviceItems as item}
																	<span class="rounded-lg bg-[#F4F0E8] px-2 py-0.5 text-xs text-[#5E636A]">
																		{item.service}
																	</span>
																{/each}
															</div>
														{:else}
															<p class="mt-1 text-xs text-[#5E636A]">{record.serviceType}</p>
														{/if}
													</div>

													<!-- Duration -->
													<div class="shrink-0 text-right">
														<span class="rounded-full bg-[#F4F0E8] px-2.5 py-1 text-xs font-medium text-[#5E636A]">
															{record.durationMinutes} 分
														</span>
													</div>
												</div>
											{/each}
										</div>
									</div>
								{/each}
							</div>
						{:else}
							<div class="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FCFBF8] px-5 py-14 text-center text-sm text-[#5E636A]">
								目前沒有待服務的預約
							</div>
						{/if}
					</div>
				</section>
			{:else if activeTab === 'stats'}
				<section class="bento-card mt-5 overflow-hidden" in:fly={{ y: 14, duration: 300, easing: cubicOut }}>
					<div class="h-1.5 w-full bg-[#5B85A6]"></div>
					<div class="p-5 sm:p-6">
						<h2 class="text-xl font-bold text-[#2B2D30]">預約統計數據</h2>

						{#if stats}
							<div class="mt-5 grid gap-4 lg:grid-cols-3">
								<article class="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-[#FCFBF8]">
									<div class="h-1 w-full bg-[#9A8472]"></div>
									<div class="p-5">
										<span class="inline-flex rounded-full bg-[#F6F1EC] px-2.5 py-0.5 text-xs font-medium text-[#735E4D]">
											{stats.day.label}
										</span>
										<p class="mt-3 text-3xl font-bold text-[#2B2D30]">
											{stats.day.visitorCount}
											<span class="ml-1 text-sm font-normal text-[#848990]">位來客</span>
										</p>
										<p class="mt-3 border-t border-[#EFEBE3] pt-3 text-sm leading-relaxed text-[#5E636A]">
											{formatServiceSummary(stats.day.serviceStats)}
										</p>
									</div>
								</article>

								<article class="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-[#FCFBF8]">
									<div class="h-1 w-full bg-[#5B85A6]"></div>
									<div class="p-5">
										<span class="inline-flex rounded-full bg-[#EDF3F8] px-2.5 py-0.5 text-xs font-medium text-[#3F6686]">
											{stats.week.label}
										</span>
										<p class="mt-3 text-3xl font-bold text-[#2B2D30]">
											{stats.week.visitorCount}
											<span class="ml-1 text-sm font-normal text-[#848990]">位來客</span>
										</p>
										<p class="mt-3 border-t border-[#EFEBE3] pt-3 text-sm leading-relaxed text-[#5E636A]">
											{formatServiceSummary(stats.week.serviceStats)}
										</p>
									</div>
								</article>

								<article class="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-[#FCFBF8]">
									<div class="h-1 w-full bg-[#DB9B66]"></div>
									<div class="p-5">
										<span class="inline-flex rounded-full bg-[#FBF3EA] px-2.5 py-0.5 text-xs font-medium text-[#B2723E]">
											{stats.month.label}
										</span>
										<p class="mt-3 text-3xl font-bold text-[#2B2D30]">
											{stats.month.visitorCount}
											<span class="ml-1 text-sm font-normal text-[#848990]">位來客</span>
										</p>
										<p class="mt-3 border-t border-[#EFEBE3] pt-3 text-sm leading-relaxed text-[#5E636A]">
											{formatServiceSummary(stats.month.serviceStats)}
										</p>
									</div>
								</article>
							</div>
						{:else}
							<div class="mt-4 rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FCFBF8] p-8 text-center text-sm text-[#5E636A]">
								統計資料整理中
							</div>
						{/if}
					</div>
				</section>
			{:else if activeTab === 'closures'}
				<div class="mt-5 grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
					<section class="bento-card overflow-hidden" in:fly={{ y: 14, duration: 300, easing: cubicOut }}>
						<div class="h-1.5 w-full bg-[#D4848A]"></div>
						<div class="p-5 sm:p-6">
							<h2 class="text-xl font-bold text-[#2B2D30]">新增公休</h2>

							<div class="mt-4 space-y-4">
								<div>
									<span class="text-xs font-medium text-[#5E636A]">選擇日期（可複選）</span>
									<div class="mt-1.5">
										<MultiDatePicker bind:selectedDates={closureDates} min={todayStr} />
									</div>
								</div>

								<div class="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F4F0E8] p-1">
									<button
										type="button"
										onclick={() => (closureIsFullDay = true)}
										class={`rounded-xl py-2 text-sm font-medium transition-all ${
											closureIsFullDay
												? 'bg-[#B05E65] text-white shadow-2xs'
												: 'text-[#5E636A] hover:text-[#2B2D30]'
										}`}
									>
										整天公休
									</button>
									<button
										type="button"
										onclick={() => (closureIsFullDay = false)}
										class={`rounded-xl py-2 text-sm font-medium transition-all ${
											!closureIsFullDay
												? 'bg-[#3F6686] text-white shadow-2xs'
												: 'text-[#5E636A] hover:text-[#2B2D30]'
										}`}
									>
										指定時段公休
									</button>
								</div>

								{#if !closureIsFullDay}
									<div class="grid grid-cols-2 gap-3" in:slide={{ duration: 200 }}>
										<label class="block">
											<span class="text-xs font-medium text-[#5E636A]">開始時間</span>
											<select
												bind:value={closureStartTime}
												class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#2B2D30] focus:border-[#5B85A6] focus:bg-white focus:outline-none"
											>
												{#each businessHours.filter((t) => t < closureEndTime) as t}
													<option value={t}>{formatTime12h(t)}</option>
												{/each}
											</select>
										</label>
										<label class="block">
											<span class="text-xs font-medium text-[#5E636A]">結束時間</span>
											<select
												bind:value={closureEndTime}
												class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#2B2D30] focus:border-[#5B85A6] focus:bg-white focus:outline-none"
											>
												{#each businessHours.filter((t) => t > closureStartTime) as t}
													<option value={t}>{formatTime12h(t)}</option>
												{/each}
											</select>
										</label>
									</div>
								{/if}

								<label class="block">
									<span class="text-xs font-medium text-[#5E636A]">原因（選填，客人可見）</span>
									<input
										type="text"
										bind:value={closureReason}
										placeholder="例如：進修、店休調整"
										class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FCFBF8] px-4 py-3 text-sm text-[#2B2D30] placeholder:text-[#848990] focus:border-[#5B85A6] focus:bg-white focus:outline-none"
									/>
								</label>

								{#if closureError}
									<p class="rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-3.5 py-2.5 text-sm text-[#B05E65]">
										{closureError}
									</p>
								{/if}

								<button
									type="button"
									onclick={addClosure}
									disabled={closureSubmitting || closureDates.length === 0}
									class="w-full rounded-2xl bg-[#B05E65] px-6 py-3.5 text-sm font-medium text-white shadow-xs transition-all hover:bg-[#984A51] disabled:cursor-not-allowed disabled:opacity-45"
								>
									{closureSubmitting
										? '新增中...'
										: closureDates.length > 1
											? `新增 ${closureDates.length} 天公休`
											: '新增公休'}
								</button>
							</div>
						</div>
					</section>

					<section class="bento-card overflow-hidden" in:fly={{ y: 14, duration: 320, easing: cubicOut }}>
						<div class="h-1.5 w-full bg-[#DB9B66]"></div>
						<div class="p-5 sm:p-6">
							<h2 class="text-xl font-bold text-[#2B2D30]">已設定的公休</h2>

							{#if upcomingClosures.length > 0}
								<div class="mt-4 space-y-2.5">
									{#each upcomingClosures as closure (closure.id)}
										<div
											class="flex items-center justify-between gap-3 rounded-2xl border border-[#E5E0D8] bg-[#FCFBF8] p-4"
											in:fade
										>
											<div class="min-w-0">
												<div class="flex flex-wrap items-center gap-2">
													<p class="text-sm font-bold text-[#2B2D30]">{closure.date}</p>
													{#if closure.startTime && closure.endTime}
														<span class="rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-2.5 py-0.5 text-xs font-medium text-[#3F6686]">
															{formatTime12h(closure.startTime)}～{formatTime12h(closure.endTime)}
														</span>
													{:else}
														<span class="rounded-full border border-[#EBCFD2] bg-[#FAF0F1] px-2.5 py-0.5 text-xs font-medium text-[#B05E65]">
															整天公休
														</span>
													{/if}
												</div>
												{#if closure.reason}
													<p class="mt-1.5 text-xs text-[#5E636A]">{closure.reason}</p>
												{/if}
											</div>
											<button
												type="button"
												onclick={() => deleteClosure(closure.id)}
												class="shrink-0 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-3 py-1.5 text-xs font-medium text-[#B05E65] transition-colors hover:bg-[#F5E2E4]"
											>
												刪除
											</button>
										</div>
									{/each}
								</div>
							{:else}
								<div class="mt-4 rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FCFBF8] px-4 py-10 text-center text-sm text-[#5E636A]">
									目前沒有設定公休
								</div>
							{/if}

							{#if pastClosures.length > 0}
								<div class="mt-6 border-t border-[#EFEBE3] pt-4">
									<p class="text-xs font-medium text-[#848990]">已過期公休</p>
									<div class="mt-2.5 space-y-2">
										{#each pastClosures as closure (closure.id)}
											<div class="flex items-center justify-between rounded-xl border border-[#EFEBE3] bg-[#F9F7F3] px-4 py-2.5 opacity-70">
												<div>
													<p class="text-xs font-medium text-[#5E636A]">
														{closure.date} ·
														{#if closure.startTime && closure.endTime}
															{formatTime12h(closure.startTime)}～{formatTime12h(closure.endTime)}
														{:else}
															整天
														{/if}
													</p>
													{#if closure.reason}
														<p class="text-[11px] text-[#848990]">{closure.reason}</p>
													{/if}
												</div>
												<button
													type="button"
													onclick={() => deleteClosure(closure.id)}
													class="shrink-0 text-xs text-[#B05E65] hover:underline"
												>
													刪除
												</button>
											</div>
										{/each}
									</div>
								</div>
							{/if}
						</div>
					</section>
				</div>
			{:else if activeTab === 'content'}
				<section class="bento-card mt-5 overflow-hidden" in:fly={{ y: 14, duration: 300, easing: cubicOut }}>
					<div class="h-1.5 w-full bg-[#8E82B5]"></div>
					<div class="p-5 sm:p-6">
						<div class="flex flex-wrap items-center justify-between gap-3">
							<h2 class="text-xl font-bold text-[#2B2D30]">消息管理</h2>
							<div class="flex rounded-full bg-[#F4F0E8] p-1">
								<button
									type="button"
									class={`rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
										contentMode === 'announcements'
											? 'bg-[#6A5D93] text-white shadow-2xs'
											: 'text-[#5E636A] hover:text-[#2B2D30]'
									}`}
									onclick={() => (contentMode = 'announcements')}
								>
									公告
								</button>
								<button
									type="button"
									class={`rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
										contentMode === 'articles'
											? 'bg-[#6A5D93] text-white shadow-2xs'
											: 'text-[#5E636A] hover:text-[#2B2D30]'
									}`}
									onclick={() => (contentMode = 'articles')}
								>
									文章
								</button>
							</div>
						</div>

						{#if contentError}
							<p class="mt-4 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-3 text-sm text-[#B05E65]">
								{contentError}
							</p>
						{/if}

						{#if contentMode === 'announcements'}
							<div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
								<div class="rounded-2xl border border-[#E5E0D8] bg-[#FCFBF8] p-5">
									<h3 class="font-bold text-[#2B2D30]">
										{announcementEditingId ? '編輯公告' : '新增公告'}
									</h3>
									<div class="mt-4 space-y-3">
										<label class="block">
											<span class="text-xs font-medium text-[#5E636A]">公告內容</span>
											<textarea
												bind:value={announcementContent}
												rows="5"
												class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
											></textarea>
										</label>
										<div class="flex gap-2">
											<button
												type="button"
												onclick={saveAnnouncement}
												disabled={contentSubmitting}
												class="flex-1 rounded-xl bg-[#6A5D93] px-6 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#584C7D] disabled:opacity-50"
											>
												{contentSubmitting
													? '發布中...'
													: announcementEditingId
														? '更新公告'
														: '發布公告'}
											</button>
											{#if announcementEditingId}
												<button
													type="button"
													onclick={resetAnnouncementForm}
													class="rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm font-medium text-[#5E636A] hover:bg-[#F4F0E8]"
												>
													取消
												</button>
											{/if}
										</div>
									</div>
								</div>

								<div class="space-y-3">
									{#each announcementRecords as item (item.id)}
										<div class="rounded-2xl border border-[#E5E0D8] bg-white p-4">
											<div class="flex items-start justify-between gap-3">
												<p class="line-clamp-3 text-sm leading-relaxed whitespace-pre-line text-[#2B2D30]">
													{item.content}
												</p>
												<div class="flex shrink-0 gap-2">
													<button
														type="button"
														onclick={() => editAnnouncement(item)}
														class="rounded-lg border border-[#E5E0D8] bg-[#FCFBF8] px-3 py-1.5 text-xs font-medium text-[#2B2D30] hover:bg-[#F4F0E8]"
													>
														編輯
													</button>
													<button
														type="button"
														onclick={() => deleteAnnouncement(item.id)}
														class="rounded-lg border border-[#EBCFD2] bg-[#FAF0F1] px-3 py-1.5 text-xs font-medium text-[#B05E65] hover:bg-[#F5E2E4]"
													>
														刪除
													</button>
												</div>
											</div>
										</div>
									{:else}
										<div class="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FCFBF8] px-4 py-10 text-center text-sm text-[#5E636A]">
											目前沒有公告
										</div>
									{/each}
								</div>
							</div>
						{:else}
							<div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
								<div class="rounded-2xl border border-[#E5E0D8] bg-[#FCFBF8] p-5">
									<h3 class="font-bold text-[#2B2D30]">
										{articleEditingId ? '編輯文章' : '新增文章'}
									</h3>
									<div class="mt-4 space-y-3">
										<label class="block">
											<span class="text-xs font-medium text-[#5E636A]">文章標題</span>
											<input
												type="text"
												bind:value={articleTitle}
												class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
											/>
										</label>
										<label class="block">
											<span class="text-xs font-medium text-[#5E636A]">文章摘要</span>
											<textarea
												bind:value={articleExcerpt}
												rows="3"
												class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
											></textarea>
										</label>
										<label class="block">
											<span class="text-xs font-medium text-[#5E636A]">文章內文</span>
											<textarea
												bind:value={articleContent}
												rows="8"
												class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
											></textarea>
										</label>
										<div class="flex gap-2">
											<button
												type="button"
												onclick={saveArticle}
												disabled={contentSubmitting}
												class="flex-1 rounded-xl bg-[#6A5D93] px-6 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#584C7D] disabled:opacity-50"
											>
												{contentSubmitting ? '發布中...' : articleEditingId ? '更新文章' : '發布文章'}
											</button>
											{#if articleEditingId}
												<button
													type="button"
													onclick={resetArticleForm}
													class="rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm font-medium text-[#5E636A] hover:bg-[#F4F0E8]"
												>
													取消
												</button>
											{/if}
										</div>
									</div>
								</div>

								<div class="space-y-3">
									{#each articleRecords as item (item.id)}
										<div class="rounded-2xl border border-[#E5E0D8] bg-white p-4">
											<div class="flex items-start justify-between gap-3">
												<div class="min-w-0">
													<p class="font-bold text-[#2B2D30]">{item.title}</p>
													<p class="mt-1 text-sm text-[#5E636A]">{item.excerpt}</p>
												</div>
												<div class="flex shrink-0 gap-2">
													<button
														type="button"
														onclick={() => editArticle(item)}
														class="rounded-lg border border-[#E5E0D8] bg-[#FCFBF8] px-3 py-1.5 text-xs font-medium text-[#2B2D30] hover:bg-[#F4F0E8]"
													>
														編輯
													</button>
													<button
														type="button"
														onclick={() => deleteArticle(item.id)}
														class="rounded-lg border border-[#EBCFD2] bg-[#FAF0F1] px-3 py-1.5 text-xs font-medium text-[#B05E65] hover:bg-[#F5E2E4]"
													>
														刪除
													</button>
												</div>
											</div>
										</div>
									{:else}
										<div class="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FCFBF8] px-4 py-10 text-center text-sm text-[#5E636A]">
											目前沒有文章
										</div>
									{/each}
								</div>
							</div>
						{/if}
					</div>
				</section>
			{/if}
		{:else}
			<div class="bento-card px-6 py-16 text-center" in:fade>
				<div class="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#EDF3F8]">
					<div class="h-7 w-7 animate-spin rounded-full border-[3px] border-[#5B85A6] border-t-transparent"></div>
				</div>
				<h2 class="text-xl font-bold text-[#2B2D30]">正在確認管理員權限</h2>
				<p class="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#5E636A]">
					在確認完成前，後台資料不會顯示。
				</p>
			</div>
		{/if}
	</main>
</div>

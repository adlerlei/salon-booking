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
	<meta name="theme-color" content="#8e9a86" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-title" content="Jo預約管理" />
</svelte:head>

<div
	class="min-h-screen bg-[linear-gradient(160deg,#efe8e0_0%,#e7ecee_52%,#f3f1ed_100%)] pb-20 text-[#3a3f3e] selection:bg-[#8e9a86] selection:text-white"
>
	<div
		class="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,_rgba(201,169,154,0.18),_transparent_58%)]"
	></div>

	<header class="sticky top-0 z-20 border-b border-white/50 bg-[#f4efe9]/85 backdrop-blur-xl">
		<div class="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
			<div class="flex items-center gap-3">
				<div
					class="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#8e9a86] text-base font-semibold text-white shadow-[0_12px_30px_rgba(142,154,134,0.22)]"
				>
					Jo
				</div>
				<div>
					<p class="flex items-center gap-2 text-[11px] tracking-[0.28em] text-[#8a908c] uppercase">
						管理後台 <span class="text-[10px] tracking-normal text-[#a8aea9]"
							>v{__APP_VERSION__}</span
						>
					</p>
					<h1
						class="font-serif text-xl font-semibold tracking-[0.04em]"
					>
						JO造型髮藝 預約管理
					</h1>
				</div>
			</div>

			<div class="flex min-w-0 items-center gap-2 pl-3">
				{#if profile?.pictureUrl}
					<img
						src={profile.pictureUrl}
						alt="管理員頭像"
						class="hidden h-8 w-8 rounded-full border border-white/70 object-cover opacity-90 sm:block"
					/>
				{/if}
				<div class="flex min-w-0 items-center gap-2 text-right">
					<span
						class={`h-2 w-2 shrink-0 rounded-full ${
							authState === 'authorized'
								? 'bg-[#8e9a86]'
								: authState === 'forbidden'
									? 'bg-[#b48478]'
									: 'bg-[#c4b09f]'
						}`}
					></span>
					<span class="max-w-24 truncate text-sm font-medium text-[#6a706c] sm:max-w-36">
						{data.adminName || profile?.displayName || '管理員'}
					</span>
				</div>
			</div>
		</div>
	</header>

	<main class="relative mx-auto mt-6 max-w-6xl px-5 md:px-8">
		<figure class="mb-6 overflow-hidden rounded-[28px]">
			<img
				src="/images/salon-interior.jpg"
				alt="安靜的沙龍座位，木椅、鼠尾草綠布與灰霧藍花瓶"
				class="h-32 w-full object-cover md:h-40"
			/>
		</figure>
		{#if authState === 'needs-session' && loading}
			<div
				class="rounded-[32px] border border-white/60 bg-white/70 px-6 py-16 text-center shadow-[0_24px_60px_rgba(74,69,64,0.08)] backdrop-blur-xl"
				in:fade
			>
				<div
					class="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#efe6dc]"
				>
					<div
						class="h-7 w-7 animate-spin rounded-full border-[3px] border-[#8e9a86] border-t-transparent"
					></div>
				</div>
				<h2 class="text-xl font-semibold text-[#454a48]">正在驗證管理員身分</h2>
				<p class="mx-auto mt-3 max-w-md text-sm leading-7 text-[#7c827e]">
					系統會先透過 LINE 完成身分同步，再進入管理後台。
				</p>
				{#if syncingSession}
					<p class="mt-4 text-xs tracking-[0.2em] text-[#949a96]">SYNCING SESSION</p>
				{/if}
			</div>
		{:else if authState === 'error' || (authState === 'needs-session' && error && !loading)}
			<div
				class="rounded-[32px] border border-[#e4d3c6] bg-white/80 px-6 py-14 shadow-[0_24px_60px_rgba(74,69,64,0.08)] backdrop-blur-xl"
				in:scale={{ duration: 250 }}
			>
				<div class="mx-auto flex max-w-lg flex-col items-center text-center">
					<h2 class="text-2xl font-semibold text-[#454a48]">後台暫時無法登入</h2>
					<p class="mt-3 text-sm leading-7 text-[#7c827e]">{error}</p>
					<div class="mt-6 flex flex-wrap justify-center gap-3">
						{#if authState === 'needs-session'}
							<button
								type="button"
								onclick={retryLineLogin}
								class="rounded-xl bg-[#8e9a86] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#748578]"
							>
								重新登入 LINE
							</button>
						{:else}
							<button
								type="button"
								onclick={() => window.location.reload()}
								class="rounded-xl bg-[#8e9a86] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#748578]"
							>
								重新載入
							</button>
						{/if}
					</div>
				</div>
			</div>
		{:else if authState === 'forbidden'}
			<div
				class="rounded-[32px] border border-[#e4d3c6] bg-white/80 px-6 py-14 shadow-[0_24px_60px_rgba(74,69,64,0.08)] backdrop-blur-xl"
				in:scale={{ duration: 250 }}
			>
				<div class="mx-auto flex max-w-lg flex-col items-center text-center">
					<div
						class="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#f6eee9] text-[#b48478]"
					>
						<svg
							class="h-8 w-8"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
							stroke-width="1.6"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								d="M12 9v2m0 4h.01m-7.938 4h15.876c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L2.33 16c-.77 1.333.192 3 1.732 3z"
							/>
						</svg>
					</div>
					<h2 class="text-2xl font-semibold text-[#454a48]">這個帳號沒有管理員權限</h2>
					<p class="mt-3 text-sm leading-7 text-[#7c827e]">
						如果你已經加入白名單，請確認目前使用的是同一個 LINE 帳號，再重新打開後台。
					</p>
					<div class="mt-6 rounded-2xl border border-[#ead9c8] bg-[#f6f1eb] px-4 py-3 text-left">
						<p class="text-[11px] tracking-[0.24em] text-[#949a96] uppercase">LINE User ID</p>
						<p class="mt-1 font-mono text-sm break-all text-[#5c615e]">{data.lineUserId}</p>
					</div>
				</div>
			</div>
		{:else if authState === 'authorized'}
			<!-- Tab bar -->
			<section
				class="rounded-[30px] border border-white/60 bg-[linear-gradient(145deg,rgba(255,255,255,0.78),rgba(246,239,232,0.92))] p-5 shadow-[0_24px_60px_rgba(74,69,64,0.08)] backdrop-blur-xl md:p-6"
				in:fly={{ y: 18, duration: 350, easing: cubicOut }}
			>
				<div class="flex items-center justify-between gap-3">
					<h2 class="text-lg font-semibold text-[#454a48] md:text-xl">{todayHeading}</h2>
					{#if error}
						<span
							class="rounded-full border border-[#e4d3c6] bg-[#f6eee9] px-3 py-1 text-xs font-medium text-[#a06a5c]"
						>
							更新失敗
						</span>
					{/if}
				</div>

				<div class="mt-4 flex gap-2 overflow-x-auto pb-1">
					<button
						type="button"
						class={`shrink-0 rounded-full px-4 py-2 text-sm font-medium shadow-sm transition-colors ${
							activeTab === 'agenda'
								? 'bg-[#8e9a86] text-white'
								: 'border border-[#e0d0c2] bg-white/82 text-[#5c615e]'
						}`}
						onclick={() => (activeTab = 'agenda')}
					>
						預約 {upcomingBookings.length}
					</button>
					<button
						type="button"
						class={`shrink-0 rounded-full px-4 py-2 text-sm font-medium shadow-sm transition-colors ${
							activeTab === 'stats'
								? 'bg-[#8e9a86] text-white'
								: 'border border-[#e0d0c2] bg-white/82 text-[#5c615e]'
						}`}
						onclick={() => (activeTab = 'stats')}
					>
						統計
					</button>
					<button
						type="button"
						class={`shrink-0 rounded-full px-4 py-2 text-sm font-medium shadow-sm transition-colors ${
							activeTab === 'closures'
								? 'bg-[#8e9a86] text-white'
								: 'border border-[#e0d0c2] bg-white/82 text-[#5c615e]'
						}`}
						onclick={() => (activeTab = 'closures')}
					>
						公休
					</button>
					<button
						type="button"
						class={`shrink-0 rounded-full px-4 py-2 text-sm font-medium shadow-sm transition-colors ${
							activeTab === 'content'
								? 'bg-[#8e9a86] text-white'
								: 'border border-[#e0d0c2] bg-white/82 text-[#5c615e]'
						}`}
						onclick={() => (activeTab = 'content')}
					>
						消息
					</button>
				</div>

				{#if error}
					<div
						class="mt-4 rounded-[22px] border border-[#e4d3c6] bg-white/82 px-4 py-3 text-sm text-[#8f5e52] shadow-sm"
						in:fade
					>
						{error}
					</div>
				{/if}

				{#if data.webPushConfigured && (!pushChecked || !pushEnabled)}
					<div
						class="mt-4 flex flex-col gap-2 rounded-[22px] border border-[#ead9c8] bg-white/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
					>
						<div class="text-sm text-[#5c615e]">
							<p class="font-medium">新預約通知</p>
							<p class="mt-0.5 text-xs text-[#8a908c]">
								{#if pushHint}
									{pushHint}
								{:else}
									可加入主畫面並開啟推播；LINE 通知（有額度時）會並行發送。
								{/if}
							</p>
							{#if pushStatus}
								<p
									class="mt-1 text-xs {pushStatus.startsWith('已')
										? 'text-[#6e7c68]'
										: 'text-[#8f5e52]'}"
								>
									{pushStatus}
								</p>
							{/if}
							{#if !canUseWebPush && !isStandalonePwa}
								<p class="mt-1 text-[11px] leading-relaxed text-[#8a908c]">
									網址：https://salon-booking-1uu.pages.dev/admin
								</p>
							{/if}
						</div>
						<button
							type="button"
							class="shrink-0 rounded-full bg-[#3a3f3e] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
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
				<section
					class="mt-6 rounded-[30px] border border-white/60 bg-white/78 p-5 shadow-[0_24px_60px_rgba(74,69,64,0.08)] backdrop-blur-xl md:p-6"
					in:fly={{ y: 18, duration: 360, easing: cubicOut }}
				>
					{#if agendaDayGroups.length > 0}
						<div class="divide-y divide-[#efe8e0]">
							{#each agendaDayGroups as group (group.key)}
								<div class="flex gap-4 py-5 first:pt-0 last:pb-0">
									<!-- Date column -->
									<div class="w-14 shrink-0 text-center">
										{#if isToday(group.records[0].appointmentDate)}
											<p class="text-xs font-semibold tracking-wider text-[#8e9a86]">今天</p>
											<p class="text-2xl leading-tight font-bold text-[#3a3f3e]">
												{group.date.split('/')[1] || group.date}
											</p>
											<p class="text-xs text-[#8e9a86]">{group.weekday}</p>
										{:else if isTomorrow(group.records[0].appointmentDate)}
											<p class="text-xs font-semibold tracking-wider text-[#949a96]">明天</p>
											<p class="text-2xl leading-tight font-bold text-[#454a48]">
												{group.date.split('/')[1] || group.date}
											</p>
											<p class="text-xs text-[#949a96]">{group.weekday}</p>
										{:else}
											<p class="text-xs text-[#949a96]">{group.date.split('/')[0]}月</p>
											<p class="text-2xl leading-tight font-bold text-[#454a48]">
												{group.date.split('/')[1] || group.date}
											</p>
											<p class="text-xs text-[#949a96]">{group.weekday}</p>
										{/if}
									</div>

									<!-- Bookings list -->
									<div class="min-w-0 flex-1 space-y-2">
										{#each group.records as record (record.id)}
											{@const serviceItems = parseServicesJson(record)}
											<div
												class="flex items-start gap-3 rounded-2xl border border-[#eadfd4] bg-[#fbf8f4]/86 px-4 py-3 shadow-sm"
												in:fade
											>
												<!-- Time -->
												<div class="shrink-0 text-center">
													<p class="text-base font-semibold text-[#3a3f3e]">
														{formatTime(record.appointmentDate)}
													</p>
													<p class="text-xs text-[#949a96]">
														→{getEndTime(record.appointmentDate, record.durationMinutes)}
													</p>
												</div>

												<!-- Details -->
												<div class="min-w-0 flex-1">
													<div class="flex items-center gap-2">
														<p class="text-sm font-semibold text-[#454a48]">
															{record.customerName}
														</p>
														{#if (record.partySize ?? 1) > 1}
															<span
																class="rounded-full bg-[#8e9a86]/15 px-2 py-0.5 text-xs font-medium text-[#6e7c68]"
															>
																{record.partySize}人
															</span>
														{/if}
														{#if record.source === 'guest'}
															<span
																class="rounded-full bg-[#e7eef2] px-2 py-0.5 text-[10px] font-medium text-[#6a706c]"
															>
																訪客
															</span>
														{/if}
														{#if record.phone}
															<span class="text-[10px] text-[#949a96]">{record.phone}</span>
														{/if}
													</div>

													{#if serviceItems && serviceItems.length > 1}
														<div class="mt-1 space-y-0.5">
															{#each serviceItems as item}
																<p class="text-xs text-[#7c827e]">• {item.service}</p>
															{/each}
														</div>
													{:else}
														<p class="mt-0.5 text-xs text-[#7c827e]">{record.serviceType}</p>
													{/if}
												</div>

												<!-- Duration -->
												<div class="shrink-0 text-right">
													<p class="text-xs text-[#949a96]">{record.durationMinutes} 分</p>
												</div>
											</div>
										{/each}
									</div>
								</div>
							{/each}
						</div>
					{:else}
						<div
							class="rounded-[24px] border border-dashed border-[#dcc9b8] bg-[#f7f3ee]/80 px-5 py-12 text-center text-[#7c827e]"
						>
							目前沒有待服務的預約
						</div>
					{/if}
				</section>
			{:else if activeTab === 'stats'}
				<section
					class="mt-6 rounded-[30px] border border-white/60 bg-white/78 p-5 shadow-[0_24px_60px_rgba(74,69,64,0.08)] backdrop-blur-xl md:p-6"
					in:fly={{ y: 18, duration: 350, easing: cubicOut }}
				>
					<h2 class="text-xl font-semibold text-[#454a48]">預約統計</h2>

					{#if stats}
						<div class="mt-4 grid gap-3 lg:grid-cols-3">
							<div class="rounded-[22px] border border-[#e0d0c2] bg-white/82 p-4 shadow-sm">
								<p class="text-[11px] tracking-[0.22em] text-[#949a96] uppercase">
									{stats.day.label}
								</p>
								<p class="mt-2 text-2xl font-semibold text-[#454a48]">{stats.day.visitorCount}</p>
								<p class="mt-3 text-sm text-[#7c827e]">
									{formatServiceSummary(stats.day.serviceStats)}
								</p>
							</div>
							<div class="rounded-[22px] border border-[#eadfd4] bg-[#fbf8f4]/85 p-4 shadow-sm">
								<p class="text-[11px] tracking-[0.22em] text-[#949a96] uppercase">
									{stats.week.label}
								</p>
								<p class="mt-2 text-2xl font-semibold text-[#454a48]">{stats.week.visitorCount}</p>
								<p class="mt-3 text-sm text-[#7c827e]">
									{formatServiceSummary(stats.week.serviceStats)}
								</p>
							</div>
							<div class="rounded-[22px] border border-[#eadfd4] bg-[#fbf8f4]/85 p-4 shadow-sm">
								<p class="text-[11px] tracking-[0.22em] text-[#949a96] uppercase">
									{stats.month.label}
								</p>
								<p class="mt-2 text-2xl font-semibold text-[#454a48]">{stats.month.visitorCount}</p>
								<p class="mt-3 text-sm text-[#7c827e]">
									{formatServiceSummary(stats.month.serviceStats)}
								</p>
							</div>
						</div>
					{:else}
						<div
							class="mt-4 rounded-[24px] border border-dashed border-[#dcc9b8] bg-white/65 p-6 text-center text-[#7c827e]"
						>
							統計資料整理中
						</div>
					{/if}

				</section>
			{:else if activeTab === 'closures'}
				<section
					class="mt-6 rounded-[30px] border border-white/60 bg-white/78 p-5 shadow-[0_24px_60px_rgba(74,69,64,0.08)] backdrop-blur-xl md:p-6"
					in:fly={{ y: 18, duration: 350, easing: cubicOut }}
				>
					<h2 class="text-xl font-semibold text-[#454a48]">新增公休</h2>

					<div class="mt-4 space-y-4">
						<div>
							<span class="text-sm font-medium text-[#5c615e]">選擇日期（可複選）</span>
							<div class="mt-1">
								<MultiDatePicker bind:selectedDates={closureDates} min={todayStr} />
							</div>
						</div>

						<div>
							<label class="flex items-center gap-3 text-sm font-medium text-[#5c615e]">
								<input
									type="checkbox"
									bind:checked={closureIsFullDay}
									class="h-4 w-4 rounded accent-[#8e9a86]"
								/>
								整天公休
							</label>
						</div>

						{#if !closureIsFullDay}
							<div class="grid grid-cols-2 gap-3" in:slide={{ duration: 200 }}>
								<label class="block">
									<span class="text-sm font-medium text-[#5c615e]">開始時間</span>
									<select
										bind:value={closureStartTime}
										class="mt-1 w-full rounded-xl border border-[#e0d0c2] bg-white px-4 py-3 text-[#3a3f3e] focus:border-[#8e9a86] focus:outline-none"
									>
										{#each businessHours.filter((t) => t < closureEndTime) as t}
											<option value={t}>{formatTime12h(t)}</option>
										{/each}
									</select>
								</label>
								<label class="block">
									<span class="text-sm font-medium text-[#5c615e]">結束時間</span>
									<select
										bind:value={closureEndTime}
										class="mt-1 w-full rounded-xl border border-[#e0d0c2] bg-white px-4 py-3 text-[#3a3f3e] focus:border-[#8e9a86] focus:outline-none"
									>
										{#each businessHours.filter((t) => t > closureStartTime) as t}
											<option value={t}>{formatTime12h(t)}</option>
										{/each}
									</select>
								</label>
							</div>
						{/if}

						<label class="block">
							<span class="text-sm font-medium text-[#5c615e]">原因（選填，客人可見）</span>
							<input
								type="text"
								bind:value={closureReason}
								placeholder="例如：老闆出國、店面整修"
								class="mt-1 w-full rounded-xl border border-[#e0d0c2] bg-white px-4 py-3 text-[#3a3f3e] placeholder:text-[#c4b09f] focus:border-[#8e9a86] focus:outline-none"
							/>
						</label>

						{#if closureError}
							<p class="text-sm text-[#a06a5c]">{closureError}</p>
						{/if}

						<button
							type="button"
							onclick={addClosure}
							disabled={closureSubmitting || closureDates.length === 0}
							class="w-full rounded-xl bg-[#8e9a86] px-6 py-3 font-medium text-white shadow-sm transition-all hover:bg-[#748578] disabled:cursor-not-allowed disabled:opacity-50"
						>
							{closureSubmitting
								? '新增中...'
								: closureDates.length > 1
									? `新增 ${closureDates.length} 天公休`
									: '新增公休'}
						</button>
					</div>
				</section>

				<section
					class="mt-6 rounded-[30px] border border-white/60 bg-white/78 p-5 shadow-[0_24px_60px_rgba(74,69,64,0.08)] backdrop-blur-xl md:p-6"
					in:fly={{ y: 18, duration: 380, easing: cubicOut }}
				>
					<h2 class="text-xl font-semibold text-[#454a48]">已設定的公休</h2>

					{#if upcomingClosures.length > 0}
						<div class="mt-4 space-y-3">
							{#each upcomingClosures as closure (closure.id)}
								<div
									class="flex items-center justify-between rounded-[22px] border border-[#eadfd4] bg-[#fbf8f4]/84 p-4 shadow-sm"
									in:fade
								>
									<div>
										<p class="text-sm font-semibold text-[#454a48]">
											{closure.date}
											{#if closure.startTime && closure.endTime}
												<span class="font-normal text-[#7c827e]"
													>{formatTime12h(closure.startTime)}～{formatTime12h(
														closure.endTime
													)}</span
												>
											{:else}
												<span class="font-normal text-[#b48478]">整天</span>
											{/if}
										</p>
										{#if closure.reason}
											<p class="mt-1 text-xs text-[#7c827e]">{closure.reason}</p>
										{/if}
									</div>
									<button
										type="button"
										onclick={() => deleteClosure(closure.id)}
										class="shrink-0 rounded-lg border border-[#e4d3c6] px-3 py-1.5 text-xs font-medium text-[#a06a5c] transition-colors hover:bg-[#f6eee9]"
									>
										刪除
									</button>
								</div>
							{/each}
						</div>
					{:else}
						<div
							class="mt-4 rounded-[22px] border border-dashed border-[#dcc9b8] bg-white/65 px-4 py-8 text-center text-[#7c827e]"
						>
							目前沒有設定公休
						</div>
					{/if}

					{#if pastClosures.length > 0}
						<div class="mt-6">
							<p class="text-sm font-medium text-[#949a96]">已過期</p>
							<div class="mt-2 space-y-2">
								{#each pastClosures as closure (closure.id)}
									<div
										class="flex items-center justify-between rounded-xl border border-[#eadfd4] bg-[#f6f1eb]/60 px-4 py-3 opacity-60"
									>
										<div>
											<p class="text-sm text-[#7c827e]">
												{closure.date}
												{#if closure.startTime && closure.endTime}
													{formatTime12h(closure.startTime)}～{formatTime12h(closure.endTime)}
												{:else}
													整天
												{/if}
											</p>
											{#if closure.reason}
												<p class="text-xs text-[#949a96]">{closure.reason}</p>
											{/if}
										</div>
										<button
											type="button"
											onclick={() => deleteClosure(closure.id)}
											class="shrink-0 text-xs text-[#b49488] hover:text-[#a06a5c]"
										>
											刪除
										</button>
									</div>
								{/each}
							</div>
						</div>
					{/if}
				</section>
			{:else if activeTab === 'content'}
				<section
					class="mt-6 rounded-[30px] border border-white/60 bg-white/78 p-5 shadow-[0_24px_60px_rgba(74,69,64,0.08)] backdrop-blur-xl md:p-6"
					in:fly={{ y: 18, duration: 350, easing: cubicOut }}
				>
					<div class="flex items-center justify-between gap-3">
						<h2 class="text-xl font-semibold text-[#454a48]">消息管理</h2>
						<div class="flex rounded-full border border-[#e0d0c2] bg-white/82 p-1">
							<button
								type="button"
								class={`rounded-full px-3 py-1.5 text-sm font-medium ${
									contentMode === 'announcements' ? 'bg-[#8e9a86] text-white' : 'text-[#5c615e]'
								}`}
								onclick={() => (contentMode = 'announcements')}
							>
								公告
							</button>
							<button
								type="button"
								class={`rounded-full px-3 py-1.5 text-sm font-medium ${
									contentMode === 'articles' ? 'bg-[#8e9a86] text-white' : 'text-[#5c615e]'
								}`}
								onclick={() => (contentMode = 'articles')}
							>
								文章
							</button>
						</div>
					</div>

					{#if contentError}
						<p
							class="mt-4 rounded-xl border border-[#e4d3c6] bg-[#f6eee9] px-4 py-3 text-sm text-[#a06a5c]"
						>
							{contentError}
						</p>
					{/if}

					{#if contentMode === 'announcements'}
						<div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
							<div class="rounded-[24px] border border-[#eadfd4] bg-[#fbf8f4]/84 p-4">
								<h3 class="font-semibold text-[#454a48]">
									{announcementEditingId ? '編輯公告' : '新增公告'}
								</h3>
								<div class="mt-4 space-y-3">
									<label class="block">
										<span class="text-sm font-medium text-[#5c615e]">內容</span>
										<textarea
											bind:value={announcementContent}
											rows="5"
											class="mt-1 w-full rounded-xl border border-[#e0d0c2] bg-white px-4 py-3 text-[#3a3f3e] focus:border-[#8e9a86] focus:outline-none"
										></textarea>
									</label>
									<div class="flex gap-2">
										<button
											type="button"
											onclick={saveAnnouncement}
											disabled={contentSubmitting}
											class="flex-1 rounded-xl bg-[#8e9a86] px-6 py-3 font-medium text-white shadow-sm transition-all hover:bg-[#748578] disabled:opacity-50"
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
												class="rounded-xl border border-[#e0d0c2] bg-white px-4 py-3 font-medium text-[#5c615e]"
											>
												取消
											</button>
										{/if}
									</div>
								</div>
							</div>

							<div class="space-y-3">
								{#each announcementRecords as item (item.id)}
									<div class="rounded-[22px] border border-[#eadfd4] bg-white/82 p-4 shadow-sm">
										<div class="flex items-start justify-between gap-3">
											<div>
												<p class="line-clamp-3 text-sm whitespace-pre-line text-[#454a48]">
													{item.content}
												</p>
											</div>
											<div class="flex shrink-0 gap-2">
												<button
													type="button"
													onclick={() => editAnnouncement(item)}
													class="rounded-lg border border-[#e0d0c2] px-3 py-1.5 text-xs text-[#5c615e]"
													>編輯</button
												>
												<button
													type="button"
													onclick={() => deleteAnnouncement(item.id)}
													class="rounded-lg border border-[#e4d3c6] px-3 py-1.5 text-xs text-[#a06a5c]"
													>刪除</button
												>
											</div>
										</div>
									</div>
								{:else}
									<div
										class="rounded-[22px] border border-dashed border-[#dcc9b8] bg-white/65 px-4 py-8 text-center text-[#7c827e]"
									>
										目前沒有公告
									</div>
								{/each}
							</div>
						</div>
					{:else}
						<div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
							<div class="rounded-[24px] border border-[#eadfd4] bg-[#fbf8f4]/84 p-4">
								<h3 class="font-semibold text-[#454a48]">
									{articleEditingId ? '編輯文章' : '新增文章'}
								</h3>
								<div class="mt-4 space-y-3">
									<label class="block">
										<span class="text-sm font-medium text-[#5c615e]">標題</span>
										<input
											type="text"
											bind:value={articleTitle}
											class="mt-1 w-full rounded-xl border border-[#e0d0c2] bg-white px-4 py-3 text-[#3a3f3e] focus:border-[#8e9a86] focus:outline-none"
										/>
									</label>
									<label class="block">
										<span class="text-sm font-medium text-[#5c615e]">摘要</span>
										<textarea
											bind:value={articleExcerpt}
											rows="3"
											class="mt-1 w-full rounded-xl border border-[#e0d0c2] bg-white px-4 py-3 text-[#3a3f3e] focus:border-[#8e9a86] focus:outline-none"
										></textarea>
									</label>
									<label class="block">
										<span class="text-sm font-medium text-[#5c615e]">內文</span>
										<textarea
											bind:value={articleContent}
											rows="8"
											class="mt-1 w-full rounded-xl border border-[#e0d0c2] bg-white px-4 py-3 text-[#3a3f3e] focus:border-[#8e9a86] focus:outline-none"
										></textarea>
									</label>
									<div class="flex gap-2">
										<button
											type="button"
											onclick={saveArticle}
											disabled={contentSubmitting}
											class="flex-1 rounded-xl bg-[#8e9a86] px-6 py-3 font-medium text-white shadow-sm transition-all hover:bg-[#748578] disabled:opacity-50"
										>
											{contentSubmitting ? '發布中...' : articleEditingId ? '更新文章' : '發布文章'}
										</button>
										{#if articleEditingId}
											<button
												type="button"
												onclick={resetArticleForm}
												class="rounded-xl border border-[#e0d0c2] bg-white px-4 py-3 font-medium text-[#5c615e]"
											>
												取消
											</button>
										{/if}
									</div>
								</div>
							</div>

							<div class="space-y-3">
								{#each articleRecords as item (item.id)}
									<div class="rounded-[22px] border border-[#eadfd4] bg-white/82 p-4 shadow-sm">
										<div class="flex items-start justify-between gap-3">
											<div class="min-w-0">
												<p class="font-semibold text-[#454a48]">{item.title}</p>
												<p class="mt-1 text-sm text-[#7c827e]">{item.excerpt}</p>
											</div>
											<div class="flex shrink-0 gap-2">
												<button
													type="button"
													onclick={() => editArticle(item)}
													class="rounded-lg border border-[#e0d0c2] px-3 py-1.5 text-xs text-[#5c615e]"
													>編輯</button
												>
												<button
													type="button"
													onclick={() => deleteArticle(item.id)}
													class="rounded-lg border border-[#e4d3c6] px-3 py-1.5 text-xs text-[#a06a5c]"
													>刪除</button
												>
											</div>
										</div>
									</div>
								{:else}
									<div
										class="rounded-[22px] border border-dashed border-[#dcc9b8] bg-white/65 px-4 py-8 text-center text-[#7c827e]"
									>
										目前沒有文章
									</div>
								{/each}
							</div>
						</div>
					{/if}
				</section>
			{/if}
		{:else}
			<div
				class="rounded-[32px] border border-white/60 bg-white/70 px-6 py-16 text-center shadow-[0_24px_60px_rgba(74,69,64,0.08)] backdrop-blur-xl"
				in:fade
			>
				<div
					class="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#efe6dc]"
				>
					<div
						class="h-7 w-7 animate-spin rounded-full border-[3px] border-[#8e9a86] border-t-transparent"
					></div>
				</div>
				<h2 class="text-xl font-semibold text-[#454a48]">正在確認管理員權限</h2>
				<p class="mx-auto mt-3 max-w-md text-sm leading-7 text-[#7c827e]">
					在確認完成前，後台資料不會顯示。
				</p>
			</div>
		{/if}
	</main>
</div>

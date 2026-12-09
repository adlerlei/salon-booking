<script lang="ts">
	import { goto } from '$app/navigation';
	import { shopHref } from '$lib/shopPath';
	import { cubicOut } from 'svelte/easing';
	import { fade, fly, scale, slide } from 'svelte/transition';
	import { onDestroy, onMount } from 'svelte';
	import MultiDatePicker from '$lib/components/MultiDatePicker.svelte';
	import AdminCustomers from '$lib/components/AdminCustomers.svelte';
	import AdminPosCheckout, { type PosDraft } from '$lib/components/AdminPosCheckout.svelte';
	import AdminRevenueReport from '$lib/components/AdminRevenueReport.svelte';
	import WarmDatePicker from '$lib/components/WarmDatePicker.svelte';
	import WarmSelect from '$lib/components/WarmSelect.svelte';
	import WarmToggle from '$lib/components/WarmToggle.svelte';
	import type { CustomerRecord } from '$lib/server/customers';
	import type { PosDashboardReport } from '$lib/server/pos';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type AuthState = PageData['authState'];
	type BookingRecord = PageData['records'][number];
	type DashboardStats = NonNullable<PageData['stats']>;
	type ShopSettingsRecord = NonNullable<PageData['shopSettings']>;
	type StylistRecord = PageData['stylists'][number];
	type CatalogItemRecord = PageData['catalogItems'][number];
	type AdminAccountSummary = PageData['adminAccounts'][number];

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
	type AdminTab =
		| 'agenda'
		| 'pos'
		| 'stats'
		| 'customers'
		| 'catalog'
		| 'stylists'
		| 'closures'
		| 'content'
		| 'settings';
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
	let posReport = $state<PosDashboardReport | null>(null);
	let posDraft = $state<PosDraft | null>(null);
	let posBusy = $state(false);
	let customers = $state<CustomerRecord[]>([]);
	let selectedCustomerId = $state<string | null>(null);
	let shopSettings = $state<ShopSettingsRecord | null>(null);
	let stylists = $state<StylistRecord[]>([]);
	let catalogItems = $state<CatalogItemRecord[]>([]);
	let adminAccounts = $state<AdminAccountSummary[]>([]);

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

	// Counter PC password login form
	let loginUsername = $state('');
	let loginPassword = $state('');
	let loginBusy = $state(false);
	let loginError = $state('');
	let loggingOut = $state(false);

	// Manual booking creation & admin cancel
	const formatLocalDate = (date = new Date()) =>
		`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
	const todayStr = formatLocalDate();

	let showManualBookingForm = $state(false);
	let manualCustomerName = $state('');
	let manualPhone = $state('');
	let manualDate = $state(todayStr);
	let manualTime = $state('14:00');
	let manualStylistId = $state('');
	let manualNote = $state('');
	let manualSelectedServiceIds = $state<string[]>([]);
	let manualSubmitting = $state(false);
	let manualError = $state('');
	let confirmingCancelId = $state<string | null>(null);
	let cancellingBookingId = $state<string | null>(null);

	// Catalog management
	let catalogFilter = $state<'all' | 'cut' | 'color' | 'care' | 'product'>('all');
	let showNewCatalogForm = $state(false);
	let newCatalogName = $state('');
	let newCatalogCategory = $state<'cut' | 'color' | 'care' | 'product'>('cut');
	let newCatalogDuration = $state(30);
	let newCatalogPrice = $state(0);
	let catalogBusy = $state(false);
	let catalogMessage = $state('');
	let editingCatalogId = $state<string | null>(null);
	let editCatalogName = $state('');
	let editCatalogCategory = $state<'cut' | 'color' | 'care' | 'product'>('cut');
	let editCatalogDuration = $state(30);
	let editCatalogPrice = $state(0);

	// Stylists management
	let newStylistName = $state('');
	let stylistBusy = $state(false);
	let stylistMessage = $state('');
	let editingStylistId = $state<string | null>(null);
	let editingStylistName = $state('');

	// Shop settings & account management
	let settingsName = $state('');
	let settingsAddress = $state('');
	let settingsSaving = $state(false);
	let settingsMessage = $state('');
	let accountUsername = $state('');
	let accountDisplayName = $state('');
	let accountPassword = $state('');
	let accountRole = $state<'owner' | 'stylist'>('owner');
	let accountStylistId = $state('');
	let accountSaving = $state(false);
	let accountMessage = $state('');

	const actorRole = $derived<'owner' | 'stylist'>(data.actorRole === 'stylist' ? 'stylist' : 'owner');
	const actorStylistId = $derived(data.actorStylistId ?? null);
	const isOwner = $derived(actorRole === 'owner');
	const lineEnabled = $derived(data.lineEnabled ?? true);
	const shopBasePath = $derived(data.shopBasePath || '');
	const shopSlug = $derived(data.shopSlug || 'jo-salon');
	const shopDisplayName = $derived(shopSettings?.name || data.shopName || 'JO造型髮藝');
	const shopMonogram = $derived(shopDisplayName.slice(0, 2).toUpperCase());
	const apiUrl = (path: string) => shopHref(shopBasePath, path);

	let pwaGuideDismissed = $state(false);
	let copiedShopLinkType = $state<'booking' | 'home' | null>(null);

	const copyShopUrl = async (type: 'booking' | 'home') => {
		if (typeof window === 'undefined') return;
		const targetPath = type === 'booking' ? apiUrl('/') : apiUrl('/home');
		try {
			await navigator.clipboard.writeText(`${window.location.origin}${targetPath}`);
			copiedShopLinkType = type;
			setTimeout(() => {
				if (copiedShopLinkType === type) copiedShopLinkType = null;
			}, 2200);
		} catch {
			// ignore clipboard error
		}
	};

	// Content management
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
	const bookingTimeSlots = businessHours.filter((t) => t <= '20:30');

	const formatTime12h = (t: string) => {
		const [h, m] = t.split(':').map(Number);
		const p = h < 12 ? '上午' : '下午';
		return `${p} ${h === 0 ? 12 : h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}`;
	};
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

	const categoryLabels: Record<'cut' | 'color' | 'care' | 'product', string> = {
		cut: '剪髮',
		color: '染燙',
		care: '護髮・頭皮',
		product: '店販商品'
	};

	const categoryBadgeStyle: Record<'cut' | 'color' | 'care' | 'product', string> = {
		cut: 'border-[#C9DAE8] bg-[#EDF3F8] text-[#3F6686]',
		color: 'border-[#ECD6BF] bg-[#FBF3EA] text-[#B2723E]',
		care: 'border-[#E3D7CB] bg-[#F6F1EC] text-[#735E4D]',
		product: 'border-[#D7D0EA] bg-[#F2EFF9] text-[#6A5D93]'
	};

	const stylistNameById = $derived(
		Object.fromEntries(stylists.map((s) => [s.id, s.name])) as Record<string, string>
	);

	const activeStylists = $derived(stylists.filter((s) => s.isActive));

	const bookingTimeOptions = bookingTimeSlots.map((t) => ({
		value: t,
		label: formatTime12h(t)
	}));

	const manualStylistOptions = $derived([
		{ value: '', label: '不指定' },
		...activeStylists.map((s) => ({ value: s.id, label: s.name }))
	]);

	const catalogCategoryOptions = [
		{ value: 'cut', label: '剪髮' },
		{ value: 'color', label: '染燙' },
		{ value: 'care', label: '護髮・頭皮' },
		{ value: 'product', label: '店販商品' }
	] as const;

	const closureStartTimeOptions = $derived(
		businessHours.filter((t) => t < closureEndTime).map((t) => ({ value: t, label: formatTime12h(t) }))
	);

	const closureEndTimeOptions = $derived(
		businessHours.filter((t) => t > closureStartTime).map((t) => ({ value: t, label: formatTime12h(t) }))
	);

	const accountRoleOptions = [
		{ value: 'owner', label: '老闆', hint: '完整管理與總營收' },
		{ value: 'stylist', label: '設計師', hint: '預約・結帳・僅看個人業績' }
	] as const;

	const accountStylistOptions = $derived([
		{ value: '', label: '尚未綁定設計師' },
		...stylists.filter((s) => s.isActive).map((s) => ({ value: s.id, label: s.name }))
	]);
	const activeServiceItems = $derived(
		catalogItems.filter((item) => item.isActive && item.itemType === 'service')
	);
	const filteredCatalogItems = $derived(
		catalogFilter === 'all'
			? catalogItems
			: catalogItems.filter((item) => item.category === catalogFilter)
	);

	const manualSelectedServices = $derived(
		activeServiceItems.filter((item) => manualSelectedServiceIds.includes(item.id))
	);
	const manualTotalDuration = $derived(
		manualSelectedServices.reduce((sum, item) => sum + item.durationMinutes, 0)
	);

	const manualServiceGroups = $derived.by(() => {
		const definitions = [
			{
				key: 'cut',
				label: '剪髮',
				dotClass: 'bg-[#5B85A6]',
				activeTileClass: 'border-[#5B85A6] bg-[#EDF3F8] text-[#3F6686] shadow-2xs',
				checkClass: 'text-[#3F6686]'
			},
			{
				key: 'color',
				label: '染燙',
				dotClass: 'bg-[#DB9B66]',
				activeTileClass: 'border-[#DB9B66] bg-[#FBF3EA] text-[#B2723E] shadow-2xs',
				checkClass: 'text-[#B2723E]'
			},
			{
				key: 'care',
				label: '護髮・頭皮',
				dotClass: 'bg-[#9A8472]',
				activeTileClass: 'border-[#9A8472] bg-[#F6F1EC] text-[#735E4D] shadow-2xs',
				checkClass: 'text-[#735E4D]'
			}
		] as const;

		const knownKeys = new Set<string>(definitions.map((d) => d.key));
		const groups: {
			key: string;
			label: string;
			dotClass: string;
			activeTileClass: string;
			checkClass: string;
			items: CatalogItemRecord[];
		}[] = [];

		for (const def of definitions) {
			const items = activeServiceItems.filter((item) => item.category === def.key);
			if (items.length > 0) {
				groups.push({ ...def, items });
			}
		}

		const otherItems = activeServiceItems.filter((item) => !knownKeys.has(item.category));
		if (otherItems.length > 0) {
			groups.push({
				key: 'other',
				label: '其他服務',
				dotClass: 'bg-[#8E82B5]',
				activeTileClass: 'border-[#8E82B5] bg-[#F2EFF9] text-[#6A5D93] shadow-2xs',
				checkClass: 'text-[#6A5D93]',
				items: otherItems
			});
		}

		return groups;
	});

	const checkedOutAppointmentIds = $derived(
		new Set(posReport?.checkedOutAppointmentIds ?? [])
	);

	const normalizePhoneStr = (phone?: string | null) =>
		typeof phone === 'string' ? phone.replace(/[\s\-()]/g, '').trim() : '';

	const findCustomerForBooking = (record: BookingRecord): CustomerRecord | null => {
		if (customers.length === 0) return null;
		if (record.lineUserId) {
			const byLine = customers.find((c) => c.lineUserId === record.lineUserId);
			if (byLine) return byLine;
		}
		const normPhone = normalizePhoneStr(record.phone);
		if (normPhone) {
			const byPhone = customers.find((c) => normalizePhoneStr(c.phone) === normPhone);
			if (byPhone) return byPhone;
		}
		const cleanName = record.customerName.trim();
		if (cleanName && cleanName !== '現場客') {
			return customers.find((c) => c.name === cleanName) ?? null;
		}
		return null;
	};

	const openCustomerProfile = (id: string) => {
		selectedCustomerId = id;
		activeTab = 'customers';
	};

	const startPosFromCustomer = (customer: CustomerRecord) => {
		posDraft = {
			appointmentId: null,
			customerId: customer.id,
			lineUserId: customer.lineUserId ?? null,
			appointmentLabel: `熟客：${customer.name}`,
			customerName: customer.name,
			customerPhone: customer.phone ?? null,
			stylistId: '',
			note: '',
			items: []
		};
		activeTab = 'pos';
	};

	const startPosFromBooking = (record: BookingRecord) => {
		const parsed = parseServicesJson(record);
		const rawNames: string[] =
			parsed && parsed.length > 0
				? parsed.map((item) => item.service).filter(Boolean)
				: record.serviceType
						.split(/[、,]/)
						.map((s: string) => s.trim())
						.filter(Boolean);
		const names: string[] = rawNames.length > 0 ? rawNames : [record.serviceType];

		const items = names.map((name: string, idx: number) => {
			const matched = catalogItems.find((item) => item.name === name);
			return {
				key: `draft-${record.id}-${idx}`,
				catalogItemId: matched?.id ?? null,
				itemType: matched?.itemType ?? ('service' as const),
				category: matched?.category ?? ('cut' as const),
				itemName: matched?.name ?? name,
				quantity: 1,
				unitPrice: matched?.defaultPrice ?? 0
			};
		});

		const linkedCustomer = findCustomerForBooking(record);
		posDraft = {
			appointmentId: record.id,
			customerId: linkedCustomer?.id ?? null,
			lineUserId: record.lineUserId ?? null,
			appointmentLabel: `${record.customerName} · ${record.appointmentDate.replace('T', ' ')}`,
			customerName: record.customerName,
			customerPhone: record.phone ?? null,
			stylistId: record.stylistId ?? '',
			note: record.note ?? '',
			items
		};
		activeTab = 'pos';
	};

	const reloadPosReport = async (params: { date?: string; month?: string }) => {
		posBusy = true;
		error = '';
		try {
			const search = new URLSearchParams();
			if (params.date) search.set('date', params.date);
			if (params.month) search.set('month', params.month);
			const res = await fetch(apiUrl(`/api/admin/transactions?${search.toString()}`), {
				headers: { 'Cache-Control': 'no-store' }
			});
			const result = (await res.json()) as {
				success: boolean;
				message?: string;
				report?: PosDashboardReport;
			};
			if (!res.ok || !result.success || !result.report) {
				error = result.message || '載入營業統計失敗';
				return;
			}
			posReport = result.report;
		} catch {
			error = '載入營業統計失敗，請稍後再試';
		} finally {
			posBusy = false;
		}
	};

	const voidPosTransaction = async (transactionId: string, reason?: string) => {
		posBusy = true;
		error = '';
		try {
			const res = await fetch(apiUrl('/api/admin/transactions'), {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					action: 'void',
					transactionId,
					reason,
					reportDate: posReport?.day.date,
					reportMonth: posReport?.month.month
				})
			});
			const result = (await res.json()) as {
				success: boolean;
				message?: string;
				report?: PosDashboardReport;
				customers?: CustomerRecord[];
			};
			if (!res.ok || !result.success || !result.report) {
				error = result.message || '作廢結帳單失敗';
				return;
			}
			posReport = result.report;
			if (result.customers) {
				customers = result.customers;
			}
		} catch {
			error = '作廢結帳單失敗，請稍後再試';
		} finally {
			posBusy = false;
		}
	};

	const handlePasswordLogin = async () => {
		loginError = '';
		if (!loginUsername.trim() || !loginPassword) {
			loginError = '請輸入帳號與密碼';
			return;
		}
		loginBusy = true;
		try {
			const res = await fetch(apiUrl('/api/admin/auth/login'), {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					username: loginUsername.trim(),
					password: loginPassword,
					shopSlug
				})
			});
			const json = (await res.json()) as { success: boolean; message?: string };
			if (!res.ok || !json.success) {
				loginError = json.message || '登入失敗';
				return;
			}
			loginPassword = '';
			await goto(apiUrl('/admin'), { replaceState: true, invalidateAll: true, noScroll: true });
		} catch {
			loginError = '連線失敗，請稍後再試';
		} finally {
			loginBusy = false;
		}
	};

	const handleLogout = async () => {
		loggingOut = true;
		try {
			await fetch(apiUrl('/api/admin/auth/logout'), { method: 'POST' });
			try {
				const liffModule = await import('@line/liff');
				const liff = liffModule.default;
				if (liff.isLoggedIn()) {
					liff.logout();
				}
			} catch {
				// ignore when not in LIFF
			}
			await goto(apiUrl('/admin'), { replaceState: true, invalidateAll: true, noScroll: true });
		} finally {
			loggingOut = false;
		}
	};

	const toggleManualService = (id: string) => {
		if (manualSelectedServiceIds.includes(id)) {
			manualSelectedServiceIds = manualSelectedServiceIds.filter((item) => item !== id);
		} else {
			manualSelectedServiceIds = [...manualSelectedServiceIds, id];
		}
	};

	const submitManualBooking = async () => {
		manualError = '';
		if (!manualCustomerName.trim()) {
			manualError = '請填寫顧客姓名／稱呼';
			return;
		}
		if (manualSelectedServices.length === 0) {
			manualError = '請至少點選一項服務';
			return;
		}
		manualSubmitting = true;
		try {
			const res = await fetch(apiUrl('/api/admin/bookings'), {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					customerName: manualCustomerName.trim(),
					phone: manualPhone.trim() || undefined,
					appointmentDate: `${manualDate}T${manualTime}`,
					partySize: 1,
					serviceItems: manualSelectedServices.map((s) => ({
						service: s.name,
						duration: s.durationMinutes
					})),
					stylistId: manualStylistId || undefined,
					note: manualNote.trim() || undefined
				})
			});
			const result = (await res.json()) as AdminBookingsResponse;
			if (!res.ok || !result.success) {
				manualError = result.message || '新增預約失敗';
				return;
			}
			records = result.records || [];
			stats = result.stats || null;
			manualCustomerName = '';
			manualPhone = '';
			manualNote = '';
			manualSelectedServiceIds = [];
			showManualBookingForm = false;
		} catch {
			manualError = '新增預約失敗，請稍後再試';
		} finally {
			manualSubmitting = false;
		}
	};

	const cancelAdminBooking = async (appointmentId: string) => {
		cancellingBookingId = appointmentId;
		try {
			const res = await fetch(apiUrl('/api/admin/bookings'), {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ appointmentId, action: 'cancel' })
			});
			const result = (await res.json()) as AdminBookingsResponse;
			if (res.ok && result.success) {
				records = result.records || [];
				stats = result.stats || null;
			} else if (result.message) {
				error = result.message;
			}
		} catch {
			error = '取消預約失敗，請稍後再試';
		} finally {
			cancellingBookingId = null;
			confirmingCancelId = null;
		}
	};

	// Catalog CRUD
	const addCatalogItem = async () => {
		if (!newCatalogName.trim()) {
			catalogMessage = '請輸入項目名稱';
			return;
		}
		catalogBusy = true;
		catalogMessage = '';
		try {
			const res = await fetch(apiUrl('/api/admin/catalog'), {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					name: newCatalogName.trim(),
					category: newCatalogCategory,
					itemType: newCatalogCategory === 'product' ? 'product' : 'service',
					durationMinutes: newCatalogCategory === 'product' ? 0 : Number(newCatalogDuration) || 30,
					defaultPrice: Number(newCatalogPrice) || 0
				})
			});
			const json = (await res.json()) as {
				success: boolean;
				items?: CatalogItemRecord[];
				message?: string;
			};
			if (!res.ok || !json.success) {
				catalogMessage = json.message || '新增失敗';
				return;
			}
			catalogItems = json.items || [];
			newCatalogName = '';
			newCatalogDuration = 30;
			newCatalogPrice = 0;
			showNewCatalogForm = false;
			catalogMessage = '已新增項目';
		} finally {
			catalogBusy = false;
		}
	};

	const startEditCatalog = (item: CatalogItemRecord) => {
		editingCatalogId = item.id;
		editCatalogName = item.name;
		editCatalogCategory = item.category;
		editCatalogDuration = item.durationMinutes;
		editCatalogPrice = item.defaultPrice;
	};

	const saveEditCatalog = async (id: string) => {
		catalogBusy = true;
		catalogMessage = '';
		try {
			const res = await fetch(apiUrl('/api/admin/catalog'), {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					id,
					name: editCatalogName.trim(),
					category: editCatalogCategory,
					itemType: editCatalogCategory === 'product' ? 'product' : 'service',
					durationMinutes:
						editCatalogCategory === 'product' ? 0 : Number(editCatalogDuration) || 30,
					defaultPrice: Number(editCatalogPrice) || 0
				})
			});
			const json = (await res.json()) as {
				success: boolean;
				items?: CatalogItemRecord[];
				message?: string;
			};
			if (!res.ok || !json.success) {
				catalogMessage = json.message || '更新失敗';
				return;
			}
			catalogItems = json.items || [];
			editingCatalogId = null;
			catalogMessage = '已更新價目與設定';
		} finally {
			catalogBusy = false;
		}
	};

	const toggleCatalogActive = async (item: CatalogItemRecord) => {
		const res = await fetch(apiUrl('/api/admin/catalog'), {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id: item.id, isActive: !item.isActive })
		});
		const json = (await res.json()) as { success: boolean; items?: CatalogItemRecord[] };
		if (res.ok && json.success) catalogItems = json.items || [];
	};

	// Stylist CRUD
	const addStylist = async () => {
		if (!newStylistName.trim()) {
			stylistMessage = '請輸入設計師名稱';
			return;
		}
		stylistBusy = true;
		stylistMessage = '';
		try {
			const res = await fetch(apiUrl('/api/admin/stylists'), {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name: newStylistName.trim() })
			});
			const json = (await res.json()) as {
				success: boolean;
				stylists?: StylistRecord[];
				message?: string;
			};
			if (!res.ok || !json.success) {
				stylistMessage = json.message || '新增失敗';
				return;
			}
			stylists = json.stylists || [];
			newStylistName = '';
			stylistMessage = '已新增設計師';
		} finally {
			stylistBusy = false;
		}
	};

	const saveStylistName = async (id: string) => {
		if (!editingStylistName.trim()) return;
		stylistBusy = true;
		try {
			const res = await fetch(apiUrl('/api/admin/stylists'), {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id, name: editingStylistName.trim() })
			});
			const json = (await res.json()) as { success: boolean; stylists?: StylistRecord[] };
			if (res.ok && json.success) {
				stylists = json.stylists || [];
				editingStylistId = null;
			}
		} finally {
			stylistBusy = false;
		}
	};

	const toggleStylistActive = async (s: StylistRecord) => {
		const res = await fetch(apiUrl('/api/admin/stylists'), {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id: s.id, isActive: !s.isActive })
		});
		const json = (await res.json()) as { success: boolean; stylists?: StylistRecord[] };
		if (res.ok && json.success) stylists = json.stylists || [];
	};

	// Settings & Counter Accounts
	const saveShopSettings = async (patch: Record<string, unknown>) => {
		settingsSaving = true;
		settingsMessage = '';
		try {
			const res = await fetch(apiUrl('/api/admin/settings'), {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(patch)
			});
			const json = (await res.json()) as {
				success: boolean;
				shopSettings?: ShopSettingsRecord;
				message?: string;
			};
			if (!res.ok || !json.success) {
				settingsMessage = json.message || '儲存失敗';
				return;
			}
			if (json.shopSettings) {
				shopSettings = json.shopSettings;
				settingsName = json.shopSettings.name;
				settingsAddress = json.shopSettings.address;
			}
			settingsMessage = '店家設定已更新';
		} finally {
			settingsSaving = false;
		}
	};

	const saveCounterAccount = async () => {
		accountMessage = '';
		if (!accountUsername.trim()) {
			accountMessage = '請填寫登入帳號';
			return;
		}
		if (accountPassword && accountPassword.length < 6) {
			accountMessage = '密碼至少需 6 個字元';
			return;
		}
		accountSaving = true;
		try {
			const res = await fetch(apiUrl('/api/admin/settings'), {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					type: 'account',
					username: accountUsername.trim(),
					displayName: accountDisplayName.trim() || accountUsername.trim(),
					password: accountPassword || undefined,
					role: accountRole,
					stylistId: accountRole === 'stylist' ? accountStylistId || null : null
				})
			});
			const json = (await res.json()) as {
				success: boolean;
				adminAccounts?: AdminAccountSummary[];
				message?: string;
			};
			if (!res.ok || !json.success) {
				accountMessage = json.message || '儲存帳號失敗';
				return;
			}
			adminAccounts = json.adminAccounts || [];
			accountUsername = '';
			accountDisplayName = '';
			accountPassword = '';
			accountStylistId = '';
			accountMessage = '已儲存帳號與權限設定';
		} finally {
			accountSaving = false;
		}
	};

	const toggleAccountActive = async (acc: AdminAccountSummary) => {
		const res = await fetch(apiUrl('/api/admin/settings'), {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				type: 'account',
				username: acc.username,
				displayName: acc.displayName,
				isActive: !acc.isActive
			})
		});
		const json = (await res.json()) as {
			success: boolean;
			adminAccounts?: AdminAccountSummary[];
		};
		if (res.ok && json.success) adminAccounts = json.adminAccounts || [];
	};

	const loadClosures = async () => {
		try {
			const res = await fetch(apiUrl('/api/admin/closures'), { cache: 'no-store' });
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

			const res = await fetch(apiUrl('/api/admin/closures'), {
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
			const res = await fetch(apiUrl('/api/admin/closures'), {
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
			const res = await fetch(apiUrl('/api/admin/content'), { cache: 'no-store' });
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
			const res = await fetch(apiUrl('/api/admin/content'), {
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
		const res = await fetch(apiUrl('/api/admin/content'), {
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
			const res = await fetch(apiUrl('/api/admin/content'), {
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
		const res = await fetch(apiUrl('/api/admin/content'), {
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

		const res = await fetch(apiUrl('/api/auth/session'), {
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
			const res = await fetch(apiUrl('/api/admin/bookings'), {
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
			error = err instanceof Error ? err.message : 'LINE 登入失敗，請稍後再試';
			loading = false;
		}
	};

	onMount(async () => {
		isMounted = true;
		detectPushEnvironment();

		// 若已透過櫃檯帳號密碼登入，或此店家未啟用 LINE，不必載入 LIFF
		if (!lineEnabled || (data.authState === 'authorized' && data.authMethod === 'password')) {
			return;
		}

		try {
			const liffModule = await import('@line/liff');
			const liff = liffModule.default;

			await liff.init({ liffId });

			// 僅在 LINE App 內自動導向 LIFF 登入；桌機與手機外部瀏覽器保持顯示雙登入畫面
			if (!liff.isLoggedIn()) {
				if (data.authState === 'needs-session' && liff.isInClient()) {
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
				await goto(apiUrl('/admin'), {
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
				console.warn('LIFF init skipped on admin login screen:', err);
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
		posReport = data.posReport ?? null;
		customers = [...(data.customers ?? [])];
		shopSettings = data.shopSettings;
		stylists = [...data.stylists];
		catalogItems = [...data.catalogItems];
		adminAccounts = [...data.adminAccounts];

		if (data.shopSettings) {
			settingsName = data.shopSettings.name;
			settingsAddress = data.shopSettings.address;
		}
		if (!manualStylistId && data.stylists.length > 0) {
			const firstActive = data.stylists.find((s) => s.isActive);
			if (firstActive) manualStylistId = firstActive.id;
		}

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
			if (isOwner) {
				loadContent();
			}
			if (!isOwner && !['agenda', 'pos', 'stats', 'customers'].includes(activeTab)) {
				activeTab = 'agenda';
			}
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
			('standalone' in navigator &&
				Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
		const supported = 'serviceWorker' in navigator && 'PushManager' in window;
		const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);

		isStandalonePwa = standalone;
		canUseWebPush = supported;

		const isAndroid = /Android/i.test(navigator.userAgent);

		if (supported) {
			if (isAndroid) {
				pushHint = standalone
					? '可直接開啟推播；LINE 通知（有額度時）會並行發送。'
					: 'Android Chrome 可直接點「開啟手機推播」。也可選單 → 加入主畫面／安裝應用程式。';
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
				: 'iPhone 請改用 Safari 打開本頁 → 分享 → 加入主畫面，再從桌面圖示進入開啟推播。';
			return;
		}

		pushHint = '此瀏覽器不支援 Web Push。Android 請用 Chrome 打開後台再開啟推播。';
	};

	const savePushSubscription = async (subscription: PushSubscription) => {
		const saveRes = await fetch(apiUrl('/api/admin/push/subscribe'), {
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
			const keyRes = await fetch(apiUrl('/api/admin/push/vapid-key'), { cache: 'no-store' });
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

	type NavGroup = 'daily' | 'studio' | 'system';
	type NavItemMeta = {
		id: AdminTab;
		group: NavGroup;
		label: string;
		subtitle: string;
		activeRowClass: string;
		activeIconClass: string;
		medallionClass: string;
		badgeActiveClass: string;
		badgeIdleClass: string;
		badge?: () => number | null;
	};

	const navGroups: { id: NavGroup; label: string }[] = [
		{ id: 'daily', label: '日常營業' },
		{ id: 'studio', label: '店務與內容' },
		{ id: 'system', label: '系統設定' }
	];

	const navItems: NavItemMeta[] = [
		{
			id: 'agenda',
			group: 'daily',
			label: '預約管理',
			subtitle: '今日排程與電話／現場預約登記',
			activeRowClass: 'bg-[#EDF3F8] text-[#3F6686] ring-1 ring-[#C9DAE8]/80',
			activeIconClass: 'bg-[#5B85A6] text-white shadow-xs',
			medallionClass: 'bg-[#EDF3F8] text-[#3F6686] ring-1 ring-[#C9DAE8]/80',
			badgeActiveClass: 'bg-[#5B85A6] text-white',
			badgeIdleClass: 'bg-[#EDF3F8] text-[#3F6686]',
			badge: () => upcomingBookings.length
		},
		{
			id: 'pos',
			group: 'daily',
			label: '收銀結帳',
			subtitle: '預約轉結帳、現場點單與快速調價收款',
			activeRowClass: 'bg-[#FBF3EA] text-[#B2723E] ring-1 ring-[#ECD6BF]/80',
			activeIconClass: 'bg-[#DB9B66] text-white shadow-xs',
			medallionClass: 'bg-[#FBF3EA] text-[#B2723E] ring-1 ring-[#ECD6BF]/80',
			badgeActiveClass: 'bg-[#DB9B66] text-white',
			badgeIdleClass: 'bg-[#FBF3EA] text-[#B2723E]'
		},
		{
			id: 'stats',
			group: 'daily',
			label: '營業統計',
			subtitle: '當日／當月營業額、熱門服務與設計師業績',
			activeRowClass: 'bg-[#F6F1EC] text-[#735E4D] ring-1 ring-[#E3D7CB]/80',
			activeIconClass: 'bg-[#9A8472] text-white shadow-xs',
			medallionClass: 'bg-[#F6F1EC] text-[#735E4D] ring-1 ring-[#E3D7CB]/80',
			badgeActiveClass: 'bg-[#9A8472] text-white',
			badgeIdleClass: 'bg-[#F6F1EC] text-[#735E4D]'
		},
		{
			id: 'customers',
			group: 'daily',
			label: '熟客紀錄',
			subtitle: '自動累計熟客來店次數、消費履歷與偏好備註',
			activeRowClass: 'bg-[#F2EFF9] text-[#6A5D93] ring-1 ring-[#D7D0EA]/80',
			activeIconClass: 'bg-[#8E82B5] text-white shadow-xs',
			medallionClass: 'bg-[#F2EFF9] text-[#6A5D93] ring-1 ring-[#D7D0EA]/80',
			badgeActiveClass: 'bg-[#8E82B5] text-white',
			badgeIdleClass: 'bg-[#F2EFF9] text-[#6A5D93]'
		},
		{
			id: 'catalog',
			group: 'studio',
			label: '服務與價目',
			subtitle: '內部價目表與預估工時設定',
			activeRowClass: 'bg-[#F6F1EC] text-[#735E4D] ring-1 ring-[#E3D7CB]/80',
			activeIconClass: 'bg-[#9A8472] text-white shadow-xs',
			medallionClass: 'bg-[#F6F1EC] text-[#735E4D] ring-1 ring-[#E3D7CB]/80',
			badgeActiveClass: 'bg-[#9A8472] text-white',
			badgeIdleClass: 'bg-[#F6F1EC] text-[#735E4D]'
		},
		{
			id: 'stylists',
			group: 'studio',
			label: '設計師管理',
			subtitle: '團隊成員名單與線上可指定開關',
			activeRowClass: 'bg-[#F2EFF9] text-[#6A5D93] ring-1 ring-[#D7D0EA]/80',
			activeIconClass: 'bg-[#8E82B5] text-white shadow-xs',
			medallionClass: 'bg-[#F2EFF9] text-[#6A5D93] ring-1 ring-[#D7D0EA]/80',
			badgeActiveClass: 'bg-[#8E82B5] text-white',
			badgeIdleClass: 'bg-[#F2EFF9] text-[#6A5D93]'
		},
		{
			id: 'closures',
			group: 'studio',
			label: '公休設定',
			subtitle: '全天公休或指定時段暫停預約',
			activeRowClass: 'bg-[#FAF0F1] text-[#B05E65] ring-1 ring-[#EBCFD2]/80',
			activeIconClass: 'bg-[#D4848A] text-white shadow-xs',
			medallionClass: 'bg-[#FAF0F1] text-[#B05E65] ring-1 ring-[#EBCFD2]/80',
			badgeActiveClass: 'bg-[#D4848A] text-white',
			badgeIdleClass: 'bg-[#FAF0F1] text-[#B05E65]'
		},
		{
			id: 'content',
			group: 'studio',
			label: '公告與專欄',
			subtitle: '管理首頁最新公告與髮藝專欄文章',
			activeRowClass: 'bg-[#F2EFF9] text-[#6A5D93] ring-1 ring-[#D7D0EA]/80',
			activeIconClass: 'bg-[#8E82B5] text-white shadow-xs',
			medallionClass: 'bg-[#F2EFF9] text-[#6A5D93] ring-1 ring-[#D7D0EA]/80',
			badgeActiveClass: 'bg-[#8E82B5] text-white',
			badgeIdleClass: 'bg-[#F2EFF9] text-[#6A5D93]'
		},
		{
			id: 'settings',
			group: 'system',
			label: '店家設定',
			subtitle: '收款方式開關、門市資訊與櫃檯登入帳密',
			activeRowClass: 'bg-[#EDF3F8] text-[#3F6686] ring-1 ring-[#C9DAE8]/80',
			activeIconClass: 'bg-[#5B85A6] text-white shadow-xs',
			medallionClass: 'bg-[#EDF3F8] text-[#3F6686] ring-1 ring-[#C9DAE8]/80',
			badgeActiveClass: 'bg-[#5B85A6] text-white',
			badgeIdleClass: 'bg-[#EDF3F8] text-[#3F6686]'
		}
	];

	const visibleNavItems = $derived(
		navItems
			.filter((item) => isOwner || ['agenda', 'pos', 'stats', 'customers'].includes(item.id))
			.map((item) =>
				item.id === 'stats' && !isOwner
					? {
							...item,
							label: '我的業績',
							subtitle: '個人今日／當月業績、來客數與服務項目明細'
						}
					: item
			)
	);

	const visibleNavGroups = $derived(
		navGroups.filter((group) => visibleNavItems.some((item) => item.group === group.id))
	);

	const activeNavItem = $derived(
		visibleNavItems.find((item) => item.id === activeTab) ?? visibleNavItems[0]
	);
</script>

{#snippet navIcon(id: AdminTab)}
	{#if id === 'agenda'}
		<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
			<path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
		</svg>
	{:else if id === 'pos'}
		<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
			<path stroke-linecap="round" stroke-linejoin="round" d="M9 14.25l6-6m4.5-3.493V21.75l-3.75-1.5-3.75 1.5-3.75-1.5-3.75 1.5V4.757c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0c1.1.128 1.907 1.077 1.907 2.185z" />
		</svg>
	{:else if id === 'stats'}
		<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
			<path stroke-linecap="round" stroke-linejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
		</svg>
	{:else if id === 'customers'}
		<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
			<path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
		</svg>
	{:else if id === 'catalog'}
		<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
			<path stroke-linecap="round" stroke-linejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
			<path stroke-linecap="round" stroke-linejoin="round" d="M6 6h.008v.008H6V6z" />
		</svg>
	{:else if id === 'stylists'}
		<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
			<path stroke-linecap="round" stroke-linejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
		</svg>
	{:else if id === 'closures'}
		<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
			<path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
		</svg>
	{:else if id === 'content'}
		<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
			<path stroke-linecap="round" stroke-linejoin="round" d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 110-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 01-1.44-4.282m3.102.069a18.03 18.03 0 01-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 018.835 2.535M10.34 6.66a23.847 23.847 0 008.835-2.535m0 0A23.74 23.74 0 0018.795 3m.38 1.125a23.91 23.91 0 011.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 001.014-5.395m0-3.46c.495.413.811 1.035.811 1.73 0 .695-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 010 3.46" />
		</svg>
	{:else}
		<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
			<path stroke-linecap="round" stroke-linejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" />
		</svg>
	{/if}
{/snippet}

<svelte:head>
	<title>營業管理後台 — {shopDisplayName}</title>
	<meta name="robots" content="noindex, nofollow" />
	<link rel="manifest" href="/manifest.webmanifest" />
	<meta name="theme-color" content="#2B2D30" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-title" content={`${shopDisplayName}後台`} />
</svelte:head>

<div class="admin-morandi-shell min-h-[calc(100vh-4px)] text-[#2B2D30] selection:bg-[#5B85A6] selection:text-white">
	{#if authState === 'authorized'}
		<div class="flex min-h-[calc(100vh-4px)]">
			<!-- Desktop Anchored Full-Height Sidebar -->
			<aside class="hidden lg:sticky lg:top-1 lg:flex lg:h-[calc(100vh-4px)] lg:w-[268px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[#EAE3D8] lg:bg-white/88 lg:backdrop-blur-xl">
				<div class="flex items-center gap-3 border-b border-[#F1ECE4] px-5 py-5">
					<div
						class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5B85A6] via-[#8E82B5] to-[#D4848A] text-sm font-bold tracking-wider text-white shadow-xs"
						aria-hidden="true"
					>
						{shopMonogram}
					</div>
					<div class="min-w-0">
						<p class="truncate text-sm font-bold text-[#2B2D30]">
							{shopDisplayName}
						</p>
						<p class="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[#848990]">
							<span>營業管理後台</span>
							<span class="rounded-full bg-[#F4F0E8] px-1.5 py-0.5 text-[10px] text-[#735E4D]">
								v{__APP_VERSION__}
							</span>
						</p>
					</div>
				</div>

				<nav aria-label="後台功能選單" class="flex-1 space-y-5 overflow-y-auto px-3.5 py-5">
					{#each visibleNavGroups as group (group.id)}
						{@const groupItems = visibleNavItems.filter((item) => item.group === group.id)}
						<div>
							<p class="mb-2 px-2.5 text-[11px] font-bold tracking-[0.14em] text-[#848990] uppercase">
								{group.label}
							</p>
							<div class="space-y-1">
								{#each groupItems as item (item.id)}
									{@const active = activeTab === item.id}
									{@const count = item.badge ? item.badge() : null}
									<button
										type="button"
										onclick={() => (activeTab = item.id)}
										class={`group flex w-full items-center justify-between rounded-2xl px-2.5 py-2 text-left text-sm font-medium transition-all ${
											active
												? `${item.activeRowClass} font-bold shadow-2xs`
												: 'text-[#5E636A] hover:bg-[#F7F4EE] hover:text-[#2B2D30]'
										}`}
									>
										<span class="flex min-w-0 items-center gap-2.5">
											<span
												class={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
													active
														? item.activeIconClass
														: 'bg-[#F4F0E8]/80 text-[#735E4D] group-hover:bg-white'
												}`}
											>
												{@render navIcon(item.id)}
											</span>
											<span class="truncate">{item.label}</span>
										</span>
										{#if count !== null}
											<span
												class={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
													active ? item.badgeActiveClass : item.badgeIdleClass
												}`}
											>
												{count}
											</span>
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/each}
				</nav>

				<div class="border-t border-[#F1ECE4] p-4">
					<div class="rounded-2xl border border-[#EAE3D8] bg-gradient-to-br from-[#F6F1EC] via-[#FAF8F4] to-[#EDF3F8]/80 p-4">
						<div class="flex items-center justify-between">
							<p class="text-xs font-bold text-[#735E4D]">今日脈動</p>
							<div class="flex items-center gap-1" aria-hidden="true">
								<span class="h-1.5 w-1.5 rounded-full bg-[#5B85A6]"></span>
								<span class="h-1.5 w-1.5 rounded-full bg-[#9A8472]"></span>
								<span class="h-1.5 w-1.5 rounded-full bg-[#D4848A]"></span>
								<span class="h-1.5 w-1.5 rounded-full bg-[#DB9B66]"></span>
								<span class="h-1.5 w-1.5 rounded-full bg-[#8E82B5]"></span>
							</div>
						</div>
						<div class="mt-3 rounded-xl bg-white/90 px-3 py-2 ring-1 ring-[#EAE3D8]/80">
							<p class="text-[11px] text-[#848990]">{isOwner ? '今日實收營業額' : '今日個人業績'}</p>
							<p class="mt-0.5 text-lg font-bold tabular-nums text-[#B2723E]">
								NT$ {(posReport?.day.revenue ?? 0).toLocaleString()}
							</p>
						</div>
						<div class="mt-2 {isOwner ? 'grid grid-cols-2 gap-2' : ''}">
							{#if isOwner}
								<div class="rounded-xl bg-white/85 px-3 py-2 ring-1 ring-[#EAE3D8]/80">
									<p class="text-[11px] text-[#848990]">今日預約</p>
									<p class="mt-0.5 text-lg font-bold tabular-nums text-[#2B2D30]">
										{stats?.day.visitorCount ?? 0}
										<span class="ml-0.5 text-[11px] font-normal text-[#848990]">組</span>
									</p>
								</div>
							{/if}
							<div class="rounded-xl bg-white/85 px-3 py-2 ring-1 ring-[#EAE3D8]/80">
								<p class="text-[11px] text-[#848990]">待服務</p>
								<p class="mt-0.5 text-lg font-bold tabular-nums text-[#3F6686]">
									{upcomingBookings.length}
									<span class="ml-0.5 text-[11px] font-normal text-[#848990]">筆</span>
								</p>
							</div>
						</div>
					</div>
				</div>
			</aside>

			<!-- Right Main Workspace -->
			<div class="flex min-w-0 flex-1 flex-col">
				<header class="sticky top-1 z-20 border-b border-[#EAE3D8]/90 bg-[#FBF9F6]/88 backdrop-blur-md">
					<div class="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
						<!-- Desktop section heading -->
						<div class="hidden min-w-0 items-center gap-3 lg:flex">
							<span class={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${activeNavItem.medallionClass}`}>
								{@render navIcon(activeNavItem.id)}
							</span>
							<div class="min-w-0">
								<div class="flex items-center gap-2.5">
									<h1 class="truncate text-lg font-bold text-[#2B2D30]">{activeNavItem.label}</h1>
									<span class="rounded-full border border-[#EAE3D8] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#735E4D]">
										{todayHeading}
									</span>
								</div>
								<p class="truncate text-xs text-[#848990]">{activeNavItem.subtitle}</p>
							</div>
						</div>

						<!-- Mobile / Tablet compact brand -->
						<div class="flex min-w-0 items-center gap-2.5 lg:hidden">
							<div
								class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#5B85A6] via-[#8E82B5] to-[#D4848A] text-xs font-bold tracking-wider text-white shadow-xs"
								aria-hidden="true"
							>
								{shopMonogram}
							</div>
							<div class="min-w-0">
								<p class="truncate text-sm font-bold text-[#2B2D30]">
									{shopDisplayName}
								</p>
								<p class="truncate text-[11px] text-[#848990]">
									{activeNavItem.label}<span class="hidden sm:inline"> · {todayHeading}</span>
								</p>
							</div>
						</div>

						<!-- Actions & Account -->
						<div class="flex shrink-0 items-center gap-2">
							{#if data.webPushConfigured && (!pushChecked || !pushEnabled)}
								<button
									type="button"
									onclick={enableWebPush}
									disabled={pushBusy}
									aria-label="開啟新預約手機推播通知"
									title={pushHint || '開啟新預約手機推播通知'}
									class="inline-flex items-center gap-1.5 rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-2.5 py-1.5 text-xs font-medium text-[#3F6686] transition-colors hover:bg-[#E1ECF5] disabled:opacity-50 sm:px-3"
								>
									<svg class="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
										<path stroke-linecap="round" stroke-linejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
									</svg>
									<span class="hidden sm:inline">{pushBusy ? '開啟中…' : '開啟推播'}</span>
								</button>
							{/if}

							<div
								title={data.adminName || profile?.displayName || '管理員'}
								class="flex min-w-0 items-center gap-2 rounded-full border border-[#EAE3D8] bg-white px-2 py-1 shadow-2xs sm:px-3 sm:py-1.5"
							>
								{#if profile?.pictureUrl}
									<img
										src={profile.pictureUrl}
										alt="管理員頭像"
										class="h-5 w-5 shrink-0 rounded-full object-cover"
									/>
								{:else}
									<span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EDF3F8] text-[11px] font-bold text-[#3F6686]">
										{(data.adminName || profile?.displayName || '管').slice(0, 1)}
									</span>
								{/if}
								<span class="hidden max-w-32 truncate text-xs font-medium text-[#2B2D30] sm:inline sm:text-sm">
									{data.adminName || profile?.displayName || '管理員'}
								</span>
								<span
									class={`hidden rounded-full px-2 py-0.5 text-[10px] font-bold sm:inline ${
										isOwner
											? 'bg-[#EDF3F8] text-[#3F6686]'
											: 'bg-[#F2EFF9] text-[#6A5D93]'
									}`}
								>
									{isOwner ? '老闆' : '設計師'}
								</span>
							</div>

							<button
								type="button"
								onclick={handleLogout}
								disabled={loggingOut}
								class="inline-flex items-center gap-1 rounded-full border border-[#EAE3D8] bg-white px-3 py-1.5 text-xs font-medium text-[#5E636A] transition-colors hover:border-[#EBCFD2] hover:bg-[#FAF0F1] hover:text-[#B05E65] disabled:opacity-50"
							>
								<span>{loggingOut ? '登出中…' : '登出'}</span>
							</button>
						</div>
					</div>
				</header>

				<!-- Mobile / Tablet Pill Nav -->
				<nav
					aria-label="行動版後台選單"
					class="flex gap-2 overflow-x-auto border-b border-[#EFEAE2] bg-white/80 px-4 py-2.5 lg:hidden"
				>
					{#each visibleNavItems as item (item.id)}
						{@const active = activeTab === item.id}
						{@const count = item.badge ? item.badge() : null}
						<button
							type="button"
							onclick={() => (activeTab = item.id)}
							class={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
								active
									? `${item.activeRowClass} font-bold shadow-2xs`
									: 'border border-[#EAE3D8] bg-[#FCFBF8] text-[#5E636A]'
							}`}
						>
							{@render navIcon(item.id)}
							<span>{item.label}</span>
							{#if count !== null}
								<span
									class={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
										active ? item.badgeActiveClass : item.badgeIdleClass
									}`}
								>
									{count}
								</span>
							{/if}
						</button>
					{/each}
				</nav>

				<main class="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
					{#if error}
						<div class="rounded-2xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-3 text-sm text-[#B05E65]" in:fade>
							{error}
						</div>
					{/if}

					{#if pushStatus}
						<div
							class={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs font-medium ${
								pushStatus.startsWith('已')
									? 'border-[#C9DAE8] bg-[#EDF3F8] text-[#3F6686]'
									: 'border-[#EBCFD2] bg-[#FAF0F1] text-[#B05E65]'
							}`}
							in:fade
						>
							<span>{pushStatus}</span>
							<button
								type="button"
								onclick={() => (pushStatus = '')}
								class="shrink-0 opacity-70 hover:opacity-100"
							>
								關閉
							</button>
						</div>
					{/if}

					<!-- 1. 預約管理 -->
					{#if activeTab === 'agenda'}
						{#if isOwner && !pwaGuideDismissed && (!lineEnabled || (data.webPushConfigured && pushChecked && !pushEnabled))}
							<section class="admin-panel overflow-hidden border-[#C9DAE8]" in:fade={{ duration: 180 }}>
								<div class="flex flex-wrap items-start justify-between gap-4 bg-gradient-to-r from-[#EDF3F8]/70 via-white to-[#FBF3EA]/60 p-5 sm:px-6">
									<div class="min-w-0 flex-1 space-y-2">
										<div class="flex flex-wrap items-center gap-2">
											<span class="rounded-full bg-[#3F6686] px-2.5 py-0.5 text-[11px] font-bold text-white">
												桌面版與推播通知
											</span>
											<h2 class="text-sm font-bold text-[#2B2D30] sm:text-base">
												安裝到手機或電腦桌面，新預約即時響鈴提醒（免設 LINE）
											</h2>
										</div>
										<p class="text-xs leading-relaxed text-[#5E636A]">
											{pushHint || '電腦與 Android Chrome 可直接點「開啟預約推播」；iPhone 請先用 Safari 分享 → 加入主畫面，再從桌面圖示開啟通知。'}
										</p>
										<div class="flex flex-wrap items-center gap-2 pt-1">
											{#if data.webPushConfigured && (!pushChecked || !pushEnabled)}
												<button
													type="button"
													onclick={enableWebPush}
													disabled={pushBusy}
													class="rounded-xl bg-[#3F6686] px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#325470] disabled:opacity-50"
												>
													{pushBusy ? '開啟中…' : '立即開啟新預約推播'}
												</button>
											{:else if pushEnabled}
												<span class="rounded-xl border border-[#C9DAE8] bg-white px-3 py-1.5 text-xs font-bold text-[#3F6686]">
													✓ 此裝置已開啟推播通知
												</span>
											{/if}

											<button
												type="button"
												onclick={() => copyShopUrl('booking')}
												class="rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-xs font-medium text-[#2B2D30] transition-colors hover:bg-[#F4F0E8]"
											>
												{copiedShopLinkType === 'booking' ? '✓ 已複製預約連結' : '複製客人預約網址'}
											</button>
											<button
												type="button"
												onclick={() => copyShopUrl('home')}
												class="rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-xs font-medium text-[#5E636A] transition-colors hover:bg-[#F4F0E8]"
											>
												{copiedShopLinkType === 'home' ? '✓ 已複製官網連結' : '複製門市官網網址'}
											</button>
										</div>
									</div>
									<button
										type="button"
										onclick={() => (pwaGuideDismissed = true)}
										class="shrink-0 rounded-xl px-2.5 py-1 text-xs text-[#848990] hover:bg-white hover:text-[#2B2D30]"
									>
										先收起
									</button>
								</div>
							</section>
						{/if}

						{#if isOwner}
							<!-- Lively Morandi KPI Summary Strip (Owner Only) -->
							<div class="grid gap-3.5 sm:grid-cols-3" in:fly={{ y: 8, duration: 200, easing: cubicOut }}>
								<div class="admin-panel flex items-center justify-between gap-3 px-5 py-4">
									<div>
										<p class="text-xs font-medium text-[#848990]">今日預約來客</p>
										<p class="mt-1 text-2xl font-bold tabular-nums text-[#2B2D30]">
											{stats?.day.visitorCount ?? 0}
											<span class="ml-1 text-xs font-normal text-[#848990]">組</span>
										</p>
									</div>
									<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EDF3F8] text-[#3F6686] ring-1 ring-[#C9DAE8]/80">
										{@render navIcon('agenda')}
									</span>
								</div>

								<div class="admin-panel flex items-center justify-between gap-3 px-5 py-4">
									<div>
										<p class="text-xs font-medium text-[#848990]">待服務總計</p>
										<p class="mt-1 text-2xl font-bold tabular-nums text-[#735E4D]">
											{upcomingBookings.length}
											<span class="ml-1 text-xs font-normal text-[#848990]">筆</span>
										</p>
									</div>
									<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F6F1EC] text-[#735E4D] ring-1 ring-[#E3D7CB]/80">
										{@render navIcon('closures')}
									</span>
								</div>

								<div class="admin-panel flex items-center justify-between gap-3 px-5 py-4">
									<div>
										<p class="text-xs font-medium text-[#848990]">線上服務設計師</p>
										<p class="mt-1 text-2xl font-bold tabular-nums text-[#6A5D93]">
											{activeStylists.length}
											<span class="ml-1 text-xs font-normal text-[#848990]">位</span>
										</p>
									</div>
									<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F2EFF9] text-[#6A5D93] ring-1 ring-[#D7D0EA]/80">
										{@render navIcon('stylists')}
									</span>
								</div>
							</div>
						{/if}

						<section class="admin-panel overflow-hidden" in:fly={{ y: 12, duration: 240, easing: cubicOut }}>
							<div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECE4] px-5 py-5 sm:px-6">
								<div class="flex items-center gap-3">
									<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EDF3F8] text-[#3F6686] ring-1 ring-[#C9DAE8]/80">
										{@render navIcon('agenda')}
									</span>
									<div>
										<h2 class="text-lg font-bold text-[#2B2D30] sm:text-xl">近期預約行事曆</h2>
										<p class="mt-0.5 text-xs text-[#848990] sm:text-sm">
											{todayHeading} ・ 共 {upcomingBookings.length} 筆待服務預約
										</p>
									</div>
								</div>
								<button
									type="button"
									onclick={() => {
										showManualBookingForm = !showManualBookingForm;
										manualError = '';
									}}
									class={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-medium transition-colors ${
										showManualBookingForm
											? 'border border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-[#F4F0E8]'
											: 'bg-[#3F6686] text-white shadow-xs hover:bg-[#325470]'
									}`}
								>
									<span>{showManualBookingForm ? '收合新增表單' : '+ 新增預約（電話／現場）'}</span>
								</button>
							</div>

							{#if showManualBookingForm}
								<div
									class="border-b border-[#EAE3D8] bg-[#F7F4EE] px-5 py-6 sm:px-6"
									transition:slide={{ duration: 200 }}
								>
									<div>
										<h3 class="text-base font-bold text-[#2B2D30]">建立電話／現場預約</h3>
										<p class="mt-0.5 text-xs text-[#5E636A]">
											儲存後會同步鎖定線上可預約時段，避免與 LINE 或網頁客人撞車。
										</p>
									</div>

									{#if manualError}
										<p class="mt-3 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-3.5 py-2.5 text-sm text-[#B05E65]">
											{manualError}
										</p>
									{/if}

									<div class="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-stretch">
										<!-- Left Card: Customer, Time & Stylist -->
										<div class="space-y-5 rounded-2xl border border-[#EAE3D8] bg-white p-5">
											<div>
												<p class="text-xs font-bold tracking-[0.06em] text-[#3F6686]">
													1 · 顧客與預約時段
												</p>
												<div class="mt-3 grid gap-3 sm:grid-cols-2">
													<label class="block">
														<span class="text-xs font-medium text-[#5E636A]">顧客姓名／稱呼 *</span>
														<input
															type="text"
															bind:value={manualCustomerName}
															placeholder="例如：陳小姐"
															class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#2B2D30] transition-colors focus:border-[#9A8472] focus:bg-white focus:outline-none"
														/>
													</label>

													<label class="block">
														<span class="text-xs font-medium text-[#5E636A]">手機號碼（選填）</span>
														<input
															type="tel"
															bind:value={manualPhone}
															placeholder="09xxxxxxxx"
															class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#2B2D30] transition-colors focus:border-[#9A8472] focus:bg-white focus:outline-none"
														/>
													</label>
												</div>
											</div>

											<div class="border-t border-[#F1ECE4] pt-4">
												<div class="grid gap-3 sm:grid-cols-[1.3fr_0.9fr]">
													<div class="block">
														<span class="text-xs font-medium text-[#5E636A]">預約日期</span>
														<WarmDatePicker
															bind:value={manualDate}
															min={todayStr}
															ariaLabel="預約日期"
															surface="cream"
															class="mt-1"
														/>
													</div>

													<div class="block">
														<span class="text-xs font-medium text-[#5E636A]">預約時間</span>
														<WarmSelect
															bind:value={manualTime}
															options={bookingTimeOptions}
															ariaLabel="預約時間"
															surface="cream"
															class="mt-1"
														/>
													</div>
												</div>
											</div>

											<div class="space-y-3 border-t border-[#F1ECE4] pt-4">
												{#if stylists.length > 0}
													<div class="block">
														<span class="text-xs font-medium text-[#5E636A]">指定設計師（選填）</span>
														<WarmSelect
															bind:value={manualStylistId}
															options={manualStylistOptions}
															ariaLabel="指定設計師"
															surface="cream"
															class="mt-1"
														/>
													</div>
												{/if}

												<label class="block">
													<span class="text-xs font-medium text-[#5E636A]">備註（選填）</span>
													<input
														type="text"
														bind:value={manualNote}
														placeholder="例如：熟客、想修瀏海"
														class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#2B2D30] transition-colors focus:border-[#9A8472] focus:bg-white focus:outline-none"
													/>
												</label>
											</div>
										</div>

										<!-- Right Card: Categorized Service Grids -->
										<div class="flex flex-col rounded-2xl border border-[#EAE3D8] bg-white p-5">
											<div class="flex flex-wrap items-center justify-between gap-2">
												<p class="text-xs font-bold tracking-[0.06em] text-[#735E4D]">
													2 · 選擇服務項目（可複選）*
												</p>
												{#if manualSelectedServices.length > 0}
													<span class="rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-0.5 text-xs font-bold tabular-nums text-[#3F6686]">
														已選 {manualSelectedServices.length} 項 · 約 {manualTotalDuration} 分鐘
													</span>
												{:else}
													<span class="rounded-full border border-[#EAE3D8] bg-[#FAF8F4] px-3 py-0.5 text-xs text-[#848990]">
														尚未選擇
													</span>
												{/if}
											</div>

											<div class="mt-4 space-y-4">
												{#each manualServiceGroups as group (group.key)}
													<div>
														<div class="flex items-center gap-1.5">
															<span class={`h-1.5 w-1.5 rounded-full ${group.dotClass}`} aria-hidden="true"></span>
															<span class="text-xs font-medium text-[#5E636A]">{group.label}</span>
														</div>
														<div class="mt-2 grid grid-cols-2 gap-2">
															{#each group.items as item (item.id)}
																{@const picked = manualSelectedServiceIds.includes(item.id)}
																<button
																	type="button"
																	onclick={() => toggleManualService(item.id)}
																	aria-pressed={picked}
																	class={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all ${
																		picked
																			? group.activeTileClass
																			: 'border-[#EAE3D8] bg-[#FCFBF8] text-[#2B2D30] hover:border-[#CFC7BC] hover:bg-white'
																	}`}
																>
																	<div class="min-w-0">
																		<p class="text-sm leading-snug font-medium">{item.name}</p>
																		<p class="mt-0.5 text-[11px] tabular-nums opacity-75">
																			{item.durationMinutes} 分鐘
																		</p>
																	</div>
																	{#if picked}
																		<svg
																			class={`mt-0.5 h-4 w-4 shrink-0 ${group.checkClass}`}
																			fill="none"
																			stroke="currentColor"
																			stroke-width="2.3"
																			viewBox="0 0 24 24"
																			aria-hidden="true"
																		>
																			<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
																		</svg>
																	{/if}
																</button>
															{/each}
														</div>
													</div>
												{:else}
													<div class="rounded-xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] px-4 py-8 text-center text-xs text-[#848990]">
														尚未啟用任何服務項目，請先至「服務與價目」開啟。
													</div>
												{/each}
											</div>
										</div>
									</div>

									<!-- Bottom Confirmation Bar -->
									<div class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE3D8] bg-white px-4 py-3 sm:px-5">
										<p class="text-xs tabular-nums text-[#5E636A] sm:text-sm">
											<span class="font-medium text-[#2B2D30]">
												{manualDate.replaceAll('-', '/')} {formatTime12h(manualTime)}
											</span>
											{#if manualCustomerName.trim()}
												<span class="mx-1.5 text-[#CFC7BC]">·</span>
												<span>{manualCustomerName.trim()}</span>
											{/if}
											<span class="mx-1.5 text-[#CFC7BC]">·</span>
											{#if manualSelectedServices.length > 0}
												<span class="font-medium text-[#3F6686]">
													{manualSelectedServices.length} 項服務（約 {manualTotalDuration} 分鐘）
												</span>
											{:else}
												<span class="text-[#848990]">請從右側點選服務項目</span>
											{/if}
										</p>

										<div class="flex items-center gap-2.5">
											<button
												type="button"
												onclick={() => (showManualBookingForm = false)}
												class="rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-2 text-sm font-medium text-[#5E636A] transition-colors hover:bg-[#F4F0E8]"
											>
												取消
											</button>
											<button
												type="button"
												onclick={submitManualBooking}
												disabled={manualSubmitting}
												class="rounded-xl bg-[#3F6686] px-5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#325470] disabled:opacity-50"
											>
												{manualSubmitting ? '儲存中…' : '確認新增預約'}
											</button>
										</div>
									</div>
								</div>
							{/if}

							<div class="p-5 sm:p-6">
								{#if agendaDayGroups.length > 0}
									<div class="divide-y divide-[#F1ECE4]">
										{#each agendaDayGroups as group (group.key)}
											{@const isTodayGroup = isToday(group.records[0].appointmentDate)}
											{@const isTomorrowGroup = isTomorrow(group.records[0].appointmentDate)}
											<div class="flex flex-col gap-3 py-5 first:pt-0 last:pb-0 sm:flex-row sm:gap-5">
												<div class="flex shrink-0 items-center gap-2 sm:w-20 sm:flex-col sm:items-center sm:gap-0.5 sm:text-center">
													{#if isTodayGroup}
														<span class="rounded-full bg-[#EDF3F8] px-2.5 py-0.5 text-[11px] font-bold text-[#3F6686]">
															今天
														</span>
														<p class="text-xl leading-tight font-bold tabular-nums text-[#2B2D30] sm:mt-1 sm:text-2xl">
															{group.date.split('/')[1] || group.date}
														</p>
														<p class="text-xs font-medium text-[#3F6686]">{group.weekday}</p>
													{:else if isTomorrowGroup}
														<span class="rounded-full bg-[#F6F1EC] px-2.5 py-0.5 text-[11px] font-bold text-[#735E4D]">
															明天
														</span>
														<p class="text-xl leading-tight font-bold tabular-nums text-[#2B2D30] sm:mt-1 sm:text-2xl">
															{group.date.split('/')[1] || group.date}
														</p>
														<p class="text-xs text-[#735E4D]">{group.weekday}</p>
													{:else}
														<span class="rounded-full bg-[#F4F0E8] px-2.5 py-0.5 text-[11px] font-medium text-[#5E636A]">
															{group.date.split('/')[0]}月
														</span>
														<p class="text-xl leading-tight font-bold tabular-nums text-[#2B2D30] sm:mt-1 sm:text-2xl">
															{group.date.split('/')[1] || group.date}
														</p>
														<p class="text-xs text-[#848990]">{group.weekday}</p>
													{/if}
												</div>

												<div class="min-w-0 flex-1 space-y-2.5">
													{#each group.records as record (record.id)}
														{@const serviceItems = parseServicesJson(record)}
														{@const returningCustomer = findCustomerForBooking(record)}
														<div
															class={`flex flex-col gap-3 rounded-2xl border border-[#EAE3D8] border-l-[3px] bg-[#FCFBF8] px-4 py-3.5 transition-colors hover:bg-white sm:flex-row sm:items-start ${
																isTodayGroup
																	? 'border-l-[#5B85A6]'
																	: isTomorrowGroup
																		? 'border-l-[#DB9B66]'
																		: 'border-l-[#C9C1B8]'
															}`}
															in:fade
														>
															<div class="flex min-w-0 flex-1 items-start gap-3.5">
																<div class="shrink-0 border-r border-[#EFEBE3] pr-3.5 text-center">
																	<p class="text-base font-bold tabular-nums text-[#2B2D30]">
																		{formatTime(record.appointmentDate)}
																	</p>
																	<p class="text-[11px] tabular-nums text-[#848990]">
																		→ {getEndTime(record.appointmentDate, record.durationMinutes)}
																	</p>
																</div>

																<div class="min-w-0 flex-1">
																	<div class="flex flex-wrap items-center gap-1.5">
																		<p class="text-base font-bold text-[#2B2D30]">
																			{record.customerName}
																		</p>
																		{#if (record.partySize ?? 1) > 1}
																			<span class="rounded-full border border-[#E3D7CB] bg-[#F6F1EC] px-2 py-0.5 text-[11px] font-medium text-[#735E4D]">
																				{record.partySize}人
																			</span>
																		{/if}
																		{#if record.source === 'guest'}
																			<span class="rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-2 py-0.5 text-[11px] font-medium text-[#6A5D93]">
																				訪客／電話
																			</span>
																		{/if}
																		{#if record.stylistId && stylistNameById[record.stylistId]}
																			<span class="rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-2 py-0.5 text-[11px] font-medium text-[#3F6686]">
																				{stylistNameById[record.stylistId]}
																			</span>
																		{/if}
																		{#if record.phone}
																			<span class="text-xs tabular-nums text-[#848990]">{record.phone}</span>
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
																		<p class="mt-1 text-sm text-[#5E636A]">{record.serviceType}</p>
																	{/if}

																	{#if record.note}
																		<p class="mt-1.5 text-xs text-[#B2723E]">備註：{record.note}</p>
																	{/if}

																	{#if returningCustomer && (returningCustomer.visitCount > 0 || returningCustomer.preferences)}
																		<button
																			type="button"
																			onclick={() => openCustomerProfile(returningCustomer.id)}
																			class="mt-1.5 inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg bg-[#F2EFF9]/75 px-2.5 py-1 text-left text-[11px] text-[#6A5D93] transition-colors hover:bg-[#EAE3F7]"
																		>
																			<span class="font-bold">
																				熟客 {returningCustomer.visitCount} 次 · 累計 NT$ {returningCustomer.totalSpent.toLocaleString()}
																			</span>
																			{#if returningCustomer.lastServiceSummary}
																				<span class="opacity-85">· 上次 {returningCustomer.lastServiceSummary}</span>
																			{/if}
																			{#if returningCustomer.preferences || returningCustomer.lastNote}
																				<span class="font-medium text-[#735E4D]">
																					· {returningCustomer.preferences || returningCustomer.lastNote}
																				</span>
																			{/if}
																		</button>
																	{/if}
																</div>
															</div>

															<div class="flex shrink-0 flex-wrap items-center justify-end gap-2">
																<span class="rounded-full bg-[#F4F0E8] px-2.5 py-1 text-xs font-medium tabular-nums text-[#5E636A]">
																	{record.durationMinutes} 分
																</span>

																{#if checkedOutAppointmentIds.has(record.id)}
																	<span class="rounded-lg border border-[#C9DAE8] bg-[#EDF3F8] px-2.5 py-1 text-xs font-bold text-[#3F6686]">
																		已結帳
																	</span>
																{:else}
																	<button
																		type="button"
																		onclick={() => startPosFromBooking(record)}
																		class="rounded-lg border border-[#ECD6BF] bg-[#FBF3EA] px-3 py-1 text-xs font-bold text-[#B2723E] transition-colors hover:bg-[#F5E6D3]"
																	>
																		轉結帳
																	</button>
																{/if}

																{#if confirmingCancelId === record.id}
																	<div class="flex items-center gap-1.5">
																		<button
																			type="button"
																			onclick={() => (confirmingCancelId = null)}
																			disabled={cancellingBookingId === record.id}
																			class="rounded-lg border border-[#E5E0D8] bg-white px-2.5 py-1 text-xs text-[#5E636A]"
																		>
																			先不要
																		</button>
																		<button
																			type="button"
																			onclick={() => cancelAdminBooking(record.id)}
																			disabled={cancellingBookingId === record.id}
																			class="rounded-lg bg-[#B05E65] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#984A51]"
																		>
																			{cancellingBookingId === record.id ? '取消中…' : '確定取消'}
																		</button>
																	</div>
																{:else}
																	<button
																		type="button"
																		onclick={() => (confirmingCancelId = record.id)}
																		class="rounded-lg border border-[#EBCFD2] bg-[#FAF0F1] px-3 py-1 text-xs font-medium text-[#B05E65] transition-colors hover:bg-[#F5E2E4]"
																	>
																		取消
																	</button>
																{/if}
															</div>
														</div>
													{/each}
												</div>
											</div>
										{/each}
									</div>
								{:else}
									<div class="rounded-2xl border border-dashed border-[#E3D7CB] bg-[#FAF8F4] px-6 py-14 text-center">
										<span class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDF3F8] text-[#3F6686]">
											{@render navIcon('agenda')}
										</span>
										<p class="text-sm font-bold text-[#2B2D30]">目前沒有待服務的預約</p>
										<p class="mt-1 text-xs text-[#848990]">
											有電話預約或現場客人時，可隨時點擊「+ 新增預約」登記時段。
										</p>
									</div>
								{/if}
							</div>
						</section>

					<!-- 2. 收銀結帳 (POS) -->
					{:else if activeTab === 'pos'}
						<div in:fly={{ y: 12, duration: 240, easing: cubicOut }}>
							<AdminPosCheckout
								{catalogItems}
								{stylists}
								{shopSettings}
								{customers}
								{actorRole}
								{actorStylistId}
								draft={posDraft}
								reportDate={posReport?.day.date}
								reportMonth={posReport?.month.month}
								onClearDraft={() => (posDraft = null)}
								onCompleted={({ report, customers: updatedCustomers }) => {
									posReport = report;
									if (updatedCustomers) {
										customers = updatedCustomers;
									}
									posDraft = null;
								}}
								onGoSettings={() => (activeTab = isOwner ? 'settings' : 'pos')}
								onGoStats={() => (activeTab = 'stats')}
							/>
						</div>

					<!-- 2.5 熟客紀錄 (CRM) -->
					{:else if activeTab === 'customers'}
						<div in:fly={{ y: 12, duration: 240, easing: cubicOut }}>
							<AdminCustomers
								{customers}
								initialSelectedId={selectedCustomerId}
								onCustomersUpdated={(list) => (customers = list)}
								onStartCheckout={startPosFromCustomer}
							/>
						</div>

					<!-- 3. 服務與價目 (Owner Only) -->
					{:else if activeTab === 'catalog' && isOwner}
						<section class="admin-panel overflow-hidden" in:fly={{ y: 12, duration: 240, easing: cubicOut }}>
							<div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECE4] px-5 py-5 sm:px-6">
								<div class="flex items-center gap-3">
									<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F6F1EC] text-[#735E4D] ring-1 ring-[#E3D7CB]/80">
										{@render navIcon('catalog')}
									</span>
									<div>
										<h2 class="text-lg font-bold text-[#2B2D30] sm:text-xl">服務與價目管理</h2>
										<p class="mt-0.5 text-xs text-[#848990] sm:text-sm">
											價格僅供後台結帳與統計使用，公開官網僅顯示服務名稱與預估工時。
										</p>
									</div>
								</div>
								<button
									type="button"
									onclick={() => {
										showNewCatalogForm = !showNewCatalogForm;
										catalogMessage = '';
									}}
									class={`rounded-2xl px-4 py-2.5 text-sm font-medium transition-colors ${
										showNewCatalogForm
											? 'border border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-[#F4F0E8]'
											: 'bg-[#3F6686] text-white shadow-xs hover:bg-[#325470]'
									}`}
								>
									{showNewCatalogForm ? '收合新增' : '+ 新增服務／商品'}
								</button>
							</div>

							{#if catalogMessage}
								<div class="mx-5 mt-4 rounded-xl border border-[#E3D7CB] bg-[#F6F1EC] px-4 py-2.5 text-sm text-[#735E4D] sm:mx-6">
									{catalogMessage}
								</div>
							{/if}

							{#if showNewCatalogForm}
								<div class="border-b border-[#EFEAE2] bg-[#FAF8F4] px-5 py-5 sm:px-6" transition:slide={{ duration: 180 }}>
									<h3 class="text-base font-bold text-[#2B2D30]">新增項目</h3>
									<div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
										<label class="block">
											<span class="text-xs font-medium text-[#5E636A]">項目名稱</span>
											<input
												type="text"
												bind:value={newCatalogName}
												placeholder="例如：局部燙髮"
												class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-white px-3.5 py-2.5 text-sm"
											/>
										</label>
										<div class="block">
											<span class="text-xs font-medium text-[#5E636A]">分類</span>
											<WarmSelect
												bind:value={newCatalogCategory}
												options={catalogCategoryOptions}
												ariaLabel="項目分類"
												class="mt-1"
											/>
										</div>
										<label class="block">
											<span class="text-xs font-medium text-[#5E636A]">預估時間（分鐘）</span>
											<input
												type="number"
												min="0"
												step="10"
												bind:value={newCatalogDuration}
												disabled={newCatalogCategory === 'product'}
												class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-white px-3.5 py-2.5 text-sm disabled:opacity-50"
											/>
										</label>
										<label class="block">
											<span class="text-xs font-medium text-[#5E636A]">預設價格（NT$）</span>
											<input
												type="number"
												min="0"
												step="50"
												bind:value={newCatalogPrice}
												class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-white px-3.5 py-2.5 text-sm"
											/>
										</label>
									</div>
									<div class="mt-4 flex justify-end gap-2">
										<button
											type="button"
											onclick={() => (showNewCatalogForm = false)}
											class="rounded-xl border border-[#E5E0D8] bg-white px-4 py-2 text-sm text-[#5E636A]"
										>
											取消
										</button>
										<button
											type="button"
											onclick={addCatalogItem}
											disabled={catalogBusy}
											class="rounded-xl bg-[#3F6686] px-5 py-2 text-sm font-medium text-white shadow-xs hover:bg-[#325470]"
										>
											{catalogBusy ? '儲存中…' : '確認新增'}
										</button>
									</div>
								</div>
							{/if}

							<div class="px-5 py-5 sm:px-6">
								<!-- Lively Morandi Category Filters -->
								<div class="flex flex-wrap items-center gap-2">
									{#each [
										['all', '全部', 'bg-[#3F6686] text-white shadow-2xs'],
										['cut', '剪髮', 'bg-[#5B85A6] text-white shadow-2xs'],
										['color', '染燙', 'bg-[#DB9B66] text-white shadow-2xs'],
										['care', '護髮・頭皮', 'bg-[#9A8472] text-white shadow-2xs'],
										['product', '店販商品', 'bg-[#8E82B5] text-white shadow-2xs']
									] as [key, label, activeClass]}
										<button
											type="button"
											onclick={() =>
												(catalogFilter = key as 'all' | 'cut' | 'color' | 'care' | 'product')}
											class={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
												catalogFilter === key
													? activeClass
													: 'border border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-[#F4F0E8]'
											}`}
										>
											{label}
										</button>
									{/each}
								</div>

								<div class="mt-4 divide-y divide-[#F1ECE4]">
									{#each filteredCatalogItems as item (item.id)}
										<div class="-mx-2 rounded-2xl px-2 py-3.5 transition-colors hover:bg-[#FAF8F4] sm:px-3">
											{#if editingCatalogId === item.id}
												<div class="grid gap-3 rounded-2xl border border-[#E5E0D8] bg-[#FAF8F4] p-3.5 sm:grid-cols-2 lg:grid-cols-5">
													<input
														type="text"
														bind:value={editCatalogName}
														class="rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-sm font-medium"
													/>
													<WarmSelect
														bind:value={editCatalogCategory}
														options={catalogCategoryOptions}
														ariaLabel="編輯項目分類"
														size="sm"
													/>
													<input
														type="number"
														min="0"
														step="10"
														bind:value={editCatalogDuration}
														disabled={editCatalogCategory === 'product'}
														placeholder="分鐘"
														class="rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-sm"
													/>
													<input
														type="number"
														min="0"
														step="50"
														bind:value={editCatalogPrice}
														placeholder="價格"
														class="rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-sm font-bold"
													/>
													<div class="flex gap-2">
														<button
															type="button"
															onclick={() => saveEditCatalog(item.id)}
															disabled={catalogBusy}
															class="flex-1 rounded-xl bg-[#3F6686] px-3 py-2 text-xs font-medium text-white hover:bg-[#325470]"
														>
															儲存
														</button>
														<button
															type="button"
															onclick={() => (editingCatalogId = null)}
															class="rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-xs text-[#5E636A]"
														>
															取消
														</button>
													</div>
												</div>
											{:else}
												<div class="flex flex-wrap items-center justify-between gap-3">
													<div class="flex min-w-0 flex-wrap items-center gap-2.5">
														<span
															class={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${categoryBadgeStyle[item.category]}`}
														>
															{categoryLabels[item.category]}
														</span>
														<span class="text-sm font-bold text-[#2B2D30] sm:text-base {!item.isActive ? 'line-through opacity-45' : ''}">
															{item.name}
														</span>
														{#if item.itemType === 'service'}
															<span class="text-xs tabular-nums text-[#848990]">約 {item.durationMinutes} 分鐘</span>
														{/if}
													</div>

													<div class="flex items-center gap-3">
														<span class="min-w-24 text-right text-sm font-bold tabular-nums text-[#2B2D30]">
															{item.defaultPrice > 0
																? `NT$ ${item.defaultPrice.toLocaleString()}`
																: '未設定價格'}
														</span>
														<button
															type="button"
															onclick={() => startEditCatalog(item)}
															class="rounded-xl border border-[#E5E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#5E636A] transition-colors hover:border-[#CFC7BC] hover:text-[#2B2D30]"
														>
															編輯
														</button>
														<WarmToggle
															checked={item.isActive}
															tone="mocha"
															ariaLabel={`${item.name} 啟用狀態`}
															onclick={() => toggleCatalogActive(item)}
														/>
													</div>
												</div>
											{/if}
										</div>
									{:else}
										<div class="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] px-5 py-12 text-center text-sm text-[#5E636A]">
											此分類目前沒有項目
										</div>
									{/each}
								</div>
							</div>
						</section>

					<!-- 3. 設計師管理 (Owner Only) -->
					{:else if activeTab === 'stylists' && isOwner}
						<section class="admin-panel overflow-hidden" in:fly={{ y: 12, duration: 240, easing: cubicOut }}>
							<div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECE4] px-5 py-5 sm:px-6">
								<div class="flex items-center gap-3">
									<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2EFF9] text-[#6A5D93] ring-1 ring-[#D7D0EA]/80">
										{@render navIcon('stylists')}
									</span>
									<div>
										<h2 class="text-lg font-bold text-[#2B2D30] sm:text-xl">設計師管理</h2>
										<p class="mt-0.5 text-xs text-[#848990] sm:text-sm">
											目前啟用 {activeStylists.length} 位（僅 1 位時官網自動隱藏選擇步驟，2 位以上自動開放指定）
										</p>
									</div>
								</div>
							</div>

							<div class="p-5 sm:p-6">
								{#if stylistMessage}
									<p class="mb-4 rounded-xl border border-[#D7D0EA] bg-[#F2EFF9] px-4 py-2.5 text-sm text-[#6A5D93]">
										{stylistMessage}
									</p>
								{/if}

								<div class="flex flex-col gap-2.5 rounded-2xl bg-[#FAF8F4] p-4 sm:flex-row">
									<input
										type="text"
										bind:value={newStylistName}
										placeholder="輸入新設計師名稱，例如：Amy"
										class="flex-1 rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5 text-sm text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
									/>
									<button
										type="button"
										onclick={addStylist}
										disabled={stylistBusy}
										class="shrink-0 rounded-xl bg-[#6A5D93] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#584C7D] disabled:opacity-50"
									>
										{stylistBusy ? '新增中…' : '+ 新增設計師'}
									</button>
								</div>

								<div class="mt-4 divide-y divide-[#F1ECE4]">
									{#each stylists as stylist (stylist.id)}
										<div class="-mx-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-2 py-3.5 transition-colors hover:bg-[#FAF8F4] sm:px-3">
											{#if editingStylistId === stylist.id}
												<div class="flex flex-1 items-center gap-2">
													<input
														type="text"
														bind:value={editingStylistName}
														class="flex-1 rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-sm font-medium"
													/>
													<button
														type="button"
														onclick={() => saveStylistName(stylist.id)}
														class="rounded-xl bg-[#6A5D93] px-4 py-2 text-xs font-medium text-white hover:bg-[#584C7D]"
													>
														儲存
													</button>
													<button
														type="button"
														onclick={() => (editingStylistId = null)}
														class="rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-xs text-[#5E636A]"
													>
														取消
													</button>
												</div>
											{:else}
												<div class="flex items-center gap-3">
													<span class="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F2EFF9] text-sm font-bold text-[#6A5D93]">
														{stylist.name.slice(0, 1)}
													</span>
													<div>
														<p class="text-base font-bold text-[#2B2D30] {!stylist.isActive ? 'line-through opacity-45' : ''}">
															{stylist.name}
														</p>
														<p class="text-xs text-[#848990]">
															{stylist.isActive ? '可參與預約與結帳' : '已停用'}
														</p>
													</div>
												</div>
												<div class="flex items-center gap-2.5">
													<button
														type="button"
														onclick={() => {
															accountRole = 'stylist';
															accountStylistId = stylist.id;
															accountDisplayName = stylist.name;
															accountMessage = `已預填設計師「${stylist.name}」，請設定英文登入帳號與密碼後儲存。`;
															activeTab = 'settings';
														}}
														class="rounded-xl border border-[#D7D0EA] bg-[#F2EFF9] px-3 py-1.5 text-xs font-medium text-[#6A5D93] transition-colors hover:bg-[#EAE3F7]"
													>
														設定登入帳號
													</button>
													<button
														type="button"
														onclick={() => {
															editingStylistId = stylist.id;
															editingStylistName = stylist.name;
														}}
														class="rounded-xl border border-[#E5E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#5E636A] hover:border-[#CFC7BC] hover:text-[#2B2D30]"
													>
														改名
													</button>
													<WarmToggle
														checked={stylist.isActive}
														tone="lavender"
														ariaLabel={`${stylist.name} 啟用狀態`}
														onclick={() => toggleStylistActive(stylist)}
													/>
												</div>
											{/if}
										</div>
									{/each}
								</div>
							</div>
						</section>

					<!-- 4. 營業統計 / 我的業績 -->
					{:else if activeTab === 'stats'}
						<div in:fly={{ y: 12, duration: 240, easing: cubicOut }}>
							{#if posReport}
								<AdminRevenueReport
									report={posReport}
									bookingStats={isOwner ? stats : null}
									role={actorRole}
									{actorStylistId}
									busy={posBusy}
									onReloadReport={reloadPosReport}
									onVoidTransaction={voidPosTransaction}
								/>
							{:else}
								<div class="admin-panel p-10 text-center text-sm text-[#848990]">
									營業統計載入中…
								</div>
							{/if}
						</div>

					<!-- 5. 公休設定 (Owner Only) -->
					{:else if activeTab === 'closures' && isOwner}
						<div class="grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
							<section class="admin-panel overflow-hidden" in:fly={{ y: 12, duration: 240, easing: cubicOut }}>
								<div class="flex items-center gap-3 border-b border-[#F1ECE4] px-5 py-5 sm:px-6">
									<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FAF0F1] text-[#B05E65] ring-1 ring-[#EBCFD2]/80">
										{@render navIcon('closures')}
									</span>
									<div>
										<h2 class="text-lg font-bold text-[#2B2D30] sm:text-xl">新增公休</h2>
										<p class="mt-0.5 text-xs text-[#848990]">點選月曆日期即可設定全天或特定時段休假</p>
									</div>
								</div>

								<div class="space-y-4 p-5 sm:p-6">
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
											<div class="block">
												<span class="text-xs font-medium text-[#5E636A]">開始時間</span>
												<WarmSelect
													bind:value={closureStartTime}
													options={closureStartTimeOptions}
													ariaLabel="開始時間"
													surface="cream"
													class="mt-1.5"
												/>
											</div>
											<div class="block">
												<span class="text-xs font-medium text-[#5E636A]">結束時間</span>
												<WarmSelect
													bind:value={closureEndTime}
													options={closureEndTimeOptions}
													ariaLabel="結束時間"
													surface="cream"
													class="mt-1.5"
												/>
											</div>
										</div>
									{/if}

									<label class="block">
										<span class="text-xs font-medium text-[#5E636A]">原因（選填，客人可見）</span>
										<input
											type="text"
											bind:value={closureReason}
											placeholder="例如：進修、店休調整"
											class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 text-sm text-[#2B2D30] placeholder:text-[#848990] focus:border-[#9A8472] focus:bg-white focus:outline-none"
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
										class="w-full rounded-2xl bg-[#B05E65] px-6 py-3 text-sm font-medium text-white shadow-xs transition-all hover:bg-[#984A51] disabled:cursor-not-allowed disabled:opacity-45"
									>
										{closureSubmitting
											? '新增中...'
											: closureDates.length > 1
												? `新增 ${closureDates.length} 天公休`
												: '新增公休'}
									</button>
								</div>
							</section>

							<section class="admin-panel overflow-hidden" in:fly={{ y: 12, duration: 280, easing: cubicOut }}>
								<div class="flex items-center gap-3 border-b border-[#F1ECE4] px-5 py-5 sm:px-6">
									<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FBF3EA] text-[#B2723E] ring-1 ring-[#ECD6BF]/80">
										{@render navIcon('agenda')}
									</span>
									<div>
										<h2 class="text-lg font-bold text-[#2B2D30] sm:text-xl">已設定的公休</h2>
										<p class="mt-0.5 text-xs text-[#848990]">待生效 {upcomingClosures.length} 筆</p>
									</div>
								</div>

								<div class="p-5 sm:p-6">
									{#if upcomingClosures.length > 0}
										<div class="divide-y divide-[#F1ECE4]">
											{#each upcomingClosures as closure (closure.id)}
												<div class="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0" in:fade>
													<div class="min-w-0">
														<div class="flex flex-wrap items-center gap-2">
															<p class="text-sm font-bold tabular-nums text-[#2B2D30]">{closure.date}</p>
															{#if closure.startTime && closure.endTime}
																<span class="rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-2.5 py-0.5 text-xs font-medium tabular-nums text-[#3F6686]">
																	{formatTime12h(closure.startTime)}～{formatTime12h(closure.endTime)}
																</span>
															{:else}
																<span class="rounded-full border border-[#EBCFD2] bg-[#FAF0F1] px-2.5 py-0.5 text-xs font-medium text-[#B05E65]">
																	整天公休
																</span>
															{/if}
														</div>
														{#if closure.reason}
															<p class="mt-1 text-xs text-[#5E636A]">{closure.reason}</p>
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
										<div class="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] px-4 py-10 text-center text-sm text-[#5E636A]">
											目前沒有設定公休
										</div>
									{/if}

									{#if pastClosures.length > 0}
										<div class="mt-6 border-t border-[#F1ECE4] pt-4">
											<p class="text-xs font-medium text-[#848990]">已過期公休</p>
											<div class="mt-2.5 divide-y divide-[#F1ECE4]">
												{#each pastClosures as closure (closure.id)}
													<div class="flex items-center justify-between py-2.5 opacity-65">
														<div>
															<p class="text-xs font-medium tabular-nums text-[#5E636A]">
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

					<!-- 6. 公告與專欄 (Owner Only) -->
					{:else if activeTab === 'content' && isOwner}
						<section class="admin-panel overflow-hidden" in:fly={{ y: 12, duration: 240, easing: cubicOut }}>
							<div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECE4] px-5 py-5 sm:px-6">
								<div class="flex items-center gap-3">
									<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2EFF9] text-[#6A5D93] ring-1 ring-[#D7D0EA]/80">
										{@render navIcon('content')}
									</span>
									<div>
										<h2 class="text-lg font-bold text-[#2B2D30] sm:text-xl">公告與髮藝專欄</h2>
										<p class="mt-0.5 text-xs text-[#848990]">同步發佈至官網首頁公告與髮藝知識專欄</p>
									</div>
								</div>

								<div class="flex rounded-full bg-[#F4F0E8] p-1">
									<button
										type="button"
										class={`rounded-full px-4 py-1.5 text-xs font-medium transition-all sm:text-sm ${
											contentMode === 'announcements'
												? 'bg-[#6A5D93] text-white shadow-2xs'
												: 'text-[#5E636A] hover:text-[#2B2D30]'
										}`}
										onclick={() => (contentMode = 'announcements')}
									>
										最新公告
									</button>
									<button
										type="button"
										class={`rounded-full px-4 py-1.5 text-xs font-medium transition-all sm:text-sm ${
											contentMode === 'articles'
												? 'bg-[#6A5D93] text-white shadow-2xs'
												: 'text-[#5E636A] hover:text-[#2B2D30]'
										}`}
										onclick={() => (contentMode = 'articles')}
									>
										髮藝專欄
									</button>
								</div>
							</div>

							<div class="p-5 sm:p-6">
								{#if contentError}
									<p class="mb-4 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-3 text-sm text-[#B05E65]">
										{contentError}
									</p>
								{/if}

								{#if contentMode === 'announcements'}
									<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
										<div class="rounded-2xl bg-[#FAF8F4] p-5">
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
														class="flex-1 rounded-xl bg-[#6A5D93] px-6 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#584C7D] disabled:opacity-50"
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
															class="rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5 text-sm font-medium text-[#5E636A] hover:bg-[#F4F0E8]"
														>
															取消
														</button>
													{/if}
												</div>
											</div>
										</div>

										<div class="divide-y divide-[#F1ECE4]">
											{#each announcementRecords as item (item.id)}
												<div class="py-3.5 first:pt-0 last:pb-0">
													<div class="flex items-start justify-between gap-3">
														<p class="line-clamp-3 text-sm leading-relaxed whitespace-pre-line text-[#2B2D30]">
															{item.content}
														</p>
														<div class="flex shrink-0 gap-2">
															<button
																type="button"
																onclick={() => editAnnouncement(item)}
																class="rounded-lg border border-[#E5E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#5E636A] hover:text-[#2B2D30]"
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
												<div class="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] px-4 py-10 text-center text-sm text-[#5E636A]">
													目前沒有公告
												</div>
											{/each}
										</div>
									</div>
								{:else}
									<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
										<div class="rounded-2xl bg-[#FAF8F4] p-5">
											<h3 class="font-bold text-[#2B2D30]">
												{articleEditingId ? '編輯文章' : '新增文章'}
											</h3>
											<div class="mt-4 space-y-3">
												<label class="block">
													<span class="text-xs font-medium text-[#5E636A]">文章標題</span>
													<input
														type="text"
														bind:value={articleTitle}
														class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5 text-sm text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
													/>
												</label>
												<label class="block">
													<span class="text-xs font-medium text-[#5E636A]">文章摘要</span>
													<textarea
														bind:value={articleExcerpt}
														rows="3"
														class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5 text-sm text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
													></textarea>
												</label>
												<label class="block">
													<span class="text-xs font-medium text-[#5E636A]">文章內文</span>
													<textarea
														bind:value={articleContent}
														rows="7"
														class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5 text-sm text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
													></textarea>
												</label>
												<div class="flex gap-2">
													<button
														type="button"
														onclick={saveArticle}
														disabled={contentSubmitting}
														class="flex-1 rounded-xl bg-[#6A5D93] px-6 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#584C7D] disabled:opacity-50"
													>
														{contentSubmitting ? '發布中...' : articleEditingId ? '更新文章' : '發布文章'}
													</button>
													{#if articleEditingId}
														<button
															type="button"
															onclick={resetArticleForm}
															class="rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5 text-sm font-medium text-[#5E636A] hover:bg-[#F4F0E8]"
														>
															取消
														</button>
													{/if}
												</div>
											</div>
										</div>

										<div class="divide-y divide-[#F1ECE4]">
											{#each articleRecords as item (item.id)}
												<div class="py-3.5 first:pt-0 last:pb-0">
													<div class="flex items-start justify-between gap-3">
														<div class="min-w-0">
															<p class="font-bold text-[#2B2D30]">{item.title}</p>
															<p class="mt-1 text-sm text-[#5E636A]">{item.excerpt}</p>
														</div>
														<div class="flex shrink-0 gap-2">
															<button
																type="button"
																onclick={() => editArticle(item)}
																class="rounded-lg border border-[#E5E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#5E636A] hover:text-[#2B2D30]"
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
												<div class="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] px-4 py-10 text-center text-sm text-[#5E636A]">
													目前沒有文章
												</div>
											{/each}
										</div>
									</div>
								{/if}
							</div>
						</section>

					<!-- 7. 店家設定 (Owner Only) -->
					{:else if activeTab === 'settings' && isOwner}
						<div class="grid gap-5 lg:grid-cols-2 lg:items-start">
							<section class="admin-panel overflow-hidden" in:fly={{ y: 12, duration: 240, easing: cubicOut }}>
								<div class="flex items-center gap-3 border-b border-[#F1ECE4] px-5 py-5 sm:px-6">
									<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F6F1EC] text-[#735E4D] ring-1 ring-[#E3D7CB]/80">
										{@render navIcon('catalog')}
									</span>
									<div>
										<h2 class="text-lg font-bold text-[#2B2D30] sm:text-xl">收款方式與門市資訊</h2>
										<p class="mt-0.5 text-xs text-[#848990]">
											現金預設啟用；LINE Pay 申請通過後開啟即可使用。
										</p>
									</div>
								</div>

								<div class="p-5 sm:p-6">
									{#if settingsMessage}
										<p class="mb-4 rounded-xl border border-[#C9DAE8] bg-[#EDF3F8] px-4 py-2.5 text-sm text-[#3F6686]">
											{settingsMessage}
										</p>
									{/if}

									{#if shopSettings}
										<div class="divide-y divide-[#F1ECE4]">
											<div class="flex items-center justify-between gap-3 pb-3.5">
												<div class="flex items-center gap-3">
													<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F1EC] text-xs font-bold text-[#735E4D]">
														現
													</span>
													<div>
														<p class="text-sm font-bold text-[#2B2D30]">現金收款</p>
														<p class="text-xs text-[#848990]">預設啟用，每日打烊可核對現金金額</p>
													</div>
												</div>
												<span class="shrink-0 rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-medium text-[#3F6686]">
													預設啟用
												</span>
											</div>

											<div class="flex items-center justify-between gap-3 py-3.5">
												<div class="flex items-center gap-3">
													<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EDF3F8] text-xs font-bold text-[#3F6686]">
														LP
													</span>
													<div>
														<p class="text-sm font-bold text-[#2B2D30]">LINE Pay</p>
														<p class="text-xs text-[#848990]">申請完成後打開開關即可於結帳選擇</p>
													</div>
												</div>
												<WarmToggle
													checked={shopSettings.enableLinePay}
													disabled={settingsSaving}
													tone="blue"
													ariaLabel="啟用 LINE Pay"
													onclick={() =>
														saveShopSettings({ enableLinePay: !shopSettings?.enableLinePay })}
												/>
											</div>

											<div class="flex items-center justify-between gap-3 pt-3.5">
												<div class="flex items-center gap-3">
													<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBF3EA] text-xs font-bold text-[#B2723E]">
														轉
													</span>
													<div>
														<p class="text-sm font-bold text-[#2B2D30]">銀行轉帳</p>
														<p class="text-xs text-[#848990]">客人網銀轉帳時可於結帳標記</p>
													</div>
												</div>
												<WarmToggle
													checked={shopSettings.enableTransfer}
													disabled={settingsSaving}
													tone="blue"
													ariaLabel="啟用銀行轉帳"
													onclick={() =>
														saveShopSettings({ enableTransfer: !shopSettings?.enableTransfer })}
												/>
											</div>
										</div>

										<div class="mt-5 space-y-3.5 border-t border-[#F1ECE4] pt-5">
											<label class="block">
												<span class="text-xs font-medium text-[#5E636A]">店家名稱</span>
												<input
													type="text"
													bind:value={settingsName}
													class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:border-[#9A8472] focus:bg-white focus:outline-none"
												/>
											</label>
											<label class="block">
												<span class="text-xs font-medium text-[#5E636A]">門市地址</span>
												<input
													type="text"
													bind:value={settingsAddress}
													class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:border-[#9A8472] focus:bg-white focus:outline-none"
												/>
											</label>
											<div class="flex justify-end pt-1">
												<button
													type="button"
													disabled={settingsSaving}
													onclick={() =>
														saveShopSettings({ name: settingsName, address: settingsAddress })}
													class="rounded-xl bg-[#3F6686] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#325470] disabled:opacity-50"
												>
													{settingsSaving ? '儲存中…' : '儲存門市基本資料'}
												</button>
											</div>
										</div>
									{/if}
								</div>
							</section>

							<section class="admin-panel overflow-hidden" in:fly={{ y: 12, duration: 280, easing: cubicOut }}>
								<div class="flex items-center gap-3 border-b border-[#F1ECE4] px-5 py-5 sm:px-6">
									<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EDF3F8] text-[#3F6686] ring-1 ring-[#C9DAE8]/80">
										{@render navIcon('settings')}
									</span>
									<div>
										<h2 class="text-lg font-bold text-[#2B2D30] sm:text-xl">櫃檯電腦登入帳號管理</h2>
										<p class="mt-0.5 text-xs text-[#848990]">
											為店內櫃檯電腦或老闆／設計師建立帳號密碼
										</p>
									</div>
								</div>

								<div class="p-5 sm:p-6">
									{#if accountMessage}
										<p class="mb-4 rounded-xl border border-[#C9DAE8] bg-[#EDF3F8] px-4 py-2.5 text-sm text-[#3F6686]">
											{accountMessage}
										</p>
									{/if}

									<div class="space-y-3 rounded-2xl bg-[#FAF8F4] p-4 sm:p-5">
										<h3 class="text-sm font-bold text-[#2B2D30]">新增或重設帳號密碼</h3>
										<div class="grid gap-3 sm:grid-cols-2">
											<label class="block">
												<span class="text-xs font-medium text-[#5E636A]">登入帳號（英文／數字）</span>
												<input
													type="text"
													bind:value={accountUsername}
													placeholder="例如：jo-counter"
													class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-white px-3.5 py-2.5 text-sm"
												/>
											</label>
											<label class="block">
												<span class="text-xs font-medium text-[#5E636A]">顯示名稱</span>
												<input
													type="text"
													bind:value={accountDisplayName}
													placeholder="例如：櫃檯電腦 / 老闆"
													class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-white px-3.5 py-2.5 text-sm"
												/>
											</label>
										</div>
										<div class="grid gap-3 sm:grid-cols-2">
											<label class="block">
												<span class="text-xs font-medium text-[#5E636A]">密碼（至少 6 碼）</span>
												<input
													type="password"
													bind:value={accountPassword}
													placeholder="輸入新密碼"
													class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-white px-3.5 py-2.5 text-sm"
												/>
											</label>
											<div class="block">
												<span class="text-xs font-medium text-[#5E636A]">角色權限</span>
												<WarmSelect
													bind:value={accountRole}
													options={accountRoleOptions}
													ariaLabel="角色權限"
													class="mt-1"
												/>
											</div>
										</div>
										{#if accountRole === 'stylist'}
											<div class="block">
												<span class="text-xs font-medium text-[#5E636A]">綁定設計師身份（登入後僅見該設計師個人業績）</span>
												<WarmSelect
													bind:value={accountStylistId}
													options={accountStylistOptions}
													ariaLabel="綁定設計師"
													class="mt-1"
												/>
											</div>
										{/if}
										<div class="flex justify-end pt-1">
											<button
												type="button"
												disabled={accountSaving}
												onclick={saveCounterAccount}
												class="rounded-xl bg-[#3F6686] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#325470] disabled:opacity-50"
											>
												{accountSaving ? '儲存中…' : '儲存帳號設定'}
											</button>
										</div>
									</div>

									<div class="mt-5">
										<p class="text-xs font-bold tracking-[0.12em] text-[#848990] uppercase">
											已建立帳號（{adminAccounts.length}）
										</p>
										<div class="mt-2.5 divide-y divide-[#F1ECE4]">
											{#each adminAccounts as acc (acc.id)}
												<div class="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0">
													<div class="flex min-w-0 items-center gap-3">
														<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EDF3F8] text-xs font-bold text-[#3F6686]">
															{acc.displayName.slice(0, 1)}
														</span>
														<div class="min-w-0">
															<p class="truncate text-sm font-bold text-[#2B2D30]">
																{acc.displayName}
																<span class="ml-1 text-xs font-normal text-[#848990]">({acc.username})</span>
															</p>
															<p class="text-xs text-[#848990]">
																{#if acc.role === 'owner'}
																	老闆 · 完整管理與總營收
																{:else if acc.stylistName}
																	設計師 · 綁定「{acc.stylistName}」
																{:else}
																	設計師 · 尚未綁定設計師名稱
																{/if}
															</p>
														</div>
													</div>
													<WarmToggle
														checked={acc.isActive}
														tone="blue"
														ariaLabel={`${acc.displayName} 啟用狀態`}
														onclick={() => toggleAccountActive(acc)}
													/>
												</div>
											{:else}
												<p class="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] p-6 text-center text-xs text-[#848990]">
													目前尚未建立資料庫櫃檯帳號（可由上方表單建立，或於環境變數設定引導帳密）。
												</p>
											{/each}
										</div>
									</div>
								</div>
							</section>
						</div>
					{/if}
				</main>
			</div>
		</div>
	{:else}
		<main class="flex min-h-[calc(100vh-4px)] items-center justify-center px-4 py-10">
			{#if authState === 'needs-session' && loading}
				<div class="admin-panel mx-auto w-full max-w-md px-6 py-16 text-center" in:fade>
					<div class="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EDF3F8]">
						<div class="h-7 w-7 animate-spin rounded-full border-[3px] border-[#5B85A6] border-t-transparent"></div>
					</div>
					<h2 class="text-xl font-bold text-[#2B2D30]">正在驗證管理員身分</h2>
					<p class="mt-2.5 text-sm leading-relaxed text-[#5E636A]">
						系統正在確認您的登入授權，請稍候。
					</p>
					{#if syncingSession}
						<p class="mt-4 text-xs font-medium tracking-[0.2em] text-[#848990]">SYNCING SESSION</p>
					{/if}
				</div>
			{:else if authState === 'needs-session'}
				<div class="admin-panel mx-auto w-full max-w-md p-7 sm:p-9" in:fly={{ y: 12, duration: 250 }}>
					<div class="flex items-center gap-3.5">
						<div
							class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5B85A6] via-[#8E82B5] to-[#D4848A] text-base font-bold tracking-wider text-white shadow-xs"
							aria-hidden="true"
						>
							{shopMonogram}
						</div>
						<div>
							<span class="inline-flex items-center rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-2.5 py-0.5 text-[11px] font-medium text-[#3F6686]">
								櫃檯電腦・手機管理登入
							</span>
							<h2 class="mt-1 text-xl font-bold text-[#2B2D30] sm:text-2xl">
								{shopDisplayName} 營業後台
							</h2>
						</div>
					</div>
					<p class="mt-3 text-sm leading-relaxed text-[#5E636A]">
						{lineEnabled
							? '櫃檯電腦可直接輸入店家帳號密碼，或使用已授權的 LINE 管理員帳號登入。'
							: '請輸入您在開通門市或店家設定中建立的管理帳號與密碼。'}
					</p>

					{#if error}
						<div class="mt-4 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-3 text-sm text-[#B05E65]">
							{error}
						</div>
					{/if}
					{#if loginError}
						<div class="mt-4 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-3 text-sm text-[#B05E65]">
							{loginError}
						</div>
					{/if}

					<form
						class="mt-6 space-y-4"
						onsubmit={(e) => {
							e.preventDefault();
							handlePasswordLogin();
						}}
					>
						<label class="block">
							<span class="text-xs font-medium text-[#5E636A]">店家管理帳號</span>
							<input
								type="text"
								autocomplete="username"
								placeholder="請輸入帳號"
								bind:value={loginUsername}
								class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 text-base text-[#2B2D30] placeholder:text-[#848990] transition-colors focus:border-[#9A8472] focus:bg-white focus:ring-2 focus:ring-[#9A8472]/15 focus:outline-none"
							/>
						</label>

						<label class="block">
							<span class="text-xs font-medium text-[#5E636A]">密碼</span>
							<input
								type="password"
								autocomplete="current-password"
								placeholder="請輸入密碼"
								bind:value={loginPassword}
								class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 text-base text-[#2B2D30] placeholder:text-[#848990] transition-colors focus:border-[#9A8472] focus:bg-white focus:ring-2 focus:ring-[#9A8472]/15 focus:outline-none"
							/>
						</label>

						<button
							type="submit"
							disabled={loginBusy}
							class="w-full rounded-2xl bg-[#3F6686] px-6 py-3.5 text-base font-medium text-white shadow-xs transition-colors hover:bg-[#325470] disabled:opacity-50"
						>
							{loginBusy ? '登入中…' : '登入管理後台'}
						</button>
					</form>

					{#if lineEnabled}
						<div class="my-5 flex items-center gap-3">
							<div class="h-px flex-1 bg-[#EFEBE3]"></div>
							<span class="text-xs text-[#848990]">或</span>
							<div class="h-px flex-1 bg-[#EFEBE3]"></div>
						</div>

						<button
							type="button"
							onclick={retryLineLogin}
							class="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#C9DAE8] bg-[#EDF3F8] px-5 py-3 text-sm font-medium text-[#3F6686] transition-colors hover:bg-[#E1ECF5]"
						>
							使用 LINE 管理員帳號登入
						</button>

						{#if !data.hasPasswordLoginConfigured}
							<p class="mt-4 rounded-xl bg-[#FAF8F4] px-3.5 py-2.5 text-xs leading-relaxed text-[#848990]">
								尚未建立櫃檯密碼帳號？請先用 LINE 管理員帳號登入後，至「店家設定」建立櫃檯電腦帳密。
							</p>
						{/if}
					{/if}
				</div>
			{:else if authState === 'error'}
				<div class="admin-panel mx-auto w-full max-w-lg p-8 text-center" in:scale={{ duration: 250 }}>
					<span class="inline-flex rounded-full border border-[#ECD6BF] bg-[#FBF3EA] px-3 py-1 text-xs font-medium text-[#B2723E]">
						連線異常
					</span>
					<h2 class="mt-3 text-2xl font-bold text-[#2B2D30]">後台暫時無法載入</h2>
					<p class="mt-2.5 text-sm leading-relaxed text-[#5E636A]">{error}</p>
					<button
						type="button"
						onclick={() => window.location.reload()}
						class="mt-6 rounded-2xl bg-[#3F6686] px-6 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#325470]"
					>
						重新載入
					</button>
				</div>
			{:else if authState === 'forbidden'}
				<div class="admin-panel mx-auto w-full max-w-lg p-8 text-center" in:scale={{ duration: 250 }}>
					<div class="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#EBCFD2] bg-[#FAF0F1] text-[#B05E65]">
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
						如果你已經加入白名單，請確認目前使用的是同一個 LINE 帳號，或改用櫃檯帳號登入。
					</p>
					<div class="mt-6 w-full rounded-2xl border border-[#ECD6BF] bg-[#FBF3EA] px-4 py-3 text-left">
						<p class="text-[11px] font-medium tracking-[0.2em] text-[#B2723E] uppercase">LINE User ID</p>
						<p class="mt-1 font-mono text-sm break-all text-[#2B2D30]">{data.lineUserId}</p>
					</div>
					<button
						type="button"
						onclick={handleLogout}
						class="mt-5 rounded-xl border border-[#E5E0D8] bg-white px-5 py-2.5 text-sm font-medium text-[#2B2D30] hover:bg-[#F4F0E8]"
					>
						改用其他帳號登入
					</button>
				</div>
			{:else}
				<div class="admin-panel mx-auto w-full max-w-md px-6 py-16 text-center" in:fade>
					<div class="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EDF3F8]">
						<div class="h-7 w-7 animate-spin rounded-full border-[3px] border-[#5B85A6] border-t-transparent"></div>
					</div>
					<h2 class="text-xl font-bold text-[#2B2D30]">正在確認管理員權限</h2>
					<p class="mt-2.5 text-sm leading-relaxed text-[#5E636A]">
						在確認完成前，後台資料不會顯示。
					</p>
				</div>
			{/if}
		</main>
	{/if}
</div>

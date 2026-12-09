<script lang="ts" module>
	import type { CatalogCategory, CatalogItemType } from '$lib/server/pos';

	export type PosDraftLine = {
		key: string;
		catalogItemId: string | null;
		itemType: CatalogItemType;
		category: CatalogCategory;
		itemName: string;
		quantity: number;
		unitPrice: number;
	};

	export type PosDraft = {
		appointmentId?: string | null;
		customerId?: string | null;
		lineUserId?: string | null;
		appointmentLabel: string;
		customerName: string;
		customerPhone: string | null;
		stylistId: string;
		note: string;
		items: PosDraftLine[];
	};
</script>

<script lang="ts">
	import { page } from '$app/state';
	import { slide } from 'svelte/transition';
	import WarmSelect, { type WarmSelectOption } from '$lib/components/WarmSelect.svelte';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';
	import type { CustomerRecord } from '$lib/server/customers';
	import type { PaymentMethod, PosDashboardReport, TransactionWithItems } from '$lib/server/pos';
	import type {
		CatalogItemRecord,
		ShopSettingsRecord,
		StylistRecord
	} from '$lib/server/shop';

	let {
		catalogItems,
		stylists,
		shopSettings,
		customers = [],
		actorRole = 'owner',
		actorStylistId = null,
		draft = null,
		reportDate,
		reportMonth,
		onClearDraft,
		onCompleted,
		onGoSettings,
		onGoStats
	}: {
		catalogItems: CatalogItemRecord[];
		stylists: StylistRecord[];
		shopSettings: ShopSettingsRecord | null;
		customers?: CustomerRecord[];
		actorRole?: 'owner' | 'stylist';
		actorStylistId?: string | null;
		draft?: PosDraft | null;
		reportDate?: string;
		reportMonth?: string;
		onClearDraft: () => void;
		onCompleted: (result: {
			transaction: TransactionWithItems;
			report: PosDashboardReport;
			customers?: CustomerRecord[];
		}) => void;
		onGoSettings: () => void;
		onGoStats: () => void;
	} = $props();

	const basePath = $derived((page.data?.shopContext as PublicShopContext | undefined)?.basePath || '');
	const lockedStylist = $derived(
		actorRole === 'stylist' && actorStylistId
			? stylists.find((s) => s.id === actorStylistId) ?? null
			: null
	);

	const categoryGroupsMeta: {
		key: CatalogCategory;
		label: string;
		dotClass: string;
		activeFilterClass: string;
		activeTileClass: string;
		tileHoverClass: string;
		badgeClass: string;
	}[] = [
		{
			key: 'cut',
			label: '剪髮',
			dotClass: 'bg-[#5B85A6]',
			activeFilterClass: 'bg-[#5B85A6] text-white shadow-2xs',
			activeTileClass: 'border-[#5B85A6] bg-[#EDF3F8]/80',
			tileHoverClass: 'hover:border-[#5B85A6]/70 hover:bg-[#EDF3F8]/40',
			badgeClass: 'bg-[#3F6686] text-white'
		},
		{
			key: 'color',
			label: '染燙',
			dotClass: 'bg-[#DB9B66]',
			activeFilterClass: 'bg-[#DB9B66] text-white shadow-2xs',
			activeTileClass: 'border-[#DB9B66] bg-[#FBF3EA]/85',
			tileHoverClass: 'hover:border-[#DB9B66]/70 hover:bg-[#FBF3EA]/45',
			badgeClass: 'bg-[#B2723E] text-white'
		},
		{
			key: 'care',
			label: '護髮・頭皮',
			dotClass: 'bg-[#9A8472]',
			activeFilterClass: 'bg-[#9A8472] text-white shadow-2xs',
			activeTileClass: 'border-[#9A8472] bg-[#F6F1EC]/90',
			tileHoverClass: 'hover:border-[#9A8472]/70 hover:bg-[#F6F1EC]/55',
			badgeClass: 'bg-[#735E4D] text-white'
		},
		{
			key: 'product',
			label: '店販商品',
			dotClass: 'bg-[#8E82B5]',
			activeFilterClass: 'bg-[#8E82B5] text-white shadow-2xs',
			activeTileClass: 'border-[#8E82B5] bg-[#F2EFF9]/85',
			tileHoverClass: 'hover:border-[#8E82B5]/70 hover:bg-[#F2EFF9]/45',
			badgeClass: 'bg-[#6A5D93] text-white'
		}
	];

	const dotClassByCategory: Record<CatalogCategory, string> = {
		cut: 'bg-[#5B85A6]',
		color: 'bg-[#DB9B66]',
		care: 'bg-[#9A8472]',
		product: 'bg-[#8E82B5]'
	};

	const paymentLabelMap: Record<PaymentMethod, string> = {
		cash: '現金',
		line_pay: 'LINE Pay',
		transfer: '銀行轉帳'
	};

	const customCategoryOptions: readonly WarmSelectOption<CatalogCategory>[] = [
		{ value: 'cut', label: '剪髮' },
		{ value: 'color', label: '染燙' },
		{ value: 'care', label: '護髮・頭皮' },
		{ value: 'product', label: '店販商品' }
	];

	let lineSeed = 0;
	const nextLineKey = () => `pos-line-${++lineSeed}`;

	const activeStylists = $derived(stylists.filter((s) => s.isActive));
	const activeCatalogItems = $derived(catalogItems.filter((item) => item.isActive));
	const groupedCatalog = $derived(
		categoryGroupsMeta
			.map((meta) => ({
				...meta,
				items: activeCatalogItems.filter((item) => item.category === meta.key)
			}))
			.filter((group) => group.items.length > 0)
	);

	let categoryFilter = $state<'all' | CatalogCategory>('all');
	const visibleCatalogGroups = $derived(
		categoryFilter === 'all'
			? groupedCatalog
			: groupedCatalog.filter((group) => group.key === categoryFilter)
	);

	const stylistOptions = $derived<WarmSelectOption<string>[]>([
		{ value: '', label: '不指定設計師' },
		...activeStylists.map((s) => ({ value: s.id, label: s.name }))
	]);

	const enabledPaymentMethods = $derived.by(() => {
		const methods: PaymentMethod[] = ['cash'];
		if (shopSettings?.enableLinePay) methods.push('line_pay');
		if (shopSettings?.enableTransfer) methods.push('transfer');
		return methods;
	});

	let appointmentId = $state<string | null>(null);
	let customerId = $state<string | null>(null);
	let lineUserId = $state<string | null>(null);
	let customerName = $state('');
	let customerPhone = $state('');
	let stylistId = $state('');
	let paymentMethod = $state<PaymentMethod>('cash');
	let adjustment = $state(0);
	let note = $state('');
	let cartLines = $state<PosDraftLine[]>([]);

	// Progressive disclosure states
	let showCustomItemForm = $state(false);
	let showAdjustmentPanel = $state(false);
	let showNotePanel = $state(false);

	// Ad-hoc custom item quick add
	let customItemName = $state('');
	let customItemPrice = $state(0);
	let customItemCategory = $state<CatalogCategory>('care');

	let submitting = $state(false);
	let submitError = $state('');
	let lastCompletedTx = $state<TransactionWithItems | null>(null);
	let appliedDraftKey = $state<string | null>(null);

	const normalizePhoneClient = (phone?: string | null) =>
		typeof phone === 'string' ? phone.replace(/[\s\-()]/g, '').trim() : '';

	const matchedCustomer = $derived.by(() => {
		if (customerId) {
			const byId = customers.find((c) => c.id === customerId);
			if (byId) return byId;
		}
		if (lineUserId) {
			const byLine = customers.find((c) => c.lineUserId === lineUserId);
			if (byLine) return byLine;
		}
		const normPhone = normalizePhoneClient(customerPhone);
		if (normPhone) {
			const byPhone = customers.find((c) => normalizePhoneClient(c.phone) === normPhone);
			if (byPhone) return byPhone;
		}
		const cleanName = customerName.trim();
		if (cleanName && cleanName !== '現場客') {
			const byName = customers.find((c) => c.name === cleanName);
			if (byName) return byName;
		}
		return null;
	});

	$effect(() => {
		const nextKey = draft
			? draft.appointmentId || `cust:${draft.customerId || draft.customerName}`
			: null;
		if (draft && nextKey && nextKey !== appliedDraftKey) {
			appliedDraftKey = nextKey;
			appointmentId = draft.appointmentId ?? null;
			customerId = draft.customerId ?? null;
			lineUserId = draft.lineUserId ?? null;
			customerName = draft.customerName;
			customerPhone = draft.customerPhone || '';
			stylistId = draft.stylistId || activeStylists[0]?.id || '';
			note = draft.note || '';
			cartLines = draft.items.map((item) => ({ ...item, key: item.key || nextLineKey() }));
			adjustment = 0;
			paymentMethod = 'cash';
			showAdjustmentPanel = false;
			showNotePanel = Boolean(draft.note?.trim());
			submitError = '';
			lastCompletedTx = null;
		} else if (!draft && appliedDraftKey !== null) {
			appliedDraftKey = null;
			appointmentId = null;
			customerId = null;
			lineUserId = null;
		}
	});

	$effect(() => {
		if (lockedStylist) {
			stylistId = lockedStylist.id;
			return;
		}
		if (!stylistId && !draft && activeStylists.length === 1) {
			stylistId = activeStylists[0].id;
		}
	});

	const subtotal = $derived(
		cartLines.reduce(
			(sum, line) => sum + Math.max(1, line.quantity) * Math.max(0, line.unitPrice),
			0
		)
	);
	const totalAmount = $derived(Math.max(0, subtotal + Math.round(Number(adjustment) || 0)));
	const totalItemCount = $derived(
		cartLines.reduce((sum, line) => sum + Math.max(1, line.quantity), 0)
	);

	const addCatalogItemToCart = (item: CatalogItemRecord) => {
		lastCompletedTx = null;
		submitError = '';
		const existingIndex = cartLines.findIndex(
			(line) => line.catalogItemId === item.id && line.unitPrice === item.defaultPrice
		);
		if (existingIndex >= 0) {
			cartLines = cartLines.map((line, idx) =>
				idx === existingIndex ? { ...line, quantity: line.quantity + 1 } : line
			);
			return;
		}
		cartLines = [
			...cartLines,
			{
				key: nextLineKey(),
				catalogItemId: item.id,
				itemType: item.itemType,
				category: item.category,
				itemName: item.name,
				quantity: 1,
				unitPrice: item.defaultPrice
			}
		];
	};

	const addCustomItemToCart = () => {
		const name = customItemName.trim();
		if (!name) {
			submitError = '請輸入臨時項目名稱';
			return;
		}
		lastCompletedTx = null;
		submitError = '';
		cartLines = [
			...cartLines,
			{
				key: nextLineKey(),
				catalogItemId: null,
				itemType: customItemCategory === 'product' ? 'product' : 'service',
				category: customItemCategory,
				itemName: name,
				quantity: 1,
				unitPrice: Math.max(0, Math.round(Number(customItemPrice) || 0))
			}
		];
		customItemName = '';
		customItemPrice = 0;
		showCustomItemForm = false;
	};

	const updateLineQty = (key: string, delta: number) => {
		cartLines = cartLines.map((line) =>
			line.key === key ? { ...line, quantity: Math.max(1, line.quantity + delta) } : line
		);
	};

	const updateLinePrice = (key: string, rawVal: string) => {
		const parsed = Math.max(0, Math.round(Number(rawVal) || 0));
		cartLines = cartLines.map((line) => (line.key === key ? { ...line, unitPrice: parsed } : line));
	};

	const removeLine = (key: string) => {
		cartLines = cartLines.filter((line) => line.key !== key);
	};

	const resetForNextOrder = () => {
		if (draft) {
			onClearDraft();
		}
		appliedDraftKey = null;
		appointmentId = null;
		customerId = null;
		lineUserId = null;
		customerName = '';
		customerPhone = '';
		note = '';
		cartLines = [];
		adjustment = 0;
		paymentMethod = 'cash';
		showCustomItemForm = false;
		showAdjustmentPanel = false;
		showNotePanel = false;
		submitError = '';
	};

	const submitCheckout = async () => {
		submitError = '';
		if (cartLines.length === 0) {
			submitError = '請先點選至少一項服務或商品';
			return;
		}
		submitting = true;
		try {
			const res = await fetch(shopHref(basePath, '/api/admin/transactions'), {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					appointmentId,
					customerId: customerId || matchedCustomer?.id || null,
					lineUserId: lineUserId || matchedCustomer?.lineUserId || null,
					customerName: customerName.trim() || '現場客',
					customerPhone: customerPhone.trim() || null,
					stylistId: stylistId || null,
					paymentMethod,
					adjustment: Math.round(Number(adjustment) || 0),
					note: note.trim() || null,
					items: cartLines.map((line) => ({
						catalogItemId: line.catalogItemId,
						itemType: line.itemType,
						category: line.category,
						itemName: line.itemName,
						quantity: Math.max(1, line.quantity),
						unitPrice: Math.max(0, Math.round(Number(line.unitPrice) || 0))
					})),
					reportDate,
					reportMonth
				})
			});

			const json = (await res.json()) as {
				success: boolean;
				message?: string;
				transaction?: TransactionWithItems;
				report?: PosDashboardReport;
				customers?: CustomerRecord[];
			};

			if (!res.ok || !json.success || !json.transaction || !json.report) {
				submitError = json.message || '結帳失敗，請稍後再試';
				return;
			}

			lastCompletedTx = json.transaction;
			resetForNextOrder();
			onCompleted({
				transaction: json.transaction,
				report: json.report,
				customers: json.customers
			});
		} catch {
			submitError = '結帳連線失敗，請稍後再試';
		} finally {
			submitting = false;
		}
	};
</script>

<div class="space-y-4">
	{#if lastCompletedTx}
		<div
			class="admin-panel flex flex-wrap items-center justify-between gap-3 border-[#C9DAE8] bg-[#EDF3F8]/90 px-5 py-3.5"
			in:slide={{ duration: 180 }}
		>
			<div class="flex items-center gap-3">
				<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#3F6686] text-white shadow-xs">
					<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true">
						<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
					</svg>
				</span>
				<div>
					<p class="text-sm font-bold text-[#2B2D30]">
						已結帳 {lastCompletedTx?.customerName || ''} ・
						<span class="tabular-nums text-[#3F6686]">
							NT$ {(lastCompletedTx?.totalAmount ?? 0).toLocaleString()}
						</span>
						{#if lastCompletedTx?.paymentMethod}
							<span class="ml-1.5 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-[#3F6686]">
								{paymentLabelMap[lastCompletedTx.paymentMethod]}
							</span>
						{/if}
					</p>
					<p class="mt-0.5 text-xs text-[#5E636A]">
						實收已計入當日與當月營業額，可繼續為下一位客人結帳。
					</p>
				</div>
			</div>
			<div class="flex items-center gap-2">
				<button
					type="button"
					onclick={onGoStats}
					class="rounded-xl border border-[#C9DAE8] bg-white px-3.5 py-1.5 text-xs font-medium text-[#3F6686] transition-colors hover:bg-[#F7FAFC]"
				>
					查看營業統計
				</button>
				<button
					type="button"
					onclick={() => (lastCompletedTx = null)}
					class="rounded-xl bg-[#3F6686] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#325470]"
				>
					關閉
				</button>
			</div>
		</div>
	{/if}

	<div class="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)] lg:items-start">
		<!-- Left: Clean Categorized Catalog Selector -->
		<section class="admin-panel overflow-hidden">
			<div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECE4] px-5 py-4 sm:px-6">
				<div>
					<h2 class="text-lg font-bold text-[#2B2D30]">點選服務項目</h2>
					<p class="mt-0.5 text-xs text-[#848990]">點一下加入右側結帳單</p>
				</div>

				<button
					type="button"
					onclick={() => (showCustomItemForm = !showCustomItemForm)}
					class={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
						showCustomItemForm
							? 'border-[#E3D7CB] bg-[#F6F1EC] text-[#735E4D]'
							: 'border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-white hover:text-[#2B2D30]'
					}`}
				>
					{showCustomItemForm ? '收合自訂項目' : '+ 自訂項目'}
				</button>
			</div>

			{#if showCustomItemForm}
				<div
					class="border-b border-[#EFEAE2] bg-[#FAF8F4] px-5 py-4 sm:px-6"
					transition:slide={{ duration: 160 }}
				>
					<p class="text-xs font-bold text-[#735E4D]">加入臨時／自訂收費項目</p>
					<div class="mt-2.5 grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_136px]">
						<input
							type="text"
							bind:value={customItemName}
							placeholder="例如：局部補染、加購護髮素"
							class="min-w-0 w-full rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-sm text-[#2B2D30] focus:border-[#9A8472] focus:outline-none"
						/>
						<WarmSelect
							bind:value={customItemCategory}
							options={customCategoryOptions}
							ariaLabel="臨時項目分類"
							size="sm"
						/>
					</div>
					<div class="mt-2 flex items-center gap-2.5">
						<label class="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-[#E5E0D8] bg-white px-3 py-2">
							<span class="shrink-0 text-xs text-[#848990]">金額 NT$</span>
							<input
								type="number"
								min="0"
								step="50"
								bind:value={customItemPrice}
								placeholder="0"
								class="min-w-0 w-full border-0 bg-transparent p-0 text-right text-sm font-bold tabular-nums text-[#2B2D30] focus:ring-0 focus:outline-none"
							/>
						</label>
						<button
							type="button"
							onclick={addCustomItemToCart}
							class="shrink-0 rounded-xl bg-[#735E4D] px-4 py-2 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-[#5E4C3D]"
						>
							加入明細
						</button>
					</div>
				</div>
			{/if}

			<div class="p-5 sm:p-6">
				<!-- Category Tabs -->
				<div class="flex flex-wrap gap-1.5">
					<button
						type="button"
						onclick={() => (categoryFilter = 'all')}
						class={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
							categoryFilter === 'all'
								? 'bg-[#3F6686] text-white shadow-2xs'
								: 'border border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-white'
						}`}
					>
						全部
					</button>
					{#each groupedCatalog as group (group.key)}
						<button
							type="button"
							onclick={() => (categoryFilter = group.key)}
							class={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
								categoryFilter === group.key
									? group.activeFilterClass
									: 'border border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-white'
							}`}
						>
							{group.label}
						</button>
					{/each}
				</div>

				<!-- Clean 2-Line Catalog Tiles -->
				<div class="mt-5 space-y-5">
					{#each visibleCatalogGroups as group (group.key)}
						<div>
							{#if categoryFilter === 'all'}
								<div class="mb-2.5 flex items-center gap-1.5">
									<span class={`h-1.5 w-1.5 rounded-full ${group.dotClass}`} aria-hidden="true"></span>
									<h3 class="text-xs font-bold text-[#848990]">{group.label}</h3>
								</div>
							{/if}

							<div class="grid gap-2.5 sm:grid-cols-2">
								{#each group.items as item (item.id)}
									{@const inCartCount = cartLines
										.filter((l) => l.catalogItemId === item.id)
										.reduce((s, l) => s + l.quantity, 0)}
									<button
										type="button"
										onclick={() => addCatalogItemToCart(item)}
										class={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all active:scale-[0.99] ${
											inCartCount > 0
												? group.activeTileClass
												: `border-[#EAE3D8] bg-white ${group.tileHoverClass}`
										}`}
									>
										<div class="min-w-0">
											<p class="truncate text-sm font-bold text-[#2B2D30]">{item.name}</p>
											<p class="mt-0.5 text-xs tabular-nums {item.defaultPrice > 0 ? 'font-medium text-[#5E636A]' : 'text-[#848990]'}">
												{item.defaultPrice > 0
													? `NT$ ${item.defaultPrice.toLocaleString()}`
													: '現場填價'}
											</p>
										</div>

										{#if inCartCount > 0}
											<span class={`flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${group.badgeClass}`}>
												{inCartCount}
											</span>
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			</div>
		</section>

		<!-- Right: Streamlined Receipt Panel -->
		<section class="admin-panel overflow-hidden lg:sticky lg:top-22">
			<div class="flex items-center justify-between gap-3 border-b border-[#F1ECE4] px-5 py-4 sm:px-6">
				<div class="flex items-center gap-2.5">
					<h2 class="text-lg font-bold text-[#2B2D30]">結帳單</h2>
					{#if totalItemCount > 0}
						<span class="rounded-full bg-[#EDF3F8] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#3F6686]">
							{totalItemCount} 項
						</span>
					{/if}
				</div>

				{#if cartLines.length > 0 || appointmentId}
					<button
						type="button"
						onclick={resetForNextOrder}
						class="text-xs font-medium text-[#848990] transition-colors hover:text-[#B05E65]"
					>
						清空重選
					</button>
				{/if}
			</div>

			<div class="p-5 sm:p-6">
				{#if draft}
					<div class="mb-4 flex items-center justify-between gap-2 rounded-xl border border-[#ECD6BF] bg-[#FBF3EA] px-3.5 py-2.5 text-xs text-[#B2723E]">
						<span class="truncate font-medium">預約草稿：{draft.appointmentLabel}</span>
						<button
							type="button"
							onclick={resetForNextOrder}
							class="shrink-0 font-bold underline underline-offset-2 hover:text-[#8E572A]"
						>
							改現場客
						</button>
					</div>
				{/if}

				{#if submitError}
					<div class="mb-4 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-3.5 py-2.5 text-sm text-[#B05E65]">
						{submitError}
					</div>
				{/if}

				<!-- Customer & Stylist -->
				{#if lockedStylist}
					<div>
						<div class="flex items-center justify-between">
							<span class="text-xs font-medium text-[#848990]">顧客稱呼</span>
							<span class="rounded-full bg-[#F2EFF9] px-2.5 py-0.5 text-[11px] font-medium text-[#6A5D93]">
								本人業績：{lockedStylist.name}
							</span>
						</div>
						<input
							type="text"
							bind:value={customerName}
							placeholder="現場客（可不填）"
							class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#2B2D30] focus:border-[#9A8472] focus:bg-white focus:outline-none"
						/>
					</div>
				{:else if activeStylists.length >= 2}
					<div class="grid gap-3 sm:grid-cols-2">
						<label class="block">
							<span class="text-xs font-medium text-[#848990]">顧客稱呼</span>
							<input
								type="text"
								bind:value={customerName}
								placeholder="現場客（可不填）"
								class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#2B2D30] focus:border-[#9A8472] focus:bg-white focus:outline-none"
							/>
						</label>

						<div class="block">
							<span class="text-xs font-medium text-[#848990]">設計師</span>
							<WarmSelect
								bind:value={stylistId}
								options={stylistOptions}
								ariaLabel="負責設計師"
								surface="cream"
								size="sm"
								class="mt-1"
							/>
						</div>
					</div>
				{:else}
					<div>
						<div class="flex items-center justify-between">
							<span class="text-xs font-medium text-[#848990]">顧客稱呼</span>
							{#if activeStylists.length === 1}
								<span class="rounded-full bg-[#F2EFF9] px-2.5 py-0.5 text-[11px] font-medium text-[#6A5D93]">
									設計師：{activeStylists[0].name}
								</span>
							{/if}
						</div>
						<input
							type="text"
							bind:value={customerName}
							placeholder="現場客（可不填）"
							class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#2B2D30] focus:border-[#9A8472] focus:bg-white focus:outline-none"
						/>
					</div>
				{/if}

				{#if matchedCustomer && (matchedCustomer.visitCount > 0 || matchedCustomer.preferences)}
					<div
						class="mt-2.5 rounded-xl border border-[#D7D0EA] bg-[#F2EFF9]/70 px-3 py-2 text-xs leading-relaxed text-[#6A5D93]"
						in:slide={{ duration: 150 }}
					>
						<p class="font-bold">
							熟客第 {(matchedCustomer?.visitCount ?? 0) + 1} 次來店 · 累計 NT$ {(matchedCustomer?.totalSpent ?? 0).toLocaleString()}
						</p>
						{#if matchedCustomer?.lastServiceSummary}
							<p class="mt-0.5 text-[11px] opacity-90">
								上次（{matchedCustomer?.lastVisitDate?.slice(5).replace('-', '/') || ''}）：{matchedCustomer.lastServiceSummary}
							</p>
						{/if}
						{#if matchedCustomer?.preferences || matchedCustomer?.lastNote}
							<p class="mt-0.5 text-[11px] font-medium text-[#735E4D]">
								{matchedCustomer?.preferences ? `偏好：${matchedCustomer.preferences}` : `筆記：${matchedCustomer?.lastNote}`}
							</p>
						{/if}
					</div>
				{/if}

				<!-- Clean Divided Cart Lines (No Nested Box) -->
				<div class="mt-4 border-t border-[#F1ECE4] pt-2">
					{#if cartLines.length > 0}
						<div class="divide-y divide-[#F1ECE4]">
							{#each cartLines as line (line.key)}
								<div class="flex items-center justify-between gap-2 py-3">
									<div class="min-w-0 flex-1">
										<div class="flex items-center gap-2">
											<span class={`h-2 w-2 shrink-0 rounded-full ${dotClassByCategory[line.category]}`}></span>
											<p class="truncate text-sm font-bold text-[#2B2D30]">{line.itemName}</p>
										</div>
										<div class="mt-1.5 flex items-center gap-2.5 pl-4">
											<div class="inline-flex items-center rounded-lg border border-[#EAE3D8] bg-[#FAF8F4]">
												<button
													type="button"
													onclick={() => updateLineQty(line.key, -1)}
													disabled={line.quantity <= 1}
													aria-label="減少數量"
													class="px-2 py-0.5 text-xs font-bold text-[#5E636A] disabled:opacity-35"
												>
													−
												</button>
												<span class="min-w-5 text-center text-xs font-bold tabular-nums text-[#2B2D30]">
													{line.quantity}
												</span>
												<button
													type="button"
													onclick={() => updateLineQty(line.key, 1)}
													aria-label="增加數量"
													class="px-2 py-0.5 text-xs font-bold text-[#5E636A]"
												>
													+
												</button>
											</div>
											{#if line.quantity > 1}
												<span class="text-xs tabular-nums text-[#848990]">
													小計 ${(line.quantity * line.unitPrice).toLocaleString()}
												</span>
											{/if}
										</div>
									</div>

									<div class="flex shrink-0 items-center gap-1.5">
										<label class="flex items-center gap-1 rounded-xl border border-[#EAE3D8] bg-[#FAF8F4] px-2.5 py-1.5 focus-within:border-[#9A8472] focus-within:bg-white">
											<span class="text-xs text-[#848990]">$</span>
											<input
												type="number"
												min="0"
												step="50"
												aria-label={`${line.itemName} 單價`}
												value={line.unitPrice}
												oninput={(e) => updateLinePrice(line.key, e.currentTarget.value)}
												class="w-16 border-0 bg-transparent p-0 text-right text-sm font-bold tabular-nums text-[#2B2D30] focus:ring-0 focus:outline-none"
											/>
										</label>
										<button
											type="button"
											onclick={() => removeLine(line.key)}
											aria-label={`移除 ${line.itemName}`}
											class="rounded-lg p-1.5 text-xs text-[#848990] transition-colors hover:bg-[#FAF0F1] hover:text-[#B05E65]"
										>
											✕
										</button>
									</div>
								</div>
							{/each}
						</div>
					{:else}
						<div class="py-8 text-center text-xs text-[#848990]">
							尚未加入項目，請從左側點選服務或商品
						</div>
					{/if}
				</div>

				<!-- Progressive Disclosure Chips: Adjustment & Note -->
				<div class="mt-1 border-t border-[#F1ECE4] pt-3.5">
					<div class="flex flex-wrap gap-2">
						<button
							type="button"
							onclick={() => (showAdjustmentPanel = !showAdjustmentPanel)}
							class={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
								adjustment !== 0
									? adjustment < 0
										? 'border-[#EBCFD2] bg-[#FAF0F1] text-[#B05E65]'
										: 'border-[#C9DAE8] bg-[#EDF3F8] text-[#3F6686]'
									: showAdjustmentPanel
										? 'border-[#D2C9BD] bg-[#F4F0E8] text-[#2B2D30]'
										: 'border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-white'
							}`}
						>
							{#if adjustment !== 0}
								調整 {adjustment > 0 ? `+$${adjustment}` : `-$${Math.abs(adjustment)}`}
							{:else}
								{showAdjustmentPanel ? '收合折扣／加價' : '+ 折扣／加價'}
							{/if}
						</button>

						<button
							type="button"
							onclick={() => (showNotePanel = !showNotePanel)}
							class={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
								note.trim()
									? 'border-[#ECD6BF] bg-[#FBF3EA] text-[#B2723E]'
									: showNotePanel
										? 'border-[#D2C9BD] bg-[#F4F0E8] text-[#2B2D30]'
										: 'border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-white'
							}`}
						>
							{note.trim() ? '已填熟客筆記' : showNotePanel ? '收合熟客筆記' : '+ 熟客筆記'}
						</button>
					</div>

					{#if showAdjustmentPanel}
						<div class="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl bg-[#FAF8F4] p-3" transition:slide={{ duration: 150 }}>
							{#each [-100, -50, 50, 100] as delta}
								<button
									type="button"
									onclick={() => (adjustment = Math.round((Number(adjustment) || 0) + delta))}
									class={`rounded-lg border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
										delta < 0
											? 'border-[#EBCFD2] bg-[#FAF0F1] text-[#B05E65] hover:bg-[#F5E2E4]'
											: 'border-[#C9DAE8] bg-[#EDF3F8] text-[#3F6686] hover:bg-[#E1ECF5]'
									}`}
								>
									{delta > 0 ? `+${delta}` : delta}
								</button>
							{/each}
							<input
								type="number"
								step="50"
								bind:value={adjustment}
								aria-label="加價或折扣金額"
								class="ml-auto w-20 rounded-xl border border-[#E5E0D8] bg-white px-2.5 py-1 text-right text-xs font-bold tabular-nums text-[#2B2D30] focus:border-[#9A8472] focus:outline-none"
							/>
							{#if adjustment !== 0}
								<button
									type="button"
									onclick={() => (adjustment = 0)}
									class="text-xs text-[#848990] hover:text-[#2B2D30]"
								>
									歸零
								</button>
							{/if}
						</div>
					{/if}

					{#if showNotePanel}
						<div class="mt-3 space-y-2" transition:slide={{ duration: 150 }}>
							<input
								type="text"
								bind:value={note}
								placeholder="一句話熟客筆記，例如：冷茶色 7 度・瀏海留長"
								class="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#2B2D30] focus:border-[#9A8472] focus:bg-white focus:outline-none"
							/>
							<input
								type="tel"
								bind:value={customerPhone}
								placeholder="手機號碼（建檔歸戶用，選填）"
								class="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2 text-xs tabular-nums text-[#2B2D30] focus:border-[#9A8472] focus:bg-white focus:outline-none"
							/>
						</div>
					{/if}
				</div>

				<!-- Adaptive Payment Row -->
				<div class="mt-4 border-t border-[#F1ECE4] pt-4">
					{#if enabledPaymentMethods.length === 1}
						<div class="flex items-center justify-between gap-2">
							<div class="flex items-center gap-2">
								<span class="text-xs font-medium text-[#848990]">收款方式</span>
								<span class="rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-bold text-[#3F6686]">
									現金
								</span>
							</div>
							<button
								type="button"
								onclick={onGoSettings}
								class="text-[11px] font-medium text-[#848990] transition-colors hover:text-[#3F6686]"
							>
								開啟 LINE Pay／轉帳 →
							</button>
						</div>
					{:else}
						<div>
							<span class="text-xs font-medium text-[#848990]">收款方式</span>
							<div class={`mt-2 grid gap-2 ${enabledPaymentMethods.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
								{#each enabledPaymentMethods as method (method)}
									<button
										type="button"
										onclick={() => (paymentMethod = method)}
										class={`rounded-xl border px-3 py-2 text-sm font-bold transition-all ${
											paymentMethod === method
												? 'border-[#3F6686] bg-[#EDF3F8] text-[#3F6686] shadow-2xs'
												: 'border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-white'
										}`}
									>
										{paymentLabelMap[method]}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>

				<!-- Total & Checkout CTA -->
				<div class="mt-4 border-t border-[#F1ECE4] pt-4">
					{#if adjustment !== 0}
						<div class="mb-2 space-y-1 text-xs">
							<div class="flex items-baseline justify-between text-[#848990]">
								<span>項目小計</span>
								<span class="tabular-nums">NT$ {subtotal.toLocaleString()}</span>
							</div>
							<div class="flex items-baseline justify-between">
								<span class="text-[#848990]">加價／折扣</span>
								<span class={`font-medium tabular-nums ${adjustment < 0 ? 'text-[#B05E65]' : 'text-[#3F6686]'}`}>
									{adjustment > 0 ? `+NT$ ${adjustment.toLocaleString()}` : `-NT$ ${Math.abs(adjustment).toLocaleString()}`}
								</span>
							</div>
						</div>
					{/if}

					<div class="flex items-baseline justify-between">
						<span class="text-sm font-bold text-[#2B2D30]">實收總計</span>
						<span class="text-3xl font-bold tabular-nums text-[#3F6686]">
							NT$ {totalAmount.toLocaleString()}
						</span>
					</div>

					<button
						type="button"
						disabled={submitting || cartLines.length === 0}
						onclick={submitCheckout}
						class="mt-4 w-full rounded-2xl bg-[#3F6686] px-6 py-3.5 text-base font-bold text-white shadow-xs transition-colors hover:bg-[#325470] disabled:cursor-not-allowed disabled:opacity-45"
					>
						{submitting ? '結帳處理中…' : `完成結帳（${paymentLabelMap[paymentMethod]}）`}
					</button>
				</div>
			</div>
		</section>
	</div>
</div>

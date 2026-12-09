<script lang="ts">
	import { page } from '$app/state';
	import type { CustomerDetail, CustomerRecord } from '$lib/server/customers';
	import type { PaymentMethod } from '$lib/server/pos';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';

	let {
		customers,
		initialSelectedId = null,
		onCustomersUpdated,
		onStartCheckout
	}: {
		customers: CustomerRecord[];
		initialSelectedId?: string | null;
		onCustomersUpdated: (list: CustomerRecord[]) => void;
		onStartCheckout: (customer: CustomerRecord) => void;
	} = $props();

	const basePath = $derived((page.data?.shopContext as PublicShopContext | undefined)?.basePath || '');

	let searchQuery = $state('');
	let filterMode = $state<'all' | 'vip' | 'dormant'>('all');
	let selectedId = $state<string | null>(null);
	let detail = $state<CustomerDetail | null>(null);
	let detailLoading = $state(false);
	let detailError = $state('');

	// Editable profile fields
	let editName = $state('');
	let editPhone = $state('');
	let editPreferences = $state('');
	let savingProfile = $state(false);
	let saveMessage = $state('');

	let lastAppliedInitialId: string | null = null;
	let loadedDetailId: string | null = null;

	const paymentLabelMap: Record<PaymentMethod, string> = {
		cash: '現金',
		line_pay: 'LINE Pay',
		transfer: '銀行轉帳'
	};

	const daysSinceVisit = (dateStr: string | null): number | null => {
		if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
		const [y, m, d] = dateStr.split('-').map(Number);
		const target = new Date(y, m - 1, d);
		const now = new Date();
		now.setHours(0, 0, 0, 0);
		return Math.floor((now.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
	};

	const filteredCustomers = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		let list = customers.filter((c) => {
			if (q) {
				const haystack = [
					c.name,
					c.phone || '',
					c.preferences || '',
					c.lastNote || '',
					c.lastServiceSummary || ''
				]
					.join(' ')
					.toLowerCase();
				if (!haystack.includes(q)) return false;
			}

			if (filterMode === 'vip') {
				return c.visitCount >= 2 || c.totalSpent >= 1500;
			}
			if (filterMode === 'dormant') {
				const days = daysSinceVisit(c.lastVisitDate);
				return days !== null && days >= 60;
			}
			return true;
		});

		if (filterMode === 'vip') {
			list = [...list].sort(
				(a, b) => b.totalSpent - a.totalSpent || b.visitCount - a.visitCount
			);
		}
		return list;
	});

	const loadCustomerDetail = async (id: string) => {
		detailLoading = true;
		detailError = '';
		saveMessage = '';
		try {
			const res = await fetch(shopHref(basePath, `/api/admin/customers?id=${encodeURIComponent(id)}`), {
				headers: { 'Cache-Control': 'no-store' }
			});
			const json = (await res.json()) as {
				success: boolean;
				message?: string;
				detail?: CustomerDetail;
			};
			if (!res.ok || !json.success || !json.detail) {
				detailError = json.message || '載入熟客履歷失敗';
				return;
			}
			detail = json.detail;
			editName = json.detail.name;
			editPhone = json.detail.phone || '';
			editPreferences = json.detail.preferences || '';
		} catch {
			detailError = '載入熟客履歷失敗，請稍後再試';
		} finally {
			detailLoading = false;
		}
	};

	$effect(() => {
		if (initialSelectedId && initialSelectedId !== lastAppliedInitialId) {
			lastAppliedInitialId = initialSelectedId;
			selectedId = initialSelectedId;
		}
	});

	$effect(() => {
		if (!selectedId && filteredCustomers.length > 0) {
			selectedId = filteredCustomers[0].id;
		} else if (selectedId && !customers.some((c) => c.id === selectedId)) {
			selectedId = filteredCustomers[0]?.id ?? null;
		}
	});

	$effect(() => {
		if (selectedId && selectedId !== loadedDetailId) {
			loadedDetailId = selectedId;
			void loadCustomerDetail(selectedId);
		} else if (!selectedId) {
			loadedDetailId = null;
			detail = null;
		}
	});

	const selectCustomer = (id: string) => {
		selectedId = id;
		if (loadedDetailId === id) {
			void loadCustomerDetail(id);
		}
	};

	const saveProfile = async () => {
		if (!selectedId) return;
		if (!editName.trim()) {
			detailError = '姓名／稱呼不可為空';
			return;
		}
		savingProfile = true;
		detailError = '';
		saveMessage = '';
		try {
			const res = await fetch(shopHref(basePath, '/api/admin/customers'), {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					id: selectedId,
					name: editName.trim(),
					phone: editPhone.trim() || null,
					preferences: editPreferences.trim() || null
				})
			});
			const json = (await res.json()) as {
				success: boolean;
				message?: string;
				detail?: CustomerDetail;
				customers?: CustomerRecord[];
			};
			if (!res.ok || !json.success || !json.detail) {
				detailError = json.message || '儲存熟客資料失敗';
				return;
			}
			detail = json.detail;
			editName = json.detail.name;
			editPhone = json.detail.phone || '';
			editPreferences = json.detail.preferences || '';
			if (json.customers) {
				onCustomersUpdated(json.customers);
			}
			saveMessage = '已更新熟客偏好與聯絡資料';
		} catch {
			detailError = '儲存失敗，請稍後再試';
		} finally {
			savingProfile = false;
		}
	};
</script>

<div class="grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)] lg:items-start">
	<!-- Left Panel: Customer Directory -->
	<section class="admin-panel overflow-hidden">
		<div class="flex items-center justify-between gap-3 border-b border-[#F1ECE4] px-5 py-4 sm:px-6">
			<div class="flex items-center gap-3">
				<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2EFF9] text-[#6A5D93] ring-1 ring-[#D7D0EA]/80">
					<svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
						<path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
					</svg>
				</span>
				<div>
					<h2 class="text-lg font-bold text-[#2B2D30]">熟客名單</h2>
					<p class="mt-0.5 text-xs text-[#848990]">結帳時會自動累積紀錄，共 {customers.length} 位</p>
				</div>
			</div>
		</div>

		<div class="space-y-3 border-b border-[#F1ECE4] px-5 py-4 sm:px-6">
			<input
				type="search"
				bind:value={searchQuery}
				placeholder="搜尋姓名、手機、髮色或偏好筆記…"
				class="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#2B2D30] placeholder:text-[#848990] focus:border-[#8E82B5] focus:bg-white focus:outline-none"
			/>

			<div class="flex flex-wrap gap-1.5">
				<button
					type="button"
					onclick={() => (filterMode = 'all')}
					class={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
						filterMode === 'all'
							? 'bg-[#6A5D93] text-white shadow-2xs'
							: 'border border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-white'
					}`}
				>
					全部 ({customers.length})
				</button>
				<button
					type="button"
					onclick={() => (filterMode = 'vip')}
					class={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
						filterMode === 'vip'
							? 'bg-[#DB9B66] text-white shadow-2xs'
							: 'border border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-white'
					}`}
				>
					高消費熟客
				</button>
				<button
					type="button"
					onclick={() => (filterMode = 'dormant')}
					class={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
						filterMode === 'dormant'
							? 'bg-[#9A8472] text-white shadow-2xs'
							: 'border border-[#EAE3D8] bg-[#FAF8F4] text-[#5E636A] hover:bg-white'
					}`}
				>
					60 天未回訪
				</button>
			</div>
		</div>

		<div class="p-4 sm:p-5">
			{#if filteredCustomers.length > 0}
				<div class="divide-y divide-[#F1ECE4]">
					{#each filteredCustomers as customer (customer.id)}
						{@const isSelected = selectedId === customer.id}
						<button
							type="button"
							onclick={() => selectCustomer(customer.id)}
							class={`flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-3 text-left transition-colors ${
								isSelected ? 'bg-[#F2EFF9]/80' : 'hover:bg-[#FAF8F4]'
							}`}
						>
							<div class="flex min-w-0 items-center gap-3">
								<span
									class={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${
										isSelected
											? 'bg-[#6A5D93] text-white'
											: 'bg-[#F2EFF9] text-[#6A5D93]'
									}`}
								>
									{customer.name.slice(0, 1)}
								</span>
								<div class="min-w-0">
									<div class="flex items-center gap-2">
										<p class="truncate text-sm font-bold text-[#2B2D30]">{customer.name}</p>
										{#if customer.phone}
											<span class="shrink-0 text-xs tabular-nums text-[#848990]">
												{customer.phone}
											</span>
										{/if}
									</div>
									<p class="mt-0.5 truncate text-xs text-[#5E636A]">
										{#if customer.lastServiceSummary}
											上次：{customer.lastServiceSummary}
										{:else if customer.preferences}
											偏好：{customer.preferences}
										{:else}
											尚無完成結帳紀錄
										{/if}
									</p>
								</div>
							</div>

							<div class="shrink-0 text-right tabular-nums">
								<p class="text-sm font-bold text-[#3F6686]">
									NT$ {customer.totalSpent.toLocaleString()}
								</p>
								<p class="mt-0.5 text-[11px] text-[#848990]">
									{customer.visitCount} 次
									{#if customer.lastVisitDate}
										· {customer.lastVisitDate.slice(5).replace('-', '/')}
									{/if}
								</p>
							</div>
						</button>
					{/each}
				</div>
			{:else}
				<div class="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] px-4 py-12 text-center text-xs text-[#848990]">
					{customers.length === 0
						? '當有姓名或手機的客人完成結帳後，系統會自動建立熟客履歷。'
						: '找不到符合搜尋條件的熟客'}
				</div>
			{/if}
		</div>
	</section>

	<!-- Right Panel: Customer Profile & History -->
	<section class="admin-panel overflow-hidden lg:sticky lg:top-22">
		{#if detail}
			<div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECE4] px-5 py-4 sm:px-6">
				<div class="flex min-w-0 items-center gap-3">
					<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F2EFF9] text-base font-bold text-[#6A5D93]">
						{detail.name.slice(0, 1)}
					</span>
					<div class="min-w-0">
						<h3 class="truncate text-lg font-bold text-[#2B2D30]">{detail.name}</h3>
						<p class="mt-0.5 text-xs text-[#848990]">
							{detail.phone || '未留手機號碼'}
							{#if detail.lastVisitDate}
								· 最近來店 {detail.lastVisitDate}
							{/if}
						</p>
					</div>
				</div>

				<button
					type="button"
					onclick={() => detail && onStartCheckout(detail)}
					class="rounded-xl bg-[#DB9B66] px-4 py-2 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[#B2723E]"
				>
					直接結帳
				</button>
			</div>

			<div class="space-y-5 p-5 sm:p-6">
				<!-- 3 Compact Summary KPIs -->
				<div class="grid grid-cols-3 gap-2.5">
					<div class="rounded-2xl bg-[#F2EFF9]/70 px-3.5 py-3">
						<p class="text-[11px] font-medium text-[#6A5D93]">累計來店</p>
						<p class="mt-1 text-lg font-bold tabular-nums text-[#2B2D30]">
							{detail.visitCount} <span class="text-xs font-normal text-[#848990]">次</span>
						</p>
					</div>
					<div class="rounded-2xl bg-[#EDF3F8]/80 px-3.5 py-3">
						<p class="text-[11px] font-medium text-[#3F6686]">累計消費</p>
						<p class="mt-1 text-lg font-bold tabular-nums text-[#2B2D30]">
							NT$ {detail.totalSpent.toLocaleString()}
						</p>
					</div>
					<div class="rounded-2xl bg-[#F6F1EC]/85 px-3.5 py-3">
						<p class="text-[11px] font-medium text-[#735E4D]">平均客單</p>
						<p class="mt-1 text-lg font-bold tabular-nums text-[#2B2D30]">
							NT$ {(detail.visitCount > 0
								? Math.round(detail.totalSpent / detail.visitCount)
								: 0
							).toLocaleString()}
						</p>
					</div>
				</div>

				{#if detailError}
					<p class="rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-3.5 py-2 text-xs text-[#B05E65]">
						{detailError}
					</p>
				{/if}
				{#if saveMessage}
					<p class="rounded-xl border border-[#D7D0EA] bg-[#F2EFF9] px-3.5 py-2 text-xs text-[#6A5D93]">
						{saveMessage}
					</p>
				{/if}

				<!-- Editable Preference & Profile Card -->
				<div class="space-y-3 rounded-2xl bg-[#FAF8F4] p-4">
					<p class="text-xs font-bold text-[#6A5D93]">固定偏好與聯絡備註</p>
					<div class="grid gap-2.5 sm:grid-cols-2">
						<label class="block">
							<span class="text-[11px] font-medium text-[#848990]">熟客稱呼</span>
							<input
								type="text"
								bind:value={editName}
								class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-sm text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
							/>
						</label>
						<label class="block">
							<span class="text-[11px] font-medium text-[#848990]">手機號碼</span>
							<input
								type="tel"
								bind:value={editPhone}
								placeholder="09xxxxxxxx"
								class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-sm tabular-nums text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
							/>
						</label>
					</div>
					<label class="block">
						<span class="text-[11px] font-medium text-[#848990]">固定偏好／髮質筆記（預約與結帳時自動提示）</span>
						<textarea
							rows="2"
							bind:value={editPreferences}
							placeholder="例如：頭皮偏敏感・冷茶色 7 度・瀏海不剪太短"
							class="mt-1 w-full rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-sm text-[#2B2D30] focus:border-[#8E82B5] focus:outline-none"
						></textarea>
					</label>
					<div class="flex justify-end">
						<button
							type="button"
							disabled={savingProfile}
							onclick={saveProfile}
							class="rounded-xl bg-[#6A5D93] px-4 py-2 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-[#584C7D] disabled:opacity-50"
						>
							{savingProfile ? '儲存中…' : '儲存熟客備註'}
						</button>
					</div>
				</div>

				<!-- Chronological History -->
				<div>
					<p class="text-xs font-bold tracking-[0.06em] text-[#848990]">
						歷次消費明細（{detail.transactions.length}）
					</p>
					{#if detail.transactions.length > 0}
						<div class="mt-2.5 divide-y divide-[#F1ECE4]">
							{#each detail.transactions as tx (tx.id)}
								{@const isVoided = tx.status === 'voided'}
								<div class={`py-3 first:pt-1 last:pb-0 ${isVoided ? 'opacity-50' : ''}`}>
									<div class="flex items-center justify-between gap-2">
										<div class="flex flex-wrap items-center gap-1.5">
											<span class="text-xs font-bold tabular-nums text-[#2B2D30]">
												{tx.paidAt.replace('T', ' ')}
											</span>
											<span class="rounded-full bg-[#F2EFF9] px-2 py-0.5 text-[11px] font-medium text-[#6A5D93]">
												{tx.stylistName}
											</span>
											<span class="rounded-full bg-[#EDF3F8] px-2 py-0.5 text-[11px] font-medium text-[#3F6686]">
												{paymentLabelMap[tx.paymentMethod]}
											</span>
											{#if isVoided}
												<span class="rounded-full bg-[#FAF0F1] px-2 py-0.5 text-[11px] font-bold text-[#B05E65]">
													已作廢
												</span>
											{/if}
										</div>
										<span class={`text-sm font-bold tabular-nums ${isVoided ? 'line-through text-[#848990]' : 'text-[#2B2D30]'}`}>
											NT$ {tx.totalAmount.toLocaleString()}
										</span>
									</div>

									<div class="mt-1.5 flex flex-wrap gap-1.5">
										{#each tx.items as item (item.id)}
											<span class="rounded-lg bg-[#FAF8F4] px-2 py-0.5 text-xs text-[#5E636A]">
												{item.itemName} ×{item.quantity} (${item.lineTotal.toLocaleString()})
											</span>
										{/each}
									</div>

									{#if tx.note}
										<p class="mt-1 text-xs text-[#B2723E]">筆記：{tx.note}</p>
									{/if}
								</div>
							{/each}
						</div>
					{:else}
						<div class="mt-2.5 rounded-xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] px-4 py-6 text-center text-xs text-[#848990]">
							目前尚無結帳紀錄
						</div>
					{/if}
				</div>
			</div>
		{:else if detailLoading}
			<div class="p-10 text-center text-sm text-[#848990]">正在載入熟客消費履歷…</div>
		{:else}
			<div class="p-10 text-center text-sm text-[#848990]">
				點選左側熟客即可查看歷次消費與備註紀錄
			</div>
		{/if}
	</section>
</div>

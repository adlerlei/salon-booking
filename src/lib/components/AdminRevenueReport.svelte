<script lang="ts">
	import type { AdminDashboardStats } from '$lib/server/admin';
	import type { CatalogCategory, PaymentMethod, PosDashboardReport } from '$lib/server/pos';
	import WarmDatePicker from '$lib/components/WarmDatePicker.svelte';

	let {
		report,
		bookingStats,
		role = 'owner',
		actorStylistId = null,
		busy = false,
		onReloadReport,
		onVoidTransaction
	}: {
		report: PosDashboardReport;
		bookingStats: AdminDashboardStats | null;
		role?: 'owner' | 'stylist';
		actorStylistId?: string | null;
		busy?: boolean;
		onReloadReport: (params: { date?: string; month?: string }) => Promise<void> | void;
		onVoidTransaction: (transactionId: string, reason?: string) => Promise<void> | void;
	} = $props();

	const isStylistView = $derived(role === 'stylist' || report.scope === 'stylist');

	let rankBy = $state<'revenue' | 'count'>('revenue');
	let ledgerTab = $state<'day' | 'month'>('day');
	let confirmingVoidId = $state<string | null>(null);
	let voidingId = $state<string | null>(null);
	let lastSyncedReportDate = '';
	let selectedDate = $state('');

	$effect(() => {
		if (report.day.date !== lastSyncedReportDate) {
			lastSyncedReportDate = report.day.date;
			selectedDate = report.day.date;
			return;
		}
		if (selectedDate && selectedDate !== lastSyncedReportDate && !busy) {
			lastSyncedReportDate = selectedDate;
			onReloadReport({ date: selectedDate, month: selectedDate.slice(0, 7) });
		}
	});

	const categoryBarColor: Record<CatalogCategory, string> = {
		cut: 'bg-[#5B85A6]',
		color: 'bg-[#DB9B66]',
		care: 'bg-[#9A8472]',
		product: 'bg-[#8E82B5]'
	};

	const categoryPillClass: Record<CatalogCategory, string> = {
		cut: 'border-[#C9DAE8] bg-[#EDF3F8] text-[#3F6686]',
		color: 'border-[#ECD6BF] bg-[#FBF3EA] text-[#B2723E]',
		care: 'border-[#E3D7CB] bg-[#F6F1EC] text-[#735E4D]',
		product: 'border-[#D7D0EA] bg-[#F2EFF9] text-[#6A5D93]'
	};

	const categoryLabelMap: Record<CatalogCategory, string> = {
		cut: '剪髮',
		color: '染燙',
		care: '護髮・頭皮',
		product: '店販商品'
	};

	const paymentLabelMap: Record<PaymentMethod, string> = {
		cash: '現金',
		line_pay: 'LINE Pay',
		transfer: '銀行轉帳'
	};

	const formatMonthLabel = (ym: string) => {
		const [y, m] = ym.split('-');
		return `${y} 年 ${Number(m)} 月`;
	};

	const shiftMonth = (ym: string, delta: number) => {
		const [y, m] = ym.split('-').map(Number);
		const d = new Date(y, m - 1 + delta, 1);
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
	};

	const formatLocalToday = () => {
		const d = new Date();
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
	};

	const currentMonthStr = formatLocalToday().slice(0, 7);

	const rankedServices = $derived(
		[...report.month.byService].sort((a, b) =>
			rankBy === 'revenue'
				? b.revenue - a.revenue || b.count - a.count
				: b.count - a.count || b.revenue - a.revenue
		)
	);

	const topService = $derived(report.month.byService[0] ?? null);
	const maxServiceMetric = $derived(
		rankedServices.length > 0
			? Math.max(
					1,
					...rankedServices.map((s) => (rankBy === 'revenue' ? s.revenue : s.count))
				)
			: 1
	);

	const visibleLedger = $derived(
		ledgerTab === 'day' ? report.day.transactions : report.month.recentTransactions
	);

	const confirmVoid = async (txId: string) => {
		voidingId = txId;
		try {
			await onVoidTransaction(txId, '櫃檯作廢重開');
		} finally {
			voidingId = null;
			confirmingVoidId = null;
		}
	};
</script>

<div class="space-y-5">
	{#if isStylistView && !actorStylistId}
		<div class="rounded-2xl border border-[#D7D0EA] bg-[#F2EFF9] px-5 py-4 text-sm text-[#6A5D93]">
			<p class="font-bold">此設計師帳號尚未綁定設計師名單</p>
			<p class="mt-1 text-xs opacity-90">
				請請店家老闆前往「店家設定 → 櫃檯與員工帳號管理」將此帳號綁定至您的設計師名稱，系統即可統計您的個人業績。
			</p>
		</div>
	{/if}

	<!-- Controls Bar -->
	<section class="admin-panel flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
		<div class="flex flex-wrap items-center gap-2.5">
			<span class="text-xs font-bold text-[#735E4D]">統計月份</span>
			<div class="inline-flex items-center rounded-xl border border-[#EAE3D8] bg-[#FAF8F4] p-1">
				<button
					type="button"
					disabled={busy}
					onclick={() => onReloadReport({ date: report.day.date, month: shiftMonth(report.month.month, -1) })}
					aria-label="上個月"
					class="rounded-lg px-2.5 py-1 text-xs font-bold text-[#5E636A] hover:bg-white hover:text-[#2B2D30] disabled:opacity-40"
				>
					‹
				</button>
				<span class="px-3 text-sm font-bold tabular-nums text-[#2B2D30]">
					{formatMonthLabel(report.month.month)}
				</span>
				<button
					type="button"
					disabled={busy || report.month.month >= currentMonthStr}
					onclick={() => onReloadReport({ date: report.day.date, month: shiftMonth(report.month.month, 1) })}
					aria-label="下個月"
					class="rounded-lg px-2.5 py-1 text-xs font-bold text-[#5E636A] hover:bg-white hover:text-[#2B2D30] disabled:opacity-35"
				>
					›
				</button>
			</div>
			{#if report.month.month !== currentMonthStr}
				<button
					type="button"
					disabled={busy}
					onclick={() => onReloadReport({ date: formatLocalToday(), month: currentMonthStr })}
					class="rounded-xl border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1.5 text-xs font-medium text-[#3F6686] hover:bg-[#E1ECF5]"
				>
					回到本月
				</button>
			{/if}
		</div>

		<div class="flex items-center gap-2.5">
			<span class="shrink-0 text-xs font-bold text-[#5E636A]">當日對帳日期</span>
			<div class="w-46">
				<WarmDatePicker
					bind:value={selectedDate}
					ariaLabel="選擇對帳日期"
					surface="cream"
				/>
			</div>
		</div>
	</section>

	<!-- 4 Lively Morandi KPI Cards -->
	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<!-- 1. Daily Revenue -->
		<article class="admin-panel p-5">
			<div class="flex items-center justify-between gap-2">
				<span class="rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-2.5 py-0.5 text-xs font-bold text-[#3F6686]">
					{isStylistView ? '當日個人業績' : '當日實收'} · {report.day.date.slice(5).replace('-', '/')}
				</span>
				<span class="text-xs font-medium tabular-nums text-[#848990]">{report.day.orderCount} 筆</span>
			</div>
			<p class="mt-3 text-2xl font-bold tabular-nums text-[#2B2D30] sm:text-3xl">
				NT$ {report.day.revenue.toLocaleString()}
			</p>
			<div class="mt-3 flex flex-wrap gap-1.5 border-t border-[#F1ECE4] pt-3 text-[11px] tabular-nums text-[#5E636A]">
				<span class="rounded-lg bg-[#FAF8F4] px-2 py-0.5">
					現金 ${report.day.byPayment.cash.toLocaleString()}
				</span>
				{#if report.day.byPayment.line_pay > 0}
					<span class="rounded-lg bg-[#EDF3F8] px-2 py-0.5 text-[#3F6686]">
						LINE Pay ${report.day.byPayment.line_pay.toLocaleString()}
					</span>
				{/if}
				{#if report.day.byPayment.transfer > 0}
					<span class="rounded-lg bg-[#FBF3EA] px-2 py-0.5 text-[#B2723E]">
						轉帳 ${report.day.byPayment.transfer.toLocaleString()}
					</span>
				{/if}
			</div>
		</article>

		<!-- 2. Monthly Revenue + MoM Comparison -->
		<article class="admin-panel p-5">
			<div class="flex items-center justify-between gap-2">
				<span class="rounded-full border border-[#ECD6BF] bg-[#FBF3EA] px-2.5 py-0.5 text-xs font-bold text-[#B2723E]">
					{isStylistView ? '當月個人累計業績' : '當月累計營業額'}
				</span>
				<span class="text-xs font-medium tabular-nums text-[#848990]">{report.month.orderCount} 筆</span>
			</div>
			<p class="mt-3 text-2xl font-bold tabular-nums text-[#2B2D30] sm:text-3xl">
				NT$ {report.month.revenue.toLocaleString()}
			</p>
			<div class="mt-3 flex items-center justify-between border-t border-[#F1ECE4] pt-3 text-xs">
				<span class="text-[#848990]">vs 上月同期</span>
				{#if report.month.growthPercent !== null}
					<span
						class={`font-bold tabular-nums ${
							report.month.growthPercent >= 0 ? 'text-[#3F6686]' : 'text-[#B05E65]'
						}`}
					>
						{report.month.growthPercent >= 0 ? `+${report.month.growthPercent}%` : `${report.month.growthPercent}%`}
					</span>
				{:else}
					<span class="tabular-nums text-[#848990]">
						上月 ${report.month.prevMonthSamePeriodRevenue.toLocaleString()}
					</span>
				{/if}
			</div>
		</article>

		<!-- 3. Average Ticket -->
		<article class="admin-panel p-5">
			<div class="flex items-center justify-between gap-2">
				<span class="rounded-full border border-[#E3D7CB] bg-[#F6F1EC] px-2.5 py-0.5 text-xs font-bold text-[#735E4D]">
					本月平均客單價
				</span>
			</div>
			<p class="mt-3 text-2xl font-bold tabular-nums text-[#2B2D30] sm:text-3xl">
				NT$ {report.month.avgTicket.toLocaleString()}
			</p>
			<div class="mt-3 flex items-center justify-between border-t border-[#F1ECE4] pt-3 text-xs text-[#848990]">
				<span>當日客單價</span>
				<span class="font-bold tabular-nums text-[#735E4D]">
					NT$ {report.day.avgTicket.toLocaleString()}
				</span>
			</div>
		</article>

		<!-- 4. Top Service -->
		<article class="admin-panel p-5">
			<div class="flex items-center justify-between gap-2">
				<span class="rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-2.5 py-0.5 text-xs font-bold text-[#6A5D93]">
					本月人氣冠軍
				</span>
			</div>
			{#if topService}
				<p class="mt-3 truncate text-xl font-bold text-[#2B2D30] sm:text-2xl">
					{topService.itemName}
				</p>
				<div class="mt-4 flex items-center justify-between border-t border-[#F1ECE4] pt-3 text-xs">
					<span class="font-bold tabular-nums text-[#6A5D93]">
						NT$ {topService.revenue.toLocaleString()}
					</span>
					<span class="tabular-nums text-[#848990]">累計 {topService.count} 次</span>
				</div>
			{:else}
				<p class="mt-3 text-xl font-bold text-[#848990]">尚無結帳紀錄</p>
				<p class="mt-4 border-t border-[#F1ECE4] pt-3 text-xs text-[#848990]">完成結帳後自動排行</p>
			{/if}
		</article>
	</div>

	<!-- Service Performance Comparison: Categories & Ranked Services -->
	<div class="grid gap-5 lg:grid-cols-2">
		<section class="admin-panel p-5 sm:p-6">
			<div class="flex items-center justify-between gap-2 border-b border-[#F1ECE4] pb-4">
				<div>
					<h3 class="text-base font-bold text-[#2B2D30] sm:text-lg">各分類業績比較</h3>
					<p class="mt-0.5 text-xs text-[#848990]">{formatMonthLabel(report.month.month)} 營收佔比與服務次數</p>
				</div>
			</div>

			<div class="mt-4 space-y-4">
				{#each report.month.byCategory as cat (cat.category)}
					<div>
						<div class="flex items-center justify-between gap-2 text-sm">
							<div class="flex items-center gap-2">
								<span class={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${categoryPillClass[cat.category]}`}>
									{cat.label}
								</span>
								<span class="text-xs tabular-nums text-[#848990]">{cat.count} 次</span>
							</div>
							<div class="text-right tabular-nums">
								<span class="font-bold text-[#2B2D30]">NT$ {cat.revenue.toLocaleString()}</span>
								<span class="ml-1.5 text-xs text-[#848990]">{cat.sharePercent}%</span>
							</div>
						</div>
						<div class="mt-2 h-2.5 overflow-hidden rounded-full bg-[#F4F0E8]">
							<div
								class={`h-full rounded-full transition-all duration-500 ${categoryBarColor[cat.category]}`}
								style={`width: ${cat.sharePercent}%`}
							></div>
						</div>
					</div>
				{/each}
			</div>
		</section>

		<section class="admin-panel p-5 sm:p-6">
			<div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1ECE4] pb-4">
				<div>
					<h3 class="text-base font-bold text-[#2B2D30] sm:text-lg">服務與商品業績排行</h3>
					<p class="mt-0.5 text-xs text-[#848990]">比較哪一項服務最熱賣、貢獻最高</p>
				</div>

				<div class="flex rounded-full bg-[#F4F0E8] p-1">
					<button
						type="button"
						onclick={() => (rankBy = 'revenue')}
						class={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
							rankBy === 'revenue' ? 'bg-[#3F6686] text-white shadow-2xs' : 'text-[#5E636A]'
						}`}
					>
						依營業額
					</button>
					<button
						type="button"
						onclick={() => (rankBy = 'count')}
						class={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
							rankBy === 'count' ? 'bg-[#3F6686] text-white shadow-2xs' : 'text-[#5E636A]'
						}`}
					>
						依點單次數
					</button>
				</div>
			</div>

			{#if rankedServices.length > 0}
				<div class="mt-4 space-y-3.5">
					{#each rankedServices.slice(0, 8) as svc, idx (svc.category + svc.itemName)}
						{@const metricVal = rankBy === 'revenue' ? svc.revenue : svc.count}
						{@const widthPct = Math.max(6, Math.round((metricVal / maxServiceMetric) * 100))}
						<div>
							<div class="flex items-center justify-between gap-2 text-sm">
								<div class="flex min-w-0 items-center gap-2">
									<span class="w-4 shrink-0 text-xs font-bold tabular-nums text-[#848990]">
										{idx + 1}.
									</span>
									<span class="truncate font-bold text-[#2B2D30]">{svc.itemName}</span>
									<span class={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${categoryPillClass[svc.category]}`}>
										{categoryLabelMap[svc.category]}
									</span>
								</div>
								<span class="shrink-0 text-xs font-bold tabular-nums text-[#2B2D30]">
									NT$ {svc.revenue.toLocaleString()}
									<span class="ml-1 font-normal text-[#848990]">({svc.count}次)</span>
								</span>
							</div>
							<div class="mt-1.5 h-2 overflow-hidden rounded-full bg-[#F4F0E8]">
								<div
									class={`h-full rounded-full transition-all duration-500 ${categoryBarColor[svc.category]}`}
									style={`width: ${widthPct}%`}
								></div>
							</div>
						</div>
					{/each}
				</div>
			{:else}
				<div class="mt-4 rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] px-4 py-10 text-center text-xs text-[#848990]">
					本月尚無已結帳項目，結帳後將自動生成業績排行比較。
				</div>
			{/if}
		</section>
	</div>

	{#if !isStylistView}
		<!-- Stylist Performance Breakdown (Owner Only) -->
		<section class="admin-panel p-5 sm:p-6">
			<div class="border-b border-[#F1ECE4] pb-4">
				<h3 class="text-base font-bold text-[#2B2D30] sm:text-lg">設計師個人業績統計</h3>
				<p class="mt-0.5 text-xs text-[#848990]">日後新增設計師後，可即時查看每位設計師當月實收與主力項目</p>
			</div>

			{#if report.month.byStylist.length > 0}
				<div class="mt-4 divide-y divide-[#F1ECE4]">
					{#each report.month.byStylist as s (s.stylistName)}
						<div class="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0">
							<div class="flex items-center gap-3">
								<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2EFF9] text-sm font-bold text-[#6A5D93]">
									{s.stylistName.slice(0, 1)}
								</span>
								<div>
									<p class="text-sm font-bold text-[#2B2D30]">{s.stylistName}</p>
									<p class="mt-0.5 text-xs text-[#848990]">
										{s.topServices.length > 0
											? s.topServices.map((t) => `${t.itemName} ×${t.count}`).join(' ・ ')
											: '尚無項目明細'}
									</p>
								</div>
							</div>

							<div class="flex items-center gap-5 text-right tabular-nums">
								<div>
									<p class="text-[11px] text-[#848990]">結帳筆數 / 客單</p>
									<p class="text-xs font-medium text-[#5E636A]">
										{s.orderCount} 筆 · 均 NT$ {s.avgTicket.toLocaleString()}
									</p>
								</div>
								<div>
									<p class="text-[11px] text-[#848990]">本月實收</p>
									<p class="text-base font-bold text-[#3F6686]">
										NT$ {s.revenue.toLocaleString()}
									</p>
								</div>
							</div>
						</div>
					{/each}
				</div>
			{:else}
				<div class="mt-4 rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] px-4 py-8 text-center text-xs text-[#848990]">
					本月尚無設計師業績資料
				</div>
			{/if}
		</section>
	{/if}

	<!-- Transaction Ledger (Daily / Monthly) -->
	<section class="admin-panel p-5 sm:p-6">
		<div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECE4] pb-4">
			<div>
				<h3 class="text-base font-bold text-[#2B2D30] sm:text-lg">
					{isStylistView ? '我的結帳紀錄' : '結帳收款明細'}
				</h3>
				<p class="mt-0.5 text-xs text-[#848990]">
					{isStylistView
						? '僅顯示由您經手的個人結帳明細，如需作廢帳單請聯繫店家老闆'
						: '若輸入有誤可點選「作廢」，作廢後不計入營業額並可重新結帳'}
				</p>
			</div>

			<div class="flex rounded-full bg-[#F4F0E8] p-1">
				<button
					type="button"
					onclick={() => (ledgerTab = 'day')}
					class={`rounded-full px-3.5 py-1 text-xs font-medium transition-all ${
						ledgerTab === 'day' ? 'bg-[#3F6686] text-white shadow-2xs' : 'text-[#5E636A]'
					}`}
				>
					當日明細 ({report.day.transactions.length})
				</button>
				<button
					type="button"
					onclick={() => (ledgerTab = 'month')}
					class={`rounded-full px-3.5 py-1 text-xs font-medium transition-all ${
						ledgerTab === 'month' ? 'bg-[#3F6686] text-white shadow-2xs' : 'text-[#5E636A]'
					}`}
				>
					本月近期 ({report.month.recentTransactions.length})
				</button>
			</div>
		</div>

		{#if visibleLedger.length > 0}
			<div class="mt-4 divide-y divide-[#F1ECE4]">
				{#each visibleLedger as tx (tx.id)}
					{@const isVoided = tx.status === 'voided'}
					<div class={`flex flex-col gap-3 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between ${isVoided ? 'opacity-55' : ''}`}>
						<div class="min-w-0 space-y-1">
							<div class="flex flex-wrap items-center gap-2">
								<span class="text-xs font-medium tabular-nums text-[#848990]">
									{tx.paidAt.replace('T', ' ')}
								</span>
								<span class={`text-sm font-bold text-[#2B2D30] ${isVoided ? 'line-through' : ''}`}>
									{tx.customerName}
								</span>
								<span class="rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-2 py-0.5 text-[11px] font-medium text-[#6A5D93]">
									{tx.stylistName}
								</span>
								<span class="rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-2 py-0.5 text-[11px] font-medium text-[#3F6686]">
									{paymentLabelMap[tx.paymentMethod]}
								</span>
								{#if isVoided}
									<span class="rounded-full border border-[#EBCFD2] bg-[#FAF0F1] px-2 py-0.5 text-[11px] font-bold text-[#B05E65]">
										已作廢
									</span>
								{/if}
							</div>

							<div class="flex flex-wrap gap-1.5">
								{#each tx.items as item (item.id)}
									<span class="rounded-lg bg-[#FAF8F4] px-2 py-0.5 text-xs text-[#5E636A] ring-1 ring-[#EAE3D8]">
										{item.itemName} ×{item.quantity} (NT$ {item.lineTotal.toLocaleString()})
									</span>
								{/each}
								{#if tx.adjustment !== 0}
									<span class="rounded-lg bg-[#FBF3EA] px-2 py-0.5 text-xs text-[#B2723E]">
										調整 {tx.adjustment > 0 ? `+${tx.adjustment}` : tx.adjustment}
									</span>
								{/if}
							</div>

							{#if tx.note}
								<p class="text-xs text-[#B2723E]">筆記：{tx.note}</p>
							{/if}
						</div>

						<div class="flex shrink-0 items-center justify-end gap-3">
							<span class={`text-base font-bold tabular-nums ${isVoided ? 'text-[#848990] line-through' : 'text-[#2B2D30]'}`}>
								NT$ {tx.totalAmount.toLocaleString()}
							</span>

							{#if !isVoided && !isStylistView}
								{#if confirmingVoidId === tx.id}
									<div class="flex items-center gap-1.5">
										<button
											type="button"
											disabled={voidingId === tx.id}
											onclick={() => (confirmingVoidId = null)}
											class="rounded-lg border border-[#E5E0D8] bg-white px-2.5 py-1 text-xs text-[#5E636A]"
										>
											先不要
										</button>
										<button
											type="button"
											disabled={voidingId === tx.id}
											onclick={() => confirmVoid(tx.id)}
											class="rounded-lg bg-[#B05E65] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#984A51]"
										>
											{voidingId === tx.id ? '作廢中…' : '確定作廢'}
										</button>
									</div>
								{:else}
									<button
										type="button"
										onclick={() => (confirmingVoidId = tx.id)}
										class="rounded-lg border border-[#EBCFD2] bg-[#FAF0F1] px-2.5 py-1 text-xs font-medium text-[#B05E65] transition-colors hover:bg-[#F5E2E4]"
									>
										作廢
									</button>
								{/if}
							{/if}
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="mt-4 rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF8F4] px-4 py-8 text-center text-xs text-[#848990]">
				{ledgerTab === 'day' ? '所選日期尚無結帳紀錄' : '本月尚無結帳紀錄'}
			</div>
		{/if}
	</section>

	{#if bookingStats}
		<!-- Compact Booking Visitor Summary -->
		<section class="admin-panel grid gap-4 px-5 py-4 sm:grid-cols-3 sm:px-6">
			<div>
				<p class="text-[11px] font-bold text-[#735E4D]">預約來客 · {bookingStats.day.label}</p>
				<p class="mt-1 text-lg font-bold tabular-nums text-[#2B2D30]">
					{bookingStats.day.visitorCount} 位
				</p>
			</div>
			<div>
				<p class="text-[11px] font-bold text-[#3F6686]">預約來客 · {bookingStats.week.label}</p>
				<p class="mt-1 text-lg font-bold tabular-nums text-[#2B2D30]">
					{bookingStats.week.visitorCount} 位
				</p>
			</div>
			<div>
				<p class="text-[11px] font-bold text-[#B2723E]">預約來客 · {bookingStats.month.label}</p>
				<p class="mt-1 text-lg font-bold tabular-nums text-[#2B2D30]">
					{bookingStats.month.visitorCount} 位
				</p>
			</div>
		</section>
	{/if}
</div>

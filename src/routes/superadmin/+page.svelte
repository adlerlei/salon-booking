<script lang="ts">
	import { goto } from '$app/navigation';
	import WarmSelect from '$lib/components/WarmSelect.svelte';
	import WarmToggle from '$lib/components/WarmToggle.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type ShopItem = PageData['shops'][number];

	let authorized = $state(false);
	let shops = $state<ShopItem[]>([]);
	let searchQuery = $state('');
	let filterStatus = $state<'all' | 'active' | 'trialing' | 'suspended'>('all');
	let busyShopId = $state<string | null>(null);
	let notice = $state('');

	let loginUsername = $state('');
	let loginPassword = $state('');
	let loginBusy = $state(false);
	let loginError = $state('');
	let loggingOut = $state(false);

	$effect(() => {
		authorized = data.authorized;
		shops = [...(data.shops ?? [])];
	});

	const planOptions = [
		{ value: 'trial', label: '試用期 (Trial)' },
		{ value: 'free', label: '基礎方案' },
		{ value: 'pro', label: '專業版 (Pro)' }
	] as const;

	const filteredShops = $derived(
		shops.filter((shop) => {
			if (filterStatus === 'active' && !shop.isActive) return false;
			if (filterStatus === 'trialing' && shop.plan !== 'trial') return false;
			if (filterStatus === 'suspended' && shop.isActive) return false;

			const q = searchQuery.trim().toLowerCase();
			if (!q) return true;
			return [shop.name, shop.slug, shop.metrics.displayName, shop.ownerEmail || '']
				.join(' ')
				.toLowerCase()
				.includes(q);
		})
	);

	const totalCount = $derived(shops.length);
	const activeCount = $derived(shops.filter((s) => s.isActive).length);
	const trialCount = $derived(shops.filter((s) => s.plan === 'trial').length);
	const totalDbKb = $derived(shops.reduce((sum, s) => sum + (s.metrics?.dbSizeKb ?? 0), 0));

	const formatDate = (ms: number | null) => {
		if (!ms) return '—';
		const d = new Date(ms);
		return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
	};

	const handleLogin = async (e: SubmitEvent) => {
		e.preventDefault();
		loginError = '';
		if (!loginUsername.trim() || !loginPassword) {
			loginError = '請輸入超級管理員帳號與密碼';
			return;
		}
		loginBusy = true;
		try {
			const res = await fetch('/api/superadmin/auth/login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					username: loginUsername.trim(),
					password: loginPassword
				})
			});
			const json = (await res.json()) as { success: boolean; message?: string };
			if (!res.ok || !json.success) {
				loginError = json.message || '登入失敗';
				return;
			}
			loginPassword = '';
			await goto('/superadmin', { replaceState: true, invalidateAll: true, noScroll: true });
		} catch {
			loginError = '連線失敗，請稍後再試';
		} finally {
			loginBusy = false;
		}
	};

	const handleLogout = async () => {
		loggingOut = true;
		try {
			await fetch('/api/superadmin/auth/logout', { method: 'POST' });
			await goto('/superadmin', { replaceState: true, invalidateAll: true, noScroll: true });
		} finally {
			loggingOut = false;
		}
	};

	const patchShop = async (
		shopId: string,
		patch: {
			plan?: string;
			subscriptionStatus?: string;
			isActive?: boolean;
			extendTrialDays?: number;
		},
		successText: string
	) => {
		busyShopId = shopId;
		notice = '';
		try {
			const res = await fetch('/api/superadmin/shops', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ shopId, ...patch })
			});
			const json = (await res.json()) as {
				success: boolean;
				message?: string;
				shops?: ShopItem[];
			};
			if (!res.ok || !json.success || !json.shops) {
				notice = json.message || '操作失敗';
				return;
			}
			shops = json.shops;
			notice = successText;
		} finally {
			busyShopId = null;
		}
	};
</script>

<svelte:head>
	<title>平台超級管理員控制台｜SalonOS</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="admin-morandi-shell min-h-[calc(100vh-4px)] text-[#2B2D30]">
	{#if !authorized}
		<main class="flex min-h-[calc(100vh-4px)] items-center justify-center px-4 py-12">
			<div class="admin-panel w-full max-w-md p-7 sm:p-9">
				<div class="flex items-center gap-3">
					<span class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5B85A6] via-[#8E82B5] to-[#D4848A] text-sm font-bold text-white shadow-xs">
						SA
					</span>
					<div>
						<span class="inline-flex rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-2.5 py-0.5 text-[11px] font-bold text-[#6A5D93]">
							Platform Console
						</span>
						<h1 class="mt-1 text-xl font-bold text-[#2B2D30]">平台超級管理員登入</h1>
					</div>
				</div>

				<p class="mt-3 text-xs leading-relaxed text-[#848990]">
					管理全平台已註冊髮廊、開通與停權狀態、試用期與獨立資料庫用量。
				</p>

				{#if loginError}
					<div class="mt-4 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-3 text-sm text-[#B05E65]">
						{loginError}
					</div>
				{/if}

				<form class="mt-5 space-y-4" onsubmit={handleLogin}>
					<label class="block">
						<span class="text-xs font-medium text-[#5E636A]">超級管理員帳號</span>
						<input
							type="text"
							autocomplete="username"
							bind:value={loginUsername}
							placeholder="請輸入超管帳號"
							class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 text-sm text-[#2B2D30] focus:bg-white"
						/>
					</label>
					<label class="block">
						<span class="text-xs font-medium text-[#5E636A]">密碼</span>
						<input
							type="password"
							autocomplete="current-password"
							bind:value={loginPassword}
							placeholder="請輸入密碼"
							class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 text-sm text-[#2B2D30] focus:bg-white"
						/>
					</label>
					<button
						type="submit"
						disabled={loginBusy}
						class="w-full rounded-2xl bg-[#2B2D30] px-6 py-3.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#1B1D1F] disabled:opacity-50"
					>
						{loginBusy ? '驗證中…' : '進入平台控制台'}
					</button>
				</form>

				<div class="mt-5 border-t border-[#F1ECE4] pt-4 text-center">
					<a href="/platform" class="text-xs font-medium text-[#848990] hover:text-[#2B2D30]">
						← 返回 SalonOS 首頁
					</a>
				</div>
			</div>
		</main>
	{:else}
		<header class="sticky top-1 z-20 border-b border-[#EAE3D8]/90 bg-[#FBF9F6]/90 backdrop-blur-md">
			<div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
				<div class="flex items-center gap-3">
					<span class="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5B85A6] via-[#8E82B5] to-[#D4848A] text-sm font-bold text-white shadow-xs">
						SA
					</span>
					<div>
						<div class="flex items-center gap-2">
							<h1 class="text-lg font-bold text-[#2B2D30]">SalonOS 平台控制台</h1>
							<span class="rounded-full bg-[#F2EFF9] px-2.5 py-0.5 text-[11px] font-bold text-[#6A5D93]">
								超級管理員
							</span>
						</div>
						<p class="text-xs text-[#848990]">多店家租戶總覽 · 一店一庫 SQLite3 監控</p>
					</div>
				</div>

				<div class="flex items-center gap-2.5">
					<a
						href="/register"
						class="hidden rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3.5 py-1.5 text-xs font-medium text-[#3F6686] hover:bg-[#E1ECF5] sm:inline-flex"
					>
						+ 開通新店
					</a>
					<span class="hidden rounded-full border border-[#EAE3D8] bg-white px-3 py-1.5 text-xs font-medium text-[#5E636A] sm:inline">
						{data.adminName}
					</span>
					<button
						type="button"
						onclick={handleLogout}
						disabled={loggingOut}
						class="rounded-full border border-[#EAE3D8] bg-white px-3.5 py-1.5 text-xs font-medium text-[#5E636A] hover:border-[#EBCFD2] hover:bg-[#FAF0F1] hover:text-[#B05E65]"
					>
						登出
					</button>
				</div>
			</div>
		</header>

		<main class="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
			<!-- 4 Platform KPI Cards -->
			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<article class="admin-panel p-5">
					<span class="rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-2.5 py-0.5 text-xs font-bold text-[#3F6686]">
						總註冊髮廊
					</span>
					<p class="mt-3 text-3xl font-bold tabular-nums text-[#2B2D30]">{totalCount} 間</p>
				</article>
				<article class="admin-panel p-5">
					<span class="rounded-full border border-[#E3D7CB] bg-[#F6F1EC] px-2.5 py-0.5 text-xs font-bold text-[#735E4D]">
						營運啟用中
					</span>
					<p class="mt-3 text-3xl font-bold tabular-nums text-[#2B2D30]">{activeCount} 間</p>
				</article>
				<article class="admin-panel p-5">
					<span class="rounded-full border border-[#ECD6BF] bg-[#FBF3EA] px-2.5 py-0.5 text-xs font-bold text-[#B2723E]">
						試用中門市
					</span>
					<p class="mt-3 text-3xl font-bold tabular-nums text-[#2B2D30]">{trialCount} 間</p>
				</article>
				<article class="admin-panel p-5">
					<span class="rounded-full border border-[#D7D0EA] bg-[#F2EFF9] px-2.5 py-0.5 text-xs font-bold text-[#6A5D93]">
						全站資料庫總容量
					</span>
					<p class="mt-3 text-3xl font-bold tabular-nums text-[#2B2D30]">{totalDbKb.toLocaleString()} KB</p>
				</article>
			</div>

			{#if notice}
				<div class="rounded-2xl border border-[#C9DAE8] bg-[#EDF3F8] px-4 py-3 text-xs font-medium text-[#3F6686]">
					{notice}
				</div>
			{/if}

			<!-- Filter Bar -->
			<section class="admin-panel p-5 sm:p-6">
				<div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECE4] pb-4">
					<input
						type="search"
						bind:value={searchQuery}
						placeholder="搜尋店名、網址代號 slug、聯絡 Email…"
						class="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#2B2D30] focus:bg-white sm:w-80"
					/>
					<div class="flex flex-wrap gap-1.5 rounded-full bg-[#F4F0E8] p-1 text-xs font-medium">
						{#each [
							{ id: 'all', label: `全部 (${totalCount})` },
							{ id: 'active', label: `啟用中 (${activeCount})` },
							{ id: 'trialing', label: `試用中 (${trialCount})` },
							{ id: 'suspended', label: '已停權' }
						] as tab}
							<button
								type="button"
								onclick={() => (filterStatus = tab.id as typeof filterStatus)}
								class={`rounded-full px-3.5 py-1.5 transition-all ${
									filterStatus === tab.id ? 'bg-[#3F6686] text-white shadow-2xs' : 'text-[#5E636A]'
								}`}
							>
								{tab.label}
							</button>
						{/each}
					</div>
				</div>

				<!-- Shop List -->
				<div class="mt-4 divide-y divide-[#F1ECE4]">
					{#each filteredShops as shop (shop.id)}
						<div class="flex flex-col gap-4 py-5 first:pt-2 last:pb-0 lg:flex-row lg:items-center lg:justify-between">
							<div class="min-w-0 space-y-1.5">
								<div class="flex flex-wrap items-center gap-2">
									<span class="text-base font-bold text-[#2B2D30]">
										{shop.metrics.displayName || shop.name}
									</span>
									<span class="rounded-full bg-[#FAF8F4] px-2.5 py-0.5 font-mono text-xs text-[#5E636A] ring-1 ring-[#EAE3D8]">
										/{shop.slug}
									</span>
									{#if shop.id === 'default'}
										<span class="rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-2.5 py-0.5 text-[11px] font-bold text-[#3F6686]">
											旗艦門市 · LINE + PWA
										</span>
									{:else}
										<span class="rounded-full border border-[#E3D7CB] bg-[#F6F1EC] px-2.5 py-0.5 text-[11px] font-medium text-[#735E4D]">
											PWA 推播門市
										</span>
									{/if}
									{#if !shop.isActive}
										<span class="rounded-full border border-[#EBCFD2] bg-[#FAF0F1] px-2.5 py-0.5 text-[11px] font-bold text-[#B05E65]">
											已停權
										</span>
									{/if}
								</div>

								<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-[#5E636A]">
									<span>預約：{shop.metrics.bookingCount} 筆</span>
									<span>結帳單：{shop.metrics.transactionCount} 筆</span>
									<span>設計師：{shop.metrics.stylistCount} 位</span>
									<span>帳號：{shop.metrics.accountCount} 組</span>
									<span>DB 大小：{shop.metrics.dbSizeKb} KB</span>
									{#if shop.trialEndsAt}
										<span>試用到期：{formatDate(shop.trialEndsAt)}</span>
									{/if}
									{#if shop.ownerEmail}
										<span>Email：{shop.ownerEmail}</span>
									{/if}
								</div>

								<div class="flex flex-wrap items-center gap-3 pt-1 text-xs font-medium">
									<a
										href={shop.id === 'default' ? '/home' : `/${shop.slug}/home`}
										target="_blank"
										class="text-[#3F6686] hover:underline"
									>
										開啟門市官網 ↗
									</a>
									<a
										href={shop.id === 'default' ? '/admin' : `/${shop.slug}/admin`}
										target="_blank"
										class="text-[#6A5D93] hover:underline"
									>
										開啟管理後台 ↗
									</a>
								</div>
							</div>

							<div class="flex flex-wrap items-center gap-2.5">
								<div class="w-40">
									<WarmSelect
										value={shop.plan}
										options={planOptions}
										ariaLabel={`${shop.name} 方案`}
										size="sm"
										disabled={busyShopId === shop.id}
										onchange={(nextPlan: string) =>
											patchShop(
												shop.id,
												{
													plan: nextPlan,
													subscriptionStatus: nextPlan === 'trial' ? 'trialing' : 'active'
												},
												`已更新「${shop.metrics.displayName || shop.name}」為 ${nextPlan} 方案`
											)}
									/>
								</div>

								<button
									type="button"
									disabled={busyShopId === shop.id}
									onclick={() =>
										patchShop(
											shop.id,
											{ extendTrialDays: 14 },
											`已為「${shop.metrics.displayName || shop.name}」延長 14 天試用`
										)}
									class="rounded-xl border border-[#ECD6BF] bg-[#FBF3EA] px-3 py-2 text-xs font-medium text-[#B2723E] hover:bg-[#F5E6D3] disabled:opacity-50"
								>
									+14 天試用
								</button>

								<WarmToggle
									checked={shop.isActive}
									tone="blue"
									disabled={shop.id === 'default' || busyShopId === shop.id}
									ariaLabel={`${shop.name} 啟用開關`}
									onclick={() =>
										patchShop(
											shop.id,
											{ isActive: !shop.isActive },
											`已${shop.isActive ? '停權' : '重新啟用'}「${shop.metrics.displayName || shop.name}」`
										)}
								/>
							</div>
						</div>
					{:else}
						<div class="py-10 text-center text-sm text-[#848990]">
							沒有符合條件的店家
						</div>
					{/each}
				</div>
			</section>
		</main>
	{/if}
</div>

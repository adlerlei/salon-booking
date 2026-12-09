<script lang="ts">
	import { page } from '$app/state';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';

	let {
		current = '',
		userDisplayName = '',
		userPictureUrl = ''
	}: {
		current?: string;
		userDisplayName?: string;
		userPictureUrl?: string;
	} = $props();

	let open = $state(false);
	const shop = $derived((page.data?.shopContext as PublicShopContext | undefined) ?? null);
	const basePath = $derived(shop?.basePath || '');
	const shopName = $derived(shop?.name || 'JO造型髮藝');
	const monogram = $derived((shop?.name || 'JO').slice(0, 2).toUpperCase());

	const navLinks = [
		{ href: '/home' as const, label: '首頁', key: 'home' },
		{ href: '/services' as const, label: '服務項目', key: 'services' },
		{ href: '/faq' as const, label: '常見問題', key: 'faq' },
		{ href: '/announcements' as const, label: '最新公告', key: 'announcements' },
		{ href: '/column' as const, label: '髮藝專欄', key: 'column' },
		{ href: '/my-bookings' as const, label: '取消預約', key: 'cancel' }
	];

	const linkClass = (key: string) => {
		if (current === key) {
			return 'border border-[#C9DAE8] bg-[#EDF3F8] font-bold text-[#3F6686]';
		}
		if (key === 'cancel') {
			return 'text-[#B05E65] hover:bg-[#FAF0F1] hover:text-[#984A51]';
		}
		return 'text-[#5E636A] hover:bg-[#F2EFE8] hover:text-[#2B2D30]';
	};
</script>

<header class="sticky top-1 z-30 border-b border-[#E5E0D8] bg-[#F9F7F3]/92 backdrop-blur-md">
	<div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
		<a
			href={shopHref(basePath, '/home')}
			class="group flex min-w-0 items-center gap-2.5 rounded-xl py-0.5 transition-opacity hover:opacity-90"
		>
			<span
				class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2B2D30] text-xs font-bold tracking-wider text-[#F9F7F3] shadow-xs"
				aria-hidden="true"
			>
				{monogram}
				<span
					class="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#F9F7F3] bg-[#DB9B66]"
				></span>
			</span>
			<span class="min-w-0">
				<span class="block truncate text-base font-bold tracking-wide text-[#2B2D30] sm:text-lg">
					{shopName}
				</span>
				<span class="hidden text-[10px] font-medium tracking-[0.2em] text-[#848990] uppercase sm:block">
					Hair Salon
				</span>
			</span>
		</a>

		<nav aria-label="主導覽" class="hidden items-center gap-1 text-sm font-medium lg:flex">
			{#each navLinks as link}
				<a
					href={shopHref(basePath, link.href)}
					aria-current={current === link.key ? 'page' : undefined}
					class={`rounded-full px-3.5 py-2 transition-colors ${linkClass(link.key)}`}
				>
					{link.label}
				</a>
			{/each}
		</nav>

		<div class="flex items-center gap-2">
			{#if userDisplayName}
				<div
					class="hidden items-center gap-2 rounded-full border border-[#E5E0D8] bg-white px-2.5 py-1 sm:flex"
				>
					{#if userPictureUrl}
						<img
							src={userPictureUrl}
							alt=""
							class="h-6 w-6 rounded-full border border-[#E5E0D8] object-cover"
						/>
					{:else}
						<span
							class="flex h-6 w-6 items-center justify-center rounded-full bg-[#EDF3F8] text-xs font-bold text-[#3F6686]"
						>
							{userDisplayName.slice(0, 1)}
						</span>
					{/if}
					<span class="max-w-24 truncate text-xs font-medium text-[#2B2D30]">{userDisplayName}</span>
				</div>
			{/if}

			<a
				href={shopHref(basePath, '/')}
				aria-current={current === 'book' ? 'page' : undefined}
				class={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${
					current === 'book'
						? 'bg-[#2B2D30] text-white ring-2 ring-[#E5E0D8]'
						: 'bg-[#2B2D30] text-white shadow-xs hover:bg-[#1B1D1F]'
				}`}
			>
				<span class="h-1.5 w-1.5 rounded-full bg-[#DB9B66]" aria-hidden="true"></span>
				立即預約
			</a>

			<button
				type="button"
				class="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#E5E0D8] bg-white px-3.5 py-2 text-sm font-medium text-[#2B2D30] transition-colors hover:bg-[#F4F0E8] lg:hidden"
				aria-expanded={open}
				aria-controls="site-mobile-nav"
				onclick={() => (open = !open)}
			>
				<span>{open ? '收合' : '選單'}</span>
				<svg
					class="h-4 w-4 transition-transform duration-200 {open ? 'rotate-180' : ''}"
					viewBox="0 0 20 20"
					fill="currentColor"
					aria-hidden="true"
				>
					<path
						fill-rule="evenodd"
						d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
						clip-rule="evenodd"
					/>
				</svg>
			</button>
		</div>
	</div>

	{#if open}
		<nav
			id="site-mobile-nav"
			aria-label="行動版導覽"
			class="border-t border-[#E5E0D8] bg-[#F9F7F3] px-4 py-3 lg:hidden"
		>
			<div class="mx-auto max-w-6xl rounded-2xl border border-[#E5E0D8] bg-white p-2 shadow-sm">
				{#if userDisplayName}
					<div class="mb-2 flex items-center gap-2 rounded-xl bg-[#F9F7F3] px-3 py-2 text-xs text-[#5E636A] sm:hidden">
						{#if userPictureUrl}
							<img src={userPictureUrl} alt="" class="h-5 w-5 rounded-full object-cover" />
						{/if}
						<span>目前登入：<strong class="font-medium text-[#2B2D30]">{userDisplayName}</strong></span>
					</div>
				{/if}
				<div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
					{#each navLinks as link}
						<a
							href={shopHref(basePath, link.href)}
							aria-current={current === link.key ? 'page' : undefined}
							class={`flex min-h-11 items-center justify-center rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${linkClass(link.key)}`}
							onclick={() => (open = false)}
						>
							{link.label}
						</a>
					{/each}
				</div>
			</div>
		</nav>
	{/if}
</header>

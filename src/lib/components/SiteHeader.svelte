<script lang="ts">
	import { resolve } from '$app/paths';

	let { current = '' }: { current?: string } = $props();
	let open = $state(false);

	const links = [
		{ href: '/home' as const, label: '首頁', key: 'home' },
		{ href: '/services' as const, label: '服務', key: 'services' },
		{ href: '/faq' as const, label: '常見問題', key: 'faq' },
		{ href: '/my-bookings' as const, label: '取消預約', key: 'cancel' },
		{ href: '/' as const, label: '立即預約', key: 'book' }
	];

	const linkClass = (key: string) => {
		if (current === key) return 'bg-[#2B2D30] text-white';
		if (key === 'book') return 'bg-[#3D6B54] text-white hover:bg-[#325844]';
		if (key === 'cancel') return 'text-[#A3565E] hover:bg-[#EEEAF6]';
		return 'text-[#3F4348] hover:bg-[#EEEAF6]';
	};
</script>

<header class="sticky top-0 z-30 border-b border-[#D4CDC3] bg-[#F9F7F3]/90 backdrop-blur">
	<div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
		<a
			href={resolve('/home')}
			class="font-serif text-xl tracking-wide text-[#2B2D30]"
		>
			JO造型髮藝
		</a>

		<button
			type="button"
			class="inline-flex items-center rounded-full border border-[#D4CDC3] px-3 py-2 text-sm text-[#2B2D30] md:hidden"
			aria-expanded={open}
			aria-controls="site-nav"
			onclick={() => (open = !open)}
		>
			{open ? '關閉' : '選單'}
		</button>

		<nav id="site-nav" class="hidden items-center gap-1 text-sm md:flex">
			{#each links as link}
				<a href={resolve(link.href)} class={`rounded-full px-3 py-2 transition-colors ${linkClass(link.key)}`}>
					{link.label}
				</a>
			{/each}
		</nav>
	</div>

	{#if open}
		<nav class="border-t border-[#D4CDC3] px-4 py-3 md:hidden">
			<div class="mx-auto grid max-w-6xl gap-2">
				{#each links as link}
					<a
						href={resolve(link.href)}
						class={`rounded-xl px-3 py-3 text-sm ${linkClass(link.key)}`}
						onclick={() => (open = false)}
					>
						{link.label}
					</a>
				{/each}
			</div>
		</nav>
	{/if}
</header>

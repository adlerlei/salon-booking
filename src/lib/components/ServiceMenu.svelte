<script lang="ts">
	import { page } from '$app/state';
	import { serviceGroups } from '$lib/services';
	import { shopHref, type PublicShopContext } from '$lib/shopPath';

	const basePath = $derived((page.data?.shopContext as PublicShopContext | undefined)?.basePath || '');
</script>

<div class="grid gap-5 lg:grid-cols-3">
	{#each serviceGroups as group}
		<section
			id={group.id}
			class="bento-card bento-card-hover flex scroll-mt-24 flex-col overflow-hidden"
		>
			<div class="h-1.5 w-full" style="background-color: {group.accent}"></div>

			<div class="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
				<div>
					<span
						class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
						style="background-color: {group.wash}; color: {group.ink}; border: 1px solid {group.border}"
					>
						<span
							class="h-1.5 w-1.5 rounded-full"
							style="background-color: {group.accent}"
							aria-hidden="true"
						></span>
						{group.label}
					</span>
					<p class="mt-2.5 text-sm text-[#5E636A]">{group.note}</p>
				</div>

				<div
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
					style="background-color: {group.wash}; color: {group.ink}"
					aria-hidden="true"
				>
					{#if group.id === 'cut'}
						<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
							<path stroke-linecap="round" stroke-linejoin="round" d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243 4.243 3 3 0 004.243-4.243zm0-5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z" />
						</svg>
					{:else if group.id === 'color'}
						<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
							<path stroke-linecap="round" stroke-linejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
						</svg>
					{:else}
						<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
							<path stroke-linecap="round" stroke-linejoin="round" d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 007.92 12.446a9 9 0 11-8.313-12.454z" />
						</svg>
					{/if}
				</div>
			</div>

			<ul class="flex-1 px-6 pb-4">
				{#each group.items as service}
					<li class="flex items-center justify-between gap-4 border-t border-[#EFEBE3] py-3.5">
						<span class="text-base font-medium text-[#2B2D30]">{service.name}</span>
						<span
							class="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium"
							style="background-color: {group.wash}; color: {group.ink}"
						>
							{service.desc}
						</span>
					</li>
				{/each}
			</ul>

			<div class="border-t border-[#EFEBE3] bg-[#FCFBF8] px-6 py-3.5">
				<a
					href={shopHref(basePath, '/')}
					class="inline-flex items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-80"
					style="color: {group.ink}"
				>
					<span>預約此類服務</span>
					<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
						<path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
					</svg>
				</a>
			</div>
		</section>
	{/each}
</div>

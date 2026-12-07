<script lang="ts">
	import { serviceGroups } from '$lib/services';
</script>

<div class="grid gap-4 lg:grid-cols-3">
	{#each serviceGroups as group}
		<section
			id={group.id}
			class="scroll-mt-24 overflow-hidden rounded-3xl border border-[#E5E0D8] bg-white shadow-[0_16px_40px_rgba(43,45,48,0.05)]"
		>
			<div class="h-1.5" style="background: {group.accent}"></div>
			<div class="px-5 pt-5 pb-2">
				<p class="text-xs font-medium tracking-[0.18em]" style="color: {group.ink}">{group.label}</p>
				<p class="mt-1 text-sm text-[#6E747A]">{group.note}</p>
			</div>
			<ul class="px-5 pb-3">
				{#each group.items as service}
					<li class="flex items-baseline justify-between gap-4 border-t border-[#EFEBE4] py-3.5">
						<p class="text-base font-medium text-[#2B2D30]">{service.name}</p>
						<p class="shrink-0 text-sm text-[#5C6368]">{service.desc}</p>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>

<script lang="ts" module>
	let nextSelectId = 0;

	export type WarmSelectOption<V extends string = string> = {
		value: V;
		label: string;
		hint?: string;
	};
</script>

<script lang="ts" generics="T extends string = string">
	import { tick } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { fade, fly } from 'svelte/transition';

	let {
		value = $bindable<T>(),
		options,
		placeholder = '請選擇',
		disabled = false,
		ariaLabel,
		surface = 'white',
		size = 'md',
		class: extraClass = '',
		onchange
	}: {
		value: T;
		options: readonly WarmSelectOption<T>[];
		placeholder?: string;
		disabled?: boolean;
		ariaLabel?: string;
		surface?: 'white' | 'cream';
		size?: 'sm' | 'md';
		class?: string;
		onchange?: (value: T) => void;
	} = $props();

	const listboxId = `warm-select-${++nextSelectId}`;

	let open = $state(false);
	let highlightedIndex = $state(-1);
	let openUpward = $state(false);
	let panelStyle = $state('');
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let panelEl = $state<HTMLDivElement | null>(null);

	const selectedOption = $derived(options.find((opt) => opt.value === value) ?? null);

	function portal(node: HTMLElement) {
		document.body.appendChild(node);
		return {
			destroy() {
				node.remove();
			}
		};
	}

	function updatePosition() {
		if (!triggerEl) return;
		const rect = triggerEl.getBoundingClientRect();
		const maxWidth = Math.max(160, window.innerWidth - 16);
		const minWidth = Math.min(Math.max(rect.width, 160), maxWidth);
		const panelMaxWidth = Math.min(340, maxWidth);
		const measuredWidth = Math.min(Math.max(panelEl?.offsetWidth ?? minWidth, minWidth), panelMaxWidth);
		const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - measuredWidth - 8));
		const estimatedHeight = Math.min(options.length * 42 + 16, 260);
		const spaceBelow = window.innerHeight - rect.bottom - 12;
		const spaceAbove = rect.top - 12;

		if (spaceBelow < estimatedHeight && spaceAbove > spaceBelow) {
			openUpward = true;
			const maxHeight = Math.min(256, Math.max(120, spaceAbove));
			panelStyle = `left:${left}px;min-width:${minWidth}px;max-width:${panelMaxWidth}px;bottom:${window.innerHeight - rect.top + 6}px;max-height:${maxHeight}px;`;
		} else {
			openUpward = false;
			const maxHeight = Math.min(256, Math.max(140, spaceBelow));
			panelStyle = `left:${left}px;min-width:${minWidth}px;max-width:${panelMaxWidth}px;top:${rect.bottom + 6}px;max-height:${maxHeight}px;`;
		}
	}

	function scrollHighlightedIntoView() {
		if (!panelEl || highlightedIndex < 0) return;
		const active = panelEl.querySelector<HTMLElement>(`#${listboxId}-opt-${highlightedIndex}`);
		active?.scrollIntoView({ block: 'nearest' });
	}

	async function openMenu() {
		if (disabled || options.length === 0) return;
		const selectedIdx = options.findIndex((opt) => opt.value === value);
		highlightedIndex = selectedIdx >= 0 ? selectedIdx : 0;
		updatePosition();
		open = true;
		await tick();
		updatePosition();
		scrollHighlightedIntoView();
	}

	function closeMenu(returnFocus = false) {
		open = false;
		if (returnFocus) {
			triggerEl?.focus();
		}
	}

	function toggleMenu() {
		if (open) {
			closeMenu(false);
		} else {
			openMenu();
		}
	}

	function selectOption(opt: WarmSelectOption<T>) {
		value = opt.value;
		onchange?.(opt.value);
		closeMenu(true);
	}

	function moveHighlight(delta: number) {
		if (options.length === 0) return;
		const current = highlightedIndex < 0 ? 0 : highlightedIndex;
		highlightedIndex = (current + delta + options.length) % options.length;
		tick().then(scrollHighlightedIntoView);
	}

	function onTriggerKeydown(event: KeyboardEvent) {
		if (disabled) return;
		if (!open) {
			if (
				event.key === 'ArrowDown' ||
				event.key === 'ArrowUp' ||
				event.key === 'Enter' ||
				event.key === ' '
			) {
				event.preventDefault();
				openMenu();
			}
			return;
		}

		if (event.key === 'ArrowDown') {
			event.preventDefault();
			moveHighlight(1);
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			moveHighlight(-1);
		} else if (event.key === 'Home') {
			event.preventDefault();
			highlightedIndex = 0;
			tick().then(scrollHighlightedIntoView);
		} else if (event.key === 'End') {
			event.preventDefault();
			highlightedIndex = Math.max(0, options.length - 1);
			tick().then(scrollHighlightedIntoView);
		} else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			const target = options[highlightedIndex];
			if (target) selectOption(target);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			closeMenu(true);
		} else if (event.key === 'Tab') {
			closeMenu(false);
		}
	}

	$effect(() => {
		if (!open) return;

		const handlePointerDown = (event: PointerEvent) => {
			const target = event.target as Node | null;
			if (!target) return;
			if (triggerEl?.contains(target) || panelEl?.contains(target)) return;
			closeMenu(false);
		};

		const handleScroll = (event: Event) => {
			const target = event.target as Node | null;
			if (target && panelEl?.contains(target)) return;
			updatePosition();
		};

		const handleResize = () => updatePosition();

		window.addEventListener('pointerdown', handlePointerDown, true);
		window.addEventListener('scroll', handleScroll, true);
		window.addEventListener('resize', handleResize);

		return () => {
			window.removeEventListener('pointerdown', handlePointerDown, true);
			window.removeEventListener('scroll', handleScroll, true);
			window.removeEventListener('resize', handleResize);
		};
	});
</script>

<button
	bind:this={triggerEl}
	type="button"
	role="combobox"
	aria-haspopup="listbox"
	aria-expanded={open}
	aria-controls={listboxId}
	aria-activedescendant={open && highlightedIndex >= 0 ? `${listboxId}-opt-${highlightedIndex}` : undefined}
	aria-label={ariaLabel}
	{disabled}
	onclick={toggleMenu}
	onkeydown={onTriggerKeydown}
	class={`flex w-full items-center justify-between gap-2 rounded-xl border text-left text-sm transition-all focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
		size === 'sm' ? 'px-3 py-2' : 'px-3.5 py-2.5'
	} ${
		open
			? 'border-[#9A8472] bg-white ring-2 ring-[#9A8472]/15'
			: surface === 'cream'
				? 'border-[#E5E0D8] bg-[#FCFBF8] hover:border-[#CFC7BC] hover:bg-white'
				: 'border-[#E5E0D8] bg-white hover:border-[#CFC7BC]'
	} ${extraClass}`}
>
	<span class={`truncate ${selectedOption ? 'text-[#2B2D30]' : 'text-[#848990]'}`}>
		{selectedOption ? selectedOption.label : placeholder}
		{#if selectedOption?.hint}
			<span class="ml-1.5 text-xs font-normal text-[#848990]">({selectedOption.hint})</span>
		{/if}
	</span>

	<svg
		class={`h-4 w-4 shrink-0 text-[#848990] transition-transform duration-150 ${open ? 'rotate-180 text-[#735E4D]' : ''}`}
		fill="none"
		stroke="currentColor"
		viewBox="0 0 24 24"
		aria-hidden="true"
	>
		<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
	</svg>
</button>

{#if open}
	<div
		bind:this={panelEl}
		use:portal
		id={listboxId}
		role="listbox"
		aria-label={ariaLabel}
		style={panelStyle}
		in:fly={{ y: openUpward ? 6 : -6, duration: 150, easing: cubicOut }}
		out:fade={{ duration: 100 }}
		class="fixed z-[80] overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(43,45,48,0.18)]"
	>
		{#each options as opt, index (opt.value)}
			{@const isSelected = opt.value === value}
			{@const isHighlighted = index === highlightedIndex}
			<button
				id={`${listboxId}-opt-${index}`}
				type="button"
				role="option"
				aria-selected={isSelected}
				onmouseenter={() => (highlightedIndex = index)}
				onclick={() => selectOption(opt)}
				class={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
					isSelected
						? 'bg-[#EDF3F8] font-bold text-[#3F6686]'
						: isHighlighted
							? 'bg-[#F4F0E8] text-[#2B2D30]'
							: 'text-[#2B2D30] hover:bg-[#F4F0E8]'
				}`}
			>
				<span class="min-w-0 whitespace-nowrap">
					<span>{opt.label}</span>
					{#if opt.hint}
						<span class="ml-1.5 text-xs font-normal text-[#848990]">{opt.hint}</span>
					{/if}
				</span>

				{#if isSelected}
					<svg
						class="h-4 w-4 shrink-0 text-[#3F6686]"
						fill="none"
						stroke="currentColor"
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M5 13l4 4L19 7" />
					</svg>
				{/if}
			</button>
		{/each}
	</div>
{/if}

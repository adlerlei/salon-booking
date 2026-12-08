<script lang="ts" module>
	let nextDatePickerId = 0;
</script>

<script lang="ts">
	import { cubicOut } from 'svelte/easing';
	import { fade, fly } from 'svelte/transition';

	const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'] as const;

	let {
		value = $bindable<string>(''),
		min = '',
		ariaLabel = '選擇日期',
		surface = 'white',
		class: extraClass = ''
	}: {
		value: string;
		min?: string;
		ariaLabel?: string;
		surface?: 'white' | 'cream';
		class?: string;
	} = $props();

	const dialogId = `warm-datepicker-${++nextDatePickerId}`;

	let open = $state(false);
	let openUpward = $state(false);
	let panelStyle = $state('');
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let panelEl = $state<HTMLDivElement | null>(null);

	function parseDateParts(dateStr: string): Date | null {
		if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
		const [y, m, d] = dateStr.split('-').map(Number);
		const parsed = new Date(y, m - 1, d);
		if (parsed.getFullYear() !== y || parsed.getMonth() !== m - 1 || parsed.getDate() !== d) {
			return null;
		}
		parsed.setHours(0, 0, 0, 0);
		return parsed;
	}

	function formatYmd(date: Date): string {
		const y = date.getFullYear();
		const m = String(date.getMonth() + 1).padStart(2, '0');
		const d = String(date.getDate()).padStart(2, '0');
		return `${y}-${m}-${d}`;
	}

	const initialRef = parseDateParts(value) ?? new Date();
	let viewYear = $state(initialRef.getFullYear());
	let viewMonth = $state(initialRef.getMonth());

	const todayDate = $derived.by(() => {
		const d = new Date();
		d.setHours(0, 0, 0, 0);
		return d;
	});

	const tomorrowDate = $derived.by(() => {
		const d = new Date(todayDate);
		d.setDate(d.getDate() + 1);
		return d;
	});

	const todayStr = $derived(formatYmd(todayDate));
	const tomorrowStr = $derived(formatYmd(tomorrowDate));

	const minDate = $derived(parseDateParts(min) ?? null);
	const canPickToday = $derived(!minDate || todayDate >= minDate);
	const canPickTomorrow = $derived(!minDate || tomorrowDate >= minDate);

	const displayLabel = $derived.by(() => {
		const parsed = parseDateParts(value);
		if (!parsed) return '請選擇日期';
		const y = parsed.getFullYear();
		const m = String(parsed.getMonth() + 1).padStart(2, '0');
		const d = String(parsed.getDate()).padStart(2, '0');
		const weekday = WEEKDAY_LABELS[parsed.getDay()];
		return `${y}/${m}/${d} (${weekday})`;
	});

	const monthLabel = $derived(`${viewYear} 年 ${viewMonth + 1} 月`);

	const calendarDays = $derived.by(() => {
		const firstDay = new Date(viewYear, viewMonth, 1).getDay();
		const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
		const rows: (number | null)[][] = [];
		let row: (number | null)[] = [];
		for (let i = 0; i < firstDay; i++) row.push(null);
		for (let d = 1; d <= daysInMonth; d++) {
			row.push(d);
			if (row.length === 7) {
				rows.push(row);
				row = [];
			}
		}
		if (row.length > 0) {
			while (row.length < 7) row.push(null);
			rows.push(row);
		}
		return rows;
	});

	const canGoPrev = $derived.by(() => {
		if (!minDate) return true;
		const prevLast =
			viewMonth === 0 ? new Date(viewYear - 1, 11, 31) : new Date(viewYear, viewMonth, 0);
		prevLast.setHours(0, 0, 0, 0);
		return prevLast >= minDate;
	});

	function fmt(day: number): string {
		const m = String(viewMonth + 1).padStart(2, '0');
		const d = String(day).padStart(2, '0');
		return `${viewYear}-${m}-${d}`;
	}

	function isDisabled(day: number): boolean {
		if (!minDate) return false;
		const d = new Date(viewYear, viewMonth, day);
		d.setHours(0, 0, 0, 0);
		return d < minDate;
	}

	function isToday(day: number): boolean {
		return (
			viewYear === todayDate.getFullYear() &&
			viewMonth === todayDate.getMonth() &&
			day === todayDate.getDate()
		);
	}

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
		const width = Math.min(296, window.innerWidth - 16);
		const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
		const estimatedHeight = 356;
		const spaceBelow = window.innerHeight - rect.bottom - 12;
		const spaceAbove = rect.top - 12;

		if (spaceBelow < estimatedHeight && spaceAbove > spaceBelow) {
			openUpward = true;
			panelStyle = `left:${left}px;width:${width}px;bottom:${window.innerHeight - rect.top + 6}px;`;
		} else {
			openUpward = false;
			panelStyle = `left:${left}px;width:${width}px;top:${rect.bottom + 6}px;`;
		}
	}

	function openPopover() {
		const selected = parseDateParts(value) ?? minDate ?? new Date();
		viewYear = selected.getFullYear();
		viewMonth = selected.getMonth();
		updatePosition();
		open = true;
	}

	function closePopover(returnFocus = false) {
		open = false;
		if (returnFocus) {
			triggerEl?.focus();
		}
	}

	function togglePopover() {
		if (open) {
			closePopover(false);
		} else {
			openPopover();
		}
	}

	function pickDate(dateStr: string) {
		value = dateStr;
		closePopover(true);
	}

	function prevMonth() {
		if (!canGoPrev) return;
		if (viewMonth === 0) {
			viewMonth = 11;
			viewYear--;
		} else {
			viewMonth--;
		}
	}

	function nextMonth() {
		if (viewMonth === 11) {
			viewMonth = 0;
			viewYear++;
		} else {
			viewMonth++;
		}
	}

	$effect(() => {
		if (!open) return;

		const handlePointerDown = (event: PointerEvent) => {
			const target = event.target as Node | null;
			if (!target) return;
			if (triggerEl?.contains(target) || panelEl?.contains(target)) return;
			closePopover(false);
		};

		const handleKeydown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				closePopover(true);
			}
		};

		const handleScroll = () => updatePosition();
		const handleResize = () => updatePosition();

		window.addEventListener('pointerdown', handlePointerDown, true);
		window.addEventListener('keydown', handleKeydown);
		window.addEventListener('scroll', handleScroll, true);
		window.addEventListener('resize', handleResize);

		return () => {
			window.removeEventListener('pointerdown', handlePointerDown, true);
			window.removeEventListener('keydown', handleKeydown);
			window.removeEventListener('scroll', handleScroll, true);
			window.removeEventListener('resize', handleResize);
		};
	});
</script>

<button
	bind:this={triggerEl}
	type="button"
	aria-haspopup="dialog"
	aria-expanded={open}
	aria-controls={dialogId}
	aria-label={ariaLabel}
	onclick={togglePopover}
	class={`flex w-full items-center justify-between gap-1.5 rounded-xl border px-3 py-2.5 text-left text-sm transition-all focus:outline-none ${
		open
			? 'border-[#5B85A6] bg-white ring-2 ring-[#5B85A6]/20'
			: surface === 'cream'
				? 'border-[#E5E0D8] bg-[#FCFBF8] hover:border-[#CFC7BC] hover:bg-white'
				: 'border-[#E5E0D8] bg-white hover:border-[#CFC7BC]'
	} ${extraClass}`}
>
	<span class="flex min-w-0 items-center gap-1.5 truncate tabular-nums text-[#2B2D30]">
		<svg
			class="h-4 w-4 shrink-0 text-[#5B85A6]"
			fill="none"
			stroke="currentColor"
			viewBox="0 0 24 24"
			aria-hidden="true"
		>
			<path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="1.8"
				d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
			/>
		</svg>
		<span class="truncate">{displayLabel}</span>
	</span>

	<svg
		class={`h-4 w-4 shrink-0 text-[#848990] transition-transform duration-150 ${open ? 'rotate-180 text-[#3F6686]' : ''}`}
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
		id={dialogId}
		role="dialog"
		aria-label={ariaLabel}
		style={panelStyle}
		in:fly={{ y: openUpward ? 6 : -6, duration: 150, easing: cubicOut }}
		out:fade={{ duration: 100 }}
		class="fixed z-[80] rounded-2xl border border-[#E5E0D8] bg-white p-4 shadow-[0_18px_40px_-12px_rgba(43,45,48,0.18)]"
	>
		<!-- quick picks -->
		<div class="mb-3 flex items-center gap-2 border-b border-[#EFEBE3] pb-3">
			<button
				type="button"
				disabled={!canPickToday}
				onclick={() => pickDate(todayStr)}
				class={`rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
					value === todayStr
						? 'border-[#3F6686] bg-[#3F6686] text-white'
						: 'border-[#E5E0D8] bg-[#FCFBF8] text-[#2B2D30] hover:bg-[#F4F0E8]'
				}`}
			>
				今天
			</button>
			<button
				type="button"
				disabled={!canPickTomorrow}
				onclick={() => pickDate(tomorrowStr)}
				class={`rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
					value === tomorrowStr
						? 'border-[#3F6686] bg-[#3F6686] text-white'
						: 'border-[#E5E0D8] bg-[#FCFBF8] text-[#2B2D30] hover:bg-[#F4F0E8]'
				}`}
			>
				明天
			</button>
		</div>

		<!-- header -->
		<div class="mb-3 flex items-center justify-between">
			<button
				type="button"
				onclick={prevMonth}
				disabled={!canGoPrev}
				aria-label="上個月"
				class="rounded-xl p-1.5 text-[#5E636A] transition-colors hover:bg-[#F4F0E8] hover:text-[#2B2D30] disabled:opacity-30"
			>
				<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
				</svg>
			</button>
			<span class="text-sm font-bold text-[#2B2D30]">{monthLabel}</span>
			<button
				type="button"
				onclick={nextMonth}
				aria-label="下個月"
				class="rounded-xl p-1.5 text-[#5E636A] transition-colors hover:bg-[#F4F0E8] hover:text-[#2B2D30]"
			>
				<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
				</svg>
			</button>
		</div>

		<!-- weekday labels -->
		<div class="mb-1.5 grid grid-cols-7 text-center text-xs font-medium text-[#848990]">
			{#each WEEKDAY_LABELS as label}
				<div class="py-1">{label}</div>
			{/each}
		</div>

		<!-- days grid -->
		<div class="grid grid-cols-7 gap-1">
			{#each calendarDays as row}
				{#each row as day}
					{#if day === null}
						<div></div>
					{:else}
						{@const dateStr = fmt(day)}
						{@const selected = value === dateStr}
						<button
							type="button"
							disabled={isDisabled(day)}
							onclick={() => pickDate(dateStr)}
							class={`flex h-9 w-full items-center justify-center rounded-xl text-sm transition-all disabled:cursor-not-allowed disabled:opacity-30 ${
								selected
									? 'bg-[#3F6686] font-bold text-white shadow-xs'
									: isToday(day)
										? 'font-bold text-[#3F6686] ring-1 ring-[#5B85A6]/60 hover:bg-[#EDF3F8]'
										: 'text-[#2B2D30] hover:bg-[#F4F0E8]'
							}`}
						>
							{day}
						</button>
					{/if}
				{/each}
			{/each}
		</div>
	</div>
{/if}

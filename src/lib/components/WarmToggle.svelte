<script lang="ts">
	let {
		checked,
		disabled = false,
		ariaLabel,
		tone = 'blue',
		onclick
	}: {
		checked: boolean;
		disabled?: boolean;
		ariaLabel: string;
		tone?: 'blue' | 'mocha' | 'lavender';
		onclick?: () => void;
	} = $props();

	const checkedTrackClass: Record<'blue' | 'mocha' | 'lavender', string> = {
		blue: 'bg-[#5B85A6]',
		mocha: 'bg-[#9A8472]',
		lavender: 'bg-[#8E82B5]'
	};
</script>

<button
	type="button"
	role="switch"
	aria-checked={checked}
	aria-label={ariaLabel}
	{disabled}
	{onclick}
	class={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A8472] disabled:cursor-not-allowed disabled:opacity-45 ${
		checked ? checkedTrackClass[tone] : 'bg-[#DFD8CE] hover:bg-[#D2C9BD]'
	}`}
>
	<span
		aria-hidden="true"
		class={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-[0_2px_6px_rgba(43,45,48,0.2)] transition-transform duration-200 ${
			checked ? 'translate-x-5' : 'translate-x-0'
		}`}
	></span>
</button>

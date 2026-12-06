<script lang="ts">
	let {
		src,
		alt,
		tall = false
	}: {
		src: string;
		alt: string;
		tall?: boolean;
	} = $props();
</script>

<figure class="overflow-hidden rounded-[28px]">
	<img
		{src}
		{alt}
		class="w-full object-cover {tall ? 'h-52 sm:h-72 lg:h-80' : 'h-36 sm:h-44 lg:h-52'}"
		loading="lazy"
	/>
</figure>

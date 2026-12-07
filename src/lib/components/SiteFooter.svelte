<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<footer class="mt-12 border-t border-[#E5E0D8] bg-white">
	<div class="h-0.5 w-full bg-gradient-to-r from-[#5B85A6] via-[#D4848A] via-50% to-[#8E82B5] opacity-40"></div>
	<div class="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_0.8fr_0.8fr] lg:px-8">
		<div>
			<div class="flex items-center gap-2.5">
				<span
					class="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2B2D30] text-[11px] font-bold tracking-wider text-[#F9F7F3]"
					aria-hidden="true"
				>
					JO
				</span>
				<p class="text-lg font-bold tracking-wide text-[#2B2D30]">JO造型髮藝</p>
			</div>
			<p class="mt-3 max-w-md text-sm leading-relaxed text-[#5E636A]">
				新北市泰山區福興二街72號<br />
				營業時間 11:00–21:00（週日公休）<br />
				超過預約時間 10 分鐘，預約將不予保留。
			</p>
			<div class="mt-4 flex items-center gap-1.5" aria-hidden="true">
				<span class="h-2 w-2 rounded-full bg-[#5B85A6]"></span>
				<span class="h-2 w-2 rounded-full bg-[#9A8472]"></span>
				<span class="h-2 w-2 rounded-full bg-[#D4848A]"></span>
				<span class="h-2 w-2 rounded-full bg-[#DB9B66]"></span>
				<span class="h-2 w-2 rounded-full bg-[#8E82B5]"></span>
			</div>
		</div>

		<div class="text-sm">
			<p class="text-xs font-bold tracking-[0.16em] text-[#735E4D]">預約服務</p>
			<div class="mt-3 flex flex-col gap-2.5 text-[#5E636A]">
				<a href={resolve('/')} class="transition-colors hover:text-[#2B2D30]">立即預約</a>
				<a href={resolve('/my-bookings')} class="transition-colors hover:text-[#2B2D30]">取消預約</a>
				<a href={resolve('/services')} class="transition-colors hover:text-[#2B2D30]">服務項目</a>
			</div>
		</div>

		<div class="text-sm">
			<p class="text-xs font-bold tracking-[0.16em] text-[#3F6686]">認識我們</p>
			<div class="mt-3 flex flex-col gap-2.5 text-[#5E636A]">
				<a href={resolve('/home')} class="transition-colors hover:text-[#2B2D30]">官網首頁</a>
				<a href={resolve('/faq')} class="transition-colors hover:text-[#2B2D30]">常見問題</a>
				<a href={resolve('/announcements')} class="transition-colors hover:text-[#2B2D30]">最新公告</a>
				<a href={resolve('/column')} class="transition-colors hover:text-[#2B2D30]">髮藝專欄</a>
			</div>
		</div>
	</div>
</footer>

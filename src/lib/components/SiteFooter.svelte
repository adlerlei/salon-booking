<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<footer class="border-t border-[#e3d5c8] bg-white">
	<div
		class="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8"
	>
		<div>
			<p class="font-serif text-lg">JO造型髮藝</p>
			<p class="mt-2 text-sm leading-relaxed text-[#7c827e]">
				新北市泰山區福興二街72號<br />
				營業時間 11:00–21:00，週日公休。超過預約時間 10 分鐘，預約不予保留。
			</p>
		</div>
		<div class="text-sm">
			<p class="font-medium text-[#6e7c68]">預約</p>
			<div class="mt-2 flex flex-col gap-2 text-[#5c615e]">
				<a href={resolve('/')} class="hover:underline">立即預約</a>
				<a href={resolve('/my-bookings')} class="hover:underline">取消預約</a>
				<a href={resolve('/services')} class="hover:underline">服務項目</a>
			</div>
		</div>
		<div class="text-sm">
			<p class="font-medium text-[#6e8494]">更多</p>
			<div class="mt-2 flex flex-col gap-2 text-[#5c615e]">
				<a href={resolve('/faq')} class="hover:underline">常見問題</a>
				<a href={resolve('/announcements')} class="hover:underline">公告</a>
				<a href={resolve('/column')} class="hover:underline">髮藝專欄</a>
			</div>
		</div>
	</div>
</footer>

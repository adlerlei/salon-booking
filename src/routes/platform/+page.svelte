<script lang="ts">
	const features = [
		{
			badge: '專屬官網與預約連結',
			color: 'border-[#C9DAE8] bg-[#EDF3F8] text-[#3F6686]',
			bar: 'bg-[#5B85A6]',
			title: '一分鐘擁有專屬門市網址',
			description:
				'每家髮廊自動配置專屬預約官網（/店名代號/home）與即時排程日曆，Google 商家與 IG 都能直接貼上導流。'
		},
		{
			badge: 'PWA 推播免設 LINE',
			color: 'border-[#ECD6BF] bg-[#FBF3EA] text-[#B2723E]',
			bar: 'bg-[#DB9B66]',
			title: '裝到桌面就會響的預約提醒',
			description:
				'不需繁瑣的 LINE 官方帳號開發設定、沒有 200 則訊息上限。手機與櫃檯電腦加入桌面後，客人下訂秒通知。'
		},
		{
			badge: '一指收銀結帳 POS',
			color: 'border-[#E3D7CB] bg-[#F6F1EC] text-[#735E4D]',
			bar: 'bg-[#9A8472]',
			title: '預約轉結帳、現場點單一次搞定',
			description:
				'預約草稿自動帶入顧客，當場換項目、加護髮或折扣調價也能自由修改，收現／LINE Pay／轉帳分計對帳。'
		},
		{
			badge: '設計師權限嚴格隔離',
			color: 'border-[#D7D0EA] bg-[#F2EFF9] text-[#6A5D93]',
			bar: 'bg-[#8E82B5]',
			title: '設計師只看個人業績、不見店務營收',
			description:
				'老闆掌握全店日報／月報與熱門服務排行；設計師登入只看預約、結帳與「我的業績」，保護店內財務隱私。'
		},
		{
			badge: '輕量熟客紀錄 CRM',
			color: 'border-[#EBCFD2] bg-[#FAF0F1] text-[#B05E65]',
			bar: 'bg-[#D4848A]',
			title: '染膏配方與消費履歷自動歸戶',
			description:
				'結帳自動累計熟客來店次數與消費金額，下次預約或結帳時自動跳出上次服務與髮況筆記，老客人最安心。'
		},
		{
			badge: '獨立 SQLite3 資料庫',
			color: 'border-[#C9DAE8] bg-[#EDF3F8] text-[#3F6686]',
			bar: 'bg-[#5B85A6]',
			title: '一店一庫實體隔離＋異地加密備份',
			description:
				'每間髮廊擁有各自獨立的 SQLite 資料庫檔案，絕無跨店混用風險，搭配每日多雲端 AES-256 加密快照。'
		}
	];
</script>

<svelte:head>
	<title>SalonOS｜美髮沙龍線上預約、POS 收銀與熟客管理系統</title>
	<meta
		name="description"
		content="專為獨立髮廊與美髮工作室打造的雲端系統：專屬預約官網、PWA 桌面預約推播、一指收銀結帳、設計師分權報表與熟客紀錄，1 分鐘註冊免費試用 14 天。"
	/>
</svelte:head>

<div class="salon-shell min-h-[calc(100vh-4px)] text-[#2B2D30] selection:bg-[#2B2D30] selection:text-white">
	<header class="sticky top-1 z-30 border-b border-[#E5E0D8] bg-[#F9F7F3]/92 backdrop-blur-md">
		<div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
			<a href="/platform" class="flex items-center gap-2.5">
				<span
					class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5B85A6] via-[#8E82B5] to-[#D4848A] text-xs font-bold tracking-wider text-white shadow-xs"
				>
					SO
				</span>
				<div>
					<span class="block text-base font-bold tracking-wide text-[#2B2D30] sm:text-lg">
						SalonOS
					</span>
					<span class="hidden text-[10px] font-medium tracking-[0.18em] text-[#848990] uppercase sm:block">
						Hair Salon Platform
					</span>
				</div>
			</a>

			<nav class="hidden items-center gap-6 text-sm font-medium text-[#5E636A] md:flex">
				<a href="#features" class="transition-colors hover:text-[#2B2D30]">核心功能</a>
				<a href="#pricing" class="transition-colors hover:text-[#2B2D30]">方案預告</a>
				<a href="/jo-salon/home" class="transition-colors hover:text-[#2B2D30]">實體示範店</a>
			</nav>

			<div class="flex items-center gap-2.5">
				<a
					href="/jo-salon/home"
					class="hidden rounded-full border border-[#E5E0D8] bg-white px-4 py-2 text-xs font-medium text-[#5E636A] transition-colors hover:bg-[#F4F0E8] hover:text-[#2B2D30] sm:inline-flex"
				>
					逛逛示範店
				</a>
				<a
					href="/register"
					class="inline-flex items-center gap-1.5 rounded-full bg-[#2B2D30] px-4 py-2 text-xs font-medium text-white shadow-xs transition-all hover:bg-[#1B1D1F] sm:px-5 sm:py-2.5 sm:text-sm"
				>
					<span class="h-1.5 w-1.5 rounded-full bg-[#DB9B66]" aria-hidden="true"></span>
					免費開通試用
				</a>
			</div>
		</div>
	</header>

	<main class="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
		<!-- Hero -->
		<section class="mx-auto max-w-4xl text-center">
			<span class="inline-flex items-center gap-2 rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3.5 py-1.5 text-xs font-medium text-[#3F6686]">
				<span class="h-1.5 w-1.5 rounded-full bg-[#5B85A6]" aria-hidden="true"></span>
				1 分鐘自助開通 ・ 免綁 LINE ・ 14 天全功能免費試用
			</span>

			<h1 class="mt-5 text-4xl leading-[1.16] font-bold tracking-tight text-[#2B2D30] sm:text-5xl lg:text-6xl">
				把髮廊的預約、收銀與熟客<br class="hidden sm:inline" />
				<span class="text-[#5B85A6]">收進一個溫柔好用的工作台</span>
			</h1>

			<p class="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#5E636A] sm:text-lg">
				專為台灣獨立髮廊打造：不用買收銀機、也不用申請官方 LINE API。註冊完即擁有專屬預約官網、手機／電腦桌面推播、一指結帳 POS 與設計師個人業績報表。
			</p>

			<div class="mt-8 flex flex-wrap items-center justify-center gap-3.5">
				<a
					href="/register"
					class="inline-flex items-center gap-2 rounded-2xl bg-[#2B2D30] px-7 py-4 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#1B1D1F] hover:shadow-md sm:text-base"
				>
					<span>立即免費開通我的髮廊 →</span>
				</a>
				<a
					href="/jo-salon/home"
					class="inline-flex items-center rounded-2xl border border-[#E5E0D8] bg-white px-6 py-4 text-sm font-medium text-[#2B2D30] transition-colors hover:bg-[#F4F0E8] sm:text-base"
				>
					查看實際運作店面（JO造型髮藝）
				</a>
			</div>

			<p class="mt-4 text-xs text-[#848990]">
				免綁信用卡即可開始 ・ 支援電腦、iPad 平板、iPhone / Android 桌面安裝
			</p>
		</section>

		<!-- URL Preview Showcase -->
		<section class="mx-auto mt-12 max-w-4xl">
			<div class="bento-card overflow-hidden p-6 sm:p-8">
				<div class="grid gap-6 md:grid-cols-3">
					<div class="rounded-2xl border border-[#C9DAE8] bg-[#EDF3F8]/60 p-4">
						<p class="text-[11px] font-bold tracking-wider text-[#3F6686] uppercase">Step 1 · 客人官網</p>
						<p class="mt-1.5 font-mono text-sm font-bold text-[#2B2D30]">salon.jianyinlyu.com/<span class="text-[#3F6686]">店名</span></p>
						<p class="mt-1.5 text-xs leading-relaxed text-[#5E636A]">客人選服務看可約時段，免加 LINE、手機驗證即可下訂。</p>
					</div>
					<div class="rounded-2xl border border-[#ECD6BF] bg-[#FBF3EA]/70 p-4">
						<p class="text-[11px] font-bold tracking-wider text-[#B2723E] uppercase">Step 2 · 老闆後台</p>
						<p class="mt-1.5 font-mono text-sm font-bold text-[#2B2D30]">salon.jianyinlyu.com/<span class="text-[#B2723E]">店名</span>/admin</p>
						<p class="mt-1.5 text-xs leading-relaxed text-[#5E636A]">桌面安裝成 App 接收推播提醒，一指結帳看全店日報月報。</p>
					</div>
					<div class="rounded-2xl border border-[#D7D0EA] bg-[#F2EFF9]/70 p-4">
						<p class="text-[11px] font-bold tracking-wider text-[#6A5D93] uppercase">Step 3 · 設計師登入</p>
						<p class="mt-1.5 font-mono text-sm font-bold text-[#2B2D30]">同一個後台 ・ 權限分流</p>
						<p class="mt-1.5 text-xs leading-relaxed text-[#5E636A]">建立設計師帳號並綁定名單，登入僅看「我的業績」不見店營收。</p>
					</div>
				</div>
			</div>
		</section>

		<!-- 6 Bento Features -->
		<section id="features" class="mt-16">
			<div class="text-center">
				<span class="text-xs font-bold tracking-[0.2em] text-[#5B85A6] uppercase">Features</span>
				<h2 class="mt-2 text-3xl font-bold text-[#2B2D30]">從預約到結帳、熟客都替你想好了</h2>
			</div>

			<div class="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
				{#each features as feat}
					<article class="bento-card bento-card-hover flex flex-col overflow-hidden">
						<div class={`h-1.5 w-full ${feat.bar}`}></div>
						<div class="p-6">
							<span class={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${feat.color}`}>
								{feat.badge}
							</span>
							<h3 class="mt-4 text-lg font-bold text-[#2B2D30]">{feat.title}</h3>
							<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">{feat.description}</p>
						</div>
					</article>
				{/each}
			</div>
		</section>

		<!-- Plans Preview -->
		<section id="pricing" class="mt-16">
			<div class="bento-card overflow-hidden p-7 sm:p-10">
				<div class="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
					<div>
						<span class="inline-flex rounded-full border border-[#ECD6BF] bg-[#FBF3EA] px-3 py-1 text-xs font-bold text-[#B2723E]">
							早鳥公開測試中
						</span>
						<h2 class="mt-3 text-2xl font-bold text-[#2B2D30] sm:text-3xl">
							先免費開通 14 天全功能試用，覺得順手再訂閱
						</h2>
						<p class="mt-3 text-sm leading-relaxed text-[#5E636A]">
							試用期間完整開放線上預約、一指收銀結帳、營業額排行報表、無限設計師帳號分權與熟客消費履歷。每間店家獨立資料庫隔離存放，資料只屬於你。
						</p>
						<div class="mt-5 flex flex-wrap gap-3 text-xs font-medium text-[#5E636A]">
							<span class="rounded-lg bg-[#F4F0E8] px-3 py-1.5">✓ 不限電腦與手機台數</span>
							<span class="rounded-lg bg-[#F4F0E8] px-3 py-1.5">✓ 支援自訂價目（官網不強制公開價格）</span>
							<span class="rounded-lg bg-[#F4F0E8] px-3 py-1.5">✓ 含 PWA 推播與每小時備份</span>
						</div>
					</div>
					<div class="rounded-2xl border border-[#E5E0D8] bg-[#FAF8F4] p-6 text-center">
						<p class="text-xs font-bold tracking-[0.16em] text-[#735E4D] uppercase">14-Day Free Trial</p>
						<p class="mt-2 text-4xl font-bold text-[#2B2D30]">NT$ 0</p>
						<p class="mt-1 text-xs text-[#848990]">14 天全功能免費體驗（無需信用卡）</p>
						<a
							href="/register"
							class="mt-5 flex w-full items-center justify-center rounded-xl bg-[#3F6686] px-5 py-3.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#325470]"
						>
							馬上註冊開通店家 →
						</a>
					</div>
				</div>
			</div>
		</section>
	</main>

	<footer class="mt-14 border-t border-[#E5E0D8] bg-white">
		<div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-xs text-[#848990] sm:px-6 lg:px-8">
			<div class="flex items-center gap-2.5">
				<span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2B2D30] text-[10px] font-bold text-white">
					SO
				</span>
				<span>SalonOS 美髮沙龍經營管理平台</span>
			</div>
			<div class="flex items-center gap-5">
				<a href="/register" class="hover:text-[#2B2D30]">免費註冊試用</a>
				<a href="/jo-salon/home" class="hover:text-[#2B2D30]">示範門市</a>
				<a href="/superadmin" class="hover:text-[#2B2D30]">平台超級管理員</a>
			</div>
		</div>
	</footer>
</div>

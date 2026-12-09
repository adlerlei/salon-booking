<script lang="ts">
	import { onMount } from 'svelte';
	import JsonLd from '$lib/components/JsonLd.svelte';
	import {
		PLATFORM_NAME,
		PLATFORM_OG_IMAGE,
		PLATFORM_ORIGIN,
		registerJsonLd
	} from '$lib/seo-platform';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let shopName = $state('');
	let slug = $state('');
	let slugTouched = $state(false);
	let address = $state('');
	let ownerName = $state('');
	let ownerEmail = $state('');
	let username = $state('');
	let password = $state('');
	let turnstileToken = $state('');

	let submitting = $state(false);
	let errorMessage = $state('');
	let createdResult = $state<{
		shop: { id: string; slug: string; name: string };
		urls: { admin: string; home: string; booking: string };
	} | null>(null);

	const cleanSlugInput = (raw: string) =>
		raw
			.toLowerCase()
			.replace(/[^a-z0-9-]+/g, '-')
			.replace(/^-+/g, '')
			.slice(0, 30);

	const onSlugInput = (val: string) => {
		slugTouched = true;
		slug = cleanSlugInput(val);
	};

	const onShopNameInput = (val: string) => {
		shopName = val;
		if (!slugTouched) {
			const ascii = cleanSlugInput(val);
			if (ascii.length >= 3) slug = ascii;
		}
	};

	const loadTurnstile = async (siteKey: string) => {
		if (!siteKey || typeof window === 'undefined') return;
		await new Promise<void>((resolve, reject) => {
			if (document.getElementById('cf-turnstile-script')) {
				resolve();
				return;
			}
			const script = document.createElement('script');
			script.id = 'cf-turnstile-script';
			script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
			script.async = true;
			script.onload = () => resolve();
			script.onerror = () => reject(new Error('Turnstile 載入失敗'));
			document.head.appendChild(script);
		});

		const turnstile = (window as { turnstile?: { render: Function } }).turnstile;
		const mount = document.getElementById('turnstile-register');
		if (!turnstile || !mount) return;
		mount.innerHTML = '';
		turnstile.render(mount, {
			sitekey: siteKey,
			callback: (token: string) => {
				turnstileToken = token;
			},
			'expired-callback': () => {
				turnstileToken = '';
			}
		});
	};

	onMount(() => {
		if (data.turnstileEnabled && data.turnstileSiteKey) {
			void loadTurnstile(data.turnstileSiteKey).catch(() => {});
		}
	});

	const submitRegistration = async (e: SubmitEvent) => {
		e.preventDefault();
		errorMessage = '';
		const cleanSlug = slug.trim().toLowerCase().replace(/-+$/g, '');
		if (!shopName.trim() || !cleanSlug || !username.trim() || !password) {
			errorMessage = '請完整填寫店家名稱、專屬網址代號、老闆登入帳號與密碼';
			return;
		}
		if (data.turnstileEnabled && !turnstileToken) {
			errorMessage = '請先完成防機器人驗證';
			return;
		}

		submitting = true;
		try {
			const res = await fetch('/api/platform/register', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					slug: cleanSlug,
					shopName: shopName.trim(),
					address: address.trim(),
					ownerName: ownerName.trim() || `${shopName.trim()} 主理人`,
					ownerEmail: ownerEmail.trim(),
					username: username.trim().toLowerCase(),
					password,
					turnstileToken
				})
			});
			const json = (await res.json()) as {
				success: boolean;
				message?: string;
				shop?: { id: string; slug: string; name: string };
				urls?: { admin: string; home: string; booking: string };
			};
			if (!res.ok || !json.success || !json.shop || !json.urls) {
				errorMessage = json.message || '開通失敗，請確認欄位資料後重試';
				return;
			}
			createdResult = {
				shop: json.shop,
				urls: json.urls
			};
		} catch {
			errorMessage = '連線失敗，請稍後再試';
		} finally {
			submitting = false;
		}
	};
</script>

<svelte:head>
	<title>開通我的髮廊｜SalonOS 14 天免費試用</title>
	<meta
		name="description"
		content="1 分鐘免綁信用卡開通 SalonOS 美髮預約與 POS 收銀工作台：取得專屬預約官網、設定服務價目與設計師分權帳號，免費試用 14 天。"
	/>
	<meta name="robots" content="index, follow" />
	<link rel="canonical" href={`${PLATFORM_ORIGIN}/register`} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={PLATFORM_NAME} />
	<meta property="og:title" content="開通我的髮廊｜SalonOS 14 天免費試用" />
	<meta
		property="og:description"
		content="1 分鐘免綁信用卡開通 SalonOS 美髮預約與 POS 收銀工作台，享有獨立資料庫與 PWA 桌面推播。"
	/>
	<meta property="og:url" content={`${PLATFORM_ORIGIN}/register`} />
	<meta property="og:image" content={PLATFORM_OG_IMAGE} />
</svelte:head>

<JsonLd data={registerJsonLd} />

<div class="salon-shell min-h-[calc(100vh-4px)] text-[#2B2D30]">
	<header class="border-b border-[#E5E0D8] bg-[#F9F7F3]/92 backdrop-blur-md">
		<div class="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
			<a href="/platform" class="flex items-center gap-2.5">
				<span class="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#5B85A6] via-[#8E82B5] to-[#D4848A] text-xs font-bold text-white">
					SO
				</span>
				<span class="text-base font-bold text-[#2B2D30]">SalonOS</span>
			</a>
			<a href="/platform" class="text-xs font-medium text-[#5E636A] hover:text-[#2B2D30]">
				← 返回平台介紹
			</a>
		</div>
	</header>

	<main class="mx-auto max-w-2xl px-4 py-10 sm:px-6">
		{#if createdResult}
			<div class="bento-card overflow-hidden">
				<div class="h-1.5 w-full bg-gradient-to-r from-[#5B85A6] via-[#DB9B66] to-[#8E82B5]"></div>
				<div class="p-7 sm:p-10">
					<span class="inline-flex rounded-full border border-[#C9DAE8] bg-[#EDF3F8] px-3 py-1 text-xs font-bold text-[#3F6686]">
						✓ 已成功建立獨立資料庫與專屬門市
					</span>
					<h1 class="mt-3 text-2xl font-bold text-[#2B2D30] sm:text-3xl">
						歡迎「{createdResult.shop.name}」加入 SalonOS！
					</h1>
					<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
						已為您開通 14 天全功能試用，系統已建立獨立資料庫與預設服務項目，並幫您自動登入老闆帳號。
					</p>

					<div class="mt-6 space-y-3 rounded-2xl border border-[#EAE3D8] bg-[#FAF8F4] p-5 text-sm">
						<div>
							<p class="text-[11px] font-bold tracking-wider text-[#848990] uppercase">客人線上預約網址</p>
							<a
								href={createdResult.urls.booking}
								class="mt-0.5 block font-mono font-bold text-[#3F6686] underline-offset-2 hover:underline"
							>
								{createdResult.urls.booking}
							</a>
						</div>
						<div class="border-t border-[#EFEBE3] pt-3">
							<p class="text-[11px] font-bold tracking-wider text-[#848990] uppercase">專屬門市官網</p>
							<a
								href={createdResult.urls.home}
								class="mt-0.5 block font-mono font-bold text-[#735E4D] underline-offset-2 hover:underline"
							>
								{createdResult.urls.home}
							</a>
						</div>
					</div>

					<div class="mt-7 flex flex-col gap-3 sm:flex-row">
						<a
							href={createdResult.urls.admin}
							class="flex flex-1 items-center justify-center rounded-2xl bg-[#3F6686] px-6 py-3.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#325470]"
						>
							直接進入營業管理後台 →
						</a>
						<a
							href={createdResult.urls.home}
							class="flex items-center justify-center rounded-2xl border border-[#E5E0D8] bg-white px-5 py-3.5 text-sm font-medium text-[#2B2D30] hover:bg-[#F4F0E8]"
						>
							預覽公開官網
						</a>
					</div>
				</div>
			</div>
		{:else}
			<div class="bento-card overflow-hidden">
				<div class="h-1.5 w-full bg-gradient-to-r from-[#5B85A6] via-[#9A8472] to-[#8E82B5]"></div>
				<div class="p-6 sm:p-9">
					<span class="inline-flex items-center gap-1.5 rounded-full border border-[#ECD6BF] bg-[#FBF3EA] px-3 py-1 text-xs font-bold text-[#B2723E]">
						14 天全功能免費試用
					</span>
					<h1 class="mt-3 text-2xl font-bold text-[#2B2D30] sm:text-3xl">
						1 分鐘開通您的髮廊預約與結帳系統
					</h1>
					<p class="mt-2 text-sm leading-relaxed text-[#5E636A]">
						無需設定 LINE 官方帳號，開通後即可設定服務價目表與設計師帳號，並安裝到手機／電腦桌面接收預約通知。
					</p>

					{#if errorMessage}
						<div class="mt-5 rounded-xl border border-[#EBCFD2] bg-[#FAF0F1] px-4 py-3 text-sm text-[#B05E65]">
							{errorMessage}
						</div>
					{/if}

					<form class="mt-6 space-y-5" onsubmit={submitRegistration}>
						<div class="grid gap-4 sm:grid-cols-2">
							<label class="block">
								<span class="text-xs font-medium text-[#5E636A]">髮廊名稱 *</span>
								<input
									type="text"
									required
									value={shopName}
									oninput={(e) => onShopNameInput(e.currentTarget.value)}
									placeholder="例如：微光造型髮藝"
									class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 text-sm text-[#2B2D30] focus:bg-white"
								/>
							</label>

							<label class="block">
								<span class="text-xs font-medium text-[#5E636A]">專屬網址代號（英文／數字）*</span>
								<input
									type="text"
									required
									value={slug}
									oninput={(e) => onSlugInput(e.currentTarget.value)}
									placeholder="例如：star-hair"
									class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 font-mono text-sm text-[#2B2D30] focus:bg-white"
								/>
							</label>
						</div>

						<div class="rounded-xl border border-[#C9DAE8] bg-[#EDF3F8]/60 px-4 py-3 text-xs text-[#3F6686]">
							<p class="font-bold">您的專屬網址預覽：</p>
							<p class="mt-1 font-mono">
								客人預約：<span class="font-bold">salon.jianyinlyu.com/{slug || 'your-shop'}</span>
							</p>
							<p class="mt-0.5 font-mono">
								店家後台：<span class="font-bold">salon.jianyinlyu.com/{slug || 'your-shop'}/admin</span>
							</p>
						</div>

						<label class="block">
							<span class="text-xs font-medium text-[#5E636A]">門市地址（選填，將顯示於公開官網）</span>
							<input
								type="text"
								bind:value={address}
								placeholder="例如：台北市中山區XX路XX號"
								class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 text-sm text-[#2B2D30] focus:bg-white"
							/>
						</label>

						<div class="grid gap-4 sm:grid-cols-2">
							<label class="block">
								<span class="text-xs font-medium text-[#5E636A]">老闆／主理人稱呼 *</span>
								<input
									type="text"
									required
									bind:value={ownerName}
									placeholder="例如：Amy 總監"
									class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 text-sm text-[#2B2D30] focus:bg-white"
								/>
							</label>
							<label class="block">
								<span class="text-xs font-medium text-[#5E636A]">聯絡 Email（選填，帳單／通知用）</span>
								<input
									type="email"
									bind:value={ownerEmail}
									placeholder="owner@example.com"
									class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 text-sm text-[#2B2D30] focus:bg-white"
								/>
							</label>
						</div>

						<div class="grid gap-4 border-t border-[#F1ECE4] pt-5 sm:grid-cols-2">
							<label class="block">
								<span class="text-xs font-medium text-[#5E636A]">老闆登入帳號（英文／數字）*</span>
								<input
									type="text"
									required
									autocomplete="username"
									bind:value={username}
									placeholder="例如：starowner"
									class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 font-mono text-sm text-[#2B2D30] focus:bg-white"
								/>
							</label>
							<label class="block">
								<span class="text-xs font-medium text-[#5E636A]">登入密碼（至少 6 碼）*</span>
								<input
									type="password"
									required
									minlength="6"
									autocomplete="new-password"
									bind:value={password}
									placeholder="至少 6 位數密碼"
									class="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3 text-sm text-[#2B2D30] focus:bg-white"
								/>
							</label>
						</div>

						{#if data.turnstileEnabled && data.turnstileSiteKey}
							<div id="turnstile-register" class="flex justify-center pt-1"></div>
						{/if}

						<button
							type="submit"
							disabled={submitting}
							class="w-full rounded-2xl bg-[#2B2D30] px-6 py-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#1B1D1F] disabled:opacity-50"
						>
							{submitting ? '正在建立專屬資料庫…' : '立即免費開通我的專屬系統 →'}
						</button>
					</form>
				</div>
			</div>
		{/if}
	</main>
</div>

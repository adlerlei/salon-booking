export const PLATFORM_ORIGIN = 'https://salon.jianyinlyu.com';
export const PLATFORM_HOST = 'salon.jianyinlyu.com';
export const PLATFORM_NAME = 'SalonOS';
export const PLATFORM_TITLE = 'SalonOS｜台灣美髮預約系統、髮廊 POS 收銀與設計師業績管理';
export const PLATFORM_DESCRIPTION =
	'專為台灣獨立髮廊與美髮工作室設計的雲端系統：免綁 LINE 官方帳號即可用 PWA 桌面預約推播、一指 POS 收銀結帳、設計師分權只看個人業績、熟客染膏配方紀錄與獨立資料庫，14 天免信用卡免費試用。';
export const PLATFORM_KEYWORDS =
	'美髮預約系統,髮廊預約系統,美髮POS系統,髮廊收銀系統,美髮設計師業績管理,個人美髮工作室預約,免綁LINE預約系統,美髮熟客管理CRM,髮廊管理系統推薦,台灣美髮沙龍系統';
export const PLATFORM_OG_IMAGE = 'https://salon.jianyinlyu.com/images/og-salonos.png';

export const isPlatformScope = (url: URL) =>
	url.hostname === PLATFORM_HOST || url.searchParams.get('scope') === 'platform';

export type PlatformScenario = {
	badge: string;
	color: string;
	bar: string;
	title: string;
	pain: string;
	solution: string;
};

export const platformScenarios: PlatformScenario[] = [
	{
		badge: '一人工作室 · 個人設計師',
		color: 'border-[#C9DAE8] bg-[#EDF3F8] text-[#3F6686]',
		bar: 'bg-[#5B85A6]',
		title: '個人美髮工作室 / 一人預約制沙龍',
		pain: '幫客人剪染時一直回覆 LINE 訊息問時段，常錯過預約或忘記上次調的染膏配方。',
		solution:
			'把專屬預約網址貼在 IG 與 Google 商家，客人自助選時段；手機桌面安裝 PWA 即時推播提醒，結帳自動保存熟客配方與消費紀錄。'
	},
	{
		badge: '2–10 人獨立髮廊',
		color: 'border-[#ECD6BF] bg-[#FBF3EA] text-[#B2723E]',
		bar: 'bg-[#DB9B66]',
		title: '中小型質感髮廊與合夥團隊店面',
		pain: '店裡聘請多位設計師與助理，需要計算個人業績抽成，卻不想讓員工看到整間店的月營業額與財務明細。',
		solution:
			'老闆帳號看全店日報、月報與熱門服務排行；每位設計師用專屬帳號登入，只看預約行事曆、現場收銀與「我的業績」，嚴格保護營運隱私。'
	},
	{
		badge: '告別紙本與高月費 POS',
		color: 'border-[#D7D0EA] bg-[#F2EFF9] text-[#6A5D93]',
		bar: 'bg-[#8E82B5]',
		title: '想降低軟體成本的實體門市',
		pain: '傳統 POS 要買專用收銀機與熱感印表機，官方 LINE 群發超過 200 則又要加價，且預約客人到店常臨時更改服務項目。',
		solution:
			'現有電腦、iPad 或手機打開瀏覽器就能收銀結帳，預約轉結帳時可隨時增減護髮或調整金額；以 PWA 推播取代 LINE 通知零額外訊息費。'
	}
];

export type PlatformComparisonRow = {
	item: string;
	salonos: string;
	legacyLinePaper: string;
	chainPos: string;
};

export const platformComparisons: PlatformComparisonRow[] = [
	{
		item: '設備與導入門檻',
		salonos: '免買收銀機與專用硬體，現有電腦、iPad、手機 1 分鐘註冊開通',
		legacyLinePaper: '紙本行事曆＋個人 LINE，換手機或多人協作易遺漏',
		chainPos: '多需購置專用 POS 主機、出單機或簽訂 1–2 年合約'
	},
	{
		item: '新預約即時通知',
		salonos: 'PWA 安裝至手機／桌面即時推播，免申請 LINE 官方帳號、無 200 則上限',
		legacyLinePaper: '仰賴人工盯 LINE 回覆確認，或受官方帳號免費訊息則數限制',
		chainPos: '多數需另購簡訊點數或加價串接 LINE API'
	},
	{
		item: '現場換項目／加護髮結帳',
		salonos: '預約一鍵轉結帳草稿，到店臨時改項目、加購護髮或改折扣皆可自由調整',
		legacyLinePaper: '手寫記帳或 Excel 補登，月底對帳與統計服務排行耗時',
		chainPos: '部分制式 POS 預約與結帳分離，現場修改項目流程繁瑣'
	},
	{
		item: '設計師權限與營業額隱私',
		salonos: '老闆／設計師分權隔離：設計師僅見「我的業績」，看不到全店營業額',
		legacyLinePaper: '共用同一本帳本或後台，難以區分全店總營收與個人業績',
		chainPos: '多帳號分權功能常屬於高階付費方案才能解鎖'
	},
	{
		item: '官網價格公開彈性',
		salonos: '支援官網只顯示服務介紹與時間，不強制公開價格（店內結帳才用價目表）',
		legacyLinePaper: '需自行製作圖片或貼文更新價目表',
		chainPos: '許多預約平台強制在公開網頁標示固定售價'
	},
	{
		item: '資料庫隔離與備份',
		salonos: '一店一庫獨立 SQLite3 資料庫實體隔離＋多雲端 AES-256 加密備份',
		legacyLinePaper: '缺乏結構化備份，客戶資料與消費履歷分散在對話紀錄中',
		chainPos: '資料集中於平台多租戶主資料庫，匯出或遷移彈性較低'
	}
];

export type PlatformFaqItem = {
	tag: string;
	wash: string;
	ink: string;
	border: string;
	q: string;
	a: string;
};

export const platformFaqs: PlatformFaqItem[] = [
	{
		tag: '適用對象',
		wash: '#EDF3F8',
		ink: '#3F6686',
		border: '#C9DAE8',
		q: 'SalonOS 是什麼？適合哪種類型的台灣美髮店？',
		a: 'SalonOS 是專為台灣個人美髮工作室、獨立髮廊與質感沙龍設計的線上預約與 POS 收銀工作台。註冊後會自動配發專屬門市官網與預約連結，整合無綁 LINE 的 PWA 桌面推播、現場收銀結帳、設計師分權業績報表與熟客染護配方紀錄。'
	},
	{
		tag: 'PWA 推播',
		wash: '#FBF3EA',
		ink: '#B2723E',
		border: '#ECD6BF',
		q: '沒有申請 LINE 官方帳號也能接收客人預約通知嗎？',
		a: '可以，完全不需要設定 LINE 官方帳號或申請 Messaging API。只要將後台網頁安裝到手機或櫃檯電腦桌面（PWA），每次有客人完成線上預約或取消時，裝置就會收到即時推播通知，也沒有每月 200 則免費訊息上限。'
	},
	{
		tag: '彈性結帳',
		wash: '#F6F1EC',
		ink: '#735E4D',
		border: '#E3D7CB',
		q: '客人到店臨時想換項目或加做護髮，收銀結帳時能修改嗎？',
		a: '可以。在預約清單點擊「轉結帳」後，系統會先帶入顧客名稱、指定設計師與原預約項目，但結帳畫面的每一個項目、數量、加購護髮或折扣都可以當場自由增減與改價，支援現金、LINE Pay 與轉帳分計對帳。'
	},
	{
		tag: '權限隔離',
		wash: '#F2EFF9',
		ink: '#6A5D93',
		border: '#D7D0EA',
		q: '設計師登入後台看得到全店營業額或其他人的業績嗎？',
		a: '看不到。SalonOS 區分「老闆（Owner）」與「設計師（Stylist）」兩種角色：設計師登入後僅能管理預約與結帳並查看自己的「我的業績」與服務明細，全店當日／當月營業額、服務佔比排行與系統設定僅限老闆帳號存取，API 端也會強制驗證權限。'
	},
	{
		tag: '價目設定',
		wash: '#FAF0F1',
		ink: '#B05E65',
		border: '#EBCFD2',
		q: '官網可以不要顯示價格，只在店內收銀結帳時使用價目表嗎？',
		a: '可以。許多美髮沙龍依髮長與藥水品牌報價不同，因此公開給客人的預約官網可只呈現服務項目與預估時間、不強制公開價錢；實際價格表由老闆在後台自行維護，僅於櫃檯 POS 收銀結帳時點選帶入計算。'
	},
	{
		tag: '硬體支援',
		wash: '#EDF3F8',
		ink: '#3F6686',
		border: '#C9DAE8',
		q: '需要買收銀機或下載專用 App 嗎？支援哪些設備？',
		a: '不需要添購專用收銀機硬體。只要使用現有的電腦（macOS / Windows）、iPad 平板或 iPhone / Android 手機瀏覽器即可操作，也可一鍵加到主畫面成為桌面圖示，櫃檯電腦與設計師手機可同時登入協作。'
	},
	{
		tag: '資料安全',
		wash: '#F6F1EC',
		ink: '#735E4D',
		border: '#E3D7CB',
		q: '各家髮廊的顧客名單與營收資料會混在一起嗎？',
		a: '不會。不同於一般共用資料表的 SaaS 系統，SalonOS 採用「一店一庫」架構，每一間開通的髮廊都會建立獨立的 SQLite3 資料庫檔案實體隔離儲存，並搭配定時異地 AES-256 加密快照備份，確保各店客戶個資與營收數據互不干擾。'
	},
	{
		tag: '開通試用',
		wash: '#FBF3EA',
		ink: '#B2723E',
		border: '#ECD6BF',
		q: '14 天免費試用包含哪些功能？需要綁定信用卡嗎？',
		a: '註冊開通無需綁定任何信用卡，14 天內完整開放線上預約官網、PWA 桌面推播、一指 POS 收銀、設計師分權業績報表、公告與髮藝專欄及熟客消費履歷，確定操作順手後再決定是否訂閱。'
	}
];

export const platformJsonLd = {
	'@context': 'https://schema.org',
	'@graph': [
		{
			'@type': 'Organization',
			'@id': `${PLATFORM_ORIGIN}/#organization`,
			name: PLATFORM_NAME,
			alternateName: 'SalonOS 美髮沙龍經營管理平台',
			url: `${PLATFORM_ORIGIN}/`,
			logo: {
				'@type': 'ImageObject',
				url: `${PLATFORM_ORIGIN}/favicon.svg`
			},
			areaServed: {
				'@type': 'Country',
				name: 'Taiwan'
			}
		},
		{
			'@type': 'WebSite',
			'@id': `${PLATFORM_ORIGIN}/#website`,
			url: `${PLATFORM_ORIGIN}/`,
			name: PLATFORM_NAME,
			inLanguage: 'zh-Hant-TW',
			publisher: {
				'@id': `${PLATFORM_ORIGIN}/#organization`
			}
		},
		{
			'@type': 'SoftwareApplication',
			'@id': `${PLATFORM_ORIGIN}/#software`,
			name: 'SalonOS 美髮預約與 POS 收銀系統',
			applicationCategory: 'BusinessApplication',
			applicationSubCategory: 'Hair Salon Booking & POS Software',
			operatingSystem: 'Web, iOS PWA, Android PWA, macOS, Windows',
			inLanguage: 'zh-Hant-TW',
			url: `${PLATFORM_ORIGIN}/`,
			image: PLATFORM_OG_IMAGE,
			description: PLATFORM_DESCRIPTION,
			offers: {
				'@type': 'Offer',
				name: '14 天全功能免費試用',
				price: '0',
				priceCurrency: 'TWD',
				availability: 'https://schema.org/InStock',
				url: `${PLATFORM_ORIGIN}/register`
			},
			featureList: [
				'專屬髮廊預約官網（一分鐘取得 /店名代號 網址）',
				'PWA 手機與電腦桌面預約推播（免設定 LINE 官方帳號）',
				'預約一指轉 POS 收銀結帳（現場可自由換項目與調價）',
				'老闆與設計師權限嚴格隔離（設計師只看我的業績）',
				'熟客消費履歷與染護配方自動歸戶（輕量 CRM）',
				'一店一庫獨立 SQLite3 資料庫與加密備份'
			],
			audience: {
				'@type': 'BusinessAudience',
				audienceType: '台灣獨立髮廊、美髮沙龍、個人美髮工作室、美髮設計師'
			},
			publisher: {
				'@id': `${PLATFORM_ORIGIN}/#organization`
			}
		},
		{
			'@type': 'HowTo',
			'@id': `${PLATFORM_ORIGIN}/#howto`,
			name: '如何 1 分鐘免費開通 SalonOS 美髮預約與 POS 收銀系統',
			totalTime: 'PT1M',
			step: [
				{
					'@type': 'HowToStep',
					position: 1,
					name: '註冊取得專屬門市網址',
					text: '前往 SalonOS 開通頁輸入髮廊名稱、英文代號與老闆帳號，1 分鐘建立專屬預約官網與獨立資料庫。',
					url: `${PLATFORM_ORIGIN}/register`
				},
				{
					'@type': 'HowToStep',
					position: 2,
					name: '安裝桌面推播與設定價目',
					text: '將後台加入手機或電腦桌面接收 PWA 新預約推播，並在後台自訂店內結帳用的服務項目與價目表。'
				},
				{
					'@type': 'HowToStep',
					position: 3,
					name: '新增設計師帳號分權收銀',
					text: '建立設計師登入帳號與名單綁定，設計師可管預約與結帳並只看個人業績，老闆掌握全店日報與月報。'
				}
			]
		},
		{
			'@type': 'FAQPage',
			'@id': `${PLATFORM_ORIGIN}/#faq`,
			mainEntity: platformFaqs.map((item) => ({
				'@type': 'Question',
				name: item.q,
				acceptedAnswer: {
					'@type': 'Answer',
					text: item.a
				}
			}))
		}
	]
};

export const registerJsonLd = {
	'@context': 'https://schema.org',
	'@graph': [
		{
			'@type': 'WebPage',
			'@id': `${PLATFORM_ORIGIN}/register#webpage`,
			url: `${PLATFORM_ORIGIN}/register`,
			name: '開通我的髮廊｜SalonOS 14 天免費試用',
			description:
				'1 分鐘免信用卡註冊開通 SalonOS 美髮預約官網、PWA 桌面推播與一指收銀 POS 工作台。',
			inLanguage: 'zh-Hant-TW',
			isPartOf: {
				'@id': `${PLATFORM_ORIGIN}/#website`
			}
		},
		{
			'@type': 'BreadcrumbList',
			'@id': `${PLATFORM_ORIGIN}/register#breadcrumb`,
			itemListElement: [
				{
					'@type': 'ListItem',
					position: 1,
					name: 'SalonOS 平台首頁',
					item: `${PLATFORM_ORIGIN}/`
				},
				{
					'@type': 'ListItem',
					position: 2,
					name: '免費開通試用',
					item: `${PLATFORM_ORIGIN}/register`
				}
			]
		}
	]
};

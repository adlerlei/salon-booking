export type SalonService = {
	name: string;
	duration: number;
	desc: string;
};

export type ServiceGroup = {
	id: 'cut' | 'color' | 'care';
	label: string;
	note: string;
	accent: string;
	ink: string;
	wash: string;
	border: string;
	names: string[];
	items: SalonService[];
};

/** 預約／官網／後台共用的服務資料（單一來源） */
export const salonServices: SalonService[] = [
	{ name: '男生單剪', duration: 20, desc: '約 20 分鐘' },
	{ name: '女生單剪', duration: 30, desc: '約 30 分鐘' },
	{ name: '男生洗剪', duration: 30, desc: '約 30 分鐘' },
	{ name: '女生洗剪', duration: 50, desc: '約 50 分鐘' },
	{ name: '男生染髮', duration: 90, desc: '約 1.5 小時' },
	{ name: '女生染髮', duration: 120, desc: '約 2 小時' },
	{ name: '男生燙髮', duration: 90, desc: '約 1.5 小時' },
	{ name: '女生燙髮', duration: 180, desc: '約 3 小時' },
	{ name: '洗髮+頭皮保養', duration: 40, desc: '約 40 分鐘' },
	{ name: '洗剪+頭皮保養', duration: 60, desc: '約 1 小時' },
	{ name: '護髮+洗髮', duration: 30, desc: '約 30 分鐘' },
	{ name: '護髮+剪髮+洗髮', duration: 60, desc: '約 1 小時' }
];

export const serviceDurations: Record<string, number> = Object.fromEntries(
	salonServices.map((service) => [service.name, service.duration])
);

export const serviceGroups: ServiceGroup[] = [
	{
		id: 'cut',
		label: '剪髮',
		note: '單剪與洗剪',
		accent: '#5B85A6',
		ink: '#3F6686',
		wash: '#EDF3F8',
		border: '#C9DAE8',
		names: ['男生單剪', '女生單剪', '男生洗剪', '女生洗剪']
	},
	{
		id: 'color',
		label: '染燙',
		note: '依髮長與髮況調整',
		accent: '#DB9B66',
		ink: '#B2723E',
		wash: '#FBF3EA',
		border: '#ECD6BF',
		names: ['男生染髮', '女生染髮', '男生燙髮', '女生燙髮']
	},
	{
		id: 'care',
		label: '護髮・頭皮',
		note: '保養、洗護',
		accent: '#9A8472',
		ink: '#735E4D',
		wash: '#F6F1EC',
		border: '#E3D7CB',
		names: ['洗髮+頭皮保養', '洗剪+頭皮保養', '護髮+洗髮', '護髮+剪髮+洗髮']
	}
].map((group) => ({
	...group,
	items: group.names.map((name) => {
		const service = salonServices.find((item) => item.name === name);
		if (!service) throw new Error(`缺少服務：${name}`);
		return service;
	})
})) as ServiceGroup[];

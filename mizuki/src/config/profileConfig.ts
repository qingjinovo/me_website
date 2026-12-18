import type { ProfileConfig } from "../types/config";

export const profileConfig: ProfileConfig = {
	avatar: "/qingjin/avatar.png",
	name: "Qingjin",
	bio: "写代码，也记录生活。",
	typewriter: {
		enable: false,
		speed: 80,
	},
	links: [
		{
			name: "Home",
			icon: "fa7-solid:house",
			url: "https://10686.top/",
		},
		{
			name: "GitHub",
			icon: "fa7-brands:github",
			url: "https://github.com/qingjinovo",
		},
		{
			name: "Email",
			icon: "fa7-solid:envelope",
			url: "mailto:hiqingjin@163.com",
		},
		{
			name: "RSS",
			icon: "mdi:rss",
			url: "/rss.xml",
		},
	],
};

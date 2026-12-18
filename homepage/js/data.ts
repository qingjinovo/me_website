export interface Article {
	title: string
	url: string
	publishedAt: string
}

export interface Contribution {
	date: string
	count: number
	level: number
}

export function articlesFrom(items: Article[]): Article[] {
	const unique = new Map<string, Article>()
	for (const item of items) {
		if (typeof item?.title !== 'string' || !item.title.trim() ||
			typeof item.publishedAt !== 'string' || !Number.isFinite(Date.parse(item.publishedAt)) ||
			!URL.canParse(item.url)) continue
		const url = new URL(item.url)
		if (!['http:', 'https:'].includes(url.protocol)) continue
		const publishedAt = new Date(item.publishedAt).toISOString()
		const previous = unique.get(url.href)
		if (!previous || publishedAt > previous.publishedAt) {
			unique.set(url.href, { title: item.title.trim(), url: url.href, publishedAt })
		}
	}
	return [...unique.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
}

export function daysFrom(days: Contribution[]): Contribution[] {
	const dates = new Set<string>()
	return days.map(({ date, count, level }) => {
		if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
			new Date(date).toISOString().slice(0, 10) !== date || dates.has(date) ||
			!Number.isSafeInteger(count) || count < 0 ||
			!Number.isInteger(level) || level < 0 || level > 4) {
			throw new Error('无效的贡献数据')
		}
		dates.add(date)
		return { date, count, level: count ? level : 0 }
	})
}

export async function snapshot(name: 'articles' | 'contributions') {
	const response = await fetch('./data/' + name + '.json', { cache: 'no-cache' })
	if (!response.ok) throw new Error(name + ': ' + response.status)
	return response.json()
}

import { DomUtils, parseDocument } from 'htmlparser2'
import Parser from 'rss-parser'
import { articlesFrom, daysFrom } from '../js/data.ts'

// GitHub's public calendar pairs each grid cell with a separate tooltip by ID.
export function publicCalendar(html) {
	const root = parseDocument(html)
	const tips = new Map(DomUtils.getElementsByTagName('tool-tip', root)
		.map(node => [node.attribs.for, DomUtils.textContent(node).trim()]))
	const days = DomUtils.getElementsByTagName('td', root)
		.filter(node => node.attribs['data-date'])
		.map(({ attribs }) => {
			const text = tips.get(attribs.id)
			const match = text?.match(/^(No|[\d,]+) contributions? on /i)
			if (!match || !/^[0-4]$/.test(attribs['data-level'])) {
				throw new Error('GitHub 公开日历格式有变')
			}
			return {
				date: attribs['data-date'],
				count: /^no$/i.test(match[1]) ? 0 : Number(match[1].replaceAll(',', '')),
				level: Number(attribs['data-level']),
			}
		})
	return daysFrom(days).sort((a, b) => a.date.localeCompare(b.date))
}

export async function feedArticles(xml, base, now = Date.now()) {
	const feed = await new Parser().parseString(xml)
	return articlesFrom(feed.items.map(item => ({
		title: item.title,
		url: item.link?.trim() && URL.canParse(item.link, base)
			? new URL(item.link, base).href : '',
		publishedAt: item.isoDate ?? item.pubDate,
	}))).filter(item => Date.parse(item.publishedAt) <= now).slice(0, 3)
}

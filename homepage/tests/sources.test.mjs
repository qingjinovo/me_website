import assert from 'node:assert/strict'
import test from 'node:test'
import { feedArticles, publicCalendar } from '../scripts/sources.mjs'

test('公开日历按 ID 关联提示文本，区分零次、一次和多次贡献', () => {
	const html = [
		'<td id="b" data-date="2026-01-02" data-level="1"></td>',
		'<td data-date="2026-01-01" id="a" data-level="0"></td>',
		'<td id="c" data-date="2026-01-03" data-level="4"></td>',
		'<tool-tip for="a">No contributions on January 1st.</tool-tip>',
		'<tool-tip for="b">1 contribution on January 2nd.</tool-tip>',
		'<tool-tip for="c">1,002 contributions on January 3rd.</tool-tip>',
	].join('')
	assert.deepEqual(publicCalendar(html), [
		{ date: '2026-01-01', count: 0, level: 0 },
		{ date: '2026-01-02', count: 1, level: 1 },
		{ date: '2026-01-03', count: 1002, level: 4 },
	])
	assert.throws(() => publicCalendar(html.replace('for="a"', 'for="missing"')))
})

test('RSS 过滤未来日期和无效链接，按发布时间去重取最新三篇', async () => {
	const posts = [['old', '/a', 1], ['b', '/b', 2], ['c', '/c', 3], ['d', '/d', 4],
		['new', '/a', 5], ['unsafe', 'javascript:alert(1)', 6], ['future', '/future', 9]]
	const xml = '<rss version="2.0"><channel>' + posts.map(([title, url, day]) =>
		`<item><title>${title}</title><link>${url}</link><pubDate>2026-01-0${day}T00:00:00Z</pubDate></item>`
	).join('') + '</channel></rss>'
	const items = await feedArticles(xml, 'https://example.org/rss.xml', Date.parse('2026-01-07'))
	assert.deepEqual(items.map(item => item.title), ['new', 'd', 'c'])
	assert.equal(items[0].url, 'https://example.org/a')
})

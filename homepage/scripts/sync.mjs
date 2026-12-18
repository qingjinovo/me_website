import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { feedArticles, publicCalendar } from './sources.mjs'
import site from '../site.json' with { type: 'json' }
import { articlesFrom, daysFrom } from '../js/data.ts'

const directory = 'public/data'
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE']

async function githubApi(token) {
	const query = `query Calendar($login: String!) {
		user(login: $login) {
			contributionsCollection {
				contributionCalendar {
					weeks { contributionDays { date contributionCount contributionLevel } }
				}
			}
		}
	}`
	const response = await fetch('https://api.github.com/graphql', {
		method: 'POST',
		headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
		body: JSON.stringify({ query, variables: { login: site.github } }),
		signal: AbortSignal.timeout(12000),
	})
	if (!response.ok) throw new Error('GitHub HTTP ' + response.status)
	const result = await response.json()
	if (result.errors?.length) throw new Error('GraphQL 返回错误')
	const { weeks } = result.data.user.contributionsCollection.contributionCalendar
	return daysFrom(weeks.flatMap(week => week.contributionDays.map(day => ({
		date: day.date,
		count: day.contributionCount,
		level: levels.indexOf(day.contributionLevel),
	}))))
}

async function contributions() {
	if (process.env.GITHUB_TOKEN) {
		try {
			return await githubApi(process.env.GITHUB_TOKEN)
		} catch (error) {
			console.warn('GitHub API 不可用，尝试公开日历：' + error.message)
		}
	}
	const login = encodeURIComponent(site.github)
	const response = await fetch('https://github.com/users/' + login + '/contributions', {
		headers: { 'Accept-Language': 'en-US' },
		signal: AbortSignal.timeout(12000),
	})
	if (!response.ok) throw new Error('公开日历 HTTP ' + response.status)
	const days = publicCalendar(await response.text())
	if (days.length < 168) throw new Error('公开日历不足 24 周')
	return days
}

async function articles() {
	const feed = process.env.RSS_URL || site.feed
	if (!feed) return site.articles.length ? articlesFrom(site.articles) : undefined
	if (!process.env.RSS_URL && feed === new URL('rss.xml', site.blog).href) {
		try {
			const xml = await readFile(new URL('../../mizuki/dist/rss.xml', import.meta.url), 'utf8')
			console.log('读取本地 Mizuki RSS')
			return await feedArticles(xml, feed)
		} catch (error) {
			if (error.code !== 'ENOENT') console.warn('本地 RSS 无法解析，尝试线上订阅')
		}
	}
	const response = await fetch(feed, { signal: AbortSignal.timeout(12000) })
	if (!response.ok) throw new Error('博客 HTTP ' + response.status)
	return feedArticles(await response.text(), response.url)
}

async function sync(name, key, getData) {
	const path = directory + '/' + name + '.json'
	// A first offline build still serves valid, empty snapshots.
	try {
		await writeFile(path, JSON.stringify({ updatedAt: null, [key]: [] }), { flag: 'wx' })
	} catch (error) {
		if (error.code !== 'EEXIST') throw error
	}
	let items
	try {
		items = await getData()
		if (!items) return
		if (!items.length) throw new Error('没有有效数据')
	} catch (error) {
		console.warn(name + ' 同步失败，保留原快照：' + error.message)
		return
	}
	const temp = path + '.' + process.pid + '.tmp'
	await writeFile(temp, JSON.stringify({ updatedAt: new Date().toISOString(), [key]: items }))
	await rename(temp, path)
	console.log(name + ' 已更新 ' + items.length + ' 条')
}

await mkdir(directory, { recursive: true })
await Promise.all([sync('articles', 'items', articles), sync('contributions', 'days', contributions)])

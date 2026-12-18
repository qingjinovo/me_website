import { articlesFrom, snapshot } from './data'

export async function initArticles() {
	const items = articlesFrom((await snapshot('articles')).items).slice(0, 3)
	if (!items.length) return

	const panel = document.querySelector<HTMLElement>('.articles')!
	const date = new Intl.DateTimeFormat('zh-CN', {
		month: '2-digit', day: '2-digit', timeZone: 'Asia/Shanghai',
	})
	for (const item of items) {
		const link = document.createElement('a')
		const url = new URL(item.url)
		const origin = panel.querySelector<HTMLAnchorElement>('.visit')!.origin
		if (import.meta.env.DEV && import.meta.env.VITE_BLOG_PREVIEW && url.origin === origin) {
			link.href = new URL(import.meta.env.VITE_BLOG_PREVIEW).origin + url.pathname + url.search + url.hash
		} else {
			link.href = item.url
		}
		link.target = '_blank'
		link.rel = 'noopener'
		const title = document.createElement('span')
		title.textContent = link.title = item.title
		const time = document.createElement('time')
		time.dateTime = item.publishedAt
		time.textContent = date.format(new Date(item.publishedAt)).replace('/', '.')
		link.append(title, time)
		panel.append(link)
	}
	panel.querySelector('.visit')!.remove()
	panel.querySelector('h2')!.hidden = false
}

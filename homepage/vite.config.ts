import { defineConfig } from 'vite'
import site from './site.json'

const github = 'https://github.com/' + encodeURIComponent(site.github)
const fields = {
	name: site.name,
	signature: site.signature,
	blog: site.blog,
	drive: site.drive,
	github: github + '/',
	projects: github + '?tab=repositories',
	email: site.email,
	playlist: JSON.stringify(site.playlist),
	nest: site.effects?.nest === false ? 'false' : 'true',
	click: site.effects?.click === false ? 'false' : 'true',
}

function escapeHtml(value: string) {
	return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
		.replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export default defineConfig({
	base: './',
	plugins: [{
		name: 'qingjin-home',
		transformIndexHtml: {
			order: 'pre',
			handler(html) {
				if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(site.email)) {
					html = html.replace(/<a href="mailto:.*?<\/a>/, '')
				}
				return html.replace(/{{(\w+)}}/g, (_, key: keyof typeof fields) => escapeHtml(fields[key]))
			},
		},
	}],
})

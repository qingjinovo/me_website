import { expect, test, type Page } from '@playwright/test'
import site from '../site.json' with { type: 'json' }

const sunset = new Date('2026-01-20T18:26:00+08:00')
const sizes = [[1672, 941], [1366, 768], [1920, 1080], [1024, 700], [390, 844], [320, 568]]

async function dimensions(page: Page) {
	return page.evaluate(() => ({
		width: document.documentElement.scrollWidth,
		height: document.documentElement.scrollHeight,
	}))
}

test('首页、入口和书签', async ({ page }) => {
	const errors: string[] = []
	page.on('pageerror', error => errors.push(error.message))
	page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
	page.on('response', response => { if (response.status() >= 400) errors.push(response.url()) })
	await page.clock.setFixedTime(sunset)
	await page.goto('/')
	await expect(page.locator('html')).toHaveAttribute('data-period', 'sunset')
	await expect(page.locator('#wallpaper img.current')).toHaveAttribute('src', /sunset\.webp/)
	await expect.poll(() => page.locator('#wallpaper picture').evaluate(el => getComputedStyle(el).opacity)).toBe('1')
	await expect(page.locator('.clock')).toHaveText('18:26')
	const links = page.locator('.shortcuts a')
	await expect(links).toHaveText(['博客', '书签', 'GitHub', '项目', '网盘'])
	const github = 'https://github.com/' + site.github
	for (const [i, url] of [site.blog, './Bookmark.html', github + '/', github + '?tab=repositories', site.drive].entries()) {
		await expect(links.nth(i)).toHaveAttribute('href', url)
		if (i === 1) continue
		await expect(links.nth(i)).toHaveAttribute('target', '_blank')
		await expect(links.nth(i)).toHaveAttribute('rel', 'noopener')
	}
	await expect(page.locator('.social a')).toHaveCount(2)
	await expect(page.locator('.social a').first()).toHaveAttribute('href', github + '/')
	await expect(page.locator('.social a').nth(1)).toHaveAttribute('href', 'mailto:' + site.email)
	for (const [width, height] of sizes) {
		await page.setViewportSize({ width, height })
		const size = await dimensions(page)
		expect(size.width).toBe(width)
		if (width >= 1024) expect(size.height).toBe(height)
		await page.screenshot({ path: 'test-results/home-' + width + '.png', fullPage: true })
	}
	expect(errors).toEqual([])
	// Avoid contacting external analytics, fonts or bookmark destinations.
	await page.route('**/*', route => route.request().url().startsWith('http://127.0.0.1:4173/')
		? route.continue() : route.fulfill({ status: 204 }))
	await links.nth(1).click()
	await expect(page).toHaveURL(/\/Bookmark.html$/)
	await expect(page.locator('h1')).toHaveText('Bookmarks')
})

test('分时壁纸、失败重试、恢复与跨日', async ({ page }) => {
	const requests: string[] = []
	let fail = true
	await page.route('**/wallpapers/*', route => {
		const file = route.request().url().split('/').pop()!
		requests.push(file)
		if (/^day(-960|-1280)?\.(avif|webp)$/.test(file) && fail) {
			fail = false
			return route.abort()
		}
		return route.continue()
	})
	await page.clock.install({ time: new Date('2026-01-20T04:58:00+08:00') })
	await page.clock.pauseAt(new Date('2026-01-20T04:59:00+08:00'))
	await page.goto('/')
	const background = page.locator('#wallpaper img.current')
	await expect(background).toHaveAttribute('src', /night\.webp/)
	await page.clock.fastForward(60000)
	await expect(background).toHaveAttribute('src', /dawn\.webp/)
	const failure = page.waitForEvent('requestfailed', req => /\/day(-960|-1280)?\.(avif|webp)$/.test(req.url()))
	await page.clock.fastForward('03:00:00')
	await failure
	await expect(background).toHaveAttribute('src', /dawn\.webp/)
	await page.clock.fastForward(60000)
	await expect(background).toHaveAttribute('src', /day\.webp/)
	await page.clock.fastForward('08:59:00')
	await expect(background).toHaveAttribute('src', /sunset\.webp/)
	await page.clock.setSystemTime(new Date('2026-01-20T20:00:00+08:00'))
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
	await expect(background).toHaveAttribute('src', /night\.webp/)
	await page.clock.fastForward('04:00:00')
	await expect(page.locator('.clock')).toHaveText('00:00')
	// Chromium may reuse the first night's decoded image without a second request.
	const initial = ['night.avif', 'dawn.avif', 'day.avif', 'day.avif', 'sunset.avif']
	expect([initial, [...initial, 'night.avif']]).toContainEqual(requests)
})

test('快照不可用时保留导航', async ({ page }) => {
	await page.route('**/data/*.json', route => route.abort())
	await page.goto('/')
	await expect(page.locator('.calendar')).toBeHidden()
	await expect(page.locator('.visit')).toHaveAttribute('href', site.blog)
	await expect(page.locator('.shortcuts a')).toHaveCount(5)
})

test('关闭脚本时仍能访问入口', async ({ browser, baseURL }) => {
	const page = await browser.newPage({ javaScriptEnabled: false, baseURL })
	await page.goto('/')
	await expect(page.locator('h1')).toHaveText(site.name)
	await expect(page.locator('.shortcuts a')).toHaveCount(5)
	await expect(page.locator('.visit')).toHaveAttribute('href', site.blog)
	await page.close()
})

async function addPlaylist(page: Page) {
	const tracks = ['one', 'broken', 'two'].map(title => ({
		title, src: './' + title + '.wav', cover: './images/wallpapers/sunset.webp',
	}))
	await page.route('http://127.0.0.1:4173/', async route => {
		const response = await route.fetch()
		const body = (await response.text()).replace(/data-playlist="[^"]*"/, "data-playlist='" + JSON.stringify(tracks) + "'")
		await route.fulfill({ response, body })
	})
}

test('24 周热力图、文章过滤、适配和基准位置', async ({ page }) => {
	await addPlaylist(page)
	await page.clock.setFixedTime(sunset)
	const days = Array.from({ length: 168 }, (_, i) => ({
		date: new Date(sunset.getTime() - i * 86400000).toISOString().slice(0, 10),
		level: i * 13 % 17 % 5, count: i * 13 % 17,
	}))
	await page.route('**/contributions.json', route => route.fulfill({ json: { days } }))
	const items = ['造一台小相机', '山里的周末', '给书签找个家'].map((title, i) => ({
		title, publishedAt: '2026-01-' + ['08', '12', '20'][i] + 'T12:00:00Z', url: site.blog + i,
	}))
	items.push(items[2], { ...items[2], url: 'javascript:alert(1)' }, { ...items[1], publishedAt: 'bad date' })
	await page.route('**/articles.json', route => route.fulfill({ json: { items } }))
	await page.goto('/')
	await expect(page.locator('.days span')).toHaveCount(164)
	await expect(page.locator('.articles span')).toHaveText(['给书签找个家', '山里的周末', '造一台小相机'])
	await expect(page.locator('.articles a').first()).toHaveAttribute('href', site.blog + '2')
	await expect(page.locator('.articles time').first()).toHaveText('01.20')
	await expect.poll(() => page.locator('#wallpaper picture').evaluate(el => getComputedStyle(el).opacity)).toBe('1')
	for (const [selector, x, y] of [
		['.avatar', 199, 154], ['.calendar', 186, 433], ['.shortcuts', 1092, 164],
		['.articles', 1092, 399], ['.player', 184, 864],
	] as const) {
		const box = (await page.locator(selector).boundingBox())!
		expect(Math.abs(box.x - x), selector).toBeLessThanOrEqual(8)
		expect(Math.abs(box.y - y), selector).toBeLessThanOrEqual(8)
	}
	await page.screenshot({ path: 'test-results/sample.png' })
	await page.locator('.calendar').focus()
	await expect(page.locator('.tooltip')).toContainText('2026-01-20')
	await page.keyboard.press('ArrowLeft')
	await expect(page.locator('.tooltip')).toContainText('2026-01-13')
	await page.keyboard.press('Tab')
	await page.locator('.articles span').first().evaluate(element => { element.textContent = '很长的标题'.repeat(50) })
	for (const [width, height] of sizes) {
		await page.setViewportSize({ width, height })
		const size = await dimensions(page)
		expect(size.width).toBe(width)
		if (width >= 1024) expect(size.height).toBe(height)
		await expect(page.locator('.articles a:visible')).toHaveCount(width < 480 ? 2 : 3)
		const player = (await page.locator('.player').boundingBox())!
		const articles = (await page.locator('.articles').boundingBox())!
		if (width < 1024) expect(player.y).toBeGreaterThan(articles.y + articles.height)
	}
})

// Eight seconds of silence in a mono 8-bit PCM WAV, served only inside the test.
function silence() {
	const samples = 8000 * 8
	const buffer = Buffer.alloc(44 + samples, 128)
	buffer.write('RIFF')
	buffer.writeUInt32LE(36 + samples, 4)
	buffer.write('WAVEfmt ', 8)
	buffer.writeUInt32LE(16, 16)
	buffer.writeUInt16LE(1, 20)
	buffer.writeUInt16LE(1, 22)
	buffer.writeUInt32LE(8000, 24)
	buffer.writeUInt32LE(8000, 28)
	buffer.writeUInt16LE(1, 32)
	buffer.writeUInt16LE(8, 34)
	buffer.write('data', 36)
	buffer.writeUInt32LE(samples, 40)
	return buffer
}

test('播放器按需加载、暂停、拖动、键盘调节和错误恢复', async ({ page }) => {
	await addPlaylist(page)
	let requests = 0
	await page.route('**/*.wav', route => {
		requests++
		if (route.request().url().endsWith('/broken.wav')) return route.fulfill({ status: 404 })
		const wav = silence()
		const start = Number(route.request().headers().range?.match(/bytes=(\d+)/)?.[1] ?? 0)
		return route.fulfill({
			status: 206,
			contentType: 'audio/wav',
			headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${wav.length - 1}/${wav.length}` },
			body: wav.subarray(start),
		})
	})
	await page.goto('/')
	const toggle = page.locator('.play')
	await expect(toggle).toHaveAccessibleName('播放')
	expect(requests).toBe(0)
	await toggle.click()
	await expect(toggle).toHaveAccessibleName('暂停')
	await toggle.click()
	await expect(toggle).toHaveAccessibleName('播放')
	const range = page.getByRole('slider')
	const box = (await range.boundingBox())!
	await page.mouse.move(box.x + 4, box.y + box.height / 2)
	await page.mouse.down()
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 })
	await page.mouse.up()
	await expect(range).toHaveValue('4')
	await range.press('ArrowRight')
	await expect(range).toHaveValue('5')
	await page.getByRole('button', { name: '下一首' }).click()
	await expect(page.locator('.player [role="status"]')).toContainText('播放失败')
	await page.getByRole('button', { name: '下一首' }).click()
	await expect(page.locator('.player img')).toHaveAttribute('alt', 'two')
	await expect(toggle).toHaveAccessibleName('暂停')
	await page.getByRole('button', { name: '下一首' }).click()
	await expect(page.locator('.player img')).toHaveAttribute('alt', 'one')
	await page.getByRole('button', { name: '上一首' }).click()
	await expect(page.locator('.player img')).toHaveAttribute('alt', 'two')
})

test('桌面鼠标动效：几何连线、点击粒子喷泉与音符飘字，且背景不随鼠标移动', async ({ page }) => {
	await page.clock.setFixedTime(sunset)
	await page.goto('/')
	await expect(page.locator('.cursor-fx')).toHaveCount(1)
	await expect(page.locator('.cursor-canvas')).toHaveCount(1)

	await page.mouse.move(400, 300)
	await page.mouse.move(820, 460, { steps: 10 })

	const parallax = await page.evaluate(() => {
		const wp = document.querySelector<HTMLElement>('#wallpaper')!
		const media = document.querySelector<HTMLElement>('.wallpaper-media')!
		return {
			pxBg: wp.style.getPropertyValue('--px-bg'),
			mediaTransform: getComputedStyle(media).transform,
		}
	})
	expect(parallax.pxBg).toBe('')
	expect(parallax.mediaTransform).toBe('none')

	await expect.poll(async () => page.evaluate(() => {
		const canvas = document.querySelector<HTMLCanvasElement>('.cursor-canvas')
		if (!canvas || canvas.width === 0 || canvas.height === 0) return 0
		const ctx = canvas.getContext('2d')
		if (!ctx) return 0
		const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
		for (let i = 3; i < data.length; i += 4) {
			if (data[i] > 0) return 1
		}
		return 0
	})).toBe(1)

	for (let i = 0; i < 6; i++) {
		await page.mouse.click(640 + i * 18, 420)
	}
	await expect(page.locator('.cursor-note')).toHaveText(['♪', '♫', '♩', '♬', '♭', '♪'])

	for (let i = 0; i < 10; i++) {
		await page.mouse.click(660 + i * 8, 440)
	}
	const noteCount = await page.locator('.cursor-note').count()
	expect(noteCount).toBeGreaterThan(0)
	expect(noteCount).toBeLessThanOrEqual(12)
})

test('减少动态效果与触屏设备适配', async ({ browser, baseURL }) => {
	const reduced = await browser.newContext({ baseURL, viewport: { width: 1672, height: 941 } })
	const page = await reduced.newPage()
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await page.clock.install({ time: new Date('2026-01-20T04:58:00+08:00') })
	await page.clock.pauseAt(new Date('2026-01-20T04:59:00+08:00'))
	await page.goto('/')
	await expect(page.locator('#wallpaper img.current')).toHaveAttribute('src', /night\.webp/)
	await expect(page.locator('.cursor-fx')).toHaveCount(0)
	const animationName = await page.locator('#wallpaper img.current')
		.evaluate(el => getComputedStyle(el).animationName)
	expect(animationName).toBe('none')
	await page.clock.fastForward(60000)
	await expect(page.locator('#wallpaper img.current')).toHaveAttribute('src', /dawn\.webp/)
	await expect(page.locator('#wallpaper picture')).toHaveCount(1)
	await reduced.close()

	const touch = await browser.newContext({
		baseURL,
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true,
	})
	const mobile = await touch.newPage()
	const mobileRequests: string[] = []
	mobile.on('request', req => {
		if (req.url().includes('/wallpapers/')) mobileRequests.push(req.url().split('/').pop()!)
	})
	await mobile.clock.setFixedTime(sunset)
	await mobile.goto('/')
	await expect(mobile.locator('#wallpaper img.current')).toHaveAttribute('src', /sunset\.webp/)
	await expect(mobile.locator('.cursor-fx')).toHaveCount(0)
	const size = await dimensions(mobile)
	expect(size.width).toBe(390)
	expect(mobileRequests.some(file => file === 'sunset-960.avif' || file === 'sunset-960.webp')).toBe(true)
	await touch.close()
})

test('书签页：解析导出的 HTML 书签、目录筛选、搜索、本地持久化与安全过滤', async ({ page }) => {
	const errors: string[] = []
	page.on('pageerror', error => errors.push(error.message))
	page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
	page.on('response', response => { if (response.status() >= 400) errors.push(response.url()) })

	await page.clock.setFixedTime(sunset)
	await page.goto('/Bookmark.html')
	await expect(page.locator('h1')).toHaveText('Bookmarks')
	await expect(page.locator('#bookmark-stats')).toHaveText('0 条书签')

	const netscape = [
		'<!DOCTYPE NETSCAPE-Bookmark-file-1>',
		'<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
		'<TITLE>Bookmarks</TITLE><H1>Bookmarks</H1><DL><p>',
		'<DT><H3 PERSONAL_TOOLBAR_FOLDER="true">书签栏</H3><DL><p>',
		'<DT><H3>开发</H3><DL><p>',
		'<DT><A HREF="https://github.com/qingjinovo" ADD_DATE="1700000000">GitHub</A>',
		'<DT><H3>前端</H3><DL><p>',
		'<DT><A HREF="https://vite.dev/" ADD_DATE="1700000100">Vite</A>',
		'<DT><A HREF="javascript:alert(1)">Unsafe</A>',
		'</DL><p></DL><p>',
		'<DT><H3>工具</H3><DL><p>',
		'<DT><A HREF="https://10686.top/">Qingjin Home</A>',
		'</DL><p></DL><p></DL><p>',
	].join('\n')

	await page.locator('#bookmark-file').setInputFiles({
		name: 'bookmarks.html',
		mimeType: 'text/html',
		buffer: Buffer.from(netscape, 'utf8'),
	})

	await expect(page.locator('#bookmark-stats')).toHaveText('2 个目录 · 3 条书签')
	await expect(page.locator('#bookmark-list .item')).toHaveCount(3)
	await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0)

	await page.locator('#bookmark-folders button', { hasText: '开发' }).click()
	await expect(page.locator('#bookmark-list .item')).toHaveCount(2)

	await page.locator('#bookmark-search').fill('vite')
	await expect(page.locator('#bookmark-list .item')).toHaveCount(1)
	await expect(page.locator('#bookmark-list .item-title')).toHaveText(['Vite'])

	await page.reload()
	await expect(page.locator('#bookmark-stats')).toHaveText('2 个目录 · 3 条书签')
	await expect(page.locator('#bookmark-clear')).toBeVisible()

	for (const width of [1672, 320]) {
		await page.setViewportSize({ width, height: width === 320 ? 568 : 941 })
		const size = await dimensions(page)
		expect(size.width).toBe(width)
	}

	await page.locator('#bookmark-clear').click()
	await expect(page.locator('#bookmark-stats')).toHaveText('0 条书签')
	expect(errors).toEqual([])
})

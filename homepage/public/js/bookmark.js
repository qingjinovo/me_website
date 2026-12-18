const STORAGE_KEY = 'qingjin:bookmarks'
const TOOLBAR_RE = /^(书签栏|收藏夹栏|其他书签|Bookmarks\s*bar|Bookmarks\s*Menu|Other\s*Bookmarks|Favorites\s*bar)$/i

function period(hour) {
	if (hour < 5 || hour >= 20) return 'night'
	if (hour < 8) return 'dawn'
	if (hour < 17) return 'day'
	return 'sunset'
}

function srcset(name, ext) {
	return `./images/wallpapers/${name}-960.${ext} 960w, ./images/wallpapers/${name}-1280.${ext} 1280w, ./images/wallpapers/${name}.${ext} 1672w`
}

function initWallpaper() {
	const media = document.querySelector('#wallpaper .wallpaper-media')
	if (!media) return
	let current = ''
	let pending = ''
	let timer = 0

	function refresh() {
		window.clearTimeout(timer)
		if (document.hidden) return
		const now = new Date()
		timer = window.setTimeout(refresh, 60000 - now.getTime() % 60000)
		const name = period(now.getHours())
		if (current === name || pending === name) return
		pending = name

		const picture = document.createElement('picture')
		const avif = document.createElement('source')
		avif.type = 'image/avif'
		avif.sizes = '100vw'
		avif.srcset = srcset(name, 'avif')

		const image = document.createElement('img')
		image.alt = ''
		image.sizes = '100vw'
		image.srcset = srcset(name, 'webp')

		const prune = () => {
			if (!image.classList.contains('current')) return
			for (const child of Array.from(media.children)) {
				if (child !== picture) child.remove()
			}
		}

		image.onload = () => {
			if (pending !== name) {
				picture.remove()
				return
			}
			pending = ''
			for (const prev of media.querySelectorAll('img.current')) {
				prev.classList.remove('current')
			}
			image.classList.add('current')
			current = name
			document.documentElement.dataset.period = name
			if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
				picture.classList.add('visible')
				prune()
				return
			}
			picture.addEventListener('transitionend', prune, { once: true })
			requestAnimationFrame(() => picture.classList.add('visible'))
		}

		image.onerror = () => {
			picture.remove()
			if (pending === name) pending = ''
		}

		picture.append(avif, image)
		media.append(picture)
		image.src = `./images/wallpapers/${name}.webp`
	}

	document.addEventListener('visibilitychange', refresh)
	window.addEventListener('pageshow', refresh)
	refresh()
}

function safeUrl(raw) {
	if (!raw) return null
	try {
		const parsed = new URL(raw.trim())
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
		return parsed
	} catch {
		return null
	}
}

function safeIcon(raw) {
	if (!raw) return ''
	const trimmed = raw.trim()
	if (trimmed.startsWith('data:image/') && trimmed.length <= 32768) {
		return trimmed
	}
	return ''
}

function formatAddDate(raw) {
	const num = Number(raw)
	if (!Number.isFinite(num) || num <= 0) return ''
	const ms = num > 1e12 ? num : num * 1000
	const d = new Date(ms)
	if (Number.isNaN(d.getTime())) return ''
	return d.toISOString().slice(0, 10)
}

function parseLink(anchor) {
	const url = safeUrl(anchor.getAttribute('href'))
	if (!url) return null
	const title = (anchor.textContent || '').trim() || url.hostname
	return {
		title,
		url: url.href,
		host: url.hostname.replace(/^www\./, ''),
		icon: safeIcon(anchor.getAttribute('icon')),
		added: formatAddDate(anchor.getAttribute('add_date')),
	}
}

function parseNetscapeBookmarks(rawHtml) {
	const doc = new DOMParser().parseFromString(rawHtml, 'text/html')
	const rootDl = doc.querySelector('dl')
	if (!rootDl) return []
	const visited = new WeakSet()

	function walkDl(dl) {
		const result = { items: [], folders: [] }
		if (visited.has(dl)) return result
		visited.add(dl)
		let pendingFolder = null

		function stepNode(node) {
			if (!(node instanceof Element)) return
			const tag = node.tagName
			if (tag === 'P' || tag === 'DD') {
				for (const child of Array.from(node.children)) stepNode(child)
				return
			}
			if (tag === 'DT') {
				for (const child of Array.from(node.children)) stepNode(child)
				return
			}
			if (tag === 'H3' || tag === 'H4') {
				pendingFolder = {
					name: (node.textContent || '').trim() || '未命名目录',
					toolbar: node.hasAttribute('personal_toolbar_folder') || TOOLBAR_RE.test((node.textContent || '').trim()),
				}
				return
			}
			if (tag === 'A') {
				const link = parseLink(node)
				if (link) result.items.push(link)
				pendingFolder = null
				return
			}
			if (tag === 'DL') {
				const sub = walkDl(node)
				if (pendingFolder) {
					result.folders.push({
						name: pendingFolder.name,
						toolbar: pendingFolder.toolbar,
						items: sub.items,
						folders: sub.folders,
					})
					pendingFolder = null
				} else {
					result.items.push(...sub.items)
					result.folders.push(...sub.folders)
				}
			}
		}

		for (const child of Array.from(dl.children)) stepNode(child)
		return result
	}

	let root = walkDl(rootDl)
	if (root.items.length === 0 && root.folders.length === 1 && root.folders[0].toolbar) {
		root = {
			items: root.folders[0].items,
			folders: root.folders[0].folders,
		}
	}

	function flattenSubfolders(folder, prefix, out) {
		for (const child of folder.folders) {
			const path = prefix ? `${prefix} / ${child.name}` : child.name
			if (child.items.length) {
				out.push({ path, items: child.items })
			}
			flattenSubfolders(child, path, out)
		}
	}

	const categories = []
	for (const folder of root.folders) {
		const subGroups = []
		flattenSubfolders(folder, '', subGroups)
		const total = folder.items.length + subGroups.reduce((sum, g) => sum + g.items.length, 0)
		if (total > 0) {
			categories.push({
				name: folder.name,
				items: folder.items,
				subGroups,
			})
		}
	}

	if (root.items.length) {
		categories.push({
			name: '未分类',
			items: root.items,
			subGroups: [],
		})
	}

	return categories
}

function createItemCard(item) {
	const a = document.createElement('a')
	a.className = 'item'
	a.href = item.url
	a.target = '_blank'
	a.rel = 'noopener noreferrer'
	a.title = item.added ? `${item.title} (${item.added})` : item.title

	const badge = document.createElement('span')
	badge.className = 'badge'
	badge.setAttribute('aria-hidden', 'true')
	const fallbackText = (item.host[0] || '#').toUpperCase()

	if (item.icon) {
		const img = document.createElement('img')
		img.alt = ''
		img.src = item.icon
		img.onerror = () => { badge.textContent = fallbackText }
		badge.append(img)
	} else {
		badge.textContent = fallbackText
	}

	const meta = document.createElement('span')
	meta.className = 'meta'

	const title = document.createElement('span')
	title.className = 'item-title'
	title.textContent = item.title

	const host = document.createElement('span')
	host.className = 'item-host'
	host.textContent = item.host

	meta.append(title, host)
	a.append(badge, meta)
	return a
}

function initBookmarks() {
	const statsEl = document.querySelector('#bookmark-stats')
	const searchInput = document.querySelector('#bookmark-search')
	const fileInput = document.querySelector('#bookmark-file')
	const fileLabel = document.querySelector('label[for="bookmark-file"]')
	const clearBtn = document.querySelector('#bookmark-clear')
	const navEl = document.querySelector('#bookmark-folders')
	const listEl = document.querySelector('#bookmark-list')
	if (!statsEl || !searchInput || !fileInput || !clearBtn || !navEl || !listEl) return

	const defaultEmpty = listEl.innerHTML
	let categories = []
	let activeCategory = 'ALL'

	function matches(item, folderPath, query) {
		if (!query) return true
		return (
			item.title.toLowerCase().includes(query) ||
			item.host.toLowerCase().includes(query) ||
			folderPath.toLowerCase().includes(query)
		)
	}

	function renderChips() {
		navEl.replaceChildren()
		if (categories.length <= 1) {
			navEl.hidden = true
			return
		}
		navEl.hidden = false
		const names = ['ALL', ...categories.map(c => c.name)]
		for (const name of names) {
			const btn = document.createElement('button')
			btn.type = 'button'
			btn.className = 'chip' + (activeCategory === name ? ' active' : '')
			btn.textContent = name === 'ALL' ? '全部' : name
			btn.onclick = () => {
				activeCategory = name
				renderChips()
				renderList()
			}
			navEl.append(btn)
		}
	}

	function renderList() {
		const query = searchInput.value.trim().toLowerCase()
		if (!categories.length) {
			statsEl.textContent = '0 条书签'
			listEl.innerHTML = defaultEmpty
			return
		}

		const fragment = document.createDocumentFragment()
		let visibleFolders = 0
		let visibleItems = 0

		for (const cat of categories) {
			if (activeCategory !== 'ALL' && cat.name !== activeCategory) continue
			const direct = cat.items.filter(item => matches(item, cat.name, query))
			const subs = cat.subGroups
				.map(sub => ({
					path: sub.path,
					items: sub.items.filter(item => matches(item, `${cat.name} / ${sub.path}`, query)),
				}))
				.filter(sub => sub.items.length > 0)

			const count = direct.length + subs.reduce((sum, s) => sum + s.items.length, 0)
			if (!count) continue

			visibleFolders++
			visibleItems += count

			const details = document.createElement('details')
			details.className = 'folder glass'
			details.open = true

			const summary = document.createElement('summary')
			const nameSpan = document.createElement('span')
			nameSpan.textContent = cat.name
			const countSpan = document.createElement('span')
			countSpan.className = 'folder-count'
			countSpan.textContent = `${count} 条`
			summary.append(nameSpan, countSpan)
			details.append(summary)

			if (direct.length) {
				const grid = document.createElement('div')
				grid.className = 'grid'
				for (const item of direct) grid.append(createItemCard(item))
				details.append(grid)
			}

			for (const sub of subs) {
				const h = document.createElement('h3')
				h.className = 'subfolder-title'
				h.textContent = sub.path
				const grid = document.createElement('div')
				grid.className = 'grid'
				for (const item of sub.items) grid.append(createItemCard(item))
				details.append(h, grid)
			}

			fragment.append(details)
		}

		statsEl.textContent = `${visibleFolders} 个目录 · ${visibleItems} 条书签`
		if (!visibleItems) {
			const empty = document.createElement('p')
			empty.className = 'empty glass'
			empty.textContent = query ? `未找到匹配 “${searchInput.value.trim()}” 的书签` : '没有可显示的书签'
			listEl.replaceChildren(empty)
			return
		}
		listEl.replaceChildren(fragment)
	}

	function loadHtml(rawHtml, fromStorage) {
		categories = parseNetscapeBookmarks(rawHtml)
		activeCategory = 'ALL'
		clearBtn.hidden = !fromStorage
		renderChips()
		renderList()
	}

	async function loadDefault() {
		clearBtn.hidden = true
		try {
			const stored = localStorage.getItem(STORAGE_KEY)
			if (stored) {
				loadHtml(stored, true)
				return
			}
		} catch {}

		try {
			const res = await fetch('./bookmarks.html')
			if (res.ok) {
				loadHtml(await res.text(), false)
				return
			}
		} catch {}
		loadHtml('', false)
	}

	async function handleFile(file) {
		if (!file) return
		const text = await file.text()
		try {
			localStorage.setItem(STORAGE_KEY, text)
		} catch {}
		loadHtml(text, true)
	}

	searchInput.addEventListener('input', renderList)
	fileInput.addEventListener('change', () => {
		const file = fileInput.files?.[0]
		fileInput.value = ''
		void handleFile(file)
	})
	fileLabel?.addEventListener('keydown', event => {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault()
			fileInput.click()
		}
	})
	clearBtn.addEventListener('click', () => {
		try {
			localStorage.removeItem(STORAGE_KEY)
		} catch {}
		void loadDefault()
	})

	window.addEventListener('dragover', event => {
		event.preventDefault()
		document.body.classList.add('dragging')
	})
	window.addEventListener('dragleave', event => {
		if (!event.relatedTarget) document.body.classList.remove('dragging')
	})
	window.addEventListener('drop', event => {
		event.preventDefault()
		document.body.classList.remove('dragging')
		const file = event.dataTransfer?.files?.[0]
		if (file) void handleFile(file)
	})
	window.addEventListener('keydown', event => {
		if (event.key === '/' && document.activeElement !== searchInput && !event.metaKey && !event.ctrlKey) {
			event.preventDefault()
			searchInput.focus()
		}
	})

	void loadDefault()
}

initWallpaper()
initBookmarks()

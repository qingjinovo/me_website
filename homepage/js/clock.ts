export type Period = 'dawn' | 'day' | 'sunset' | 'night'

export function period(hour: number): Period {
	if (hour < 5 || hour >= 20) return 'night'
	if (hour < 8) return 'dawn'
	if (hour < 17) return 'day'
	return 'sunset'
}

function srcset(name: Period, ext: 'avif' | 'webp') {
	return `./images/wallpapers/${name}-960.${ext} 960w, ./images/wallpapers/${name}-1280.${ext} 1280w, ./images/wallpapers/${name}.${ext} 1672w`
}

export function initClock() {
	const clock = document.querySelector('time.clock')!
	const media = document.querySelector<HTMLElement>('#wallpaper .wallpaper-media')
		?? document.querySelector<HTMLElement>('#wallpaper')!
	const format = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
	let current = ''
	let pending = ''
	let first = true
	let timer: number

	function refresh() {
		window.clearTimeout(timer)
		if (document.hidden) return
		const now = new Date()
		timer = window.setTimeout(refresh, 60000 - now.getTime() % 60000)
		clock.textContent = format.format(now)

		const name = period(now.getHours())
		if (current === name || pending === name) return
		pending = name

		const picture = document.createElement('picture')
		if (first) picture.className = 'initial'
		const avif = document.createElement('source')
		avif.type = 'image/avif'
		avif.sizes = '100vw'
		avif.srcset = srcset(name, 'avif')

		const image = document.createElement('img')
		image.alt = ''
		image.sizes = '100vw'
		image.srcset = srcset(name, 'webp')
		if (first) image.fetchPriority = 'high'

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
			if (period(new Date().getHours()) !== name) {
				picture.remove()
				return refresh()
			}
			for (const prev of media.querySelectorAll('img.current')) {
				prev.classList.remove('current')
			}
			image.classList.add('current')
			current = name
			first = false
			document.documentElement.dataset.period = name
			window.dispatchEvent(new CustomEvent('periodchange', { detail: name }))

			if (reduceMotion.matches) {
				picture.classList.add('visible')
				prune()
				return
			}

			const pictures = Array.from(media.querySelectorAll('picture'))
			if (pictures.length > 2) {
				const previousVisible = pictures.filter(node => node !== picture && node.classList.contains('visible')).at(-1)
				for (const node of pictures) {
					if (node !== picture && node !== previousVisible) node.remove()
				}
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
		image.src = './images/wallpapers/' + name + '.webp'
	}

	document.addEventListener('visibilitychange', refresh)
	window.addEventListener('pageshow', refresh)
	refresh()
}

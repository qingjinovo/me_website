import { period, type Period } from './clock'

interface Star {
	u: number
	v: number
	r: number
	phase: number
	speed: number
	color: string
	flare: boolean
}

interface Sparkle {
	u: number
	v: number
	born: number
	life: number
	w: number
	halo: string
	core: string
	zone: number
}

interface Meteor {
	u: number
	v: number
	start: number
	duration: number
}

const STAR_COLORS = ['#ffffff', '#dceaff', '#ffe9c4']

function rand(min: number, max: number) {
	return min + Math.random() * (max - min)
}

function createStars(): Star[] {
	const stars: Star[] = []
	while (stars.length < 46) {
		const u = rand(0.43, 0.93)
		const v = rand(0.04, 0.48)
		if (Math.hypot(u - 0.51, (v - 0.525) * (941 / 1672)) < 0.055) continue
		stars.push({
			u,
			v,
			r: rand(0.7, 1.8),
			phase: rand(0, Math.PI * 2),
			speed: rand(0.8, 2.2),
			color: STAR_COLORS[stars.length % STAR_COLORS.length],
			flare: stars.length % 7 === 0,
		})
	}
	for (let i = 0; i < 10; i++) {
		stars.push({
			u: rand(0.27, 0.42),
			v: rand(0.39, 0.5),
			r: rand(0.65, 1.3),
			phase: rand(0, Math.PI * 2),
			speed: rand(0.9, 2.0),
			color: STAR_COLORS[i % STAR_COLORS.length],
			flare: false,
		})
	}
	return stars
}

function sparkleCoords(mode: 'sunset' | 'day', zone: number): [number, number] {
	if (mode === 'sunset') {
		return zone === 0
			? [rand(0.455, 0.565), rand(0.672, 0.785)]
			: [rand(0.57, 0.84), rand(0.685, 0.745)]
	}
	return zone === 0
		? [rand(0.45, 0.68), rand(0.672, 0.785)]
		: [rand(0.68, 0.85), rand(0.68, 0.735)]
}

function createSparkles(mode: 'sunset' | 'day', now: number): Sparkle[] {
	const count = mode === 'sunset' ? 28 : 20
	const primaryLimit = mode === 'sunset' ? 20 : 14
	const halo = mode === 'sunset' ? '#ffb84d' : '#b8f2ff'
	const core = mode === 'sunset' ? '#fff4c2' : '#ffffff'
	const list: Sparkle[] = []
	for (let i = 0; i < count; i++) {
		const zone = i < primaryLimit ? 0 : 1
		const [u, v] = sparkleCoords(mode, zone)
		const life = rand(1200, 2600)
		list.push({
			u,
			v,
			born: now - rand(0, life),
			life,
			w: rand(3.5, 8.5),
			halo,
			core,
			zone,
		})
	}
	return list
}

function createMoonGlints(now: number): Sparkle[] {
	const list: Sparkle[] = []
	for (let i = 0; i < 8; i++) {
		const life = rand(1600, 3000)
		list.push({
			u: rand(0.485, 0.545),
			v: rand(0.675, 0.775),
			born: now - rand(0, life),
			life,
			w: rand(3, 6.5),
			halo: '#7fb3ff',
			core: '#e8f1ff',
			zone: 0,
		})
	}
	return list
}

export function initAmbient() {
	const canvas = document.querySelector<HTMLCanvasElement>('.wallpaper-canvas')
	if (!canvas) return
	const ctx = canvas.getContext('2d')
	if (!ctx) return

	const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
	const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
	const saveData = connection?.saveData === true

	let cw = 0
	let ch = 0
	let activePeriod: Period = (document.documentElement.dataset.period as Period | undefined)
		?? period(new Date().getHours())
	let stars: Star[] = []
	let sparkles: Sparkle[] = []
	let moonGlints: Sparkle[] = []
	let meteor: Meteor | null = null
	let nextMeteorAt = 0
	let rafId = 0
	let lastDraw = 0

	function resize() {
		const rect = canvas!.getBoundingClientRect()
		cw = rect.width || window.innerWidth
		ch = rect.height || window.innerHeight
		const dpr = Math.min(window.devicePixelRatio || 1, 2)
		canvas!.width = Math.max(1, Math.round(cw * dpr))
		canvas!.height = Math.max(1, Math.round(ch * dpr))
		ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
	}

	function project(u: number, v: number): [number, number] {
		const scale = Math.max(cw / 1672, ch / 941)
		const drawW = 1672 * scale
		const drawH = 941 * scale
		return [(cw - drawW) * 0.51 + u * drawW, (ch - drawH) * 0.58 + v * drawH]
	}

	function clearCanvas() {
		ctx!.clearRect(0, 0, cw, ch)
	}

	function stop() {
		if (rafId) {
			cancelAnimationFrame(rafId)
			rafId = 0
		}
	}

	function setupPeriod(next: Period) {
		activePeriod = next
		const now = performance.now()
		stars = []
		sparkles = []
		moonGlints = []
		meteor = null

		if (next === 'night') {
			stars = createStars()
			moonGlints = createMoonGlints(now)
			nextMeteorAt = now + rand(20000, 38000)
		} else if (next === 'sunset' || next === 'day') {
			sparkles = createSparkles(next, now)
		}
		syncLoop()
	}

	function drawSparkles(list: Sparkle[], now: number, mode: 'sunset' | 'day' | 'night') {
		for (const item of list) {
			if (now - item.born >= item.life) {
				item.born = now
				item.life = rand(1200, 2600)
				if (mode === 'night') {
					item.u = rand(0.485, 0.545)
					item.v = rand(0.675, 0.775)
				} else {
					const [u, v] = sparkleCoords(mode, item.zone)
					item.u = u
					item.v = v
				}
			}
			const t = (now - item.born) / item.life
			const alpha = Math.sin(t * Math.PI)
			if (alpha <= 0.02) continue
			const [x, y] = project(item.u, item.v)
			if (x < -20 || x > cw + 20 || y < -20 || y > ch + 20) continue

			ctx!.globalAlpha = alpha * (mode === 'night' ? 0.35 : 0.45)
			ctx!.fillStyle = item.halo
			ctx!.beginPath()
			ctx!.ellipse(x, y, item.w * 1.5, 1.8, 0, 0, Math.PI * 2)
			ctx!.fill()

			ctx!.globalAlpha = alpha * (mode === 'night' ? 0.65 : 0.88)
			ctx!.fillStyle = item.core
			ctx!.beginPath()
			ctx!.ellipse(x, y, item.w * 0.65, 1.0, 0, 0, Math.PI * 2)
			ctx!.fill()
		}
	}

	function drawNight(now: number) {
		const sec = now * 0.001
		for (const s of stars) {
			const [x, y] = project(s.u, s.v)
			if (x < -10 || x > cw + 10 || y < -10 || y > ch + 10) continue
			const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(sec * s.speed + s.phase))
			ctx!.globalAlpha = alpha
			ctx!.fillStyle = s.color
			ctx!.beginPath()
			ctx!.arc(x, y, s.r, 0, Math.PI * 2)
			ctx!.fill()

			if (s.flare && alpha > 0.68) {
				ctx!.globalAlpha = (alpha - 0.5) * 0.75
				ctx!.strokeStyle = s.color
				ctx!.lineWidth = 0.9
				ctx!.beginPath()
				ctx!.moveTo(x - 4, y)
				ctx!.lineTo(x + 4, y)
				ctx!.moveTo(x, y - 4)
				ctx!.lineTo(x, y + 4)
				ctx!.stroke()
			}
		}

		drawSparkles(moonGlints, now, 'night')

		if (!meteor && now >= nextMeteorAt) {
			meteor = {
				u: rand(0.54, 0.88),
				v: rand(0.06, 0.24),
				start: now,
				duration: 650,
			}
			nextMeteorAt = now + rand(20000, 38000)
		}

		if (meteor) {
			const p = (now - meteor.start) / meteor.duration
			if (p >= 1) {
				meteor = null
			} else {
				const hu = meteor.u - 0.13 * p
				const hv = meteor.v + 0.09 * p
				const tu = meteor.u - 0.13 * Math.max(0, p - 0.28)
				const tv = meteor.v + 0.09 * Math.max(0, p - 0.28)
				const [hx, hy] = project(hu, hv)
				const [tx, ty] = project(tu, tv)
				const grad = ctx!.createLinearGradient(hx, hy, tx, ty)
				grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
				grad.addColorStop(1, 'rgba(220, 234, 255, 0)')
				ctx!.globalAlpha = Math.sin(p * Math.PI)
				ctx!.strokeStyle = grad
				ctx!.lineWidth = 1.6
				ctx!.beginPath()
				ctx!.moveTo(hx, hy)
				ctx!.lineTo(tx, ty)
				ctx!.stroke()
			}
		}
	}

	function frame(now: number) {
		rafId = 0
		if (document.hidden || reduceQuery.matches || saveData || activePeriod === 'dawn') return
		if (now - lastDraw >= 33) {
			lastDraw = now
			clearCanvas()
			if (activePeriod === 'night') {
				drawNight(now)
			} else if (activePeriod === 'sunset' || activePeriod === 'day') {
				drawSparkles(sparkles, now, activePeriod)
			}
			ctx!.globalAlpha = 1
		}
		rafId = requestAnimationFrame(frame)
	}

	function syncLoop() {
		stop()
		if (document.hidden || reduceQuery.matches || saveData || activePeriod === 'dawn') {
			clearCanvas()
			return
		}
		lastDraw = 0
		rafId = requestAnimationFrame(frame)
	}

	resize()
	if (typeof ResizeObserver !== 'undefined') {
		new ResizeObserver(resize).observe(canvas)
	} else {
		window.addEventListener('resize', resize, { passive: true })
	}

	window.addEventListener('periodchange', event => {
		const next = (event as CustomEvent<Period>).detail
		if (next) setupPeriod(next)
	})
	document.addEventListener('visibilitychange', syncLoop)
	reduceQuery.addEventListener('change', syncLoop)
	setupPeriod(activePeriod)
}

import { period, type Period } from './clock'

interface Point {
	x: number
	y: number
	vx: number
	vy: number
}

interface Burst {
	x: number
	y: number
	angle: number
	speed: number
	r: number
	color: string
	age: number
}

const NOTES = ['♪', '♫', '♩', '♬', '♭']
const HEX = '89ABCDEF'
const PERIOD_RGB: Record<Period, string> = {
	dawn: '248, 210, 232',
	day: '235, 248, 255',
	sunset: '255, 216, 156',
	night: '206, 226, 255',
}

function pastelColor() {
	let out = '#'
	for (let i = 0; i < 6; i++) {
		out += HEX[Math.floor(Math.random() * 8)]
	}
	return out
}

export function initPointer() {
	const nestEnabled = document.body.dataset.nest !== 'false'
	const clickEnabled = document.body.dataset.click !== 'false'
	if (!nestEnabled && !clickEnabled) return

	const fineQuery = window.matchMedia('(hover: hover) and (pointer: fine)')
	const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

	let mounted = false
	let fx: HTMLDivElement | null = null
	let canvas: HTMLCanvasElement | null = null
	let ctx: CanvasRenderingContext2D | null = null
	let observer: ResizeObserver | null = null

	let cw = 0
	let ch = 0
	let rafId = 0
	let lastTime = 0
	let pointerActive = false
	let pointerX = 0
	let pointerY = 0
	let noteCursor = 0

	let points: Point[] = []
	let bursts: Burst[] = []
	let activePeriod: Period = (document.documentElement.dataset.period as Period | undefined)
		?? period(new Date().getHours())

	function syncPoints() {
		if (!nestEnabled || !cw || !ch) return
		const target = Math.min(75, Math.max(36, Math.round((cw * ch) / 22000)))
		for (const p of points) {
			if (p.x > cw) p.x = Math.random() * cw
			if (p.y > ch) p.y = Math.random() * ch
		}
		while (points.length < target) {
			points.push({
				x: Math.random() * cw,
				y: Math.random() * ch,
				vx: (Math.random() * 2 - 1) * 0.65,
				vy: (Math.random() * 2 - 1) * 0.65,
			})
		}
		if (points.length > target) {
			points.length = target
		}
	}

	function resize() {
		if (!canvas || !ctx) return
		const rect = canvas.getBoundingClientRect()
		cw = rect.width || window.innerWidth
		ch = rect.height || window.innerHeight
		const dpr = Math.min(window.devicePixelRatio || 1, 2)
		canvas.width = Math.max(1, Math.round(cw * dpr))
		canvas.height = Math.max(1, Math.round(ch * dpr))
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
		syncPoints()
	}

	function stopRaf() {
		if (rafId) {
			cancelAnimationFrame(rafId)
			rafId = 0
		}
		lastTime = 0
	}

	function ensureRaf() {
		if (!mounted || document.hidden || rafId) return
		if (!nestEnabled && !bursts.length) return
		rafId = requestAnimationFrame(tick)
	}

	function tick(now: number) {
		rafId = 0
		if (!mounted || document.hidden || !ctx) return
		const step = lastTime ? Math.min(now - lastTime, 50) / 16.67 : 1
		lastTime = now

		ctx.clearRect(0, 0, cw, ch)

		if (nestEnabled) {
			const rgb = PERIOD_RGB[activePeriod] ?? PERIOD_RGB.sunset

			for (let i = 0; i < points.length; i++) {
				const p = points[i]
				p.x += p.vx * step
				p.y += p.vy * step
				if (p.x < 0) {
					p.x = 0
					p.vx = Math.abs(p.vx)
				} else if (p.x > cw) {
					p.x = cw
					p.vx = -Math.abs(p.vx)
				}
				if (p.y < 0) {
					p.y = 0
					p.vy = Math.abs(p.vy)
				} else if (p.y > ch) {
					p.y = ch
					p.vy = -Math.abs(p.vy)
				}

				if (pointerActive) {
					const dx = pointerX - p.x
					const dy = pointerY - p.y
					const distSq = dx * dx + dy * dy
					if (distSq < 20000) {
						if (distSq >= 10000) {
							p.x += dx * 0.025 * step
							p.y += dy * 0.025 * step
						}
						const ratio = (20000 - distSq) / 20000
						ctx.beginPath()
						ctx.lineWidth = Math.max(0.45, ratio * 1.1)
						ctx.strokeStyle = `rgba(${rgb}, ${(ratio * 0.58).toFixed(3)})`
						ctx.moveTo(p.x, p.y)
						ctx.lineTo(pointerX, pointerY)
						ctx.stroke()
					}
				}
			}

			ctx.fillStyle = `rgba(${rgb}, 0.55)`
			for (let i = 0; i < points.length; i++) {
				const p = points[i]
				ctx.fillRect(p.x - 1, p.y - 1, 2, 2)
				for (let j = i + 1; j < points.length; j++) {
					const q = points[j]
					const dx = p.x - q.x
					const dy = p.y - q.y
					const distSq = dx * dx + dy * dy
					if (distSq < 6400) {
						const ratio = (6400 - distSq) / 6400
						ctx.beginPath()
						ctx.lineWidth = Math.max(0.4, ratio * 0.75)
						ctx.strokeStyle = `rgba(${rgb}, ${(ratio * 0.36).toFixed(3)})`
						ctx.moveTo(p.x, p.y)
						ctx.lineTo(q.x, q.y)
						ctx.stroke()
					}
				}
			}
		}

		if (bursts.length) {
			const next: Burst[] = []
			for (const b of bursts) {
				b.x += Math.sin(b.angle) * b.speed * step
				b.y += (Math.cos(b.angle) * b.speed + b.age * 0.28) * step
				b.age += step
				if (b.age >= 56 || b.x < -10 || b.x > cw + 10 || b.y > ch + 10) continue
				const alpha = b.age > 34 ? Math.max(0, 1 - (b.age - 34) / 22) : 1
				ctx.globalAlpha = alpha
				ctx.fillStyle = b.color
				ctx.beginPath()
				ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
				ctx.fill()
				next.push(b)
			}
			ctx.globalAlpha = 1
			bursts = next
		}

		if (nestEnabled || bursts.length) {
			rafId = requestAnimationFrame(tick)
		} else {
			lastTime = 0
		}
	}

	function onPointerMove(event: PointerEvent) {
		if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return
		pointerActive = true
		pointerX = event.clientX
		pointerY = event.clientY
		ensureRaf()
	}

	function onPointerLeave() {
		pointerActive = false
	}

	function onPointerDown(event: PointerEvent) {
		if (!clickEnabled || !fx) return
		if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return
		if (event.button !== 0) return

		const x = event.clientX
		const y = event.clientY

		for (let i = 0; i < 12; i++) {
			bursts.push({
				x,
				y,
				angle: Math.PI + (Math.random() * 2 - 1),
				speed: 1.4 + Math.random() * 4.2,
				r: 2 + Math.random() * 1.2,
				color: pastelColor(),
				age: 0,
			})
		}
		if (bursts.length > 120) {
			bursts.splice(0, bursts.length - 120)
		}

		const notes = fx.querySelectorAll('.cursor-note')
		for (let i = 0; i <= notes.length - 12; i++) {
			notes[i].remove()
		}
		const note = document.createElement('span')
		note.className = 'cursor-note'
		note.textContent = NOTES[noteCursor]
		noteCursor = (noteCursor + 1) % NOTES.length
		note.style.color = pastelColor()
		note.style.setProperty('--nx', `${x}px`)
		note.style.setProperty('--ny', `${y}px`)
		note.addEventListener('animationend', () => note.remove(), { once: true })
		fx.append(note)

		ensureRaf()
	}

	function onPeriodChange(event: Event) {
		const next = (event as CustomEvent<Period>).detail
		if (next) activePeriod = next
	}

	function onVisibilityChange() {
		if (document.hidden) {
			stopRaf()
		} else {
			ensureRaf()
		}
	}

	function mount() {
		if (mounted) return
		mounted = true
		fx = document.createElement('div')
		fx.className = 'cursor-fx'
		fx.setAttribute('aria-hidden', 'true')

		canvas = document.createElement('canvas')
		canvas.className = 'cursor-canvas'
		fx.append(canvas)
		document.body.append(fx)

		ctx = canvas.getContext('2d')
		if (!ctx) {
			unmount()
			return
		}

		resize()
		if (typeof ResizeObserver !== 'undefined') {
			observer = new ResizeObserver(resize)
			observer.observe(canvas)
		} else {
			window.addEventListener('resize', resize, { passive: true })
		}

		if (nestEnabled) {
			window.addEventListener('pointermove', onPointerMove, { passive: true })
			document.documentElement.addEventListener('pointerleave', onPointerLeave, { passive: true })
			window.addEventListener('blur', onPointerLeave)
		}
		if (clickEnabled) {
			window.addEventListener('pointerdown', onPointerDown, { passive: true })
		}
		window.addEventListener('periodchange', onPeriodChange)
		document.addEventListener('visibilitychange', onVisibilityChange)
		ensureRaf()
	}

	function unmount() {
		if (!mounted) return
		mounted = false
		stopRaf()
		observer?.disconnect()
		observer = null
		window.removeEventListener('resize', resize)
		window.removeEventListener('pointermove', onPointerMove)
		document.documentElement.removeEventListener('pointerleave', onPointerLeave)
		window.removeEventListener('blur', onPointerLeave)
		window.removeEventListener('pointerdown', onPointerDown)
		window.removeEventListener('periodchange', onPeriodChange)
		document.removeEventListener('visibilitychange', onVisibilityChange)
		fx?.remove()
		fx = null
		canvas = null
		ctx = null
		points = []
		bursts = []
		pointerActive = false
	}

	function sync() {
		if (fineQuery.matches && !reduceQuery.matches) {
			mount()
		} else {
			unmount()
		}
	}

	fineQuery.addEventListener('change', sync)
	reduceQuery.addEventListener('change', sync)
	sync()
}

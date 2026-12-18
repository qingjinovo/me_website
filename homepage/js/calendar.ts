import { daysFrom, snapshot } from './data'

export async function initCalendar() {
	const days = daysFrom((await snapshot('contributions')).days)
	if (!days.length) return
	const activity = new Map(days.map(day => [day.date, day]))
	const link = document.querySelector<HTMLAnchorElement>('.calendar')!
	const grid = link.querySelector<HTMLElement>('.days')!
	const tooltip = link.querySelector<HTMLElement>('.tooltip')!
	const cells: HTMLElement[] = []
	let active: HTMLElement | undefined

	// Treat local calendar dates as UTC midnights to avoid daylight-saving offsets.
	const now = new Date()
	const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
	const dayMs = 86400000
	const start = today - (23 * 7 + now.getDay()) * dayMs
	let total = 0
	for (let t = start; t <= today; t += dayMs) {
		const date = new Date(t).toISOString().slice(0, 10)
		const day = activity.get(date)
		const cell = document.createElement('span')
		cell.dataset.level = day ? String(day.level) : 'unknown'
		cell.dataset.label = date + ' · ' + (day ? day.count + ' 次贡献' : '暂无数据')
		total += day?.count ?? 0
		cells.push(cell)
		grid.append(cell)
	}
	if (!days.some(day => Date.parse(day.date) >= start && Date.parse(day.date) <= today)) return
	link.ariaLabel = '最近 24 周共 ' + total + ' 次贡献，使用方向键查看日期，打开 GitHub 个人页'
	link.hidden = false

	function show(cell?: HTMLElement) {
		active?.classList.remove('active')
		active = cell
		tooltip.textContent = cell?.dataset.label ?? ''
		if (!cell) return
		cell.classList.add('active')
		const half = tooltip.offsetWidth / 2
		tooltip.style.left = Math.max(half, Math.min(grid.offsetWidth - half, cell.offsetLeft + cell.offsetWidth / 2)) + 'px'
		tooltip.style.bottom = grid.offsetHeight - cell.offsetTop + 6 + 'px'
	}

	link.onpointerover = event => {
		if (event.target instanceof HTMLElement && event.target.dataset.label) show(event.target)
	}
	link.onpointerleave = link.onblur = () => show()
	link.onfocus = () => show(cells.at(-1))
	const steps: Record<string, number> = { ArrowRight: 7, ArrowLeft: -7, ArrowUp: -1, ArrowDown: 1 }
	link.onkeydown = event => {
		if (event.key === 'Escape') return show()
		const step = steps[event.key]
		if (!step) return
		event.preventDefault()
		const index = active ? cells.indexOf(active) : cells.length - 1
		show(cells[index + step] ?? cells[index])
	}
}

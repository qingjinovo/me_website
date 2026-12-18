interface Track {
	title: string
	src: string
	cover: string
}

export function initPlayer() {
	const player = document.querySelector<HTMLElement>('.player')!
	const tracks: Track[] = JSON.parse(player.dataset.playlist!)
	if (!tracks.length) return

	const cover = player.querySelector('img')!
	const toggle = player.querySelector<HTMLButtonElement>('.play')!
	const icon = toggle.querySelector('use')!
	const sprite = icon.getAttribute('href')!.split('#')[0]
	const progress = player.querySelector('input')!
	const status = player.querySelector('[role="status"]')!
	const audio = new Audio()
	audio.preload = 'none'
	let index = 0

	function updateState() {
		const paused = audio.paused || audio.ended || !!audio.error
		toggle.ariaLabel = paused ? '播放' : '暂停'
		icon.setAttribute('href', sprite + (paused ? '#play' : '#pause'))
	}

	function updateProgress() {
		const duration = Number.isFinite(audio.duration) ? audio.duration : 0
		progress.disabled = !duration
		progress.max = String(duration)
		progress.value = String(audio.currentTime)
		progress.style.setProperty('--progress', (duration ? 100 * audio.currentTime / duration : 0) + '%')
	}

	function failed() {
		status.textContent = '播放失败，请重试或切歌'
		updateState()
	}

	async function play() {
		status.textContent = ''
		try {
			await audio.play()
		} catch (error) {
			if (!(error instanceof DOMException && error.name === 'AbortError')) failed()
		}
	}

	function select(offset: number) {
		index = (index + offset + tracks.length) % tracks.length
		const track = tracks[index]
		cover.src = track.cover
		cover.alt = track.title
		audio.src = track.src
		updateProgress()
		if (offset) void play()
	}

	audio.onplaying = audio.onpause = updateState
	audio.ontimeupdate = audio.ondurationchange = updateProgress
	audio.onerror = failed
	audio.onended = () => select(1)
	toggle.onclick = () => audio.paused || audio.error ? play() : audio.pause()
	player.querySelector<HTMLButtonElement>('.previous')!.onclick = () => select(-1)
	player.querySelector<HTMLButtonElement>('.next')!.onclick = () => select(1)
	progress.oninput = () => { audio.currentTime = progress.valueAsNumber }
	select(0)
	player.hidden = false
}

import { initClock } from './clock'
import { initPlayer } from './player'
import { initCalendar } from './calendar'
import { initArticles } from './articles'
import { initAmbient } from './ambient'
import { initPointer } from './pointer'

for (const init of [initClock, initPlayer, initCalendar, initArticles, initAmbient, initPointer]) {
	Promise.resolve().then(init).catch(error => console.warn(init.name, error))
}

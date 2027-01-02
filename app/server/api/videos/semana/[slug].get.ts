import type { VideoWeekView } from '../../../../utils/videoPages'
import { loadVideoWeek } from '../../../utils/videoPages'
import { serveVideoRecord } from '../../../utils/videoRecord'

/** El resumen de una semana, con las tarjetas de sus videos: lo que dibuja /videos/semana/<slug>. */
export default defineEventHandler((event): Promise<VideoWeekView> =>
  serveVideoRecord(event, loadVideoWeek, 'esa semana')
)

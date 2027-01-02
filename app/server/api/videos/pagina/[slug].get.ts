import type { VideoPageView } from '../../../../utils/videoPages'
import { loadVideoPage } from '../../../utils/videoPages'
import { serveVideoRecord } from '../../../utils/videoRecord'

/** Un video con su resumen: lo que dibuja /videos/<slug>. */
export default defineEventHandler((event): Promise<VideoPageView> =>
  serveVideoRecord(event, loadVideoPage, 'ese video')
)

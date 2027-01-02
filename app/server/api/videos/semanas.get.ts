import type { VideoWeekRow } from '../../../utils/videoPages'
import { loadVideoWeeks } from '../../utils/videoPages'
import { VIDEO_CACHE } from '../../utils/videoRecord'

/** Las semanas publicadas, de la más nueva a la más vieja. Base caída → 503. */
export default defineEventHandler(async (event): Promise<VideoWeekRow[]> => {
  try {
    const weeks = await loadVideoWeeks()
    setResponseHeader(event, 'cache-control', VIDEO_CACHE)
    return weeks
  } catch (error) {
    console.error('[videos] semanas', error)
    throw createError({ statusCode: 503, statusMessage: 'No pudimos cargar las semanas' })
  }
})

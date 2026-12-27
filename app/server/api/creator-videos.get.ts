// Los creadores y los videos suyos que embebemos a mano (`utils/creatorVideos.ts`), en JSON.
//
// No es información nueva: lo mismo está impreso en cada página donde aparecen. Lo lee el job del
// backend `currency-creator-report` (el informe mensual de tráfico que se le manda a cada creador),
// que no importa nada del app: en este repo el backend sólo habla con el app por HTTP o por la
// base. Ver docs/app/CREATOR_REPORT.md.
import { CREATORS, CREATOR_VIDEOS, HOME_CREATOR_FEATURE } from '../../utils/creatorVideos'

export default defineEventHandler(event => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400'
  )
  return {
    creators: CREATORS.map(c => ({
      id: c.id,
      name: c.name,
      handle: c.handle,
      channelId: c.channelId,
    })),
    videos: CREATOR_VIDEOS.map(v => ({
      videoId: v.videoId,
      title: v.title,
      publishedAt: v.publishedAt,
      creatorId: v.creatorId,
      pages: [...v.pages, ...(v.formerPages ?? [])],
    })),
    // La portada muestra a este creador en una sección propia (`HomeCreatorMention.vue`).
    home: {
      creatorId: HOME_CREATOR_FEATURE.creatorId,
      videoIds: [...HOME_CREATOR_FEATURE.videoIds],
    },
  }
})

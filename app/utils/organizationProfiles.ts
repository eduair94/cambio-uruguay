// app/utils/organizationProfiles.ts
// Los perfiles públicos del PROYECTO (no del autor: ésos viven en `authorEntity.ts`), una sola vez.
//
// Hasta el 2026-12-18 la lista estaba escrita a mano en cinco lugares —el layout, `nuxt.config.ts`,
// dos nodos de la portada y uno de /avanzado— y las cinco copias ya no coincidían: la del layout
// tenía seis perfiles, la del módulo cuatro y las de las páginas tres. Sumar un perfil era acordarse
// de los cinco, y el que se olvidaba no rompía nada: la entidad quedaba atada a menos perfiles en
// esa página y nadie lo veía.
//
// No es una lista de deseos. Cada URL de acá tiene que devolver 200 y hablar de este proyecto,
// porque `sameAs` es lo que un motor usa para atar la entidad a sus perfiles, y una URL rota o
// ajena la confunde en vez de reforzarla. Un perfil nuevo entra cuando ya está configurado (nombre,
// foto, enlace de vuelta al sitio), no cuando se crea la cuenta.
//
// Módulo PURO (sin Vue/Nuxt): lo importan `nuxt.config.ts`, el layout, tres páginas, el pie y el test.

/** El canal de YouTube del sitio: videos cortos con las cifras de las guías. */
export const YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@CambioUruguay'

/**
 * El Instagram del sitio: los mismos videos y las tarjetas del dólar. Es la cuenta del 27/12/2026;
 * la anterior, @cambio_uruguay, quedó bloqueada por Instagram ese día.
 */
export const INSTAGRAM_URL = 'https://www.instagram.com/cambio_uruguay_uy/'

/** El TikTok del sitio: los mismos videos verticales, desde el 27/12/2026. */
export const TIKTOK_URL = 'https://www.tiktok.com/@cambio_uruguay'

/**
 * `sameAs` de la Organization. Trustpilot está reclamado desde 2023; npm es el paquete del servidor
 * MCP. El orden no significa nada para un motor; se conserva el histórico para que el diff de un
 * perfil nuevo sea una línea.
 */
export const ORGANIZATION_SAME_AS: readonly string[] = Object.freeze([
  'https://twitter.com/cambio_uruguay',
  'https://www.linkedin.com/company/cambio-uruguay/',
  'https://github.com/eduair94/cambio-uruguay',
  'https://medium.com/@cambio-uruguay',
  'https://www.trustpilot.com/review/cambio-uruguay.com',
  'https://www.npmjs.com/package/cambio-uruguay-mcp',
  YOUTUBE_CHANNEL_URL,
  INSTAGRAM_URL,
  TIKTOK_URL,
])

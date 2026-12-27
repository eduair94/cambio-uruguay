// Sin sufijo de método a propósito (como `llms-full.txt.ts`): con `.get.ts` un HEAD devolvía 404;
// un handler sin sufijo responde GET y HEAD con el mismo cuerpo y las mismas cabeceras.
//
// NO puede haber un `public/llms.txt`: Nitro sirve `public/` antes que los routes y lo taparía
// (lo vigila `tests/unit/llmsIndex.test.ts`).
import { AI_TOOLSETS } from '../../utils/aiSearch'
import { DIRECTORIOS } from '../../utils/directorios'
import { LLMS_SITE_URL } from '../../utils/llmsFull'
import { renderLlmsIndex } from '../../utils/llmsIndex'
import { OPEN_DATA_ENDPOINTS } from '../../utils/openData'
import { tools } from '../../utils/tools'
import { FEEDS_OPML_PATH, PUBLIC_FEEDS } from '../../utils/publicFeeds'
import { fromContent } from '../utils/liveContent'

/**
 * `/llms.txt`: el índice del sitio para asistentes de IA (formato de llmstxt.org) — directorios de
 * precios con su cadencia de actualización, cotizaciones, herramientas, guías, la API de datos
 * abiertos y el servidor MCP — generado de los mismos catálogos que dibujan las páginas.
 *
 * Se renderiza una vez por catálogo publicado: el de guías puede cambiar sin un build
 * (`server/utils/liveContent.ts`) y los demás son módulos estáticos. Misma caché que `/llms-full.txt`: el navegador revalida
 * siempre, el borde lo guarda una hora (cuando la Cache Rule de Cloudflare lo cubre; ver
 * docs/app/SEO_README.md, «Superficie para agentes de IA»).
 */
const body = fromContent(({ guides }) =>
  renderLlmsIndex({
    siteUrl: LLMS_SITE_URL,
    directorios: DIRECTORIOS,
    tools,
    guideCount: guides.length,
    openDataEndpoints: OPEN_DATA_ENDPOINTS,
    mcpToolsets: AI_TOOLSETS,
    feeds: PUBLIC_FEEDS,
    feedsOpmlPath: FEEDS_OPML_PATH,
  })
)

export default defineEventHandler(event => {
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  setResponseHeader(event, 'cache-control', 'public, max-age=0, must-revalidate, s-maxage=3600')
  return body()
})

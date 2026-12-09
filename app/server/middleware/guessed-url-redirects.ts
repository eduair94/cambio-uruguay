import { guessedUrlRedirect } from '../../utils/guessedUrl'
import { rawRequestPath } from '../utils/rawRequestPath'

// 301 de las URL mal escritas o mal copiadas que GA4 mostraba terminando en «Página no
// encontrada» (`utils/guessedUrl.ts` tiene la medición y las reglas). Sólo GET y HEAD, y con la
// ruta CRUDA, como `lowercase-routes.ts`: la decodificada puede llevar caracteres que Node no
// acepta en un `Location`. La ruta rápida sale sin asignar casi nada: el 99 % del tráfico no
// termina en puntuación ni coincide con un alias.
export default defineEventHandler(event => {
  const method = event.method
  if (method !== 'GET' && method !== 'HEAD') return

  const raw = rawRequestPath(event)
  const queryAt = raw.indexOf('?')
  const path = queryAt === -1 ? raw : raw.slice(0, queryAt)
  const query = queryAt === -1 ? '' : raw.slice(queryAt)

  const target = guessedUrlRedirect(path, query)
  if (target) return sendRedirect(event, target, 301)
})

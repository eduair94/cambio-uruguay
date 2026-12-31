// The way out of the weekly email of the panel. GET only asks: mail scanners follow links. POST acts,
// needs no login (RFC 8058, List-Unsubscribe-Post) and may be repeated.
import { PROPERTY_PANEL_PATH } from '../../../utils/propertyPanel'
import { actionPageHtml } from '../../utils/actionPage'
import { leaveWeekly, validWeeklyToken, weeklyOf } from '../../utils/propertyPanelFollows'

const COPY = {
  confirm: {
    title: 'Dejar de recibir el resumen semanal',
    body: 'Tu panel y lo que seguís quedan como están.',
  },
  done: {
    title: 'Listo: no te mandamos más el resumen',
    body: 'Lo podés volver a activar desde tu panel.',
  },
  missing: {
    title: 'Este enlace ya no está disponible',
    body: 'Podés activar o cortar el resumen desde tu panel.',
  },
  unavailable: {
    title: 'No pudimos procesar el enlace',
    body: 'Probá de nuevo en unos minutos.',
  },
} as const

function page(state: keyof typeof COPY, token = ''): string {
  return actionPageHtml({
    lang: 'es',
    ...COPY[state],
    form:
      state === 'confirm'
        ? { action: `/api/property-panel/baja?token=${token}`, label: 'Dejar de recibirlo' }
        : null,
    link: { href: PROPERTY_PANEL_PATH, label: 'Ir a mi panel' },
  })
}

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'no-store, max-age=0')
  setResponseHeader(event, 'referrer-policy', 'no-referrer')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  setResponseHeader(event, 'content-type', 'text/html; charset=utf-8')
  // The address carries the token: nothing at it may run a script.
  setResponseHeader(
    event,
    'content-security-policy',
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
  )
  const { token } = getQuery(event)
  if (!validWeeklyToken(token) || !['GET', 'HEAD', 'POST'].includes(event.method)) {
    setResponseStatus(event, 400)
    return page('missing')
  }
  try {
    const found = await weeklyOf(token)
    if (!found) {
      setResponseStatus(event, 404)
      return page('missing')
    }
    if (event.method !== 'POST') return page(found.on ? 'confirm' : 'done', token)
    await leaveWeekly(token)
    return page('done')
  } catch (error) {
    // Not thrown: the log of an error would carry the address, token included.
    console.error('[property-panel] weekly unsubscribe failed', String(error).slice(0, 200))
    setResponseStatus(event, 503)
    return page('unavailable')
  }
})

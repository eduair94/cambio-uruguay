// GET/POST /api/marketing/unsubscribe?token=<48 hex> — the way out of promotional email.
//
// Same contract as the other unsubscribe links: GET only asks (mail scanners follow links and must
// not withdraw anybody's permission, nor confirm it), POST withdraws without a login, which is also
// what a mail client's one-click List-Unsubscribe sends (RFC 8058). The next Brevo sync takes the
// address out of the list (server/tasks/marketing/brevo-sync.ts).
import { actionPageHtml } from '../../utils/actionPage'
import {
  marketingUnsubscribeInfo,
  validMarketingUnsubToken,
  withdrawMarketingConsent,
} from '../../utils/marketingConsent'

type State = 'confirm' | 'done' | 'missing' | 'unavailable'

const COPY: Record<State, { title: string; body: string }> = {
  confirm: {
    title: 'Dejar de recibir promociones',
    body: 'Vas a dejar de recibir novedades y promociones de Cambio Uruguay por correo. Las alertas, avisos y el newsletter que pediste se manejan aparte y siguen igual.',
  },
  done: {
    title: 'Listo: no te mandamos más promociones',
    body: 'Si cambiás de idea, lo podés volver a activar desde tu cuenta.',
  },
  missing: {
    title: 'Este enlace ya no está disponible',
    body: 'Podés manejar este permiso desde tu cuenta.',
  },
  unavailable: {
    title: 'No pudimos procesar el enlace',
    body: 'Probá de nuevo en unos minutos.',
  },
}

function page(state: State, token = ''): string {
  const c = COPY[state]
  return actionPageHtml({
    lang: 'es',
    title: c.title,
    body: c.body,
    form:
      state === 'confirm' && validMarketingUnsubToken(token)
        ? { action: `/api/marketing/unsubscribe?token=${token}`, label: 'Dejar de recibirlas' }
        : null,
    link: { href: '/cuenta', label: 'Ir a mi cuenta' },
  })
}

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'no-store, max-age=0')
  setResponseHeader(event, 'referrer-policy', 'no-referrer')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  // A page at this address must not run scripts: the address carries the token.
  setResponseHeader(event, 'content-type', 'text/html; charset=utf-8')
  setResponseHeader(
    event,
    'content-security-policy',
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
  )
  if (!['GET', 'HEAD', 'POST'].includes(event.method)) {
    setResponseHeader(event, 'allow', 'GET, HEAD, POST')
    setResponseStatus(event, 405)
    return page('missing')
  }
  const token = getQuery(event).token
  if (!validMarketingUnsubToken(token)) {
    setResponseStatus(event, 400)
    return page('missing')
  }
  try {
    const info = await marketingUnsubscribeInfo(token)
    if (!info) {
      setResponseStatus(event, 404)
      return page('missing')
    }
    if (event.method === 'POST') {
      await withdrawMarketingConsent({ unsubToken: token }, 'email-link')
      return page('done')
    }
    return page(info.status === 'withdrawn' ? 'done' : 'confirm', token)
  } catch (error) {
    console.warn('[marketing] unsubscribe failed', error instanceof Error ? error.message : error)
    return page('unavailable')
  }
})

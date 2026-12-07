// GET/POST /api/bankos-alerts/unsubscribe?token=<64 hex> — the link in every "new discount" email.
//
// Same contract as /api/rental-alerts/unsubscribe: GET only shows a confirm button (mail scanners
// follow links and must not unsubscribe anybody), POST unsubscribes without a login — that is also
// what a mail client's one-click List-Unsubscribe sends (RFC 8058). Only the EMAIL channel is
// turned off; push is consent given on a device and is managed on the page.
import { connectDb } from '../../utils/db'
import { BankosUserCardsModel } from '../../models/BankosUserCards'

const validToken = (token: unknown): token is string =>
  typeof token === 'string' && /^[a-f\d]{64}$/.test(token)

type State = 'confirm' | 'done' | 'missing' | 'unavailable'

const COPY: Record<State, { title: string; body: string }> = {
  confirm: {
    title: 'Dejar de recibir los avisos por correo',
    body: 'Vas a dejar de recibir por email los descuentos nuevos para tus tarjetas. Las notificaciones en tus dispositivos se manejan aparte, desde la página de descuentos.',
  },
  done: {
    title: 'Listo: no te mandamos más estos correos',
    body: 'Si cambiás de idea, los podés volver a activar desde la página de descuentos con tarjeta.',
  },
  missing: {
    title: 'Este enlace ya no está disponible',
    body: 'Podés manejar tus avisos desde la página de descuentos con tarjeta.',
  },
  unavailable: {
    title: 'No pudimos procesar el enlace',
    body: 'Probá de nuevo en unos minutos.',
  },
}

function page(state: State, token = ''): string {
  const c = COPY[state]
  const form =
    state === 'confirm' && validToken(token)
      ? `<form method="post" action="/api/bankos-alerts/unsubscribe?token=${token}"><button type="submit">Dejar de recibirlos</button></form>`
      : ''
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${c.title} · Cambio Uruguay</title><style>html{color-scheme:light dark;font-family:system-ui,sans-serif}body{margin:0;padding:24px}main{max-width:580px;margin:8vh auto}h1{font-size:1.8rem;line-height:1.25}p{line-height:1.7}button,a{min-height:44px;display:inline-flex;align-items:center;font:inherit}button{padding:10px 18px;border-radius:8px;cursor:pointer}form{margin:24px 0}a{color:LinkText}</style></head><body><main><h1>${c.title}</h1><p>${c.body}</p>${form}<a href="/descuentos-con-tarjeta-uruguay">Ir a descuentos con tarjeta</a></main></body></html>`
}

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'no-store, max-age=0')
  setResponseHeader(event, 'referrer-policy', 'no-referrer')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  // Before anything can fail: a page at this address must not run scripts (the address carries the
  // token, and analytics would send the address bar).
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
  if (!validToken(token)) {
    setResponseStatus(event, 400)
    return page('missing')
  }
  try {
    await connectDb()
    const found = await BankosUserCardsModel.findOne({ unsubscribeToken: token })
      .select({ notifyEmail: 1 })
      .lean()
    if (!found) {
      setResponseStatus(event, 404)
      return page('missing')
    }
    if (event.method === 'POST') {
      await BankosUserCardsModel.updateOne(
        { unsubscribeToken: token },
        { $set: { notifyEmail: false } }
      )
      return page('done')
    }
    return page(found.notifyEmail ? 'confirm' : 'done', token)
  } catch (error) {
    // Logged without the URL: it carries the token.
    console.error(
      '[bankos-alerts/unsubscribe] unavailable:',
      error instanceof Error ? error.message : error
    )
    setResponseStatus(event, 503)
    return page('unavailable')
  }
})

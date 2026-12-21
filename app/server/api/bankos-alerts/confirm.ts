// Avisos de descuentos sin cuenta, paso 2: el enlace del correo. GET sólo pregunta (los filtros de
// correo abren los enlaces) y POST activa; idempotente. Mismo contrato de cabeceras que
// ./unsubscribe.ts: la dirección lleva el token, así que la página no corre scripts y no se cachea.
//
// Activar es copiar lo pedido (`pendingCards`, `pendingDepartments`) a lo que lee la tarea diaria
// y prender el correo. El token queda: el mismo enlace abierto de nuevo dice «listo», no «venció».
import { randomBytes } from 'node:crypto'
import { actionPageHtml } from '../../utils/actionPage'
import { connectDb } from '../../utils/db'
import { validGuestConfirmToken } from '../../utils/guestAlertPage'
import { bankosGuestWhat } from '../../utils/bankosGuestAlerts'
import { BankosUserCardsModel } from '../../models/BankosUserCards'
import { sanitizeCardIds } from '../../../utils/bankos'
import { sanitizeAlertDepartments } from '../../../utils/alertDepartments'

type State = 'confirm' | 'done' | 'missing' | 'unavailable'

function page(state: State, token = '', what = ''): string {
  const copy: Record<State, { title: string; body: string }> = {
    confirm: { title: 'Activar tus avisos de descuentos', body: what },
    done: {
      title: 'Listo: los avisos están activos',
      body: 'Cada correo trae un enlace para dejar de recibirlos. Para cambiar las tarjetas, pedilos de nuevo desde la página de descuentos.',
    },
    missing: {
      title: 'Este enlace ya no sirve',
      body: 'Venció (un pedido sin confirmar dura 48 horas) o se pidió otro después. Podés pedirlos de nuevo desde la página de descuentos con tarjeta.',
    },
    unavailable: {
      title: 'No pudimos activarlos ahora',
      body: 'Probá de nuevo en unos minutos con el mismo enlace.',
    },
  }
  const c = copy[state]
  return actionPageHtml({
    lang: 'es',
    title: c.title,
    body: c.body,
    form:
      state === 'confirm' && validGuestConfirmToken(token)
        ? { action: `/api/bankos-alerts/confirm?token=${token}`, label: 'Activar los avisos' }
        : null,
    link: { href: '/descuentos-con-tarjeta-uruguay', label: 'Ir a descuentos con tarjeta' },
  })
}

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'no-store, max-age=0')
  setResponseHeader(event, 'referrer-policy', 'no-referrer')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  setResponseHeader(event, 'content-type', 'text/html; charset=utf-8')
  setResponseHeader(
    event,
    'content-security-policy',
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
  )
  if (!['GET', 'HEAD', 'POST'].includes(event.method)) {
    setResponseHeader(event, 'allow', 'GET, HEAD, POST')
    throw createError({ statusCode: 405, statusMessage: 'Method not allowed' })
  }
  const token = getQuery(event).token
  if (!validGuestConfirmToken(token)) {
    setResponseStatus(event, 400)
    return page('missing')
  }
  try {
    await connectDb()
    const doc = await BankosUserCardsModel.findOne({ confirmToken: token })
      .select(
        'pendingCards pendingDepartments pendingExpiresAt unsubscribeToken notifyEmail confirmedAt'
      )
      .lean()
    if (!doc) {
      setResponseStatus(event, 404)
      return page('missing')
    }
    const cards = sanitizeCardIds(doc.pendingCards)
    // Sin nada pendiente, este enlace ya se usó.
    if (!cards.length) return doc.notifyEmail ? page('done') : page('missing')
    if (doc.pendingExpiresAt && +doc.pendingExpiresAt < Date.now()) {
      setResponseStatus(event, 404)
      return page('missing')
    }
    const alertDepartments = sanitizeAlertDepartments(doc.pendingDepartments)
    if (event.method !== 'POST')
      return page('confirm', token, bankosGuestWhat({ cards, alertDepartments }))
    await BankosUserCardsModel.updateOne(
      { _id: doc._id, confirmToken: token },
      {
        $set: {
          cards,
          alertDepartments,
          notifyEmail: true,
          confirmedAt: doc.confirmedAt ?? new Date(),
          unsubscribeToken: doc.unsubscribeToken || randomBytes(32).toString('hex'),
        },
        $unset: { pendingCards: 1, pendingDepartments: 1, pendingExpiresAt: 1, expireAt: 1 },
      }
    )
    return page('done')
  } catch (error) {
    // Contestado acá: Nitro registraría la URL con el token.
    console.error(
      '[bankos-alerts/confirm] unavailable:',
      error instanceof Error ? error.message : error
    )
    setResponseStatus(event, 503)
    return page('unavailable', token)
  }
})

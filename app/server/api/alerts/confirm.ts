// Alerta sin cuenta, paso 2: el enlace del correo. GET sólo pregunta (los filtros de correo abren
// los enlaces) y POST activa; idempotente. Mismo contrato de cabeceras que /api/alerts/unsubscribe:
// la dirección lleva el token, así que la página no corre scripts y no se cachea.
import { connectDb } from '../../utils/db'
import { AlertModel } from '../../models/Alert'
import { guestAlertWhat, normalizeGuestLang } from '../../utils/guestAlerts'
import { guestConfirmHtml, validGuestConfirmToken } from '../../utils/guestAlertPage'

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
    return guestConfirmHtml('es', 'missing', '', '')
  }
  try {
    await connectDb()
    const alert = await AlertModel.findOne({ confirmToken: token })
      .select('currency kind target active confirmedAt language')
      .lean()
    if (!alert) {
      setResponseStatus(event, 404)
      return guestConfirmHtml('es', 'missing', '', '')
    }
    const lang = normalizeGuestLang(alert.language)
    const what = guestAlertWhat(alert, lang)
    if (alert.confirmedAt) return guestConfirmHtml(lang, 'done', token, what)
    if (event.method !== 'POST') return guestConfirmHtml(lang, 'confirm', token, what)
    await AlertModel.updateOne(
      { _id: alert._id, confirmToken: token },
      {
        $set: { active: true, armed: true, confirmedAt: new Date() },
        $unset: { pendingExpiresAt: 1 },
      }
    )
    return guestConfirmHtml(lang, 'done', token, what)
  } catch (error) {
    // Contestado acá: Nitro registraría la URL con el token.
    console.error('[alerts/confirm] unavailable:', error instanceof Error ? error.message : error)
    setResponseStatus(event, 503)
    return guestConfirmHtml('es', 'unavailable', token, '')
  }
})

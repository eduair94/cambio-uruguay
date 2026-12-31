// Turns the email of every Monday on or off. Plans Completo and Empresa; leaving it needs no plan.
import { panelSession, setWeekly } from '../../../utils/propertyPanelFollows'

export default defineEventHandler(async event => {
  const { uid, email, plan } = await panelSession(event)
  const body = (await readBody(event).catch(() => null)) as { on?: unknown } | null
  if (typeof body?.on !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid request' })
  }
  if (body.on && plan === 'gratis') {
    throw createError({
      statusCode: 403,
      statusMessage: 'El resumen semanal viene con el plan Completo.',
    })
  }
  if (body.on && !email) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Verificá el correo de tu cuenta para recibir el resumen.',
    })
  }
  await setWeekly(uid, body.on ? email : null)
  return { ok: true, on: body.on }
})

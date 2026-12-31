// The form of /web-para-tu-casa-uruguay: keeps the request and tells the owner of the site by email,
// with the contact, and by Telegram without it. The same request twice in a day is kept once; if its
// email never left, sending it again sends the email.
import { HolidayHomeSiteRequestModel } from '../models/HolidayHomeSiteRequest'
import { anonymousPost } from '../utils/anonymousPost'
import { carContactRateOk } from '../utils/carContacts'
import { connectDb } from '../utils/db'
import { isMailerConfigured, sendMail } from '../utils/mailer'
import { escapeTelegramMarkdown, sendTelegram } from '../utils/telegram'
import { looksLikeEmail } from '../../utils/carSellRequest'
import { holidayHomeSiteRequestOf, type HolidayHomeSiteRequest } from '../../utils/holidayHomeSite'

const door = anonymousPost()
const notices = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  const sent = await door(event)
  if (!sent) return { ok: true }
  const result = holidayHomeSiteRequestOf(sent.body)
  if ('error' in result)
    throw createError({ statusCode: 400, statusMessage: `invalid:${result.error}` })
  const { request } = result

  await connectDb()
  await sent.spend()
  const { contact, place, link } = request
  const before = await HolidayHomeSiteRequestModel.findOne(
    { contact, place, link, createdAt: { $gte: new Date(Date.now() - 86_400_000) } },
    { notified: 1 }
  ).lean()
  if (before?.notified) return { ok: true }
  const { _id } = before ?? (await HolidayHomeSiteRequestModel.create(request))
  // It is kept: whoever sent it does not wait for the mail server.
  void notify(_id, request).catch(error =>
    console.error('[holiday-home-site] notice failed', error)
  )
  return { ok: true }
})

async function notify(_id: unknown, request: HolidayHomeSiteRequest): Promise<void> {
  if (!carContactRateOk(notices, 'owner', 20, 3_600_000))
    return console.error('[holiday-home-site] request kept without notice', String(_id))
  const config = useRuntimeConfig()
  const mailed = await mail(
    request,
    String((config.feedback as { to?: string } | undefined)?.to || '')
  )
  if (mailed) await HolidayHomeSiteRequestModel.updateOne({ _id }, { notified: true })
  else console.error('[holiday-home-site] request kept without email', String(_id))
  const chatId = String(config.telegram?.adminChatId || '')
  if (chatId)
    await sendTelegram(
      chatId,
      escapeTelegramMarkdown(
        `Pidieron una web para su casa en ${request.place}. ${
          mailed
            ? 'El contacto está en el correo.'
            : 'El correo no salió: el pedido está guardado en la base.'
        }`
      )
    )
}

async function mail(request: HolidayHomeSiteRequest, to: string): Promise<boolean> {
  if (!to || !isMailerConfigured()) return false
  try {
    await sendMail({
      to,
      subject: `Web para una casa: ${request.place}`,
      text: [
        `Nombre: ${request.name}`,
        `Contacto: ${request.contact}`,
        `Zona: ${request.place}`,
        request.link ? `Aviso: ${request.link}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      ...(looksLikeEmail(request.contact) ? { replyTo: request.contact } : {}),
    })
    return true
  } catch (error) {
    console.error('[holiday-home-site] email failed', error)
    return false
  }
}

// The form of /web-para-tu-casa-uruguay: keeps the request and tells the owner of the site by email,
// with the contact, and by Telegram without it. The same contact twice in a day is one request.
import { HolidayHomeSiteRequestModel } from '../models/HolidayHomeSiteRequest'
import { anonymousPost } from '../utils/anonymousPost'
import { carContactRateOk } from '../utils/carContacts'
import { connectDb } from '../utils/db'
import { isMailerConfigured, sendMail } from '../utils/mailer'
import { escapeTelegramMarkdown, sendTelegram } from '../utils/telegram'
import { looksLikeEmail } from '../../utils/carSellRequest'
import { holidayHomeSiteRequestOf } from '../../utils/holidayHomeSite'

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
  const repeated = await HolidayHomeSiteRequestModel.exists({
    contact: request.contact,
    createdAt: { $gte: new Date(Date.now() - 86_400_000) },
  })
  if (repeated) return { ok: true }
  const created = await HolidayHomeSiteRequestModel.create(request)

  if (carContactRateOk(notices, 'owner', 20, 3_600_000)) {
    const config = useRuntimeConfig()
    const to = String((config.feedback as { to?: string } | undefined)?.to || '')
    if (to && isMailerConfigured()) {
      sendMail({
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
        .then(() => HolidayHomeSiteRequestModel.updateOne({ _id: created._id }, { notified: true }))
        .catch(error => console.error('[holiday-home-site] email failed', error))
    }
    const chatId = String(config.telegram?.adminChatId || '')
    if (chatId)
      void sendTelegram(
        chatId,
        escapeTelegramMarkdown(
          `Pidieron una web para su casa en ${request.place}. El contacto está en el correo.`
        )
      )
  }
  return { ok: true }
})

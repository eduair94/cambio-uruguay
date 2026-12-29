// One step of the notice for readers who block the ads (utils/apoyo.ts, docs/app/APOYO_BLOQUEADOR.md).
// GA4 cannot count them: most blockers block it too. The browser sends each step once a day; the
// server adds one to the day's total and keeps nothing else.
//
// Always the same answer, counted or not, like the directories' visits.
import { ApoyoStepDayModel } from '../../models/ApoyoStep'
import { apoyoArm, apoyoDay, isApoyoStep } from '../../../utils/apoyo'
import { readBoundedJsonBody } from '../../utils/boundedJsonBody'
import { connectDb } from '../../utils/db'
import { isProgram, visitorNetwork } from '../../utils/directoryVisits'
import { createIpRateLimit } from '../../utils/ipRateLimit'

const withinLimit = createIpRateLimit({ max: 40, windowMs: 60 * 60_000 })
const badRequest = () => createError({ statusCode: 400, statusMessage: 'Invalid request' })

export default defineEventHandler(async event => {
  setResponseHeaders(event, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' })
  const site = getRequestHeader(event, 'sec-fetch-site')
  if (site && site !== 'same-origin') throw badRequest()
  const body = (await readBoundedJsonBody(event, { maxBytes: 256, fail: badRequest })) as Record<
    string,
    unknown
  > | null
  const step = body?.p
  if (!isApoyoStep(step)) throw badRequest()

  setResponseStatus(event, 204)
  // Uruguay only, the audience the offer is priced for: elsewhere most of it is automated.
  if (
    getRequestHeader(event, 'cf-ipcountry') !== 'UY' ||
    isProgram(getRequestHeader(event, 'user-agent') || '')
  ) {
    return null
  }
  const network = visitorNetwork(
    getRequestHeader(event, 'x-real-ip'),
    getRequestHeader(event, 'cf-connecting-ip')
  )
  const now = Date.now()
  if (!network || !withinLimit(network, now)) return null
  const day = apoyoDay(now)
  const arm = apoyoArm(body?.b) ?? '-'
  try {
    await connectDb()
    await ApoyoStepDayModel.updateOne(
      { _id: `${day}:${arm}` },
      { $inc: { [`steps.${step}`]: 1 }, $setOnInsert: { day, arm } },
      { upsert: true }
    )
  } catch (error) {
    // A step not counted is not the reader's problem. Only the class: the message may carry the host.
    console.warn('[apoyo/paso]', (error as Error)?.name)
  }
  return null
})

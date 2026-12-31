import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'

const findOne = vi.fn()
const create = vi.fn()
const updateOne = vi.fn()
const spendPow = vi.fn()
const sendMail = vi.fn()
const sendTelegram = vi.fn()
const verifySolution = vi.fn()
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/models/PowSpend', () => ({ spendPow }))
vi.mock('../../server/utils/ipRateLimit', () => ({
  visitorIp: (event: { ip: string }) => event.ip,
}))
vi.mock('../../server/utils/proofOfWork', () => ({
  powKey: () => 'key',
  powSecretFrom: () => 'secret',
  verifySolution,
}))
vi.mock('../../server/utils/mailer', () => ({ isMailerConfigured: () => true, sendMail }))
vi.mock('../../server/utils/telegram', () => ({
  sendTelegram,
  escapeTelegramMarkdown: (text: string) => text,
}))
vi.mock('../../server/models/HolidayHomeSiteRequest', () => ({
  HolidayHomeSiteRequestModel: {
    findOne: (...args: unknown[]) => ({ lean: () => findOne(...args) }),
    create,
    updateOne,
  },
}))
const { readBody } = installNitroGlobals()
vi.stubGlobal('setResponseHeaders', vi.fn())
vi.stubGlobal('useRuntimeConfig', () => ({
  feedback: { to: 'owner@example.com' },
  telegram: { adminChatId: '1' },
}))
const handler = (await import('../../server/api/web-para-tu-casa.post')).default as unknown as (
  event: unknown
) => Promise<unknown>

const sent = {
  name: 'Ana',
  contact: '099 123 456',
  place: 'La Barra',
  link: '',
  pow: { signature: 'one' },
}
let visitor = 0
const post = (body: unknown = sent, ip = `10.0.0.${++visitor}`) => {
  readBody.mockResolvedValue(body)
  return handler({ ip })
}
const settled = () => new Promise(resolve => setTimeout(resolve))

describe('POST /api/web-para-tu-casa', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    findOne.mockResolvedValue(null)
    create.mockResolvedValue({ _id: 'a1' })
    updateOne.mockResolvedValue({})
    spendPow.mockResolvedValue(true)
    sendMail.mockResolvedValue(undefined)
    sendTelegram.mockResolvedValue(undefined)
    verifySolution.mockReturnValue('ok')
  })

  it('keeps the request and tells the owner, without the contact in Telegram', async () => {
    await expect(post()).resolves.toEqual({ ok: true })
    await settled()
    expect(create).toHaveBeenCalledWith({
      name: 'Ana',
      contact: '099 123 456',
      place: 'La Barra',
      link: '',
    })
    expect(sendMail.mock.calls[0]![0].text).toContain('099 123 456')
    expect(updateOne).toHaveBeenCalledWith({ _id: 'a1' }, { notified: true })
    expect(sendTelegram.mock.calls[0]![1]).toContain('en el correo')
    expect(sendTelegram.mock.calls[0]![1]).not.toContain('099')
  })

  it('is one request twice in a day, and two for two homes', async () => {
    findOne.mockResolvedValue({ _id: 'a1', notified: true })
    await post()
    expect(findOne.mock.calls[0]![0]).toMatchObject({
      contact: '099 123 456',
      place: 'La Barra',
      link: '',
    })
    await settled()
    expect(create).not.toHaveBeenCalled()
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('sends the email again when the first one never left', async () => {
    findOne.mockResolvedValue({ _id: 'a1', notified: false })
    await post()
    await settled()
    expect(create).not.toHaveBeenCalled()
    expect(sendMail).toHaveBeenCalledTimes(1)
    expect(updateOne).toHaveBeenCalledWith({ _id: 'a1' }, { notified: true })
  })

  it('answers ok when the email fails, and says so where the owner looks', async () => {
    sendMail.mockRejectedValue(new Error('smtp'))
    await expect(post()).resolves.toEqual({ ok: true })
    await settled()
    expect(updateOne).not.toHaveBeenCalled()
    expect(sendTelegram.mock.calls[0]![1]).toContain('El correo no salió')
  })

  it('keeps nothing from a bot, a bad proof, a used proof, a bad field or a flood', async () => {
    await expect(post({ ...sent, website: 'x' })).resolves.toEqual({ ok: true })
    verifySolution.mockReturnValueOnce('expired')
    await expect(post()).rejects.toMatchObject({ statusCode: 403 })
    spendPow.mockResolvedValueOnce(false)
    await expect(post()).rejects.toMatchObject({ statusCode: 403 })
    await expect(post({ ...sent, contact: { $gt: '' } })).rejects.toMatchObject({ statusCode: 400 })
    expect(create).not.toHaveBeenCalled()
    for (let i = 0; i < 3; i++) await post(sent, 'same')
    await expect(post(sent, 'same')).rejects.toMatchObject({ statusCode: 429 })
  })
})

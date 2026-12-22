import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MARKETING_CONSENT_TEXT,
  MARKETING_CONSENT_VERSION,
  consentPath,
  consentProof,
  isMarketingSource,
  marketingLang,
} from '../../utils/marketingConsent'

const mocks = vi.hoisted(() => ({ findOne: vi.fn(), updateOne: vi.fn() }))
vi.mock('../../server/models/MarketingConsent', () => ({
  MarketingConsentModel: { findOne: mocks.findOne, updateOne: mocks.updateOne },
}))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn().mockResolvedValue(undefined) }))

const {
  confirmPendingMarketingConsent,
  grantMarketingConsent,
  requestMarketingConsent,
  validMarketingUnsubToken,
  withdrawMarketingConsent,
} = await import('../../server/utils/marketingConsent')

const APP = join(__dirname, '../..')

beforeEach(() => {
  vi.clearAllMocks()
  mocks.updateOne.mockResolvedValue({ modifiedCount: 1 })
  mocks.findOne.mockReturnValue({ lean: async () => null })
})

describe('the promotions permission: what is shown is what is stored', () => {
  it('has the agreed text in every language the box is offered in', () => {
    for (const lang of ['es', 'en', 'pt'] as const) {
      expect(MARKETING_CONSENT_TEXT[lang].length).toBeGreaterThan(60)
      // A label nobody reads to the end is not an informed permission.
      expect(MARKETING_CONSENT_TEXT[lang].length).toBeLessThanOrEqual(145)
    }
    expect(MARKETING_CONSENT_TEXT.es).toContain('dos por mes')
    expect(MARKETING_CONSENT_TEXT.es).toContain('no compartimos mi correo')
    for (const what of ['novedades', 'pedidos de apoyo', 'promociones', 'empresas que lo apoyan']) {
      expect(MARKETING_CONSENT_TEXT.es).toContain(what)
    }
  })

  it('stores the text of the current version, where and when', () => {
    expect(consentProof('pt', 'account', '/cuenta')).toEqual({
      textVersion: MARKETING_CONSENT_VERSION,
      text: MARKETING_CONSENT_TEXT.pt,
      lang: 'pt',
      source: 'account',
      path: '/cuenta',
    })
    expect(marketingLang('ar')).toBe('es')
    expect(isMarketingSource('newsletter-form')).toBe(true)
    expect(isMarketingSource('import')).toBe(false)
  })

  it('keeps only a path of the site as «where»', () => {
    expect(consentPath('/newsletter?x=1#y')).toBe('/newsletter')
    expect(consentPath('//evil.test/a')).toBeNull()
    expect(consentPath('https://evil.test')).toBeNull()
    expect(consentPath(42)).toBeNull()
  })

  it('offers the box unticked, with the stored text as its label', () => {
    const form = readFileSync(join(APP, 'components/NewsletterSignup.vue'), 'utf8')
    expect(form).toContain('const marketing = ref(false)')
    expect(form).toContain('MARKETING_CONSENT_TEXT[')
    // The way out is said by the form itself, under the button.
    expect(form).toContain("$t('newsletter.consent')")
    const es = JSON.parse(readFileSync(join(APP, 'i18n/locales/json/es.json'), 'utf8'))
    expect(es.newsletter.consent).toContain('cancelar cuando quieras')
    const panel = readFileSync(join(APP, 'components/account/MarketingPanel.vue'), 'utf8')
    expect(panel).toContain('const on = ref(false)')
    expect(panel).toContain('MARKETING_CONSENT_TEXT[')
  })
})

describe('the rules of the stored permission', () => {
  it('waits for the double opt-in when ticked on a form anyone can fill', async () => {
    await requestMarketingConsent({
      email: ' A@B.UY ',
      lang: 'es',
      source: 'newsletter-form',
      path: '/x',
    })
    const [filter, update] = mocks.updateOne.mock.calls[0]!
    expect(filter).toEqual({ email: 'a@b.uy' })
    expect(update.$set.status).toBe('pending')
    expect(update.$set.text).toBe(MARKETING_CONSENT_TEXT.es)
  })

  it('never downgrades a granted permission back to pending', async () => {
    mocks.findOne.mockReturnValue({ lean: async () => ({ status: 'granted' }) })
    await requestMarketingConsent({
      email: 'a@b.uy',
      lang: 'es',
      source: 'newsletter-form',
      path: null,
    })
    expect(mocks.updateOne).not.toHaveBeenCalled()
  })

  it('confirms only a pending permission (a withdrawal is not undone by an old link)', async () => {
    await confirmPendingMarketingConsent('a@b.uy')
    expect(mocks.updateOne.mock.calls[0]![0]).toEqual({ email: 'a@b.uy', status: 'pending' })
  })

  it('grants an account directly with its proof', async () => {
    await grantMarketingConsent({
      email: 'a@b.uy',
      uid: 'u1',
      lang: 'en',
      source: 'account',
      path: '/cuenta',
    })
    const [filter, update] = mocks.updateOne.mock.calls[0]!
    expect(filter).toEqual({ email: 'a@b.uy', status: { $ne: 'granted' } })
    expect(update.$set).toMatchObject({
      status: 'granted',
      source: 'account',
      uid: 'u1',
      text: MARKETING_CONSENT_TEXT.en,
    })
  })

  it('withdraws by address or by the one-click token, and says how', async () => {
    await withdrawMarketingConsent({ unsubToken: 'f'.repeat(48) }, 'email-link')
    const [filter, update] = mocks.updateOne.mock.calls[0]!
    expect(filter).toEqual({ unsubToken: 'f'.repeat(48), status: { $ne: 'withdrawn' } })
    expect(update.$set).toMatchObject({ status: 'withdrawn', withdrawnVia: 'email-link' })
    expect(validMarketingUnsubToken('f'.repeat(48))).toBe(true)
    expect(validMarketingUnsubToken('f'.repeat(47))).toBe(false)
  })
})

describe('Brevo only ever gets granted addresses', () => {
  it('uploads granted and removes the rest, and stays inert without its two values', () => {
    const task = readFileSync(join(APP, 'server/tasks/marketing/brevo-sync.ts'), 'utf8')
    expect(task).toContain("{ status: 'granted', brevoState: { $ne: 'in' } }")
    expect(task).toContain("{ status: { $ne: 'granted' }, brevoState: 'in' }")
    expect(task).toContain("if (!cfg) return { result: 'brevo-off' }")
    const client = readFileSync(join(APP, 'server/utils/brevo.ts'), 'utf8')
    // The blocklist flag is Brevo's record of an unsubscribe: never cleared from here.
    expect(client).not.toContain('emailBlacklisted: false')
  })
})

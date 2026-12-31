import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PanelHome, PanelWeek } from '../../utils/propertyPanel'
import { panelWeeklyEmail } from '../../utils/propertyPanelEmail'
import { installNitroGlobals } from './helpers/nitro'

const { readBody } = installNitroGlobals()
let session = { uid: 'u1', email: 'a@example.org' as string | null, plan: 'completo' }
const setWeekly = vi.fn()
vi.mock('../../server/utils/propertyPanelFollows', () => ({
  panelSession: () => Promise.resolve(session),
  setWeekly: (...args: unknown[]) => setWeekly(...args),
}))
const { default: weekly } = await import('../../server/api/me/panel/semanal.post')
const ask = (on: unknown) => {
  readBody.mockResolvedValue({ on })
  return (weekly as unknown as (event: object) => Promise<unknown>)({})
}

describe('the switch of the weekly email', () => {
  beforeEach(() => {
    setWeekly.mockClear()
    session = { uid: 'u1', email: 'a@example.org', plan: 'completo' }
  })

  it('goes to the verified address of the session, and nowhere else', async () => {
    await expect(ask(true)).resolves.toEqual({ ok: true, on: true })
    expect(setWeekly).toHaveBeenCalledWith('u1', 'a@example.org')
    session.email = null
    await expect(ask(true)).rejects.toMatchObject({ statusCode: 409 })
    await expect(ask('yes')).rejects.toMatchObject({ statusCode: 400 })
  })

  it('needs a plan to turn on, never to turn off', async () => {
    session = { uid: 'u1', email: null, plan: 'gratis' }
    await expect(ask(true)).rejects.toMatchObject({ statusCode: 403 })
    expect(setWeekly).not.toHaveBeenCalled()
    await ask(false)
    expect(setWeekly).toHaveBeenCalledWith('u1', null)
  })
})

const home = (over: Partial<PanelHome>): PanelHome => ({
  id: 'rent:infocasas:1',
  operation: 'rent',
  path: '/alquileres/x-1',
  url: '',
  title: 'Apartamento <b>con balcón</b>',
  department: 'Montevideo',
  neighborhood: 'Pocitos',
  propertyType: 'apartamento',
  bedrooms: 2,
  areaM2: 60,
  photo: null,
  price: { amount: 42_000, currency: 'UYU' },
  priceUsd: 1_000,
  estimate: { usd: 800, lowUsd: 700, highUsd: 900, n: 20, gapPct: 25 },
  time: null,
  days: 63,
  zoneDays: 40,
  late: true,
  lastPct: -5,
  changedOn: '2027-01-02',
  portals: ['infocasas'],
  agency: null,
  own: true,
  ...over,
})
const week = (over: Partial<PanelWeek> = {}): PanelWeek => ({
  summary: { homes: 12, estimated: 10, first: 2, above: 3, price: 5, below: 2, unlike: 0, late: 4 },
  changed: [home({})],
  changedTotal: 4,
  stuck: [home({})],
  stuckTotal: 1,
  zones: [
    {
      zone: {
        id: 'rent|montevideo|pocitos|apartamento',
        department: 'Montevideo',
        neighborhood: 'Pocitos',
        homes: 6,
      },
      entered: 9,
      lowered: 2,
    },
  ],
  ...over,
})
const links = {
  site: 'https://cambio-uruguay.com',
  unsubscribe: 'https://cambio-uruguay.com/api/property-panel/baja?token=abc',
}

describe('the email of a week', () => {
  it('says what is over the estimate, what changed and what moved in the zone', () => {
    const { subject, html, text } = panelWeeklyEmail(week(), links)
    expect(subject).toBe('Tu panel: 2 propiedades para revisar primero')
    for (const said of [
      'Bajó 5 %: pide $ 42.000',
      'Semanas publicada: 9',
      'Y 3 propiedades más en tu panel.',
      '/panel-inmobiliario/informe/rent%3Ainfocasas%3A1',
      links.unsubscribe,
    ])
      expect(text.replaceAll('\u00A0', ' ')).toContain(said)
    expect(html).not.toContain('<b>con balcón</b>')
  })

  it('leaves out the parts with nothing to say', () => {
    const { subject, text } = panelWeeklyEmail(
      week({
        summary: {
          homes: 1,
          estimated: 1,
          first: 0,
          above: 0,
          price: 1,
          below: 0,
          unlike: 0,
          late: 0,
        },
        changed: [],
        changedTotal: 0,
        stuck: [],
        stuckTotal: 0,
        zones: [],
      }),
      links
    )
    expect(subject).toBe('Tu panel: 1 propiedad esta semana')
    expect(text).not.toContain('Cambiaron de precio')
    expect(text).not.toContain('Tus zonas')
  })
})

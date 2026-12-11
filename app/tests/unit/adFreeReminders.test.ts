import { describe, expect, it } from 'vitest'
import {
  daysLeft,
  reminderKey,
  reminderKeysToClaim,
  reminderStageFor,
  unpaidWindow,
} from '../../utils/adFreeReminders'
import { adFreeExpiryEmail, adFreeUnpaidEmail } from '../../utils/transactionalEmails'

const now = new Date('2026-12-11T13:40:00Z')
const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000)

describe('ad-free notices before the period ends', () => {
  it('counts whole days left, rounded up', () => {
    expect(daysLeft(inDays(0.2), now)).toBe(1)
    expect(daysLeft(inDays(30), now)).toBe(30)
    expect(daysLeft(inDays(-1), now)).toBe(0)
  })

  it('sends the first notice inside 30 days and the last inside 3, never after the end', () => {
    expect(reminderStageFor(inDays(45), now)).toBeNull()
    expect(reminderStageFor(inDays(30), now)).toBe(30)
    expect(reminderStageFor(inDays(4), now)).toBe(30)
    expect(reminderStageFor(inDays(3), now)).toBe(3)
    expect(reminderStageFor(inDays(0.5), now)).toBe(3)
    expect(reminderStageFor(inDays(-0.1), now)).toBeNull()
  })

  it('keys each notice by the end date, so a renewal starts its own pair', () => {
    expect(reminderKey(new Date('2027-01-05T10:00:00Z'), 30)).toBe('2027-01-05:30')
    expect(reminderKey(new Date('2028-01-05T10:00:00Z'), 30)).not.toBe(
      reminderKey(new Date('2027-01-05T10:00:00Z'), 30)
    )
  })

  it('makes the last notice claim the first one too: never two emails in a row', () => {
    const until = new Date('2027-01-05T10:00:00Z')
    expect(reminderKeysToClaim(until, 3)).toEqual(['2027-01-05:3', '2027-01-05:30'])
    expect(reminderKeysToClaim(until, 30)).toEqual(['2027-01-05:30'])
  })

  it('writes the notice without pressure and says nothing renews by itself', () => {
    const { subject, text } = adFreeExpiryEmail({
      until: '5 de enero de 2027',
      daysLeft: 3,
      pageUrl: 'https://cambio-uruguay.com/cuenta/sin-publicidad',
    })
    expect(subject).toBe('Tu cuenta sin anuncios vence el 5 de enero de 2027')
    expect(text).toContain('No se renueva solo')
    expect(text).toContain('en 3 días')
    expect(text).not.toMatch(/última oportunidad|apurate|urgente/i)
    expect(
      adFreeExpiryEmail({ until: 'x', daysLeft: 1, pageUrl: 'https://x.test' }).text
    ).toContain('mañana')
  })
})

describe('the one «your payment did not finish» email', () => {
  it('only reaches orders between 20 and 68 hours old', () => {
    const { from, to } = unpaidWindow(now)
    expect((now.getTime() - to.getTime()) / 3_600_000).toBe(20)
    expect((now.getTime() - from.getTime()) / 3_600_000).toBe(68)
  })

  it('says it is the only one and that nothing was charged', () => {
    const { text } = adFreeUnpaidEmail({
      amount: '$ 590',
      provider: 'Mercado Pago',
      pageUrl: 'https://cambio-uruguay.com/cuenta/sin-publicidad',
    })
    expect(text).toContain('no te cobramos nada')
    expect(text).toContain('una sola vez')
  })
})

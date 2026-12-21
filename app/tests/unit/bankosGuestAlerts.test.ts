import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  bankosGuestConfirmEmail,
  bankosGuestWhat,
  guestRecipient,
  isGuestBankosUid,
  parseBankosGuestRequest,
} from '../../server/utils/bankosGuestAlerts'
import { createIpRateLimit } from '../../server/utils/ipRateLimit'

const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')

describe('parseBankosGuestRequest', () => {
  it('keeps known cards in catalog order and drops the rest', () => {
    const request = parseBankosGuestRequest({
      cards: ['santander_debit', 'nope', 'itau_credit', 'itau_credit', 3],
      alertDepartments: ['Montevideo', 'Narnia'],
    })
    expect(request).toEqual({
      cards: ['itau_credit', 'santander_debit'],
      alertDepartments: ['Montevideo'],
    })
  })

  it('refuses a request without a known card', () => {
    expect(parseBankosGuestRequest({ cards: [] })).toBeNull()
    expect(parseBankosGuestRequest({ cards: ['nope'] })).toBeNull()
    expect(parseBankosGuestRequest(null)).toBeNull()
  })
})

describe('what the guest is signing up for', () => {
  it('names the issuers once and where', () => {
    const what = bankosGuestWhat({
      cards: ['itau_debit', 'itau_credit', 'oca_credit'],
      alertDepartments: [],
    })
    expect(what).toContain('Itaú')
    expect(what.match(/Itaú/g)).toHaveLength(1)
    expect(what).toContain('en todo Uruguay')
    expect(
      bankosGuestWhat({ cards: ['itau_debit'], alertDepartments: ['Montevideo', 'Canelones'] })
    ).toContain('en Montevideo y Canelones')
  })

  it('the confirmation email carries the link and says what happens if ignored', () => {
    const url = 'https://cambio-uruguay.com/api/bankos-alerts/confirm?token=abc'
    const mail = bankosGuestConfirmEmail(url, { cards: ['itau_debit'], alertDepartments: [] })
    expect(mail.subject).toContain('Confirmá')
    expect(mail.html).toContain(url)
    expect(mail.text).toContain(url)
    expect(mail.text).toContain('ignorá este correo')
  })
})

describe('guest recipients', () => {
  it('only guest uids carry their own address', () => {
    expect(isGuestBankosUid('email:abc')).toBe(true)
    expect(isGuestBankosUid('Xy12FirebaseUid')).toBe(false)
    expect(guestRecipient({ uid: 'email:abc', guestEmail: ' a@b.uy ' })).toBe('a@b.uy')
    expect(guestRecipient({ uid: 'email:abc', guestEmail: '' })).toBeNull()
    // An account never mails a stored address: the task asks Firebase.
    expect(guestRecipient({ uid: 'Xy12FirebaseUid', guestEmail: 'a@b.uy' })).toBeNull()
  })

  it('the daily task mails guests at their confirmed address and accounts through Firebase', () => {
    const task = read('server/tasks/bankos/alerts.ts')
    expect(task).toContain(".select('+guestEmail')")
    expect(task).toContain('guestRecipient(sub)')
    expect(task).toContain('adminAuth().getUser(sub.uid)')
  })

  it('unsubscribing a guest removes the row and its address', () => {
    const unsubscribe = read('server/api/bankos-alerts/unsubscribe.ts')
    expect(unsubscribe).toMatch(/isGuestBankosUid\(found\.uid\)\)[\s\S]{0,80}deleteOne/)
  })

  it('the stored address and tokens are never selected by default', () => {
    const model = read('server/models/BankosUserCards.ts')
    for (const field of ['guestEmail', 'confirmToken'])
      expect(model).toMatch(new RegExp(`${field}:\\s*\\{[^}]*select:\\s*false`))
  })
})

describe('the subscribe endpoint keeps the guards of the rate alert', () => {
  const endpoint = read('server/api/bankos-alerts/subscribe.post.ts')
  it.each([
    ['honeypot', 'body?.website'],
    ['per-IP limit', 'createIpRateLimit'],
    ['proof of work', 'requireProofOfWork'],
    ['daily cap', 'confirmationsPerDay'],
    ['resend wait', 'resendAfterMs'],
  ])('%s', (_name, needle) => expect(endpoint).toContain(needle))

  it('the dialog offers the email form without an account', () => {
    const dialog = read('components/bankos/DiscountAlertsDialog.vue')
    expect(dialog).toContain("'/api/bankos-alerts/subscribe'")
    expect(dialog).toContain('createProofSession')
    expect(dialog).toContain('name="website"')
  })

  it('the alert is for the SAVED cards and the dialog names them', () => {
    // Entrando por la ficha de un banco o por un enlace ajeno se miran otras tarjetas sin
    // adoptarlas: el aviso se anotaba para ésas y el diálogo decía «tus tarjetas» (21/12/2026).
    const page = read('pages/descuentos-con-tarjeta-uruguay/index.vue')
    const tag = page.slice(page.indexOf('<BankosDiscountAlertsDialog'))
    const props = tag.slice(0, tag.indexOf('/>'))
    expect(props).toContain(':cards="cardsStore.cards"')
    expect(props).not.toContain('selectedCards')
    const dialog = read('components/bankos/DiscountAlertsDialog.vue')
    expect(dialog).toContain('Para {{ cardNames }}.')
  })
})

describe('createIpRateLimit', () => {
  it('allows max per window and resets after it', () => {
    const ok = createIpRateLimit({ max: 2, windowMs: 1000 })
    expect(ok('1.1.1.1', 0)).toBe(true)
    expect(ok('1.1.1.1', 10)).toBe(true)
    expect(ok('1.1.1.1', 20)).toBe(false)
    expect(ok('2.2.2.2', 20)).toBe(true)
    expect(ok('1.1.1.1', 1001)).toBe(true)
  })

  it('does not grow without bound', () => {
    const ok = createIpRateLimit({ max: 1, windowMs: 1000, maxKeys: 3 })
    for (let i = 0; i < 10; i++) expect(ok(`ip${i}`, 0)).toBe(true)
  })
})

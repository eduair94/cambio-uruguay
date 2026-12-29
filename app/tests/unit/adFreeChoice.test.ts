import { describe, expect, it } from 'vitest'
import { adFreeOrderInfo, parseCheckoutRequest } from '../../server/utils/adFreeCheckout'
import { initialOffer, monthlyReturnPath } from '../../utils/adFreeFunnel'
import { AD_FREE_PLAN_ORDER, AD_FREE_PLAN_MIN, AD_FREE_AMOUNTS } from '../../utils/adFree'

const configured = { mercadopago: true, paypal: true }
const providers = ['mercadopago', 'paypal'] as const

describe('Elección del aporte', () => {
  it('conserva plan, moneda y frecuencia al volver del inicio de sesión', () => {
    for (const plan of AD_FREE_PLAN_ORDER) {
      for (const provider of providers) {
        const path = '/pt/cuenta/sin-publicidad'
        const url = new URL(monthlyReturnPath(path, plan, provider), 'https://example.org')
        expect(url.pathname).toBe(path)
        expect(initialOffer(Object.fromEntries(url.searchParams), providers)).toEqual({
          plan,
          provider,
          period: 'month',
        })
      }
    }
  })
  it('no acepta precios, planes o medios deshabilitados desde la URL', () => {
    const query = { plan: ['empresa'], periodo: ['mes'], medio: 'paypal', amount: 1 }
    expect(initialOffer(query, ['mercadopago'])).toEqual({
      plan: 'lector',
      provider: 'mercadopago',
      period: 'once',
    })
    expect(initialOffer({}, ['paypal']).provider).toBe('paypal')
  })

  it('devuelve la elección del pago único sin asignarle un plan de suscripción', () => {
    for (const provider of providers) {
      const currency = AD_FREE_AMOUNTS[provider].currency
      for (const plan of AD_FREE_PLAN_ORDER) {
        const amount = AD_FREE_PLAN_MIN[plan][currency]
        for (const oneTimeChoice of [plan, 'otro', undefined]) {
          const parsed = parseCheckoutRequest({ provider, amount, oneTimeChoice }, configured)
          if (!parsed.ok) throw new Error(parsed.message)
          expect(parsed.value.plan).toBeNull()
          const order = {
            ...parsed.value,
            currency,
            providerRef: 'private',
            uid: 'private',
            claimHash: 'private',
          }
          expect(adFreeOrderInfo(order)).toEqual({
            amount,
            currency,
            provider,
            period: 'once',
            plan: oneTimeChoice ?? null,
            founder: false,
            months: 12,
          })
        }
      }
    }
  })
  it('ignora etiquetas falsas sin cambiar la validación ni los beneficios', () => {
    for (const oneTimeChoice of ['empresa', 'prueba', ['lector']]) {
      const parsed = parseCheckoutRequest(
        { provider: 'paypal', amount: AD_FREE_PLAN_MIN.lector.USD, oneTimeChoice },
        configured
      )
      expect(parsed).toMatchObject({ ok: true, value: { period: 'once', plan: null } })
      if (parsed.ok) expect(parsed.value.oneTimeChoice).toBeUndefined()
    }
    const body = {
      provider: 'mercadopago',
      period: 'month',
      amount: 29,
      founder: true,
      oneTimeChoice: 'empresa',
    }
    const parsed = parseCheckoutRequest(body, configured)
    if (!parsed.ok) throw new Error(parsed.message)
    expect(adFreeOrderInfo({ ...parsed.value, currency: 'UYU' })).toEqual({
      amount: 29,
      currency: 'UYU',
      provider: 'mercadopago',
      plan: 'lector',
      founder: true,
      period: 'month',
      months: 1,
    })
  })
})

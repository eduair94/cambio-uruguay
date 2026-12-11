import { describe, expect, it } from 'vitest'
import { checkoutRequestError, parseCheckoutRequest } from '../../server/utils/adFreeCheckout'

const both = { mercadopago: true, paypal: true }

describe('checkoutRequestError', () => {
  it('refuses an unknown provider', () => {
    expect(checkoutRequestError({ provider: 'stripe', amount: 400 }, both)).toMatchObject({
      status: 400,
    })
    expect(checkoutRequestError(null, both)).toMatchObject({ status: 400 })
  })

  it('answers 503 for a provider without credentials', () => {
    expect(
      checkoutRequestError(
        { provider: 'mercadopago', amount: 400 },
        { mercadopago: false, paypal: true }
      )
    ).toMatchObject({ status: 503 })
  })

  it('refuses an amount outside the provider limits', () => {
    expect(checkoutRequestError({ provider: 'mercadopago', amount: 198 }, both)).toMatchObject({
      status: 400,
    })
    expect(checkoutRequestError({ provider: 'paypal', amount: 501 }, both)).toMatchObject({
      status: 400,
    })
  })

  it('lets a valid request through', () => {
    expect(checkoutRequestError({ provider: 'mercadopago', amount: 400 }, both)).toBeNull()
    expect(checkoutRequestError({ provider: 'paypal', amount: '10' }, both)).toBeNull()
  })

  it('keeps «avisame si no se completa» only when the box was ticked', () => {
    const value = (body: Record<string, unknown>) => {
      const parsed = parseCheckoutRequest({ provider: 'mercadopago', amount: 590, ...body }, both)
      return parsed.ok ? parsed.value.remindIfUnpaid : null
    }
    expect(value({})).toBe(false)
    expect(value({ remindIfUnpaid: 'true' })).toBe(false)
    expect(value({ remindIfUnpaid: 1 })).toBe(false)
    expect(value({ remindIfUnpaid: true })).toBe(true)
  })
})

// The monthly donation (2026-12-11): fixed monthly prices, one month per charge chained like the
// one-off twelve, the grace days at the end, the plan a charge gives for its month, and the
// provider shapes read into the same donation (docs/app/SIN_PUBLICIDAD.md, «Aporte mensual»).
import { describe, expect, it } from 'vitest'
import {
  AD_FREE_MONTHLY_GRACE_DAYS,
  AD_FREE_MONTHLY_PRICE,
  addMonths,
  completoUntil,
  computeAdFreeUntil,
  empresaUntil,
  monthlyPlanForAmount,
} from '../../utils/adFree'
import { parseCheckoutRequest } from '../../server/utils/adFreeCheckout'
import {
  mapMpPayment,
  mapMpPreapproval,
  mapPpSubscription,
  mapPpSubscriptionTransaction,
  mpNotificationPaymentId,
  mpSubscriptionNotification,
  ppSubscriptionIdFromEvent,
} from '../../server/utils/adFreeMapping'

const DAY = 86_400_000
const at = (iso: string) => new Date(iso)

describe('monthly prices', () => {
  it('maps exactly the monthly prices to their plan, in each currency', () => {
    expect(monthlyPlanForAmount(49, 'UYU')).toBe('lector')
    expect(monthlyPlanForAmount(99, 'UYU')).toBe('completo')
    expect(monthlyPlanForAmount(299, 'UYU')).toBe('empresa')
    expect(monthlyPlanForAmount(2, 'USD')).toBe('lector')
    expect(monthlyPlanForAmount(4, 'USD')).toBe('completo')
    expect(monthlyPlanForAmount(9, 'USD')).toBe('empresa')
    expect(monthlyPlanForAmount(50, 'UYU')).toBeNull()
    expect(monthlyPlanForAmount(49, 'USD')).toBeNull()
  })

  it('keeps paying once the cheap option: twelve months cost more than the one-off price', () => {
    expect(AD_FREE_MONTHLY_PRICE.lector.UYU * 12).toBeGreaterThan(199)
    expect(AD_FREE_MONTHLY_PRICE.completo.USD * 12).toBeGreaterThan(15)
  })
})

describe('computeAdFreeUntil with monthly charges', () => {
  it('gives one month and the grace days for a single charge', () => {
    const until = computeAdFreeUntil([{ approvedAt: at('2026-12-11T12:00:00Z'), months: 1 }])
    expect(until?.toISOString()).toBe(
      new Date(
        at('2027-01-11T12:00:00Z').getTime() + AD_FREE_MONTHLY_GRACE_DAYS * DAY
      ).toISOString()
    )
  })

  it('chains monthly charges and adds the grace only once, at the end', () => {
    const until = computeAdFreeUntil([
      { approvedAt: at('2026-12-11T12:00:00Z'), months: 1 },
      { approvedAt: at('2027-01-11T12:00:00Z'), months: 1 },
      { approvedAt: at('2027-02-11T12:00:00Z'), months: 1 },
    ])
    expect(until?.toISOString()).toBe(
      new Date(
        at('2027-03-11T12:00:00Z').getTime() + AD_FREE_MONTHLY_GRACE_DAYS * DAY
      ).toISOString()
    )
  })

  it('adds a monthly charge after a one-off year still running', () => {
    const until = computeAdFreeUntil([
      { approvedAt: at('2026-06-01T00:00:00Z') },
      { approvedAt: at('2026-12-11T00:00:00Z'), months: 1 },
    ])
    expect(until?.toISOString()).toBe(
      new Date(
        at('2027-07-01T00:00:00Z').getTime() + AD_FREE_MONTHLY_GRACE_DAYS * DAY
      ).toISOString()
    )
  })

  it('keeps the old donations (no months field) at twelve months, without grace', () => {
    const until = computeAdFreeUntil([{ approvedAt: at('2026-12-11T00:00:00Z') }])
    expect(until?.toISOString()).toBe(addMonths(at('2026-12-11T00:00:00Z'), 12).toISOString())
  })
})

describe('the plan of a monthly charge', () => {
  const now = at('2026-12-20T00:00:00Z')

  it('gives its own plan for its month, without adding up to the yearly thresholds', () => {
    const completo = [
      {
        amount: 99,
        currency: 'UYU' as const,
        approvedAt: '2026-12-11T00:00:00Z',
        months: 1,
        plan: 'completo' as const,
      },
    ]
    expect(completoUntil(completo, now)?.toISOString()).toBe(
      new Date(
        at('2027-01-11T00:00:00Z').getTime() + AD_FREE_MONTHLY_GRACE_DAYS * DAY
      ).toISOString()
    )
    expect(empresaUntil(completo, now)).toBeNull()
  })

  it('never counts monthly Lector charges toward Completo, however many', () => {
    const lector = Array.from({ length: 12 }, (_, i) => ({
      amount: 49,
      currency: 'UYU' as const,
      approvedAt: addMonths(at('2026-01-11T00:00:00Z'), i),
      months: 1,
      plan: 'lector' as const,
    }))
    expect(completoUntil(lector, now)).toBeNull()
  })

  it('ends with its month when nothing else holds the plan', () => {
    const old = [
      {
        amount: 299,
        currency: 'USD' as const,
        approvedAt: '2026-10-01T00:00:00Z',
        months: 1,
        plan: 'empresa' as const,
      },
    ]
    expect(empresaUntil(old, now)).toBeNull()
  })
})

describe('checkout of a monthly donation', () => {
  const both = { mercadopago: true, paypal: true }

  it('accepts only a monthly price and says which plan it pays for', () => {
    const ok = parseCheckoutRequest({ provider: 'paypal', amount: 4, period: 'month' }, both)
    expect(ok).toMatchObject({ ok: true, value: { period: 'month', plan: 'completo', amount: 4 } })
    const free = parseCheckoutRequest(
      { provider: 'mercadopago', amount: 120, period: 'month' },
      both
    )
    expect(free).toMatchObject({ ok: false, status: 400 })
    const text = parseCheckoutRequest(
      { provider: 'mercadopago', amount: '49', period: 'month' },
      both
    )
    expect(text).toMatchObject({ ok: false, status: 400 })
  })

  it('keeps a one-off payment as it was', () => {
    const once = parseCheckoutRequest({ provider: 'mercadopago', amount: 590 }, both)
    expect(once).toMatchObject({ ok: true, value: { period: 'once', plan: null, amount: 590 } })
  })
})

describe('provider shapes of a subscription', () => {
  const charge = { orderId: 'a'.repeat(24), plan: 'completo' as const }

  it('reads a Mercado Pago charge into a one-month donation of its order', () => {
    const p = mapMpPayment(
      {
        id: 123,
        status: 'approved',
        transaction_amount: 99,
        currency_id: 'UYU',
        date_approved: '2026-12-11T10:00:00.000-03:00',
        external_reference: null,
      },
      charge
    )
    expect(p).toMatchObject({ id: 'mp:123', orderId: charge.orderId, months: 1, plan: 'completo' })
    // Without its order the same payment is nobody's: the one-off path ignores it.
    expect(
      mapMpPayment({ id: 123, status: 'approved', transaction_amount: 99, currency_id: 'UYU' })
    ).toBeNull()
  })

  it('reads the preapproval and the PayPal subscription statuses', () => {
    expect(
      mapMpPreapproval({
        id: 'pre1',
        status: 'authorized',
        auto_recurring: { transaction_amount: 99, currency_id: 'UYU' },
        next_payment_date: '2027-01-11T10:00:00.000-03:00',
      })
    ).toMatchObject({ id: 'mp:pre1', status: 'active', amount: 99, currency: 'UYU' })
    expect(mapMpPreapproval({ id: 'pre1', status: 'weird' })).toBeNull()
    expect(
      mapPpSubscription({ id: 'I-1', status: 'SUSPENDED' }, { amount: 4, currency: 'USD' })
    ).toMatchObject({ id: 'pp:I-1', status: 'paused', amount: 4 })
    expect(
      mapPpSubscription({ id: 'I-1', status: 'EXPIRED' }, { amount: 4, currency: 'USD' })?.status
    ).toBe('cancelled')
  })

  it('reads a PayPal subscription transaction, refunds included', () => {
    const tx = {
      id: 'SALE1',
      status: 'COMPLETED',
      amount_with_breakdown: { gross_amount: { currency_code: 'USD', value: '4.00' } },
      time: '2026-12-11T13:00:00Z',
    }
    expect(mapPpSubscriptionTransaction(tx, charge, 'Ana@Example.com')).toMatchObject({
      id: 'pp:SALE1',
      status: 'approved',
      amount: 4,
      months: 1,
      payerEmail: 'ana@example.com',
    })
    expect(mapPpSubscriptionTransaction({ ...tx, status: 'REFUNDED' }, charge)?.status).toBe(
      'refunded'
    )
  })

  it('tells subscription notifications apart from payments', () => {
    expect(
      mpSubscriptionNotification({}, { type: 'subscription_preapproval', data: { id: 'pre1' } })
    ).toEqual({
      kind: 'preapproval',
      id: 'pre1',
    })
    expect(
      mpSubscriptionNotification({ type: 'subscription_authorized_payment', 'data.id': '77' }, null)
    ).toEqual({ kind: 'authorized_payment', id: '77' })
    expect(mpSubscriptionNotification({}, { type: 'payment', data: { id: '1' } })).toBeNull()
    expect(
      mpNotificationPaymentId({}, { type: 'subscription_preapproval', data: { id: 'x' } })
    ).toBeNull()
  })

  it('does not ask Mercado Pago about an id that cannot be theirs', () => {
    for (const type of ['subscription_preapproval', 'subscription_authorized_payment'])
      for (const id of ['../users/me', '', null, { $ne: 1 }, 'a'.repeat(65)])
        expect(mpSubscriptionNotification({ type, 'data.id': id }, null)).toBeNull()
    expect(
      mpSubscriptionNotification(
        { type: 'subscription_authorized_payment', 'data.id': 'abc' },
        null
      )
    ).toBeNull()
    expect(
      mpSubscriptionNotification(
        { type: 'subscription_preapproval', 'data.id': '2c938084726fca480172750000000000' },
        null
      )
    ).toEqual({ kind: 'preapproval', id: '2c938084726fca480172750000000000' })
  })

  it('reads a crafted body as nothing instead of failing', () => {
    const crafted = { toString: 1 }
    for (const type of ['payment', 'subscription_preapproval', crafted]) {
      const body = { type, data: { id: crafted } }
      expect(mpNotificationPaymentId({}, body)).toBeNull()
      expect(mpSubscriptionNotification({}, body)).toBeNull()
    }
  })

  it('finds the subscription of a PayPal event', () => {
    expect(
      ppSubscriptionIdFromEvent({
        event_type: 'BILLING.SUBSCRIPTION.CANCELLED',
        resource: { id: 'I-9' },
      })
    ).toBe('I-9')
    expect(
      ppSubscriptionIdFromEvent({
        event_type: 'PAYMENT.SALE.COMPLETED',
        resource: { id: 'S', billing_agreement_id: 'I-9' },
      })
    ).toBe('I-9')
    expect(
      ppSubscriptionIdFromEvent({ event_type: 'PAYMENT.CAPTURE.COMPLETED', resource: { id: 'C' } })
    ).toBeNull()
  })
})

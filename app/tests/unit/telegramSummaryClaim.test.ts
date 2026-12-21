// 21/12/2026: `telegram:summary` corre en los dos workers de tareas a la misma hora y cada usuario
// con Telegram recibía el resumen dos veces. El envío se reclama por usuario y por día.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  claimSummary,
  releaseSummary,
  summaryDay,
  type SummaryClaimModel,
} from '~/server/utils/telegramSummaryClaim'

/** Un UserModel en memoria que entiende los dos filtros del reclamo. */
function fakeUsers(initial: Record<string, string | null>) {
  const days = { ...initial }
  const model: SummaryClaimModel = {
    updateOne(filter: any, update: any) {
      const uid = filter._id as string
      const current = days[uid] ?? null
      const cond = filter.telegramSummaryDay
      const matches =
        uid in days &&
        (typeof cond === 'object' && cond !== null ? current !== cond.$ne : current === cond)
      if (!matches) return Promise.resolve({ modifiedCount: 0 })
      days[uid] = update.$set.telegramSummaryDay
      return Promise.resolve({ modifiedCount: 1 })
    },
  }
  return { model, days }
}

describe('el resumen de Telegram, una vez por persona y por día', () => {
  it('de dos workers a la vez, sólo uno se queda con el envío', async () => {
    const { model } = fakeUsers({ a: null })
    const claims = await Promise.all([
      claimSummary(model, 'a', '2026-12-21'),
      claimSummary(model, 'a', '2026-12-21'),
    ])
    expect(claims.filter(Boolean)).toHaveLength(1)
  })

  it('al día siguiente se vuelve a mandar', async () => {
    const { model } = fakeUsers({ a: '2026-12-21' })
    expect(await claimSummary(model, 'a', '2026-12-21')).toBe(false)
    expect(await claimSummary(model, 'a', '2026-12-22')).toBe(true)
  })

  it('un envío fallido devuelve el día, y no pisa el de otro día', async () => {
    const { model, days } = fakeUsers({ a: '2026-12-20' })
    expect(await claimSummary(model, 'a', '2026-12-21')).toBe(true)
    await releaseSummary(model, 'a', '2026-12-21', '2026-12-20')
    expect(days.a).toBe('2026-12-20')
    expect(await claimSummary(model, 'a', '2026-12-21')).toBe(true)
    await releaseSummary(model, 'a', '2026-12-22', null)
    expect(days.a).toBe('2026-12-21')
  })

  it('el día es el de UTC, igual en los dos workers', () => {
    expect(summaryDay(new Date('2026-12-21T23:59:00Z'))).toBe('2026-12-21')
  })

  it('la tarea reclama antes de mandar', () => {
    const src = readFileSync(resolve(__dirname, '../../server/tasks/telegram/summary.ts'), 'utf8')
    const claim = src.indexOf('claimSummary(UserModel')
    const send = src.indexOf('sendTelegram(')
    expect(claim).toBeGreaterThan(-1)
    expect(claim).toBeLessThan(send)
  })
})

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AD_FREE_PLAN_MIN } from '../../utils/adFree'
import { savingsAskShown, seasonalNudgeTitle } from '../../utils/adFreeFunnel'
import {
  FRESH_ACCOUNT_MS,
  firstStepBlockedPath,
  firstStepKey,
  isFreshAccount,
} from '../../utils/firstStep'

const APP = join(__dirname, '../..')
const read = (path: string) => readFileSync(join(APP, path), 'utf8')
const NOW = Date.parse('2026-12-11T15:00:00Z')
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toUTCString()

describe('the first step of a new account', () => {
  it('counts only the first session of an account created a moment ago', () => {
    expect(isFreshAccount({ creationTime: iso(-60_000), lastSignInTime: iso(-59_000) }, NOW)).toBe(
      true
    )
    // An old account signing in again is not new.
    expect(
      isFreshAccount({ creationTime: iso(-30 * 86_400_000), lastSignInTime: iso(-1_000) }, NOW)
    ).toBe(false)
    // A new account that comes back later in the window is a second session.
    expect(
      isFreshAccount({ creationTime: iso(-10 * 60_000), lastSignInTime: iso(-1_000) }, NOW)
    ).toBe(false)
    expect(
      isFreshAccount(
        { creationTime: iso(-FRESH_ACCOUNT_MS - 1_000), lastSignInTime: iso(-FRESH_ACCOUNT_MS) },
        NOW
      )
    ).toBe(false)
    expect(isFreshAccount(undefined, NOW)).toBe(false)
    expect(isFreshAccount({ creationTime: 'nope', lastSignInTime: iso(0) }, NOW)).toBe(false)
  })

  it('stays out of the account pages and the payment, in any locale', () => {
    expect(firstStepBlockedPath('/cuenta')).toBe(true)
    expect(firstStepBlockedPath('/cuenta/sin-publicidad')).toBe(true)
    expect(firstStepBlockedPath('/en/cuenta')).toBe(true)
    expect(firstStepBlockedPath('/cuentas-bancarias-uruguay')).toBe(false)
    expect(firstStepBlockedPath('/')).toBe(false)
    expect(firstStepKey('abc')).toBe('cu_first_step:abc')
  })

  it('is loaded only when an account is created, and offered once per account', () => {
    const layout = read('layouts/default.vue')
    expect(layout).toContain('<LazyFirstStepDialog v-if="firstStepActivated" />')
    expect(layout).toMatch(/authStore\.freshAccount/)
    const store = read('stores/auth.ts')
    expect(store).toMatch(/!fb\.isAnonymous && isFreshAccount\(fb\.metadata, Date\.now\(\)\)/)
    const dialog = read('components/FirstStepDialog.vue')
    // Marked before deciding, so a reload or a skipped case never offers it again.
    expect(dialog.indexOf('mark(uid)')).toBeLessThan(dialog.indexOf("dialogReason === 'ad-free'"))
    expect(dialog).toContain('firstStepBlockedPath(route.path)')
    expect(dialog).toContain('<DialogHeader')
  })
})

describe('the ask at the moment of value', () => {
  const lector = AD_FREE_PLAN_MIN.lector.UYU

  it('asks only when the saving already pays the cheapest plan, in Spanish', () => {
    expect(savingsAskShown(lector, 'es', lector)).toBe(true)
    expect(savingsAskShown(lector * 5, 'es', lector)).toBe(true)
    expect(savingsAskShown(lector - 1, 'es', lector)).toBe(false)
    expect(savingsAskShown(lector * 5, 'en', lector)).toBe(false)
    expect(savingsAskShown(Number.NaN, 'es', lector)).toBe(false)
  })

  it('sits under the converter saving, through the offer link that hides for donors', () => {
    const page = read('pages/index.vue')
    expect(page).toMatch(
      /<div v-if="showSavingsAsk"[^>]*>\s*<AdFreeLink placement="converter-savings">/
    )
    expect(page).toMatch(/showSavings\.value &&\s*savingsAskShown\(/)
    const link = read('components/AdFreeLink.vue')
    // The lead lives inside the link's own v-if: nothing is left behind when it hides.
    expect(link).toMatch(/<span\s+v-if="shown"[\s\S]*?<slot name="lead" \/>/)
  })
})

describe('the turn of the year', () => {
  it('asks about next year in December and this year in early January, on Uruguay time', () => {
    expect(seasonalNudgeTitle(Date.parse('2026-12-11T15:00:00Z'))).toBe(
      '¿Empezás 2027 sin anuncios?'
    )
    // 01:00 UTC on 1 December is still 30 November in Montevideo.
    expect(seasonalNudgeTitle(Date.parse('2026-12-01T01:00:00Z'))).toBeNull()
    expect(seasonalNudgeTitle(Date.parse('2027-01-10T12:00:00Z'))).toBe(
      '¿Arrancás 2027 sin anuncios?'
    )
    expect(seasonalNudgeTitle(Date.parse('2027-01-20T12:00:00Z'))).toBeNull()
    expect(seasonalNudgeTitle(Date.parse('2027-06-01T12:00:00Z'))).toBeNull()
  })

  it('never counts down or claims what other readers do', () => {
    for (const ms of [Date.parse('2026-12-24T12:00:00Z'), Date.parse('2027-01-02T12:00:00Z')]) {
      const title = seasonalNudgeTitle(ms) ?? ''
      expect(title).not.toMatch(/quedan|últim|hasta el|solo hoy|muchos|todos/i)
    }
  })
})

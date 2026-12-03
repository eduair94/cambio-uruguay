import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { computeSavings } from '../../utils/rateStats'

// Clarity, 15-29/11/2026: readers typed an amount, pressed "Encontrar mejor cotización", typed
// again and pressed again (one of them 15 times in three minutes); the swap button changed the two
// fields and left the old result on screen. The converter is live since 2026-11-29. These pin the
// three decisions that a later edit could undo without any other test noticing.
const page = readFileSync(resolve(__dirname, '../../pages/index.vue'), 'utf8')
const savingsCard = readFileSync(
  resolve(__dirname, '../../components/SavingsHighlight.vue'),
  'utf8'
)

describe('the home converter is live', () => {
  it('recomputes when the amount, either currency or the house changes', () => {
    expect(page).toMatch(
      /watch\(\s*\[amountInput, selectedCurrencyInput, selectedTargetCurrencyInput, selectedExchangeHouseInput\]/
    )
    expect(page).toMatch(/liveTimer = setTimeout\(updateExchange, \d+\)/)
  })

  // Until 2026-12-03 a button under the form scrolled to the ranking, two screens below on a phone.
  // The ranking now starts right under the form, so there is nothing to press.
  it('has no button to press: the ranking stands next to the form', () => {
    expect(page).not.toMatch(/convert-btn|goToRanking/)
    expect(page).toContain('id="donde-conviene"')
    const form = page.indexOf('data-testid="conversion-result"')
    const ranking = page.indexOf('id="donde-conviene"')
    expect(ranking).toBeGreaterThan(form)
    // Provenance, the dollar's day and the tour come after it, not before.
    for (const later of ['<TrustBar', '<DollarMomentum />', '<SiteTour'])
      expect(page.indexOf(later), later).toBeGreaterThan(ranking)
  })

  it('writes the result once', () => {
    expect(
      page.match(/formatConverterAmount\(resultAmount, selectedTargetCurrency\)/g)
    ).toHaveLength(1)
  })

  it('keeps both rankings in the HTML and shows the one of the operation', () => {
    expect(page).toMatch(
      /<HomeRateRanking\s+v-for="ranking in rankings"\s+v-show="ranking\.selling === intentIsSellingSubject"/
    )
  })

  it('"Mejores Casas de Cambio" marks a frozen board like the ranking does', () => {
    expect(page).toContain('frozenFor(exchange.origin, exchange.code, exchange.boardType)')
    // `type` on those rows is the side of the price; the frozen report keys on the board variant.
    expect(page).toContain("boardType: item.type || ''")
  })
})

describe('"¿Cuánto ahorrás comparando?" counts dollars as dollars', () => {
  it('converts the dollar amount to pesos before computeSavings', () => {
    expect(savingsCard).toContain('computeSavings(amount.value * best, best, avg)')
  })

  it('US$ 1.000 at 41,06 against an average of 41,75 saves ~690 pesos, not ~17', () => {
    const best = 41.06
    const avg = 41.75
    expect(computeSavings(1000 * best, best, avg).savings).toBeCloseTo(1000 * (avg - best), 0)
    // The old call: the dollar amount read as pesos.
    expect(computeSavings(1000, best, avg).savings).toBeLessThan(20)
  })
})

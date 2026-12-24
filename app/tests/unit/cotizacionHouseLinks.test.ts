import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const page = readFileSync(
  fileURLToPath(new URL('../../pages/cotizacion/[moneda].vue', import.meta.url)),
  'utf8'
)

/** The opening tag that carries this `data-testid`. */
const tagOf = (testId: string) =>
  page.match(new RegExp(`<[\\w-]+(?=[^>]*data-testid="${testId}")[^>]*>`))?.[0] ?? ''

// Clarity, 24/12/2026: a visitor tapped the name of the best house three times and nothing opened.
describe('/cotizacion/<moneda>: every house name opens its page', () => {
  it.each([
    ['cotizacion-best-sell', 'bestSell'],
    ['cotizacion-best-buy', 'bestBuy'],
    ['cotizacion-house-name', 'item'],
  ])('%s links to the house', (testId, row) => {
    expect(tagOf(testId)).toContain('localePath(`/casa/${' + row + '.origin}`)')
  })
})

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { rentalMessages } from '../../utils/rentalMessages'

// «Sin muebles» matches only the adverts that SAY so (rentalTermFurniture.test.ts keeps it that
// way). On 2026-12-21 a visitor applied it from the filters panel, went from 2,673 one-bedroom
// flats to 11 and left four seconds later (Clarity 1y2bher): the explanation lived only inside the
// panel. The results summary now says it next to the count and offers the way back in one tap.
const page = readFileSync(resolve(__dirname, '../../components/rentals/Directory.vue'), 'utf8')

describe('furniture filter explains itself on the results', () => {
  it('shows the hint next to the count while either furniture filter is on', () => {
    const summary = page.slice(page.indexOf('class="rentals-summary"'), page.indexOf('<VSelect'))
    expect(summary).toContain('v-if="(query.furnished || query.unfurnished) && !pending"')
    expect(summary).toContain("t('furnitureHint')")
  })

  it('removes both furniture params (the chip keys) in one tap', () => {
    const summary = page.slice(page.indexOf('class="rentals-summary"'), page.indexOf('<VSelect'))
    expect(summary).toContain("@click=\"removeFilter(['furnished', 'sinMuebles'])\"")
    expect(page).toContain("['sinMuebles', q.unfurnished ?? false, 'unfurnished']")
    expect(page).toContain("['furnished', q.furnished, 'furnished']")
  })

  it('has the button label in every locale', () => {
    for (const locale of ['es', 'en', 'pt'] as const) {
      expect(rentalMessages[locale].furnitureWiden).toMatch(/\S/)
    }
  })
})

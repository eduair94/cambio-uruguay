// A VPagination row wider than its column pushed its arrows off a 320px phone and the page scrolled
// sideways (/descuentos-con-tarjeta-uruguay/rubro/farmacias, 354px of 320, 21/12/2026). The floor
// lives in assets/css/legacy-vuetify.css; the bankos brand table also shows one number on a phone.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(__dirname, '..', '..', path), 'utf8')

describe('pagination never scrolls the page sideways', () => {
  it('a pagination row that does not fit wraps', () => {
    const css = read('assets/css/legacy-vuetify.css')
    expect(css).toMatch(/:where\(\.v-pagination__list\)\s*\{[^}]*flex-wrap:\s*wrap/)
  })

  it('the brand table shows one page number on a phone', () => {
    expect(read('components/bankos/BrandDiscountTable.vue')).toContain(
      ':total-visible="xs ? 1 : 5"'
    )
  })
})

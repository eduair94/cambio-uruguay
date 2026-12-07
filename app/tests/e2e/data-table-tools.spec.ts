import { expect, test, type Locator } from '@playwright/test'

// La tabla de registros del sitio (components/DataTableTools.vue) en una página cuyos datos viajan
// en el bundle: en el CI dibuja igual que en producción.
const PAGE = '/prestamo-sin-recibo-de-sueldo-uruguay'

interface Cell {
  left: number
  valueHeight: number
  gap: number
  chip: boolean
}

/** Cada dato de cada ficha: su sangría, el alto de la caja del valor y el aire bajo su rótulo. */
function readFacts(table: Locator): Promise<Cell[]> {
  return table.evaluate(root =>
    Array.from(root.querySelectorAll<HTMLElement>('.cu-record'))
      .filter(record => record.offsetHeight > 0)
      .flatMap(record => {
        const box = record.getBoundingClientRect()
        return Array.from(record.querySelectorAll<HTMLElement>('.cu-cell-fact')).map(cell => {
          const value = cell.querySelector('.v-data-table__td-value')!.getBoundingClientRect()
          const title = cell.querySelector('.v-data-table__td-title')!.getBoundingClientRect()
          const chip = cell.querySelector('.v-chip')
          const top = chip ? chip.getBoundingClientRect().top : value.top
          return {
            left: Math.round(value.left - box.left),
            valueHeight: Math.round(value.height),
            gap: Math.round(top - title.bottom),
            chip: !!chip,
          }
        })
      })
  )
}

test.describe('tabla de registros', () => {
  test('en el teléfono, una etiqueta no despareja las fichas', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 900 })
    await page.goto(PAGE)
    const table = page.locator('.cu-data-tools').first()
    await table.scrollIntoViewIfNeeded()
    await expect(table.locator('.cu-record .v-chip').first()).toBeVisible()

    const facts = await readFacts(table)
    const chips = facts.filter(fact => fact.chip)
    const texts = facts.filter(fact => !fact.chip)
    expect(chips.length).toBeGreaterThan(5)
    expect(texts.length).toBeGreaterThan(5)
    // Dos sangrías y nada más: la del borde y la de la mitad.
    expect(new Set(facts.map(fact => fact.left)).size).toBe(2)
    // El valor de un renglón mide 24 px, y arranca a 4 px de su rótulo, sea texto o etiqueta.
    expect(new Set(chips.map(fact => fact.valueHeight))).toEqual(new Set([24]))
    for (const text of texts) expect((text.valueHeight - 24) % 20).toBe(0)
    expect(new Set(facts.map(fact => fact.gap))).toEqual(new Set([4]))
  })

  test('los datos de un mismo renglón arrancan juntos aunque un rótulo ocupe dos', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 900 })
    await page.goto('/clonacion-de-tarjetas-uruguay')
    const record = page.locator('.cu-data-tools .cu-record').first()
    await record.scrollIntoViewIfNeeded()
    const pairs = await record.evaluate(row => {
      const facts = Array.from(row.querySelectorAll('.cu-cell-fact')).map(cell => ({
        top: Math.round(cell.getBoundingClientRect().top),
        value: Math.round(
          cell.querySelector('.v-data-table__td-value')!.getBoundingClientRect().top
        ),
      }))
      return facts.map(fact =>
        facts.filter(other => other.top === fact.top).map(other => other.value)
      )
    })
    expect(pairs.length).toBeGreaterThan(3)
    // Van de a dos (la última puede quedar sola) y cada par comparte el renglón del valor.
    expect(pairs.slice(0, -1).every(values => values.length === 2)).toBe(true)
    for (const values of pairs) expect(new Set(values).size).toBe(1)
  })

  test('en escritorio, todas las filas de un renglón miden lo mismo', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(PAGE)
    const table = page.locator('.cu-data-tools').first()
    await expect(table.locator('thead th')).toHaveCount(5)
    // El ancho de la columna de contenido al lado del riel de anuncios, que en el CI no está.
    await table.evaluate((element: HTMLElement) => (element.style.width = '885px'))
    const heights = await table
      .locator('tbody tr')
      .evaluateAll(rows =>
        rows.slice(0, -1).map(row => Math.round(row.getBoundingClientRect().height))
      )
    expect(heights.length).toBeGreaterThan(5)
    expect(new Set(heights).size).toBe(1)
    // Las reglas de la ficha del teléfono no alcanzan a la tabla ancha: una celda que deja de ser celda
    // corta la línea entre filas en su columna.
    const displays = await table
      .locator('tbody td')
      .evaluateAll(cells => [...new Set(cells.map(cell => getComputedStyle(cell).display))])
    expect(displays).toEqual(['table-cell'])
  })

  test('filtrar, ordenar y ver todas en el teléfono', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 900 })
    await page.goto(PAGE)
    const table = page.locator('.cu-data-tools').first()
    const records = table.locator('.cu-record:visible')
    await table.scrollIntoViewIfNeeded()
    await expect(records).toHaveCount(10)

    // La página hidrata después de pintar: el primer toque puede llegar antes.
    const sheet = page.locator('.cu-data-tools__sheet')
    await expect(async () => {
      await table.getByTestId('table-tools-filters').click({ timeout: 2000 })
      await expect(sheet).toBeVisible({ timeout: 1500 })
    }).toPass()
    await sheet.getByText('Presta con clearing', { exact: true }).click()
    await sheet.getByRole('button', { name: /^Ver \d+ instituciones$/ }).click()
    await expect(sheet).toBeHidden()
    await expect(table.getByRole('status')).toContainText(/^\s*\d+ de \d+ instituciones/)
    const filtered = await records.count()
    expect(filtered).toBeGreaterThan(0)
    expect(filtered).toBeLessThan(10)

    await table.getByTestId('table-tools-clear').click()
    await expect(records).toHaveCount(10)
    await table.getByTestId('table-tools-all').click()
    expect(await records.count()).toBeGreaterThan(12)

    await table.getByTestId('table-tools-sort').click()
    await sheet.getByLabel('Institución: A a Z').check()
    await sheet.getByRole('button', { name: 'Listo' }).click()
    const names = await table.locator('.cu-record .cu-cell-title a').allInnerTexts()
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })))
  })
})

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Con la página abierta de un día para el otro, «Hoy» seguía en el día en que se abrió
// (21/12/2026): el filtro y las cuentas «aplican hoy» eran las de ayer.
describe('el «Hoy» del mapa de descuentos sigue al reloj', () => {
  const page = readFileSync(
    fileURLToPath(new URL('../../pages/descuentos-con-tarjeta-uruguay/index.vue', import.meta.url)),
    'utf8'
  )

  it('rereads the Montevideo weekday when the tab comes back and every minute', () => {
    expect(page).toMatch(/function refreshToday\(\) \{\s*const now = isoWeekdayToday\(\)/)
    expect(page).toMatch(/addEventListener\('visibilitychange', refreshToday\)/)
    expect(page).toMatch(/setInterval\(refreshToday, 60_000\)/)
  })

  it('stops listening when the page goes away', () => {
    expect(page).toMatch(/removeEventListener\('visibilitychange', refreshToday\)/)
    expect(page).toMatch(/clearInterval\(todayTimer\)/)
  })
})

// La ficha «también con débito» de la página de cada banco (21/12/2026): con 0 (ANDA) enlazaba a un
// mapa filtrado y vacío, y en los emisores sin tarjeta de crédito (Mercado Pago 21 de 21, Prex,
// Club El País 195 de 195) el «también» sugería una de crédito que no existe.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const page = readFileSync(
  resolve(__dirname, '../../pages/descuentos-con-tarjeta-uruguay/[banco].vue'),
  'utf8'
)

describe('ficha de débito de la página de un banco', () => {
  it('no enlaza al mapa filtrado cuando no hay ninguna marca con débito', () => {
    expect(page).toContain(':to="debitCount ? `${mapLink}&tipo=debito` : undefined"')
    expect(page).not.toContain(':to="`${mapLink}&tipo=debito`"')
  })

  it('dice «también» sólo si hay marcas que no aplican con débito', () => {
    const label = page.slice(
      page.indexOf('const debitLabel'),
      page.indexOf('const debitLabel') + 300
    )
    expect(label).toContain("'con débito'")
    expect(label).toContain("'todas con débito'")
    expect(label).toContain("'también con débito'")
    expect(page).toContain('{{ debitLabel }}')
  })
})

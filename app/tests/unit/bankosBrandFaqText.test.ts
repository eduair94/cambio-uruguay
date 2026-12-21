// El FAQ de la ficha de una marca decía «al menos BROU y Mercado Pago publica un beneficio con
// débito» (verbo en singular) y «BROU, Mercado Pago, ANDA» sin «y» (Guapa!, 21/12/2026), y el
// texto va también al JSON-LD. La lista se arma con `joinNames` y el verbo concuerda.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { joinNames } from '../../utils/bankosHub'

const brandPage = readFileSync(
  resolve(__dirname, '../../pages/descuentos-con-tarjeta-uruguay/marca/[marca].vue'),
  'utf8'
)

describe('texto de la ficha de una marca', () => {
  it('une los emisores como una lista en castellano', () => {
    expect(joinNames(['BROU', 'Mercado Pago', 'ANDA'])).toBe('BROU, Mercado Pago y ANDA')
    expect(joinNames(['BROU', 'Itaú'])).toBe('BROU e Itaú')
  })

  it('no arma la lista a mano ni deja el verbo en singular para varios', () => {
    expect(brandPage).not.toMatch(/\.join\(\s*' y '\s*\)/)
    expect(brandPage).not.toContain("map(o => o.bankName).join(', ')")
    expect(brandPage).toContain("'publican beneficios'")
  })
})

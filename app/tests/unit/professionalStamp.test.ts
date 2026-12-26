import { describe, expect, it } from 'vitest'
import { DGI_TIMBRE_UYU, DGI_TIMBRE_2027_UYU } from '../../utils/dgiCertificate'
import {
  PROFESSIONAL_STAMP_FAQS,
  PROFESSIONAL_STAMP_PAGE,
  STAMP_VALUES,
  stampAmount,
} from '../../utils/professionalStamp'
import { STAMP_SHOPS } from '../../utils/professionalStampShops'

describe('/timbre-profesional-uruguay', () => {
  it('publica los pares 2026–2027 del comparativo de la Caja', () => {
    const pairs = new Set(STAMP_VALUES.map(row => `${row.amounts[2026]}>${row.amounts[2027]}`))
    expect(pairs).toEqual(
      new Set([
        '270>290',
        '170>180',
        '44>47',
        '650>690',
        '1690>1790',
        '3690>3920',
        '4320>4590',
        '6540>6940',
      ])
    )
    expect(new Set(STAMP_VALUES.map(row => row.id)).size).toBe(STAMP_VALUES.length)
    expect(() => stampAmount('no-existe', 2027)).toThrow()
  })

  it('la descripción dice los mismos importes que la tabla', () => {
    for (const id of ['declaration', 'medical', 'prescription'])
      expect(PROFESSIONAL_STAMP_PAGE.description).toContain(`$ ${stampAmount(id, 2027)}`)
    expect(PROFESSIONAL_STAMP_FAQS[0]!.answer).toContain('$\u00A0290')
  })

  it('el certificado de la DGI lee el importe de acá', () => {
    expect([DGI_TIMBRE_UYU, DGI_TIMBRE_2027_UYU]).toEqual([270, 290])
  })

  it('lista los puntos de venta de los 19 departamentos, sin datos personales ni huecos', () => {
    expect(STAMP_SHOPS).toHaveLength(217)
    expect(new Set(STAMP_SHOPS.map(shop => shop.department)).size).toBe(19)
    for (const shop of STAMP_SHOPS) {
      expect(shop.address && shop.place && shop.name).toBeTruthy()
      expect(shop.name).not.toMatch(/^Ag\./)
    }
    expect(STAMP_SHOPS.some(shop => shop.address === 'Andes 1521')).toBe(true)
  })
})

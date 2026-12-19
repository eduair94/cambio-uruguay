import { describe, expect, it } from 'vitest'
import { sucursalesItauCajaGuide as guide } from '../../utils/guideSucursalesItauCaja'
import { guides } from '../../utils/guides'
import {
  ITAU_BRANCHES,
  ITAU_SOURCE,
  ITAU_VERIFIED_AT,
  itauCashDeskNote,
  itauCashDeskSummary,
} from '../../utils/itauSucursales'

describe('sucursales de Itaú con caja', () => {
  it('las 21 del listado oficial, 11 con caja, sin nombres repetidos', () => {
    expect(ITAU_SOURCE.url).toBe('https://www.itau.com.uy/inst/sucursales.html')
    expect(ITAU_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(ITAU_BRANCHES).toHaveLength(21)
    expect(new Set(ITAU_BRANCHES.map(b => b.name)).size).toBe(21)
    expect(ITAU_BRANCHES.filter(b => b.cashDesk).map(b => b.name)).toEqual([
      'Carrasco',
      'Ciudad Vieja',
      'Puerto del Buceo',
      'Punta Carretas',
      'Tres Cruces',
      'Gorlero',
      'Mercedes',
      'Paysandú',
      'Roosevelt',
      'Salto',
      'Tacuarembó',
    ])
  })

  it('una sucursal con caja publica su horario de atención', () => {
    for (const b of ITAU_BRANCHES.filter(x => x.cashDesk)) expect(b.attentionHours).toBeTruthy()
  })

  it('el título y la descripción salen de los datos y la guía está en el catálogo', () => {
    expect(guide.title).toBe('Itaú: 11 de sus 21 sucursales tienen caja')
    expect(guide.description).toContain('5 en Montevideo y 6 en el interior')
    expect(guide.sources?.[0]?.url).toBe(ITAU_SOURCE.url)
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
  })

  it('no afirma una cifra que no esté en la tabla', () => {
    const text = JSON.stringify(guide)
    expect(text).not.toMatch(/sábados? de \d/)
    for (const b of ITAU_BRANCHES) expect(text).toContain(b.name)
  })

  it('el aviso de /sucursales/itau cuenta las cajas del país y de cada departamento', () => {
    expect(itauCashDeskNote().body).toContain('Sólo 11 de las 21 sucursales')
    expect(itauCashDeskNote().body).toContain('Gorlero (Maldonado)')
    expect(itauCashDeskNote().body).not.toContain('Salto (Salto)')
    expect(itauCashDeskSummary('MONTEVIDEO').withCash).toHaveLength(5)
    expect(itauCashDeskSummary('paysandu').withCash.map(b => b.name)).toEqual(['Paysandú'])
    expect(itauCashDeskNote('montevideo', 'Montevideo').body).toContain(
      'Sólo 5 de las 14 sucursales que lista Itaú en Montevideo tienen caja'
    )
    expect(itauCashDeskNote('maldonado', 'Maldonado').body).toMatch(
      /^Las 2 sucursales .* tienen caja/
    )
    expect(itauCashDeskNote('salto', 'Salto').body).toContain(
      'La sucursal que lista Itaú en Salto tiene caja'
    )
    expect(itauCashDeskNote('colonia', 'Colonia').body).toContain(
      '(General Flores 558) no tiene caja'
    )
    expect(itauCashDeskNote('canelones', 'Canelones').body).toContain(
      'El listado de Itaú no muestra sucursales en Canelones'
    )
  })
})

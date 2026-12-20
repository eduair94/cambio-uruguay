import { describe, expect, it } from 'vitest'
import {
  percentagesIn,
  sourceConflictLabel,
  sourceConflicts,
} from '../../utils/bankosSourceConflict'

const offer = (kind: 'credit' | 'debit', percentage: number, days: number[] | null = null) => ({
  kind,
  percentage,
  days,
})

describe('percentagesIn', () => {
  it('lee todos los porcentajes de la frase, de mayor a menor y sin repetir', () => {
    expect(
      percentagesIn(
        '20% Off con tarjetas de crédito BBVA Internacional y 30% Off con BBVA Crédito Platinum'
      )
    ).toEqual([30, 20])
    expect(percentagesIn('Hasta 12,5 % con débito')).toEqual([12.5])
    expect(percentagesIn('2x1 en entradas')).toEqual([])
  })
})

describe('sourceConflicts', () => {
  it('marca cuando ningún porcentaje coincide (Barraca Viena, BBVA, 20/12/2026)', () => {
    const conflicts = sourceConflicts({
      bankos: {
        credit:
          '20% Off con Tarjetas de Crédito BBVA Internacional, Oro, Pymes y Corporativas y 30% Off con Tarjetas de Crédito Platinum',
        debit: null,
        days: null,
      },
      offers: [offer('credit', 15), offer('credit', 15)],
    })
    expect(conflicts).toHaveLength(1)
    expect(sourceConflictLabel(conflicts[0]!)).toBe(
      'Bankos dice 30 % o 20 % y Tengui 15 % con crédito'
    )
  })

  it('no marca un producto que Bankos no nombra: es la misma promoción con más detalle', () => {
    expect(
      sourceConflicts({
        bankos: { credit: '15% con tarjetas de crédito Itaú', debit: null, days: null },
        offers: [offer('credit', 25), offer('debit', 25), offer('credit', 15)],
      })
    ).toEqual([])
  })

  it('marca días distintos aunque el porcentaje no cuadre tampoco (farmacias BROU)', () => {
    const [conflict] = sourceConflicts({
      bankos: {
        credit: 'Los miércoles, sábados y domingos 10% de descuento con crédito BROU',
        debit: null,
        days: [3, 6, 7],
      },
      offers: [offer('credit', 15, [2, 4])],
    })
    expect(conflict?.bankosDays).toEqual([3, 6, 7])
    expect(conflict?.kinguiDays).toEqual([2, 4])
    expect(sourceConflictLabel(conflict!)).toContain(
      'miércoles, sábados y domingos contra martes y jueves'
    )
  })

  it('marca sólo los días cuando el porcentaje coincide', () => {
    const [conflict] = sourceConflicts({
      bankos: { credit: '10% con crédito', debit: null, days: [3] },
      offers: [offer('credit', 10, [4])],
    })
    expect(conflict?.bankosPcts).toEqual([])
    expect(sourceConflictLabel(conflict!)).toBe('Bankos dice miércoles y Tengui jueves con crédito')
  })

  it('un día sin dato de un lado no contradice nada', () => {
    expect(
      sourceConflicts({
        bankos: { credit: '10% con crédito', debit: null, days: [3] },
        offers: [offer('credit', 10, null)],
      })
    ).toEqual([])
  })

  it('compara crédito con crédito y débito con débito', () => {
    expect(
      sourceConflicts({
        bankos: { credit: '15% con crédito', debit: null, days: null },
        offers: [offer('debit', 30)],
      })
    ).toEqual([])
  })

  it('las ofertas vencidas no cuentan', () => {
    expect(
      sourceConflicts(
        {
          bankos: { credit: '15% con crédito', debit: null, days: null },
          offers: [{ ...offer('credit', 30), endsAt: '2026-11-30' }],
        },
        '2026-12-20'
      )
    ).toEqual([])
  })

  it('sin frase de Bankos no hay con qué comparar', () => {
    expect(sourceConflicts({ bankos: null, offers: [offer('credit', 30)] })).toEqual([])
  })
})

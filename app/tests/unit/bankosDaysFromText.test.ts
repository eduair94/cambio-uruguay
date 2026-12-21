// Bankos deja `availableDays` vacío en ~600 de 8.595 filas cuyo texto nombra sus días («los
// viernes», «de viernes a domingo»; medido el 21/12/2026). Vacío vale «todos los días», así que
// un lunes el filtro «Hoy» y «aplican hoy» los contaban y «¿Tengo descuento acá?» decía «Sí».
// Los textos de acá son los del catálogo de ese día.
import { describe, expect, it } from 'vitest'
import { daysForMatchedKinds, weekdaysNamedIn } from '../../utils/bankos'
import { flattenForCards } from '../../server/utils/bankos'
import { issuerRows } from '../../utils/bankosBrandDetail'

describe('weekdaysNamedIn', () => {
  it('lee los días que el texto nombra', () => {
    expect(weekdaysNamedIn('Los viernes 20% con tarjetas de crédito OCA + 5% con la App')).toEqual([
      5,
    ])
    expect(weekdaysNamedIn('De lunes a jueves 20% con tarjetas de crédito OCA')).toEqual([
      1, 2, 3, 4,
    ])
    expect(
      weekdaysNamedIn('10% de descuento de viernes a domingo con tarjetas de débito BROU VISA')
    ).toEqual([5, 6, 7])
    expect(weekdaysNamedIn('Los miércoles, sábados y domingos 10% con crédito BROU')).toEqual([
      3, 6, 7,
    ])
    expect(weekdaysNamedIn('10% de descuento con OCA Blue débito los viernes')).toEqual([5])
    expect(weekdaysNamedIn('20% los fines de semana')).toEqual([6, 7])
    expect(weekdaysNamedIn('De sábado a lunes 2x1')).toEqual([1, 6, 7])
  })

  it('se abstiene cuando el texto no lo deja afirmar', () => {
    for (const text of [
      '15% todos los días con tarjetas de crédito Itaú. Los martes y jueves 20% con Itaú Visa Platinum',
      '15% todos los días con Scotiabank Débito Premium y 10% lunes a miércoles con resto de tarjetas',
      '20% excepto los domingos',
      'Válido hasta el domingo 15 de marzo',
      'Hasta 30% de descuento según la tarjeta',
      '25% menos en restaurantes exclusivos',
      'De lunes a domingo 10%',
      '',
      null,
    ])
      expect(weekdaysNamedIn(text)).toBeNull()
  })
})

describe('daysForMatchedKinds', () => {
  const pair = {
    availableDays: null,
    creditDescription: '15% con crédito',
    debitDescription: '10% de viernes a domingo con débito',
  }

  it('los días de la fuente mandan', () => {
    expect(daysForMatchedKinds({ ...pair, availableDays: [3] }, ['debit'])).toEqual([3])
  })

  it('sin días de la fuente, los del texto de lo que el visitante tiene', () => {
    expect(daysForMatchedKinds(pair, ['debit'])).toEqual([5, 6, 7])
    // Con crédito (todos los días) además, hay descuento cualquier día.
    expect(daysForMatchedKinds(pair, ['credit', 'debit'])).toBeNull()
    expect(daysForMatchedKinds(pair, ['credit'])).toBeNull()
  })
})

describe('flattenForCards con días en el texto', () => {
  const data: any = {
    brands: {
      himalayan: { brandId: 'himalayan', name: 'Himalayan', categories: ['Restaurantes'] },
    },
    bankBrands: {
      brou: {
        himalayan: {
          creditDescription: '30% de descuento con tarjetas de crédito BROU Platinum',
          debitDescription:
            '10% de descuento de viernes a domingo con tarjetas de débito BROU VISA',
          hasCredit: true,
          hasDebit: true,
          availableDays: null,
        },
      },
    },
    brandLocations: { himalayan: ['h1'] },
    locations: { h1: { location: { coordinates: [-56.15, -34.9] }, rating: 4.5 } },
  }

  it('con débito, el par rige de viernes a domingo y lo dice', () => {
    const [item] = flattenForCards(data, ['brou_debit'])
    expect(item!.banks[0]!.availableDays).toEqual([5, 6, 7])
    expect(item!.banks[0]!.daysFromText).toBe(true)
  })

  it('con crédito, todos los días como antes', () => {
    const [item] = flattenForCards(data, ['brou_credit'])
    expect(item!.banks[0]!.availableDays).toBeNull()
    expect(item!.banks[0]!.daysFromText).toBeUndefined()
  })
})

describe('issuerRows: los días de cada fila de la ficha', () => {
  it('la fila con «los viernes» no dice «Todos los días»', () => {
    const rows = issuerRows([
      {
        bankId: 'oca',
        bankName: 'OCA',
        color: '#000',
        credit: '20% con tarjetas de crédito OCA los viernes',
        debit: '10% con débito OCA',
        days: null,
      },
    ])
    const credit = rows.find(r => r.kind === 'credit')!
    const debit = rows.find(r => r.kind === 'debit')!
    expect(credit.days).toEqual([5])
    expect(credit.daysLabel).toBe('Solo viernes')
    expect(debit.days).toBeNull()
    expect(debit.daysLabel).toBe('Todos los días')
  })
})

import { describe, expect, it } from 'vitest'
import { sellerTextFindings } from '../../utils/sellerText'

const uyu = (amount: number) => ({ amount, currency: 'UYU' as const })
const usd = (amount: number) => ({ amount, currency: 'USD' as const })
const kinds = (text: string, card = uyu(25_000)) => sellerTextFindings(text, card).map(f => f.kind)

describe('otro precio en el texto', () => {
  it('cita el precio que escribe el vendedor cuando la tarjeta dice otro', () => {
    // Caso real del 7/12/2026: la tarjeta dice $ 26.000.
    expect(sellerTextFindings('a estrenar. Precio $28000 no bajo. Se retira', uyu(26_000))).toEqual(
      [{ kind: 'otherPrice', quote: '$28000' }]
    )
    expect(sellerTextFindings('Impecable, 990USD', uyu(25_000))[0]?.quote).toBe('990USD')
    expect(sellerTextFindings('Vendo a $37.000 o permuto', uyu(25_000))[0]?.quote).toBe('$37.000')
  })

  it('el precio de otra cosa (de compra, de lista) no es otro precio: casos reales del 7/12/2026', () => {
    expect(kinds('Está sellado sin abrir $37.000 me valió')).toEqual([])
    expect(kinds('recién comprado vale 850 dólares 24000 y se fue', uyu(24_000))).toEqual([])
    expect(kinds('Su valor en el mercado es de 990USD Pido 25 mil')).toEqual([])
    expect(kinds('Nuevo sale U$S 900. Lo dejo en $ 20.000')).toEqual(['otherPrice'])
  })

  it('el mismo precio, redondeado o en la otra moneda, no es otro precio', () => {
    expect(kinds('Precio $ 25.000 contado')).toEqual([])
    expect(kinds('25 mil pesos')).toEqual([])
    expect(kinds('U$S 600 o su equivalente', uyu(24_000))).toEqual([])
    expect(kinds('$ 24.000 al contado', usd(600))).toEqual([])
    expect(kinds('U$S 600', usd(590))).toEqual([])
  })

  it('«U$U» son dólares, no el «$U» de los pesos', () => {
    expect(kinds('u$u6990', usd(6_990))).toEqual([])
    expect(kinds('$U 6990', uyu(6_990))).toEqual([])
  })

  it('sin moneda escrita, una lista de precios o una cuota no se comparan', () => {
    expect(kinds('Vasos de 300, 600 y 700 ML, año 2023')).toEqual([])
    expect(kinds('$ 100, $ 200, $ 300 y $ 400 según tamaño')).toEqual([])
    expect(kinds('envío $ 50')).toEqual([])
    expect(sellerTextFindings('990USD', null)).toEqual([])
  })
})

describe('frases del vendedor', () => {
  it('«para repuesto», «no prende» y «VENDIDO» se citan', () => {
    expect(sellerTextFindings('Vendo $4000 PARA REPUESTO el monopatín', uyu(4_000))).toEqual([
      { kind: 'forParts', quote: 'PARA REPUESTO' },
    ])
    expect(kinds('Lo prendes y a los dos segundos no prende más')).toEqual(['notWorking'])
    expect(kinds('Necesita reparación de la batería')).toEqual(['notWorking'])
    expect(kinds('VENDIDO gracias a todos')).toEqual(['soldInText'])
    expect(kinds('Ya está vendido')).toEqual(['soldInText'])
  })

  it('lo negado o condicional no cuenta (casos reales)', () => {
    expect(kinds('está como nueva, no le falla nada andando como el primer día')).toEqual([])
    expect(kinds('No permuto, solo vendo. No vendo partes. Año 2023')).toEqual([])
    expect(kinds('Si no funciona te devuelvo la plata')).toEqual([])
    expect(kinds('Es el modelo más vendido de Xiaomi')).toEqual([])
    expect(kinds('No anda mal, anda perfecto')).toEqual([])
  })

  it('cada clase se cita una vez y el precio va primero', () => {
    const found = sellerTextFindings(
      'PARA REPUESTO, no prende. Para repuestos. U$S 300',
      uyu(4_000)
    )
    expect(found.map(f => f.kind)).toEqual(['otherPrice', 'forParts', 'notWorking'])
  })

  it('sin texto no hay nada', () => {
    expect(sellerTextFindings(null, uyu(1))).toEqual([])
    expect(sellerTextFindings('   ', uyu(1))).toEqual([])
  })
})

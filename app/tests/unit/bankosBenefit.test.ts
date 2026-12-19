import { describe, expect, it } from 'vitest'
import corpus from './fixtures/bankosBenefitCorpus.json'
import {
  BANKOS_CARD_PRODUCTS,
  type BenefitKind,
  parseBenefit,
  pickBest,
  productFor,
  resolveBenefit,
  sanitizeCardProducts,
} from '~/utils/bankosBenefit'
import { BANKOS_CARD_BY_ID } from '~/utils/bankos'

/** Los 277 textos distintos del catálogo del 18/12/2026, con su emisor y medio de pago. */
const CORPUS = corpus as Array<{ bankId: string; kind: BenefitKind; text: string }>

const prod = (cardId: string, id: string) => {
  const found = BANKOS_CARD_PRODUCTS[cardId]?.find(x => x.id === id)
  if (!found) throw new Error(`sin producto ${cardId}/${id}`)
  return found
}
const label = (text: string, kind: BenefitKind, cardId?: string, id?: string) =>
  resolveBenefit(text, kind, cardId && id ? prod(cardId, id) : null).label

describe('bankosBenefit: el número de TU tarjeta', () => {
  const ITAU =
    '15% con tarjetas de crédito Itaú, 20% con Itaú Platinum y 25% con Itaú Infinite y Black'

  it('reparte los tramos de Itaú por producto', () => {
    expect(label(ITAU, 'credit', 'itau_credit', 'clasica')).toBe('15%')
    expect(label(ITAU, 'credit', 'itau_credit', 'platinum')).toBe('20%')
    expect(label(ITAU, 'credit', 'itau_credit', 'infinite')).toBe('25%')
    expect(label(ITAU, 'credit', 'itau_credit', 'black')).toBe('25%')
  })

  it('sin producto elegido da el techo y avisa que elegir cambia la respuesta', () => {
    const r = resolveBenefit(ITAU, 'credit')
    expect(r.label).toBe('hasta 25%')
    expect(r.dependsOnProduct).toBe(true)
  })

  it('el tramo que nombra el producto le gana al general (Scotiabank, Gold = Oro)', () => {
    const text =
      '15% con Tarjetas de Crédito de Scotiabank y 25% con Crédito Platinum, Infinite, Gold'
    expect(label(text, 'credit', 'scotiabank_credit', 'clasica')).toBe('15%')
    expect(label(text, 'credit', 'scotiabank_credit', 'gold')).toBe('25%')
    expect(label(text, 'credit', 'scotiabank_credit', 'amex-platinum')).toBe('25%')
  })

  it('un texto que mezcla crédito y débito no le presta los niveles de crédito al débito', () => {
    const text =
      '25% de ahorro con tarjetas de Crédito Platinum, Infinite, Gold y Débito Premium. 15% de ahorro con tarjetas de Crédito y Débito.'
    expect(label(text, 'debit', 'scotiabank_debit', 'premium')).toBe('25%')
    expect(label(text, 'debit', 'scotiabank_debit', 'infinite')).toBe('15%')
    expect(label(text, 'credit', 'scotiabank_credit', 'infinite')).toBe('25%')
    expect(label(text, 'credit', 'scotiabank_credit', 'clasica')).toBe('15%')
  })

  it('un beneficio que sólo nombra otros productos no aplica', () => {
    const text = '30% Off con tarjetas de crédito BBVA Platinum, Black e Infinite'
    expect(resolveBenefit(text, 'credit', prod('bbva_credit', 'oro')).applies).toBe(false)
    expect(label(text, 'credit', 'bbva_credit', 'black')).toBe('30%')
    // Sin elegir producto no se esconde nada.
    expect(resolveBenefit(text, 'credit').applies).toBe(true)
  })

  it('un texto que nombra sólo niveles más bajos no esconde el beneficio: lo da como techo', () => {
    const text = '20% Off con tarjetas de crédito BBVA Internacional, Oro, Pymes y Corporativas'
    const r = resolveBenefit(text, 'credit', prod('bbva_credit', 'platinum'))
    expect(r.applies).toBe(true)
    expect(r.label).toBe('hasta 20%')
    // Y nunca al revés: Select no entra en un texto de Platinum, Infinite y Black.
    const high =
      '15% de descuento con Santander crédito Platinum, Infinite y Black los martes y sábados en restaurantes de PedidosYa online'
    expect(resolveBenefit(high, 'credit', prod('santander_credit', 'clasica')).applies).toBe(false)
  })

  it('la Platinum de American Express es sólo esa, aunque el texto diga «Platinum»', () => {
    const text =
      '10% con tarjeta de crédito Platinum Card American Express de Scotiabank los jueves y domingos'
    expect(label(text, 'credit', 'scotiabank_credit', 'amex-platinum')).toBe('10%')
    expect(resolveBenefit(text, 'credit', prod('scotiabank_credit', 'platinum')).applies).toBe(
      false
    )
  })

  it('BROU: un texto de una sola red no alcanza a la otra', () => {
    const mc = 'Los lunes y miércoles 30% de descuento con BROU Recompensa Mastercard crédito'
    expect(label(mc, 'credit', 'brou_credit', 'mc')).toBe('30%')
    expect(resolveBenefit(mc, 'credit', prod('brou_credit', 'visa')).applies).toBe(false)

    const both =
      '20% con crédito BROU Recompensa Mastercard y 10% de descuento con tarjetas de crédito BROU VISA'
    expect(label(both, 'credit', 'brou_credit', 'mc-platinum')).toBe('20%')
    expect(label(both, 'credit', 'brou_credit', 'visa')).toBe('10%')
    expect(resolveBenefit(both, 'credit').dependsOnProduct).toBe(true)

    const all = '50% de descuento con tarjetas de crédito BROU VISA y BROU Recompensa Mastercard'
    expect(label(all, 'credit', 'brou_credit', 'visa')).toBe('50%')
    expect(label(all, 'credit', 'brou_credit', 'mc')).toBe('50%')
  })

  it('BROU: niveles con las dos redes nombradas', () => {
    const text =
      '25% de descuento con tarjetas de crédito BROU VISA platinum y BROU Recompensa Mastercard platinum y Black; 15% con tarjetas de crédito VISA y BROU Recompensa Mastercard.'
    expect(label(text, 'credit', 'brou_credit', 'visa-platinum')).toBe('25%')
    expect(label(text, 'credit', 'brou_credit', 'mc-black')).toBe('25%')
    expect(label(text, 'credit', 'brou_credit', 'visa')).toBe('15%')
  })

  it('la línea PYME con una red no esconde el beneficio a la Recompensa común', () => {
    const text =
      'Los miércoles, sábados y domingos 10% de descuento con tarjetas de crédito BROU Recompensa Mastercard, BROU PYME Mastercard y BROU PYME Mastercard Platinum.'
    const r = resolveBenefit(text, 'credit', prod('brou_credit', 'mc'))
    expect(r.applies).toBe(true)
    expect(r.pct).toBe(10)
  })

  it('el extra de la app se suma aparte y no es un tramo', () => {
    const r = resolveBenefit(
      '10% con tarjetas de crédito OCA + 5% extra con App OCA, Apple Pay o Google Pay',
      'credit'
    )
    expect(r.label).toBe('10%')
    expect(r.bonusPct).toBe(5)
  })

  it('«hasta», rangos y porcentajes de una parte de la compra son un techo, no un número', () => {
    expect(label('Hasta 30% Off con Tarjetas de Crédito BBVA', 'credit')).toBe('hasta 30%')
    expect(label('Entre 20% y 15% de descuento con tarjeta de crédito ANDA', 'credit')).toBe(
      'hasta 20%'
    )
    expect(label('100% de descuento en la matrícula con tarjeta de crédito ANDA', 'credit')).toBe(
      'hasta 100%'
    )
    expect(
      label(
        '10% de descuento en productos de Mobiliario y 5% de descuento en productos de Tecnología con tarjetas de crédito BROU',
        'credit',
        'brou_credit',
        'visa'
      )
    ).toBe('hasta 10%')
  })

  it('el «hasta» de un tramo no le quita lo exacto al otro', () => {
    const text =
      'Hasta 20% Off con tarjetas de crédito BBVA y 30% Off con tarjetas de crédito BBVA Platinum, Black e Infinite'
    expect(label(text, 'credit', 'bbva_credit', 'platinum')).toBe('30%')
    expect(label(text, 'credit', 'bbva_credit', 'oro')).toBe('hasta 20%')
  })

  it('tramos que además cambian por día: el número del producto es un techo', () => {
    const text =
      '15% todos los días con tarjetas de crédito Itaú. Los lunes y miércoles 20% con Itaú Visa Platinum'
    expect(label(text, 'credit', 'itau_credit', 'platinum')).toBe('hasta 20%')
    expect(label(text, 'credit', 'itau_credit', 'clasica')).toBe('hasta 15%')
    // «resto de tarjetas» es el tramo general.
    const rest =
      '15% todos los días con Scotiabank Crédito Infinite, Platinum, Gold y 10% lunes a miércoles con resto de tarjetas de crédito Scotiabank'
    expect(resolveBenefit(rest, 'credit', prod('scotiabank_credit', 'clasica')).pct).toBe(10)
    expect(resolveBenefit(rest, 'credit', prod('scotiabank_credit', 'gold')).pct).toBe(15)
  })

  it('no afirma ningún número cuando depende de un programa de terceros o de una tarjeta de club', () => {
    const farmacard =
      '10% todos los días con Farmacard; 15% con Santander o 25% con Farmacard en categorías seleccionadas (mar, jue y dom)'
    expect(resolveBenefit(farmacard, 'credit').pct).toBeNull()
    expect(resolveBenefit(farmacard, 'credit').applies).toBe(true)
    expect(label('10% Off con Tarjetas de Crédito BBVA Sodimac', 'credit')).toBe('')
  })

  it('2x1 y beneficios sin porcentaje', () => {
    expect(label('2x1 en entradas presentando tarjeta Club El País', 'debit')).toBe('2x1')
    expect(label('Mejor escala de precios con tarjetas de crédito OCA', 'credit')).toBe('')
  })

  it('pickBest elige el mayor entre las tarjetas que aplican', () => {
    const a = { ...resolveBenefit('15% con Santander crédito', 'credit'), bankId: 'santander' }
    const b = { ...resolveBenefit('Hasta 25% con BROU', 'credit'), bankId: 'brou' }
    const no = {
      ...resolveBenefit('40% con BBVA Platinum', 'credit', prod('bbva_credit', 'oro')),
      bankId: 'bbva',
    }
    const best = pickBest([
      { ...a, kind: 'credit' },
      { ...b, kind: 'credit' },
      { ...no, kind: 'credit' },
    ])
    expect(best?.bankId).toBe('brou')
    expect(pickBest([{ ...no, kind: 'credit' }])).toBeNull()
  })
})

describe('bankosBenefit: sobre los 277 textos del catálogo', () => {
  it('el corpus está entero', () => {
    expect(CORPUS.length).toBe(277)
  })

  it('ningún número sale de otro lado que del texto', () => {
    for (const row of CORPUS) {
      const products = [null, ...(BANKOS_CARD_PRODUCTS[`${row.bankId}_${row.kind}`] ?? [])]
      for (const product of products) {
        const r = resolveBenefit(row.text, row.kind, product)
        if (r.pct != null) {
          expect(row.text, `${row.text} → ${r.pct}`).toMatch(new RegExp(`\\b${r.pct}\\s*%`))
        }
        if (r.bonusPct != null) expect(row.text).toMatch(new RegExp(`\\+\\s*${r.bonusPct}\\s*%`))
        if (r.label.includes('2x1')) expect(row.text.toLowerCase()).toContain('2x1')
      }
    }
  })

  it('sin producto elegido ningún beneficio se esconde', () => {
    for (const row of CORPUS) {
      expect(resolveBenefit(row.text, row.kind).applies, row.text).toBe(true)
    }
  })

  it('un texto con un solo tramo general vale igual para todos los productos', () => {
    for (const row of CORPUS) {
      const parsed = parseBenefit(row.text)
      const general =
        parsed.clauses.length === 1 &&
        !parsed.clauses[0].tiers.length &&
        !parsed.clauses[0].creditTiers.length &&
        !parsed.clauses[0].debitTiers.length &&
        !parsed.clauses[0].networks.length
      if (!general) continue
      const base = resolveBenefit(row.text, row.kind)
      for (const product of BANKOS_CARD_PRODUCTS[`${row.bankId}_${row.kind}`] ?? []) {
        expect(resolveBenefit(row.text, row.kind, product).label, row.text).toBe(base.label)
      }
    }
  })

  it('cada producto recibe una respuesta en la mayoría de los textos de su tarjeta', () => {
    // Si un producto queda sin beneficio en casi todo, el catálogo de productos está mal escrito
    // (un nivel con otro nombre), no es que el banco no le dé nada.
    for (const [cardId, products] of Object.entries(BANKOS_CARD_PRODUCTS)) {
      const card = BANKOS_CARD_BY_ID[cardId]
      const rows = CORPUS.filter(r => r.bankId === card.bankId && r.kind === card.type)
      expect(rows.length, cardId).toBeGreaterThan(0)
      for (const product of products) {
        const applies = rows.filter(r => resolveBenefit(r.text, r.kind, product).applies).length
        expect(applies / rows.length, `${cardId}/${product.id}`).toBeGreaterThanOrEqual(0.5)
      }
    }
  })
})

describe('bankosBenefit: productos elegidos', () => {
  it('cada tarjeta con productos existe en el catálogo de tarjetas, sin ids repetidos', () => {
    for (const [cardId, products] of Object.entries(BANKOS_CARD_PRODUCTS)) {
      expect(BANKOS_CARD_BY_ID[cardId], cardId).toBeTruthy()
      expect(new Set(products.map(x => x.id)).size).toBe(products.length)
    }
  })

  it('sanitizeCardProducts descarta lo que no existe', () => {
    expect(
      sanitizeCardProducts({
        scotiabank_credit: 'platinum',
        scotiabank_debit: 'no-existe',
        oca_credit: 'platinum',
        itau_credit: 7,
      })
    ).toEqual({ scotiabank_credit: 'platinum' })
    expect(sanitizeCardProducts(null)).toEqual({})
    expect(sanitizeCardProducts(['a'])).toEqual({})
  })

  it('productFor devuelve null sin elección', () => {
    expect(productFor('itau_credit', {})).toBeNull()
    expect(productFor('itau_credit', { itau_credit: 'black' })?.label).toBe('Black')
  })
})

describe('Itaú débito: «Volar» es un producto, no una palabra de la promoción', () => {
  const product = (id: string) => BANKOS_CARD_PRODUCTS.itau_debit!.find(p => p.id === id)!
  const text = '15% de descuento con débito Itaú Volar'

  it('con Volar elegida, es su número', () => {
    expect(resolveBenefit(text, 'debit', product('volar'))).toMatchObject({
      applies: true,
      pct: 15,
      exact: true,
      label: '15%',
    })
  })

  it('con otra tarjeta de débito elegida, no aplica', () => {
    for (const id of ['comun', 'personal-bank']) {
      expect(resolveBenefit(text, 'debit', product(id)).applies, id).toBe(false)
    }
  })

  it('sin elegir, avisa que el número depende del producto', () => {
    expect(resolveBenefit(text, 'debit', null)).toMatchObject({
      applies: true,
      pct: 15,
      dependsOnProduct: true,
    })
  })

  it('un beneficio de débito que no nombra producto sigue siendo de todas', () => {
    const general = '25% de descuento con débito de cuenta Itaú (un pago)'
    for (const id of ['comun', 'volar', 'personal-bank']) {
      expect(resolveBenefit(general, 'debit', product(id)), id).toMatchObject({
        applies: true,
        pct: 25,
        exact: true,
      })
    }
  })
})

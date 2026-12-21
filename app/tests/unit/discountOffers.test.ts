import { describe, expect, it } from 'vitest'
import { BANKOS_CARD_PRODUCTS, type CardProduct } from '~/utils/bankosBenefit'
import {
  BAYES_PRIOR_RATING,
  SOURCE_PRODUCT_IDS,
  bayesianRating,
  compareByRating,
  capPhrase,
  daysUntil,
  endsLabel,
  endsSoon,
  isNewBrand,
  longDay,
  readDay,
  offerDaysLabel,
  offerHeadline,
  offerIsCurrent,
  offerKindLabel,
  offerReportMessage,
  offersFor,
  ownLogoUrl,
  priceLevelLabel,
  resolveOffers,
  sourceProductIds,
  validityLabel,
  type CompactOffer,
  type SourceProduct,
} from '~/utils/discountOffers'

const today = '2026-12-19'

const offer = (over: Partial<CompactOffer> = {}): CompactOffer => ({
  id: 'o1',
  bankId: 'itau',
  kind: 'credit',
  productIds: [],
  percentage: 20,
  extra: null,
  days: null,
  daysConfirmed: true,
  endsAt: null,
  ...over,
})

const product = (cardId: string, id: string): CardProduct => {
  const found = BANKOS_CARD_PRODUCTS[cardId]?.find(p => p.id === id)
  if (!found) throw new Error(`no product ${cardId}/${id}`)
  return found
}

const ITAU_CREDIT: SourceProduct[] = [
  { id: 'itau-visa-infinite', bankId: 'itau', kind: 'credit', name: 'Visa Infinite' },
  { id: 'itau-master-black', bankId: 'itau', kind: 'credit', name: 'Mastercard Black' },
  { id: 'itau-platinum', bankId: 'itau', kind: 'credit', name: 'Visa Platinum' },
  { id: 'itau-credito', bankId: 'itau', kind: 'credit', name: 'Internacional' },
  { id: 'itau-pb-debito', bankId: 'itau', kind: 'debit', name: 'Visa Infinite' },
  { id: 'itau-volar-debito', bankId: 'itau', kind: 'debit', name: 'Volar' },
]

const base = { bankId: 'itau', kind: 'credit' as const, cardId: 'itau_credit', today }

describe('la tabla de equivalencias de productos', () => {
  it('sólo nombra tarjetas y productos que existen en la página', () => {
    for (const [cardId, map] of Object.entries(SOURCE_PRODUCT_IDS)) {
      expect(BANKOS_CARD_PRODUCTS[cardId], cardId).toBeTruthy()
      for (const productId of Object.keys(map)) {
        expect(
          BANKOS_CARD_PRODUCTS[cardId]!.some(p => p.id === productId),
          `${cardId}/${productId}`
        ).toBe(true)
      }
    }
  })

  it('un producto de la fuente es de un solo emisor y de un solo tipo de tarjeta', () => {
    for (const [cardId, map] of Object.entries(SOURCE_PRODUCT_IDS)) {
      const debit = cardId.endsWith('_debit')
      for (const ids of Object.values(map)) {
        for (const id of ids) expect(/debito/.test(id), `${cardId}: ${id}`).toBe(debit)
      }
    }
  })

  it('sin elegir producto, o sin equivalencia, no hay ids', () => {
    expect(sourceProductIds('itau_credit', null)).toBeNull()
    expect(sourceProductIds('santander_credit', product('santander_credit', 'hipermas'))).toBeNull()
    expect(sourceProductIds('itau_credit', product('itau_credit', 'black'))).toEqual([
      'itau-master-black',
    ])
    // Lista vacía = afirmación: la fuente no tiene ofertas propias para esa tarjeta.
    expect(sourceProductIds('itau_debit', product('itau_debit', 'comun'))).toEqual([])
  })
})

describe('cuánto me toca con las ofertas por producto', () => {
  it('sin ofertas estructuradas no opina: manda el texto', () => {
    expect(resolveOffers(undefined, { ...base, product: null })).toBeNull()
    expect(resolveOffers([], { ...base, product: null })).toBeNull()
    // Hay ofertas, pero de otro emisor o de otro tipo de tarjeta.
    expect(resolveOffers([offer({ bankId: 'brou' })], { ...base, product: null })).toBeNull()
    expect(resolveOffers([offer({ kind: 'debit' })], { ...base, product: null })).toBeNull()
  })

  it('una oferta para todas las tarjetas es un número exacto', () => {
    const got = resolveOffers([offer()], { ...base, product: null })!
    expect(got).toMatchObject({ applies: true, pct: 20, exact: true, label: '20%' })
    expect(got.dependsOnProduct).toBe(false)
    expect(got.offer?.id).toBe('o1')
  })

  it('cada nivel es una oferta aparte: con el producto elegido, el suyo y no el máximo', () => {
    const offers = [
      offer({ id: 'bajo', percentage: 15, productIds: ['itau-credito', 'itau-platinum'] }),
      offer({
        id: 'alto',
        percentage: 25,
        productIds: ['itau-visa-infinite', 'itau-master-black'],
      }),
    ]
    const platinum = resolveOffers(offers, {
      ...base,
      product: product('itau_credit', 'platinum'),
    })!
    expect(platinum).toMatchObject({ pct: 15, exact: true, label: '15%' })
    expect(platinum.offer?.id).toBe('bajo')
    const black = resolveOffers(offers, { ...base, product: product('itau_credit', 'black') })!
    expect(black).toMatchObject({ pct: 25, exact: true, label: '25%' })
  })

  it('sin producto elegido informa el techo y avisa que elegir cambia la respuesta', () => {
    const offers = [
      offer({ id: 'bajo', percentage: 15, productIds: ['itau-credito', 'itau-platinum'] }),
      offer({
        id: 'alto',
        percentage: 25,
        productIds: ['itau-visa-infinite', 'itau-master-black'],
      }),
    ]
    const got = resolveOffers(offers, { ...base, product: null, products: ITAU_CREDIT })!
    expect(got).toMatchObject({ pct: 25, exact: false, label: 'hasta 25%', dependsOnProduct: true })
  })

  it('una sola oferta que nombra productos no es exacta para quien no dijo cuál tiene', () => {
    const offers = [offer({ percentage: 25, productIds: ['itau-visa-infinite'] })]
    const got = resolveOffers(offers, { ...base, product: null, products: ITAU_CREDIT })!
    expect(got).toMatchObject({ pct: 25, exact: false, label: 'hasta 25%', dependsOnProduct: true })
    // Tampoco sin el catálogo de productos: no saber no es «alcanza a todas».
    expect(resolveOffers(offers, { ...base, product: null })!.exact).toBe(false)
  })

  it('una oferta que nombra TODOS los productos del emisor sí es exacta sin elegir', () => {
    const all = ['itau-visa-infinite', 'itau-master-black', 'itau-platinum', 'itau-credito']
    const got = resolveOffers([offer({ productIds: all })], {
      ...base,
      product: null,
      products: ITAU_CREDIT,
    })!
    expect(got).toMatchObject({ pct: 20, exact: true, dependsOnProduct: false })
  })

  it('si la oferta nombra otros productos, no aplica a la tarjeta elegida', () => {
    const offers = [offer({ percentage: 25, productIds: ['itau-visa-infinite'] })]
    const got = resolveOffers(offers, { ...base, product: product('itau_credit', 'clasica') })!
    expect(got.applies).toBe(false)
    expect(got.label).toBe('')
  })

  it('el mismo producto con dos porcentajes (por día) es un techo, no un número', () => {
    const offers = [
      offer({ id: 'lunes', percentage: 30, days: [1], productIds: ['itau-platinum'] }),
      offer({ id: 'resto', percentage: 15, productIds: ['itau-platinum'] }),
    ]
    const got = resolveOffers(offers, { ...base, product: product('itau_credit', 'platinum') })!
    expect(got).toMatchObject({ pct: 30, exact: false, label: 'hasta 30%' })
    expect(got.offer?.id).toBe('lunes')
  })

  it('dos productos de la fuente para una tarjeta nuestra: exacto sólo si coinciden', () => {
    const cardId = 'bbva_credit'
    const input = { bankId: 'bbva', kind: 'credit' as const, cardId, today }
    const platinum = product(cardId, 'platinum')
    const same = [offer({ bankId: 'bbva', productIds: ['bbva-mc-platinum', 'bbva-visa-platinum'] })]
    expect(resolveOffers(same, { ...input, product: platinum })!.exact).toBe(true)
    const onlyOne = [offer({ bankId: 'bbva', productIds: ['bbva-visa-platinum'] })]
    expect(resolveOffers(onlyOne, { ...input, product: platinum })).toMatchObject({
      pct: 20,
      exact: false,
      label: 'hasta 20%',
    })
  })

  it('una tarjeta sin ofertas propias en la fuente sólo recibe las generales', () => {
    const input = { bankId: 'itau', kind: 'debit' as const, cardId: 'itau_debit', today }
    const premium = [offer({ kind: 'debit', percentage: 25, productIds: ['itau-pb-debito'] })]
    const comun = product('itau_debit', 'comun')
    expect(resolveOffers(premium, { ...input, product: comun })!.applies).toBe(false)
    expect(
      resolveOffers(premium, { ...input, product: product('itau_debit', 'personal-bank') })
    ).toMatchObject({ pct: 25, exact: true })
    const general = [...premium, offer({ id: 'g', kind: 'debit', percentage: 10 })]
    expect(resolveOffers(general, { ...input, product: comun })).toMatchObject({
      pct: 10,
      exact: true,
    })
    // Sin elegir: techo.
    expect(
      resolveOffers(premium, { ...input, product: null, products: ITAU_CREDIT })
    ).toMatchObject({ pct: 25, exact: false, dependsOnProduct: true })
  })

  it('una oferta sin tipo confirmado se lista en crédito y en débito, nunca como exacta', () => {
    const offers = [offer({ kind: 'unknown' })]
    for (const kind of ['credit', 'debit'] as const) {
      const got = resolveOffers(offers, { ...base, kind, cardId: `itau_${kind}`, product: null })!
      expect(got).toMatchObject({
        pct: 20,
        exact: false,
        label: 'hasta 20%',
        kindUnconfirmed: true,
      })
    }
  })

  it('una oferta vencida no cuenta', () => {
    const offers = [offer({ endsAt: '2026-12-18' })]
    expect(resolveOffers(offers, { ...base, product: null })).toBeNull()
    expect(resolveOffers([offer({ endsAt: today })], { ...base, product: null })!.pct).toBe(20)
  })

  it('una oferta con alcance sólo cuenta en sus locales', () => {
    const offers = [
      offer({ id: 'local', percentage: 30, locationIds: ['l1'] }),
      offer({ id: 'marca', percentage: 10 }),
    ]
    expect(resolveOffers(offers, { ...base, product: null, locationId: 'l1' })).toMatchObject({
      pct: 30,
      exact: false,
    })
    expect(resolveOffers(offers, { ...base, product: null, locationId: 'l2' })).toMatchObject({
      pct: 10,
      exact: true,
    })
    expect(offersFor(offers, { ...base, locationId: 'l2' }).map(o => o.id)).toEqual(['marca'])
  })

  it('un 2x1 sin porcentaje se informa como 2x1', () => {
    const got = resolveOffers([offer({ percentage: null, extra: '2x1' })], {
      ...base,
      product: null,
    })!
    expect(got).toMatchObject({ pct: null, twoForOne: true, label: '2x1', exact: false })
  })

  it('no inventa números: todo porcentaje que devuelve está en alguna oferta', () => {
    const offers = [
      offer({ id: 'a', percentage: 12, productIds: ['itau-credito'] }),
      offer({ id: 'b', percentage: 18, productIds: ['itau-platinum'] }),
      offer({ id: 'c', percentage: 27, productIds: ['itau-master-black'], days: [5] }),
    ]
    const allowed = new Set([12, 18, 27, null])
    for (const p of [null, ...BANKOS_CARD_PRODUCTS.itau_credit!]) {
      const got = resolveOffers(offers, { ...base, product: p, products: ITAU_CREDIT })
      expect(allowed.has(got?.pct ?? null)).toBe(true)
    }
  })
})

describe('puntaje con las opiniones pesadas', () => {
  it('es la fórmula acordada: (nota × n + 4,3 × 50) / (n + 50)', () => {
    expect(bayesianRating(5, 2)).toBeCloseTo((5 * 2 + 4.3 * 50) / 52, 10)
    expect(bayesianRating(4.7, 1000)).toBeCloseTo((4.7 * 1000 + 4.3 * 50) / 1050, 10)
  })
  it('mil opiniones de 4,7 valen más que dos de 5', () => {
    expect(bayesianRating(4.7, 1000)).toBeGreaterThan(bayesianRating(5, 2))
  })
  it('sin opiniones queda en el punto de partida', () => {
    expect(bayesianRating(5, 0)).toBe(BAYES_PRIOR_RATING)
    expect(bayesianRating(Number.NaN, -3)).toBe(BAYES_PRIOR_RATING)
  })
})

describe('fechas, días y etiquetas', () => {
  it('cuenta días entre dos fechas', () => {
    expect(daysUntil('2026-12-24', today)).toBe(5)
    expect(daysUntil('2026-12-19T23:00:00.000Z', today)).toBe(0)
    expect(daysUntil('2027-01-01', today)).toBe(13)
    expect(daysUntil(null, today)).toBeNull()
    expect(daysUntil('mañana', today)).toBeNull()
  })

  it('vigente hasta el día de fin inclusive; sin fecha, vigente', () => {
    expect(offerIsCurrent({ endsAt: today }, today)).toBe(true)
    expect(offerIsCurrent({ endsAt: '2026-12-18' }, today)).toBe(false)
    expect(offerIsCurrent({ endsAt: null }, today)).toBe(true)
  })

  it('«termina pronto» es una semana o menos', () => {
    expect(endsSoon({ endsAt: '2026-12-26' }, today)).toBe(true)
    expect(endsSoon({ endsAt: '2026-12-27' }, today)).toBe(false)
    expect(endsSoon({ endsAt: null }, today)).toBe(false)
    expect(endsLabel({ endsAt: today }, today)).toBe('Termina hoy')
    expect(endsLabel({ endsAt: '2026-12-20' }, today)).toBe('Termina mañana')
    expect(endsLabel({ endsAt: '2026-12-22' }, today)).toBe('Termina en 3 días')
    expect(endsLabel({ endsAt: '2026-12-31' }, today)).toBe('Hasta el 31 de diciembre')
    expect(endsLabel({ endsAt: '2027-02-28' }, today)).toBe('Hasta el 28 de febrero de 2027')
    expect(endsLabel({ endsAt: null }, today)).toBe('')
    expect(endsLabel({ endsAt: '2026-12-01' }, today)).toBe('')
  })

  it('una marca es nueva dos semanas', () => {
    expect(isNewBrand('2026-12-16', today)).toBe(true)
    expect(isNewBrand('2026-12-05', today)).toBe(true)
    expect(isNewBrand('2026-12-04', today)).toBe(false)
    expect(isNewBrand('2026-10-23', today)).toBe(false)
    expect(isNewBrand(null, today)).toBe(false)
    expect(isNewBrand('2026-12-25', today)).toBe(false)
  })

  it('sin días confirmados nunca dice «todos los días»', () => {
    expect(offerDaysLabel({ days: null, daysConfirmed: false })).toBe('Días sin confirmar')
    expect(offerDaysLabel({ days: null, daysConfirmed: true })).toBe('todos los días')
    expect(offerDaysLabel({ days: [1, 3], daysConfirmed: true })).toBe('solo lunes y miércoles')
    expect(offerDaysLabel({ days: [1, 2, 3, 4, 5, 6, 7], daysConfirmed: true })).toBe(
      'todos los días'
    )
  })

  it('vigencia en palabras', () => {
    expect(validityLabel({ startsAt: '2026-12-01', endsAt: '2026-12-31' }, today)).toBe(
      'Hasta el 31 de diciembre'
    )
    expect(validityLabel({ startsAt: '2026-12-24', endsAt: '2027-01-06' }, today)).toBe(
      'Del 24 de diciembre al 6 de enero de 2027'
    )
    expect(validityLabel({ startsAt: '2026-12-24', endsAt: null }, today)).toBe(
      'Desde el 24 de diciembre'
    )
    expect(validityLabel({ startsAt: null, endsAt: null }, today)).toBe('')
    expect(longDay('2026-09-03', today)).toBe('3 de setiembre')
  })

  it('el día de lectura de una fuente es el de Montevideo, no el de UTC', () => {
    // 22:30 del 20 en Uruguay = 01:30 del 21 en UTC: cortar en la «T» decía «leído el 21».
    expect(readDay('2026-12-21T01:30:00.000Z', '2026-12-20')).toBe('20 de diciembre')
    expect(readDay('2026-12-21T03:00:00.000Z', '2026-12-21')).toBe('21 de diciembre')
    expect(readDay('2026-12-20', '2026-12-20')).toBe('20 de diciembre')
    expect(readDay('2026-12-31T12:00:00Z', '2027-01-01')).toBe('31 de diciembre de 2026')
    expect(readDay('2026-12-21T99:99:00Z', '2026-12-20')).toBe('')
    expect(readDay(null, '2026-12-20')).toBe('')
  })

  it('nivel de precio, tipo y titular', () => {
    expect(priceLevelLabel(2)).toBe('$$')
    expect(priceLevelLabel(0)).toBe('')
    expect(priceLevelLabel(null)).toBe('')
    expect(priceLevelLabel(2.5)).toBe('')
    expect(offerKindLabel('unknown')).toBe('Sin confirmar si es crédito o débito')
    expect(offerHeadline({ percentage: 20, extra: null })).toBe('20%')
    expect(offerHeadline({ percentage: null, extra: '2x1' })).toBe('2x1')
    expect(offerHeadline({ percentage: 20, extra: '12 cuotas' })).toBe('20% + 12 cuotas')
    expect(offerHeadline({ percentage: null, extra: null })).toBe('')
  })
})

describe('el tope como frase', () => {
  it('toma la condición que dice un tope con su cifra, sin tocarla', () => {
    expect(capPhrase(['Se devuelve en el estado de cuenta', 'Tope de $500 por mes'])).toBe(
      'Tope de $500 por mes'
    )
    expect(capPhrase(['Cupo de 2 entradas por socio'])).toBe('Cupo de 2 entradas por socio')
  })
  it('una frase que habla de topes sin decir ninguno no es un tope', () => {
    expect(capPhrase(['Aplican topes, vigencia, exclusiones y condiciones de cada campaña'])).toBe(
      ''
    )
  })
  it('un párrafo largo no entra en la fila', () => {
    expect(capPhrase([`Tope de $1.000 ${'y mucho más '.repeat(20)}`])).toBe('')
    expect(capPhrase(null)).toBe('')
  })
})

describe('logos y reportes', () => {
  it('sólo sirve un logo alojado por el sitio', () => {
    expect(ownLogoUrl('https://fotos.cambio-uruguay.com/logos/a.webp')).toBe(
      'https://fotos.cambio-uruguay.com/logos/a.webp'
    )
    expect(ownLogoUrl('https://ejemplo.workers.dev/logo.png')).toBe('')
    expect(ownLogoUrl('https://fotos.cambio-uruguay.com.evil.test/a.png')).toBe('')
    expect(ownLogoUrl('http://fotos.cambio-uruguay.com/a.png')).toBe('')
    expect(ownLogoUrl(null)).toBe('')
  })

  it('el reporte dice qué oferta es y lleva la nota del visitante', () => {
    const message = offerReportMessage({
      brandName: 'La Pasiva',
      brandId: 'b1',
      bankName: 'Itaú',
      offerId: 'o1',
      note: '  ya no existe  ',
    })
    expect(message).toBe('Descuento con error: La Pasiva (b1) · Itaú · oferta o1\n\nya no existe')
  })
})

describe('compareByRating', () => {
  it('a igual nota, primero la que más opiniones sostienen', () => {
    const rows = [
      { name: 'sin opiniones', rating: 5, reviewCount: null },
      { name: 'cinco', rating: 5, reviewCount: 5 },
      { name: '454', rating: 5, reviewCount: 454 },
      { name: '4,8', rating: 4.8, reviewCount: 2000 },
      { name: 'sin nota', rating: null, reviewCount: 10 },
    ]
    expect([...rows].sort(compareByRating).map(r => r.name)).toEqual([
      '454',
      'cinco',
      'sin opiniones',
      '4,8',
      'sin nota',
    ])
  })
})

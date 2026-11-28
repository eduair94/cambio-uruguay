import { describe, expect, it } from 'vitest'

import { signSocialCard, socialCardUrlWith } from '../../server/utils/socialCardUrl'
import {
  LINKEDIN_POSTS,
  LINKEDIN_SEASONAL,
  dollarPost,
  linkedinCard,
  renderLinkedinFeed,
} from '../../utils/linkedinPosts'
import type { UsdSnapshot } from '../../utils/linkedinPosts'
import { DATA_SCENES, socialBackgroundRequests } from '../../utils/socialBackgrounds'
import {
  DATA_KINDS,
  DATA_VARIANTS,
  cardNames,
  encodeCard,
  firstSentence,
  type SocialCard,
} from '../../utils/socialCards'
import { videoXItem } from '../../utils/videoPosts'
import {
  X_GUIDES,
  closeTweet,
  dollarTweet,
  renderXFeed,
  slotItem,
  travelTweet,
  weekTweet,
  xSlotsOn,
} from '../../utils/xPosts'

// El MISMO vector está en `tests/socialcards/card.test.ts` (raíz, la API que dibuja la tarjeta). Si
// un lado cambia cómo se codifica o se firma y el otro no, falla uno de los dos tests en vez de que
// todas las imágenes den 404.
const VECTOR = {
  secret: 'vector-secret',
  card: {
    v: 1,
    bg: 'x-guia:contractor',
    k: 'Guía',
    f: 'Facturar como contractor tu mismo nominal es cobrar menos',
  } as SocialCard,
  payload:
    'eyJ2IjoxLCJiZyI6IngtZ3VpYTpjb250cmFjdG9yIiwiayI6Ikd1w61hIiwiZiI6IkZhY3R1cmFyIGNvbW8gY29udHJhY3RvciB0dSBtaXNtbyBub21pbmFsIGVzIGNvYnJhciBtZW5vcyJ9',
  sig: 'DgcqGVHJZW_bNE5bS4Ni4O',
}

// Los topes que la API aplica al dibujar (`CARD_LIMITS`, `classes/socialcards/card.ts`): lo que se
// pasa, la API lo corta, y una cifra cortada es una cifra equivocada.
const LIMITS = { kicker: 60, title: 140, rows: 3, label: 40, value: 24, where: 40 }

function withinLimits(card: SocialCard): string[] {
  const bad: string[] = []
  if (card.k && card.k.length > LIMITS.kicker) bad.push(`k: ${card.k}`)
  if (card.t && card.t.length > LIMITS.title) bad.push(`t: ${card.t}`)
  if (card.f && card.f.length > LIMITS.title) bad.push(`f: ${card.f}`)
  if ((card.r?.length ?? 0) > LIMITS.rows) bad.push('demasiadas filas')
  for (const [label, value, where] of card.r ?? []) {
    if (label.length > LIMITS.label) bad.push(`label: ${label}`)
    if (value.length > LIMITS.value) bad.push(`value: ${value}`)
    if (where && where.length > LIMITS.where) bad.push(`where: ${where}`)
  }
  return bad
}

const USD: UsdSnapshot = {
  cheapestSell: 40.05,
  cheapestNames: ['Cambio Gales', 'Varlix', 'Cambio Fénix Casa Central'],
  bestBuy: 38.9,
  bestBuyNames: ['Prex'],
  brouSell: 41.3,
  sampleSize: 30,
}

describe('la URL de la tarjeta', () => {
  it('codifica y firma igual que la API', () => {
    expect(encodeCard(VECTOR.card)).toBe(VECTOR.payload)
    expect(signSocialCard(VECTOR.payload, VECTOR.secret)).toBe(VECTOR.sig)
    expect(socialCardUrlWith(VECTOR.card, VECTOR.secret, 'https://api.cambio-uruguay.com/')).toBe(
      `https://api.cambio-uruguay.com/social-card/${VECTOR.payload}.${VECTOR.sig}.png`
    )
  })

  it('sin secreto no hay URL (la API no dibujaría una tarjeta sin firma)', () => {
    expect(socialCardUrlWith(VECTOR.card, '', 'https://api.cambio-uruguay.com')).toBeNull()
  })
})

describe('el título de respaldo', () => {
  it('es la primera oración, sin el punto ni los dos puntos', () => {
    expect(
      firstSentence('Garantía y depósito no son lo mismo. La garantía la emite un tercero.')
    ).toBe('Garantía y depósito no son lo mismo')
    expect(firstSentence('"Sin interés" casi nunca es gratis: el seguro se cobra.')).toBe(
      '"Sin interés" casi nunca es gratis'
    )
  })

  it('corta en una palabra cuando no entra', () => {
    const s = firstSentence(`${'palabra '.repeat(30)}fin.`)
    expect(s.length).toBeLessThanOrEqual(111)
    expect(s.endsWith('…')).toBe(true)
    expect(s).not.toMatch(/\spalab…$/)
  })

  it('cada guía y cada post de LinkedIn tiene un título que se puede leer', () => {
    const posts = [...X_GUIDES, ...LINKEDIN_POSTS, ...Object.values(LINKEDIN_SEASONAL)]
    const bad = posts.map(p => firstSentence(p.text)).filter(s => s.length < 12 || s.length > 111)
    expect(bad).toEqual([])
  })
})

describe('cardNames', () => {
  it('una, dos o "y N más", siempre en un renglón', () => {
    expect(cardNames(['Gales'])).toBe('Gales')
    expect(cardNames(['Gales', 'Varlix'])).toBe('Gales y Varlix')
    expect(cardNames(['Gales', 'Varlix', 'Prex'])).toBe('Gales y 2 más')
    expect(cardNames(['Una casa de cambio con un nombre larguísimo', 'Otra'])).toMatch(/^.{1,40}$/)
  })
})

describe('las tarjetas de cada post', () => {
  const backgrounds = new Set(socialBackgroundRequests().map(r => r.key))

  it('el dólar lleva las mismas cifras que el tuit', () => {
    const post = dollarTweet(USD, '2026-11-30')
    expect(post.card?.r?.map(r => r[1])).toEqual(['$ 40,05', '$ 38,90', '$ 41,30'])
    for (const [, value] of post.card!.r!) expect(post.text).toContain(value)
    expect(withinLimits(post.card!)).toEqual([])
  })

  it('el cierre, la semana y el real llevan sus cifras y entran en los topes', () => {
    const close = closeTweet(
      { brouOpen: 41.1, brouLast: 41.4, cheapestSell: 40.05, cheapestNames: ['Gales'] },
      '2026-11-30'
    )!
    expect(close.card?.t).toBe('El dólar subió 30 centésimos en el BROU')
    const week = weekTweet(
      { close: 41.4, closeDay: '2026-11-27', prevClose: 41.1, high: false, low: false },
      '2026-11-29'
    )
    const real = travelTweet(
      { cheapestSell: 7.4, cheapestNames: ['Gales'], brouSell: 7.9, sampleSize: 12 },
      '2026-11-28'
    )
    for (const p of [close, week, real]) {
      expect(withinLimits(p.card!)).toEqual([])
      for (const [, value] of p.card!.r!) expect(p.text).toContain(value)
    }
  })

  it('el post del lunes de LinkedIn también lleva sus cifras', () => {
    const post = dollarPost(USD, 3)
    expect(linkedinCard(post).r?.[0]?.[1]).toBe('$ 40,05')
  })

  it('todo grabado que una tarjeta pide está en la lista que dibuja el job', () => {
    const cards: SocialCard[] = [
      ...X_GUIDES.map(
        g =>
          slotItem(
            xSlotsOn('2026-11-30').find(s => s.kind === 'guia')!,
            g
          ).card
      ),
      ...[...LINKEDIN_POSTS, ...Object.values(LINKEDIN_SEASONAL)].map(linkedinCard),
      dollarTweet(USD, '2026-11-30').card!,
      dollarPost(USD, 5).card!,
    ]
    const missing = cards.map(c => c.bg!).filter(bg => !backgrounds.has(bg))
    expect(missing).toEqual([])
    for (const c of cards) expect(withinLimits(c)).toEqual([])
  })

  it('un video pide el grabado de su tema y lleva su título tal cual', () => {
    const item = videoXItem({
      at: new Date('2026-11-30T15:00:00Z'),
      video: {
        videoId: 'abc123',
        title: 'Qué pasa con el dólar',
        publishedAt: '2026-11-30T12:00:00Z',
        channelKey: 'x',
        channelName: 'Un Canal',
        channelCountry: 'UY',
        topics: ['dolar-y-cotizaciones'],
      } as never,
    })
    expect(item.card.bg).toBe('video:dolar-y-cotizaciones')
    expect(item.card.t).toBe('Qué pasa con el dólar')
    expect(backgrounds.has(item.card.bg!)).toBe(true)
  })
})

describe('la lista de grabados', () => {
  const requests = socialBackgroundRequests()

  it('cada clave es única y tiene la forma que acepta el job', () => {
    const keys = requests.map(r => r.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys.filter(k => !/^[\w:-]{3,80}$/.test(k))).toEqual([])
  })

  it('cada pedido trae un texto o una escena', () => {
    expect(requests.filter(r => !r.text && !r.scene).map(r => r.key)).toEqual([])
  })

  it(`hay ${DATA_VARIANTS} escenas por tipo de dato, sin cifras ni texto que dibujar`, () => {
    for (const kind of DATA_KINDS) {
      expect(DATA_SCENES[kind]).toHaveLength(DATA_VARIANTS)
      for (const scene of DATA_SCENES[kind]) {
        // Lo que el modelo tendría que ESCRIBIR (lo dibuja mal) o que se lee como una cifra nuestra.
        // El job rechaza lo mismo (`WRITTEN_THINGS`, classes/socialcards/backgrounds.ts).
        expect(scene).not.toMatch(
          /\d|\$|\b(?:numbers?|prices?|signs?|labels?|banknotes?|flags?|newspapers?|magazines?|calendars?|chalk\w*|screens?|receipts?)\b/i
        )
      }
    }
  })
})

describe('los feeds llevan la imagen', () => {
  it('X: enclosure y media:content por ítem cuando hay URL', () => {
    const slot = xSlotsOn('2026-11-30').find(s => s.kind === 'dolar')!
    const item = {
      ...slotItem(slot, dollarTweet(USD, '2026-11-30')),
      image: 'https://api.x/social-card/a.b.png',
    }
    const xml = renderXFeed([item], new Date('2026-11-30T14:00:00Z'))
    expect(xml).toContain('xmlns:media="http://search.yahoo.com/mrss/"')
    expect(xml).toContain(
      '<enclosure url="https://api.x/social-card/a.b.png" type="image/png" length="0"/>'
    )
    expect(xml).toContain('<media:content url="https://api.x/social-card/a.b.png"')
  })

  it('X: sin URL no hay enclosure', () => {
    const slot = xSlotsOn('2026-11-30').find(s => s.kind === 'dolar')!
    const xml = renderXFeed(
      [slotItem(slot, dollarTweet(USD, '2026-11-30'))],
      new Date('2026-11-30T14:00:00Z')
    )
    expect(xml).not.toContain('<enclosure')
  })

  it('LinkedIn: la tarjeta reemplaza a la OG image, y sin ella queda la OG image', () => {
    const post = LINKEDIN_POSTS[0]!
    const now = new Date('2026-11-30T14:00:00Z')
    expect(renderLinkedinFeed('2026-11-30', post, now, 'https://api.x/c.png')).toContain(
      '<enclosure url="https://api.x/c.png"'
    )
    expect(renderLinkedinFeed('2026-11-30', post, now)).toContain('/__og-image__/image')
  })
})

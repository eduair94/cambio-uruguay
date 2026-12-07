// Las guías «Cómo sacar la tarjeta X» (/como-sacar-tarjeta/<slug>).
//
// Lo que se vigila es lo que hace confiable a la página: que cada dato lleve la URL oficial de
// donde salió, que cada botón abra el sitio del emisor (o una tienda de aplicaciones o WhatsApp) y
// no otra cosa, que haya una guía por ficha y ninguna de más, que título y descripción entren en
// el SERP, y que la página dibuje las secciones en el orden prometido.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CARD_GUIDE_PLATFORM_HOSTS,
  CARD_GUIDES,
  cardGuideBySlug,
  cardGuideDescription,
  cardGuidePage,
  cardGuideSummaries,
  cardGuideTitle,
} from '../../server/utils/cardGuides'
import { BRAND_SUFFIX, MAX_DESCRIPTION, MAX_TITLE } from '../../utils/entityPages'
import {
  cardGuidePath,
  cardGuideSlugs,
  entityPagePath,
  entityPageSlugs,
  isCardGuideSlug,
} from '../../utils/entityPageSlugs'

const APP = join(__dirname, '..', '..')
const RESEARCH = JSON.parse(
  readFileSync(join(APP, '..', 'docs', 'app', 'data', 'card-guides-research.json'), 'utf8')
) as { cards: Array<{ id: string; slug: string }> }

const facts = (guide: (typeof CARD_GUIDES)[number]) => [
  ...guide.eligibility,
  ...guide.channels,
  ...guide.steps,
  ...guide.costs,
  ...(guide.timing ? [guide.timing] : []),
]

describe('una guía por ficha', () => {
  it('cubre exactamente las fichas de débito y de crédito', () => {
    expect(CARD_GUIDES.map(guide => guide.slug).sort()).toEqual([...cardGuideSlugs()].sort())
    expect(CARD_GUIDES).toHaveLength(
      entityPageSlugs('tarjetas-de-debito').length + entityPageSlugs('tarjetas-de-credito').length
    )
  })

  it('las dos familias no comparten un slug', () => {
    const slugs = cardGuideSlugs()
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('cada guía apunta a su propia ficha, con el mismo slug', () => {
    for (const guide of CARD_GUIDES) {
      const family = guide.kind === 'debito' ? 'tarjetas-de-debito' : 'tarjetas-de-credito'
      expect(entityPagePath(family, guide.id)).toBe(guide.fichaPath)
      expect(guide.fichaPath.endsWith(`/${guide.slug}`)).toBe(true)
    }
  })

  it('la guarda de la ruta acepta las guías y nada más', () => {
    for (const guide of CARD_GUIDES) expect(isCardGuideSlug(guide.slug)).toBe(true)
    expect(isCardGuideSlug('no-existe')).toBe(false)
    expect(isCardGuideSlug('constructor')).toBe(false)
    expect(cardGuideBySlug('no-existe')).toBeUndefined()
    expect(cardGuidePage('no-existe')).toBeUndefined()
  })

  it('el relevamiento guardado es el de las mismas tarjetas', () => {
    expect(RESEARCH.cards.map(card => card.slug).sort()).toEqual(
      CARD_GUIDES.map(guide => guide.slug).sort()
    )
  })
})

describe('cada dato lleva su fuente', () => {
  it.each(CARD_GUIDES.map(guide => [guide.slug, guide] as const))('%s', (_slug, guide) => {
    for (const fact of facts(guide)) {
      expect(fact.url).toMatch(/^https:\/\//)
      expect(() => new URL(fact.url)).not.toThrow()
    }
    expect(guide.officialSite).toMatch(/^https:\/\//)
    expect(guide.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(guide.summary.length).toBeGreaterThan(40)
    expect(guide.channels.length).toBeGreaterThan(0)
  })

  it('no publica las citas: viven sólo en el relevamiento', () => {
    expect(JSON.stringify(CARD_GUIDES)).not.toContain('"quote"')
    expect(JSON.stringify(CARD_GUIDES)).not.toContain('"audit"')
  })
})

describe('cada botón abre el sitio del emisor', () => {
  it.each(CARD_GUIDES.map(guide => [guide.slug, guide] as const))('%s', (_slug, guide) => {
    for (const channel of guide.channels) {
      expect(channel.href).toMatch(/^https:\/\//)
      const host = new URL(channel.href).hostname
      const allowed = [...guide.domains, ...CARD_GUIDE_PLATFORM_HOSTS]
      expect(
        allowed.some(domain => host === domain || host.endsWith(`.${domain}`)),
        `${channel.href} no es de ${allowed.join(', ')}`
      ).toBe(true)
      expect(channel.label.length).toBeGreaterThan(0)
      expect(['online', 'app', 'sucursal', 'telefono', 'whatsapp']).toContain(channel.type)
    }
  })
})

describe('título y descripción entran en el SERP', () => {
  it.each(CARD_GUIDES.map(guide => [guide.slug, guide] as const))('%s', (_slug, guide) => {
    expect(`${cardGuideTitle(guide)}${BRAND_SUFFIX}`.length).toBeLessThanOrEqual(MAX_TITLE)
    expect(cardGuideDescription(guide).length).toBeLessThanOrEqual(MAX_DESCRIPTION)
    expect(cardGuideDescription(guide)).toContain('Cómo sacar la tarjeta')
  })

  it('los títulos no se repiten', () => {
    const titles = CARD_GUIDES.map(cardGuideTitle)
    expect(new Set(titles).size).toBe(titles.length)
  })
})

describe('el modelo de la página', () => {
  it('pone el formulario en línea primero y no manda los dominios', () => {
    for (const guide of CARD_GUIDES) {
      const page = cardGuidePage(guide.slug)!
      const types = page.guide.channels.map(channel => channel.type)
      if (types.includes('online')) expect(types[0]).toBe('online')
      expect('domains' in page.guide).toBe(false)
    }
  })

  it('lista cada fuente una vez y enlaza a las otras guías del mismo tipo', () => {
    const page = cardGuidePage('prex')!
    expect(new Set(page.sources.map(source => source.url)).size).toBe(page.sources.length)
    expect(page.siblings.map(link => link.to)).not.toContain(cardGuidePath('prex'))
    for (const link of page.siblings) {
      const sibling = cardGuideBySlug(link.to.split('/').pop()!)!
      expect(sibling.kind).toBe('debito')
    }
    expect(page.rankingPath).toBe('/tarjetas-de-debito-uruguay')
    expect(page.checkedLabel).toBe('01/12/2026')
  })

  it('dice «del BROU» y no «de el BROU»', () => {
    expect(cardGuideDescription(cardGuideBySlug('brou-debito')!)).not.toContain('de el ')
  })

  it('el índice tiene una fila por guía, con el camino a cada una', () => {
    const rows = cardGuideSummaries()
    expect(rows).toHaveLength(CARD_GUIDES.length)
    for (const row of rows) {
      expect(row.path).toBe(cardGuidePath(row.slug))
      expect(row.ways.length).toBeGreaterThan(0)
    }
  })
})

describe('la página dibuja las secciones prometidas', () => {
  const source = readFileSync(join(APP, 'pages', 'como-sacar-tarjeta', '[tarjeta].vue'), 'utf8')
  const template = source.split('<script setup')[0] ?? ''

  it('en orden', () => {
    const order = [
      'guide.fichaPath',
      '<h1',
      'Dónde se pide',
      'Quién la puede sacar',
      'Paso a paso',
      'Cuánto cuesta sacarla y tenerla',
      'Cuánto tarda',
      'no publica',
      'Fuentes',
      'Relevado el {{ page.checkedLabel }} en las páginas oficiales',
      'page.rankingPath',
      'page.siblings',
    ]
    let at = -1
    for (const marker of order) {
      const next = template.indexOf(marker, at + 1)
      expect(next, marker).toBeGreaterThan(at)
      at = next
    }
  })

  it('numera los pasos con StepList, sin <ol> hecho a mano', () => {
    expect(template).toContain('<StepList>')
    expect(template).toContain('<StepListItem')
    expect(template).not.toMatch(/<ol[\s>]/)
  })

  it('abre cada enlace externo en otra pestaña sin pasarle la página', () => {
    const blanks = template.match(/target="_blank"/g) ?? []
    const rels = template.match(/rel="noopener noreferrer"/g) ?? []
    expect(blanks.length).toBeGreaterThan(5)
    expect(rels.length).toBe(blanks.length)
  })

  it('la ficha de cada familia enlaza a su guía', () => {
    for (const file of [
      'tarjetas-de-debito-uruguay/[tarjeta].vue',
      'tarjetas-de-credito-uruguay/[programa].vue',
    ]) {
      const ficha = readFileSync(join(APP, 'pages', file), 'utf8')
      expect(ficha).toContain('cardGuidePath(')
      expect(ficha).toContain('Cómo sacarla')
    }
  })
})

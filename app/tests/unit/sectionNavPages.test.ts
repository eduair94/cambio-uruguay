// @vitest-environment jsdom
import { existsSync, globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { holdLandingAt, holdScrollAt } from '~/utils/anchorHold'
import { listingSections } from '~/utils/listingSections'
import { EXTRA_LOCALES } from '~/utils/locales'
import { movilidadModelSections } from '~/utils/movilidadModelSections'

const APP = join(__dirname, '..', '..')
const read = (path: string) => readFileSync(join(APP, path), 'utf8')

/** Páginas cuyas entradas viven en un util; las demás las declaran en su <script>. */
const ENTRIES: Readonly<Record<string, string>> = {
  'pages/autos-usados-uruguay/[key].vue': 'utils/carSheetSections.ts',
  'pages/monopatines-electricos-uruguay/[modelo].vue': 'utils/movilidadModelSections.ts',
  'pages/bicicletas-electricas-uruguay/[modelo].vue': 'utils/movilidadModelSections.ts',
}
/** Anclas que están en el componente que dibuja la sección: su etiqueta en la página. */
const IN_COMPONENT: Readonly<Record<string, { tag: string; file: string }>> = {
  'property-insight-title': {
    tag: '<PropertyPriceInsight',
    file: 'components/property/PriceInsight.vue',
  },
  'sale-presale-title': {
    tag: '<PropertySalesPresale',
    file: 'components/property-sales/Presale.vue',
  },
  'sale-yield-title': {
    tag: '<PropertySalesRentability',
    file: 'components/property-sales/Rentability.vue',
  },
}
const pages = globSync('pages/**/*.vue', { cwd: APP })
  .map(path => path.replaceAll('\\', '/'))
  .filter(path => read(path).includes('<ListingSectionNav'))

const splitPage = (page: string) => {
  const source = read(page)
  const end = source.lastIndexOf('</template>')
  const start = source.indexOf('<template>')
  const template = source.slice(start, end).replace(/<!--[\s\S]*?-->/g, '')
  const script = source.slice(0, start) + source.slice(end)
  const entries = ENTRIES[page] ? read(ENTRIES[page]) : script
  return { template, entries }
}
const hrefs = (entries: string) =>
  [...entries.matchAll(/href:\s*'#([\w-]+)'/g)].map(match => match[1]!)
const position = (template: string, id: string) => {
  const own = template.search(new RegExp(`(?:\\bid|heading-id)="${id}"`))
  if (own >= 0) return own
  const child = IN_COMPONENT[id]
  if (!child) return -1
  expect(read(child.file)).toContain(`id="${id}"`)
  return template.indexOf(child.tag)
}

describe('las fichas con índice', () => {
  it('son las que se midieron largas', () => {
    expect(pages.length).toBeGreaterThanOrEqual(13)
    for (const page of Object.keys(ENTRIES)) expect(existsSync(join(APP, page))).toBe(true)
  })

  it.each(pages)('%s: cada entrada tiene su sección, en el mismo orden', page => {
    const { template, entries } = splitPage(page)
    const ids = hrefs(entries)
    expect(ids.length).toBeGreaterThanOrEqual(5)
    const at = ids.map(id => position(template, id))
    expect(ids.filter((_, index) => at[index] === -1)).toEqual([])
    expect(at).toEqual([...at].sort((a, b) => a - b))
  })

  it.each(pages)('%s: una sección condicional tiene su entrada condicional, y al revés', page => {
    const { template, entries } = splitPage(page)
    const wrong = hrefs(entries).filter(id => {
      if (IN_COMPONENT[id]) return false
      const at = position(template, id)
      // La etiqueta que contiene al ancla: ella misma, o la sección que la envuelve.
      const opening = template.lastIndexOf('<', at)
      const own = template.slice(opening, template.indexOf('>', at))
      const wrap = own.startsWith('<h2')
        ? template.slice(
            Math.max(
              ...['<section', '<VCard', '<EngravedHead'].map(tag =>
                template.lastIndexOf(tag, opening)
              )
            ),
            opening
          )
        : own
      const conditional = /\sv-(?:else-)?if="/.test(wrap.split(/>\s*</)[0]!)
      const entry = entries.slice(0, entries.indexOf(`'#${id}'`))
      const guarded = /(?:&&|\?)\s*\{\s*href:\s*$/.test(entry)
      return conditional !== guarded
    })
    expect(wrong).toEqual([])
  })

  it('ninguna corre el ancla por su cuenta: lo hace tokens.css para toda página con índice', () => {
    expect(read('assets/css/tokens.css')).toMatch(
      /:root:has\(\.listing-section-nav\)\s*\{\s*--cu-anchor-offset: 136px;/
    )
    expect(pages.filter(page => /scroll-margin-top/.test(read(page)))).toEqual([])
  })

  it('los textos del índice están en todos los idiomas del sitio', () => {
    const sectionNav = (file: string) =>
      Object.keys((JSON.parse(read(file)) as { sectionNav?: object }).sectionNav ?? {})
    const keys = sectionNav('i18n/locales/json/es.json')
    expect(keys.length).toBeGreaterThan(5)
    const others = [
      'i18n/locales/json/en.json',
      'i18n/locales/json/pt.json',
      ...EXTRA_LOCALES.map(locale => `i18n/extra/${locale.code}.json`),
    ]
    expect(others.filter(file => sectionNav(file).join() !== keys.join())).toEqual([])
  })
})

describe('las entradas', () => {
  it('lo que la ficha no tiene no figura', () => {
    const entry = { href: '#a', label: 'A' } as const
    expect(listingSections([0, null, undefined, '', false, entry])).toEqual([entry])
  })

  it('el modelo de monopatín o bicicleta responde con sus datos', () => {
    const full = movilidadModelSections({
      sellers: 3,
      fromUyu: 25_990,
      specs: [
        { label: 'Autonomía', value: '40 km' },
        { label: 'Velocidad', value: '25 km/h' },
        { label: 'Peso', value: '15 kg' },
      ],
      performance: [{ head: 'Unos 26 km en la calle' }],
      siblings: 4,
    })
    const notes = full.map(item => item.note?.replace(/\s/g, ' '))
    expect(notes.slice(0, 4)).toEqual([
      '3 vendedores, desde $ 25.990',
      'Autonomía: 40 km · Velocidad: 25 km/h',
      'Unos 26 km en la calle',
      '4 parecidos por precio',
    ])
    const bare = movilidadModelSections({
      sellers: 1,
      fromUyu: null,
      specs: [],
      performance: [],
      siblings: 0,
    })
    expect(bare.map(item => item.href)).toEqual(['#ofertas-title', '#comparar-title', '#preguntas'])
    expect(bare[0]!.note).toBe('1 vendedor')
  })
})

describe('un salto se sostiene mientras la página se acomoda', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  const setup = () => {
    vi.useFakeTimers()
    let resize = () => {}
    const disconnect = vi.fn(() => (resize = () => {}))
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(run: () => void) {
          resize = run
        }
        observe() {}
        disconnect = disconnect
      }
    )
    const target = document.createElement('h2')
    target.scrollIntoView = vi.fn()
    return { target, grow: () => resize(), disconnect }
  }

  it('vuelve a ubicarse si algo creció arriba, hasta que el lector toca la página', () => {
    const { target, grow } = setup()
    holdScrollAt(() => target)
    expect(target.scrollIntoView).toHaveBeenCalledTimes(1)
    grow()
    expect(target.scrollIntoView).toHaveBeenCalledTimes(2)
    window.dispatchEvent(new Event('wheel'))
    grow()
    expect(target.scrollIntoView).toHaveBeenCalledTimes(2)
  })

  it('suelta sola a los tres segundos', () => {
    const { target, grow, disconnect } = setup()
    holdScrollAt(() => target)
    vi.advanceTimersByTime(3000)
    grow()
    expect(disconnect).toHaveBeenCalled()
    expect(target.scrollIntoView).toHaveBeenCalledTimes(1)
  })

  describe('al abrir la página en un #ancla', () => {
    const at = (el: HTMLElement, top: number) => {
      el.style.scrollMarginTop = '136px'
      el.getBoundingClientRect = () => ({ top }) as DOMRect
    }

    it('se sostiene más que un salto: falta hidratar y pedir los datos', () => {
      const { target, grow } = setup()
      at(target, 206)
      holdLandingAt(() => target)
      vi.advanceTimersByTime(5000)
      grow()
      expect(target.scrollIntoView).toHaveBeenCalledTimes(2)
    })

    it('espera a la sección que todavía no llegó', () => {
      const { target, grow } = setup()
      let found: HTMLElement | null = null
      holdLandingAt(() => found)
      found = target
      grow()
      expect(target.scrollIntoView).toHaveBeenCalledTimes(1)
    })

    it('no trae de vuelta a quien ya se fue de ahí', () => {
      const { target, grow } = setup()
      at(target, -900)
      holdLandingAt(() => target)
      grow()
      expect(target.scrollIntoView).not.toHaveBeenCalled()
    })
  })
})

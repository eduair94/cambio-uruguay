// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { useCurrentSection } from '~/composables/useCurrentSection'
import { holdScrollAt } from '~/utils/anchorHold'
import { carSheetSections, joinFigures, type CarSheetSectionsInput } from '~/utils/carSheetSections'
import { currentSection } from '~/utils/listingSections'
import messages from '~/i18n/locales/json/es.json'
import { compileComponent, evaluateComponent, registerStubs } from './helpers/sfc'

const APP = join(__dirname, '..', '..')
const FULL: CarSheetSectionsInput = {
  description: true,
  price: { verdict: 'Por encima del mercado', cheaper: 8 },
  check: { declared: ['Deuda'], recalls: 1 },
  costs: { monthlyUyu: 14_337 },
  figures: ['seguridad', 'repuestos', 'consumo', 'medidas'],
  specs: { equipment: true },
  dealer: { low: 15_500, high: 16_800 },
  opportunity: true,
  ownership: { annualDrop: 0.081 },
  modelInfo: { videos: 4 },
  alternatives: { cars: 6 },
}
const plain = (text: string | null | undefined) => text?.replace(/\s/g, ' ')

describe('qué lleva el índice de la ficha', () => {
  it('cada entrada tiene su sección en la página, y en el mismo orden', () => {
    const page = readFileSync(join(APP, 'pages/autos-usados-uruguay/[key].vue'), 'utf8')
    const at = carSheetSections(FULL).map(item => page.indexOf(`id="${item.href.slice(1)}"`))
    expect(at).not.toContain(-1)
    expect(at).toEqual([...at].sort((a, b) => a - b))
  })

  it('la línea de cada una responde con el dato de este auto', () => {
    const notes = Object.fromEntries(
      carSheetSections(FULL).map(item => [item.href, plain(item.note)])
    )
    expect(notes['#precio']).toBe('Por encima del mercado · 8 iguales más baratos')
    expect(notes['#antes-de-senar']).toBe('Declara deuda · 1 campaña de retiro')
    expect(notes['#costos']).toBe('Unos $ 14.300 por mes')
    expect(notes['#automotora']).toBe('Pagaría entre US$ 15.500 y US$ 16.800')
    expect(notes['#valor']).toBe('8 % por año')
  })

  it('sin un dato no lo inventa, y la sección que no está no figura', () => {
    const bare = carSheetSections({
      ...FULL,
      description: false,
      price: null,
      check: { declared: [], recalls: 0 },
      costs: { monthlyUyu: null },
      figures: [],
      specs: null,
      dealer: null,
      opportunity: false,
      ownership: null,
      modelInfo: null,
      alternatives: null,
    })
    expect(bare.map(item => item.href)).toEqual(['#antes-de-senar', '#costos', '#automotora'])
    expect(bare.map(item => item.note).join(' ')).not.toMatch(/\d|null|undefined|NaN/)
  })

  it('un 0 km no manda a una automotora que toma usados ni a revisar papeles', () => {
    const fresh = carSheetSections({ ...FULL, isNew: true, check: { declared: [], recalls: 0 } })
    expect(fresh.map(item => item.href)).not.toContain('#automotora')
    expect(fresh.find(item => item.href === '#antes-de-senar')?.note).toBe(
      'Precio final, entrega y garantía'
    )
    expect(fresh.map(item => item.href)).toEqual(
      expect.arrayContaining(['#precio', '#costos', '#valor', '#modelo', '#alternativas'])
    )
  })

  it('en uno que ya no se ofrece no hay automotora ni pasos para señarlo', () => {
    const closed = carSheetSections({
      ...FULL,
      closed: true,
      check: { declared: ['Deuda'], recalls: 0 },
    })
    expect(closed.map(item => item.href)).not.toContain('#automotora')
    expect(closed.find(item => item.href === '#antes-de-senar')?.label).toBe(
      'Lo que decía el aviso'
    )
    expect(
      carSheetSections({ ...FULL, closed: true, check: null }).map(item => item.href)
    ).not.toContain('#antes-de-senar')
  })

  it('el nombre de la sección de medidas sale de los bloques que tiene', () => {
    const label = (figures: string[]) =>
      carSheetSections({ ...FULL, figures }).find(item => item.href === '#seguridad-y-medidas')
    expect(label(['seguridad', 'consumo', 'medidas'])).toMatchObject({
      label: 'Seguridad y medidas',
      note: 'También consumo',
    })
    expect(label(['repuestos'])).toMatchObject({ label: 'Repuestos', note: null })
    expect(joinFigures(['seguridad', 'consumo', 'medidas'])).toBe('Seguridad, consumo y medidas')
  })
})

describe('en qué sección se está', () => {
  it('es la última que ya pasó la línea de lectura', () => {
    expect(currentSection([300, 900, 1500], 160)).toBe(-1)
    expect(currentSection([-500, 150, 900], 160)).toBe(1)
    expect(currentSection([-900, null, -20], 160)).toBe(2)
    expect(currentSection([], 160)).toBe(-1)
  })

  describe('medida en la página', () => {
    const tops: Record<string, number> = {}
    const frame = () => new Promise(resolve => setTimeout(resolve, 40))
    let grow = () => {}
    let section: ReturnType<typeof useCurrentSection>
    let unmount = () => {}

    beforeEach(async () => {
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(run: () => void) {
            grow = run
          }
          observe() {}
          disconnect() {}
        }
      )
      Object.assign(tops, { a: 400, b: 900 })
      for (const id of Object.keys(tops)) {
        const el = document.createElement('section')
        el.id = id
        el.style.scrollMarginTop = '136px'
        el.getBoundingClientRect = () => ({ top: tops[id] }) as DOMRect
        document.body.append(el)
      }
      const app = createApp(
        defineComponent({
          setup() {
            section = useCurrentSection(() => [
              { href: '#a', label: 'A' },
              { href: '#b', label: 'B' },
            ])
            return () => null
          },
        })
      )
      app.mount(document.createElement('div'))
      unmount = () => app.unmount()
      await frame()
    })
    afterEach(() => {
      unmount()
      document.body.replaceChildren()
      vi.unstubAllGlobals()
    })

    it('al desplazarse, una vez por cuadro', async () => {
      expect(section.current.value).toBe(-1)
      Object.assign(tops, { a: -300, b: 136 })
      window.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('scroll'))
      await frame()
      expect(section.current.value).toBe(1)
    })

    it('cuando un bloque tardío corre las secciones sin que nadie desplace', async () => {
      Object.assign(tops, { a: 136, b: 700 })
      grow()
      await frame()
      expect(section.current.value).toBe(0)
    })

    it('la elegida se marca ya, y no se vuelve a medir hasta llegar', async () => {
      section.aim(1)
      window.dispatchEvent(new Event('scroll'))
      await frame()
      expect(section.current.value).toBe(1)
      section.release()
      await frame()
      expect(section.current.value).toBe(-1)
    })
  })
})

describe('SectionNav', () => {
  const items = carSheetSections(FULL)
  const current = ref(-1)
  const replace = vi.fn(() => Promise.resolve())
  const scrollToPageTop = vi.fn()
  const reveal = vi.fn()
  const aim = vi.fn((index: number) => void (current.value = index))
  const release = vi.fn()
  const holdLandingAt = vi.fn((_find: () => HTMLElement | null) => () => {})
  const landing = { hash: '', hydrating: false }
  const overflows = ref(false)
  const popup = (kind: string) =>
    defineComponent({
      props: { modelValue: Boolean },
      setup:
        (props, { slots }) =>
        () =>
          props.modelValue ? h('div', { 'data-popup': kind }, slots.default?.()) : null,
    })
  let host: HTMLElement
  let unmount = () => {}

  beforeEach(() => {
    current.value = -1
    overflows.value = false
    Object.assign(landing, { hash: '', hydrating: false })
    vi.clearAllMocks()
    mountNav()
  })
  function mountNav() {
    const nav = evaluateComponent(
      compileComponent('components/listing/SectionNav.vue', 'section-nav'),
      {
        useI18n: () => ({
          t: (key: string, params: Record<string, unknown> = {}) =>
            messages.sectionNav[key.split('.')[1] as keyof typeof messages.sectionNav].replace(
              /\{(\w+)\}/g,
              (_, name) => String(params[name])
            ),
        }),
        useRoute: () => ({ query: { ref: 'x' }, hash: landing.hash }),
        useNuxtApp: () => ({ isHydrating: landing.hydrating }),
        useRouter: () => ({ replace }),
        useOverlayHistory: () => {},
        useReturnFocus: () => () => {},
        useScrollEdges: () => ({ overflows, measure: () => {}, reveal, edgeFade: {} }),
        useCurrentSection: () => ({ current, aim, release }),
        document,
      },
      {
        'vuetify/components': { VBottomSheet: popup('sheet'), VDialog: popup('dialog') },
        '~/utils/overlayScroll': { whenScrollUnblocked: (run: () => void) => (run(), () => {}) },
        '~/utils/paginationScroll': { scrollToPageTop },
        '~/utils/anchorHold': { holdScrollAt, holdLandingAt },
      }
    )
    host = document.createElement('div')
    document.body.append(host)
    for (const item of items) {
      const target = document.createElement('section')
      target.id = item.href.slice(1)
      target.scrollIntoView = vi.fn()
      document.body.append(target)
    }
    const app = createApp({
      render: () => h(nav, { items, topLabel: 'Fotos y precio' }),
    })
    registerStubs(app)
    const slot = (tag: string) =>
      defineComponent({
        inheritAttrs: true,
        setup:
          (_p, { slots }) =>
          () =>
            h(tag, [slots.default?.(), slots.subtitle?.(), slots.append?.()]),
      })
    app.component('VBtn', slot('button'))
    app.component('VCard', slot('div'))
    app.component('VCardText', slot('div'))
    app.component('DialogHeader', slot('header'))
    app.component('RowList', slot('ul'))
    app.component('RowItem', slot('a'))
    app.mount(host)
    unmount = () => app.unmount()
  }
  afterEach(() => {
    unmount()
    document.body.replaceChildren()
  })

  const q = <T extends HTMLElement>(selector: string) => host.querySelector<T>(selector)!
  const settle = async () => {
    await nextTick()
    await nextTick()
  }

  it('todas las secciones están enlazadas en el HTML, sin abrir nada', () => {
    const links = [...host.querySelectorAll('.listing-section-nav__track a')]
    expect(links.map(link => link.getAttribute('href'))).toEqual(items.map(item => item.href))
  })

  it('la respuesta de cada una va en el HTML: el traductor nocturno sólo lee eso', () => {
    const links = [...host.querySelectorAll('.listing-section-nav__track a')]
    expect(links.map(link => link.getAttribute('title'))).toEqual(
      items.map(item => item.note ?? null)
    )
    // «En esta página» y «7 secciones» son dos textos: juntos no estaban en ninguna traducción.
    const parts = [...host.querySelectorAll('.listing-section-nav__count > span')]
    expect(parts.map(part => part.textContent)).toEqual([
      'En esta página',
      `${items.length} secciones`,
    ])
  })

  it('un enlace compartido abre en su sección; llegar navegando no la sostiene', () => {
    const open = (hash: string, hydrating: boolean) => {
      unmount()
      document.body.replaceChildren()
      Object.assign(landing, { hash, hydrating })
      holdLandingAt.mockClear()
      mountNav()
      return holdLandingAt.mock.calls[0]?.[0]
    }
    expect(open('#costos', true)?.()).toBe(document.getElementById('costos'))
    // Un ancla que no es de este índice no se toca.
    expect(open('#otra-cosa', true)?.()).toBeNull()
    expect(open('#costos', false)).toBeUndefined()
    expect(open('', true)).toBeUndefined()
  })

  it('dos toques rápidos en «siguiente» avanzan dos', async () => {
    const next = () => q('[data-testid="section-nav-next"]').click()
    next()
    await nextTick()
    next()
    await settle()
    expect(aim.mock.calls.map(([index]) => index)).toEqual([0, 1])
    expect(replace).toHaveBeenLastCalledWith(expect.objectContaining({ hash: items[1]!.href }))
    const scrolled = items.map(item => document.querySelector<HTMLElement>(item.href)!)
    expect(scrolled[1]!.scrollIntoView).toHaveBeenCalled()
    expect(release).toHaveBeenCalled()
  })

  it('dice dónde está y cuántas hay, y marca la misma en la fila', async () => {
    expect(q('.listing-section-nav__count').textContent).toContain(`${items.length} secciones`)
    current.value = 3
    await settle()
    expect(q('.listing-section-nav__count').textContent).toContain(`4 de ${items.length}`)
    expect(q('.listing-section-nav__where strong').textContent).toBe('Costos')
    expect(q('.listing-section-nav__track [aria-current]').textContent).toBe('Costos')
    expect(reveal).toHaveBeenCalledWith(q('.listing-section-nav__track [aria-current]'))
  })

  it('la flecha lleva a la siguiente, y en la última no está', async () => {
    const next = q('[data-testid="section-nav-next"]')
    expect(next.getAttribute('aria-label')).toBe('Siguiente: Descripción')
    next.click()
    await settle()
    const target = document.getElementById('descripcion')!
    expect(target.scrollIntoView).toHaveBeenCalled()
    expect(document.activeElement).toBe(target)
    // Reemplaza la dirección (Atrás sale de la ficha) y conserva los filtros de la búsqueda.
    expect(replace).toHaveBeenCalledWith({ query: { ref: 'x' }, hash: '#descripcion' })
    current.value = items.length - 1
    await settle()
    expect(q('[data-testid="section-nav-next"]')).toBeNull()
  })

  it('la lista trae todas con su respuesta; elegir una la cierra y salta', async () => {
    q('[data-testid="section-nav-open"]').click()
    await settle()
    const rows = [...host.querySelectorAll<HTMLElement>('[data-testid="section-nav-row"]')]
    expect(rows).toHaveLength(items.length)
    expect(plain(rows[3]!.textContent)).toContain('Unos $ 14.300 por mes')
    rows[3]!.click()
    await settle()
    expect(document.getElementById('costos')!.scrollIntoView).toHaveBeenCalled()
    expect(host.querySelector('[data-testid="section-nav-row"]')).toBeNull()
  })

  it('en escritorio, si la fila no entra, «Todas» abre la misma lista como diálogo', async () => {
    expect(q('[data-testid="section-nav-all"]')).toBeNull()
    overflows.value = true
    await settle()
    q('[data-testid="section-nav-all"]').click()
    await settle()
    expect(
      host.querySelectorAll('[data-popup="dialog"] [data-testid="section-nav-row"]')
    ).toHaveLength(items.length)
  })

  it('el primer renglón vuelve a las fotos y el precio', async () => {
    current.value = 4
    q('[data-testid="section-nav-open"]').click()
    await settle()
    q<HTMLElement>('a[href="#"]').click()
    await settle()
    expect(scrollToPageTop).toHaveBeenCalled()
    expect(replace).toHaveBeenCalledWith({ query: { ref: 'x' }, hash: '' })
  })
})

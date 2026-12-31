// DESIGN.md → "The Directory Frame Rule". Los directorios (filtros + grilla de resultados) cambian
// la columna de 1280 por un marco de 2200 que contiene a la página Y al riel, así el aire sobrante
// queda parejo a los dos lados (medido el 2026-11-22: a 2048 px /autos-usados-uruguay mostraba dos
// tarjetas por fila y 376 px vacíos por lado; el primer arreglo dejó el anuncio a 12 px del borde
// y el contenido a 28). Nada de esto se ve en CI, así que se lee el código fuente.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from '@vue/compiler-sfc'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..', '..')
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8')

/** Una página de lo que ya no se ofrece: su contenedor es `ClosedPage` y su directorio va en el slot. */
const CLOSED = (...directory: string[]) => ['components/closed/Page.vue', ...directory]

/** Cada página `wide` y dónde vive lo que marca `cu-listing` (la página o un componente suyo). */
const LAND = ['components/land/Directory.vue', 'components/cars/SidebarLayout.vue']

const WIDE: Record<string, readonly string[]> = {
  'pages/alquileres-uruguay/index.vue': ['components/rentals/Directory.vue'],
  // Los mismos directorios con un filtro puesto (25/12/2026, docs/app/PAGINAS_DE_BUSQUEDA.md).
  'pages/alquileres-uruguay/[busqueda].vue': ['components/rentals/Directory.vue'],
  'pages/oportunidades-compra-para-alquilar-uruguay.vue': [
    'components/property-sales/Directory.vue',
  ],
  'pages/apartamentos-en-pozo-uruguay.vue': ['components/property-sales/Directory.vue'],
  'pages/casas-en-venta/index.vue': ['components/property-sales/Directory.vue'],
  'pages/casas-en-venta/[zona].vue': ['components/property-sales/Directory.vue'],
  'pages/apartamentos-en-venta/index.vue': ['components/property-sales/Directory.vue'],
  'pages/apartamentos-en-venta/[zona].vue': ['components/property-sales/Directory.vue'],
  // Terrenos (26/12/2026): el directorio, sus oportunidades y sus páginas de búsqueda.
  'pages/terrenos-en-venta-uruguay/index.vue': LAND,
  'pages/oportunidades-terrenos-uruguay.vue': LAND,
  'pages/terrenos-en-venta/[zona].vue': LAND,
  'pages/chacras-en-venta/index.vue': LAND,
  'pages/campos-en-venta/index.vue': LAND,
  'pages/laptops-usadas-uruguay/index.vue': [
    'components/computadoras/Directory.vue',
    'components/computadoras/Results.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/laptops-usadas-uruguay/[busqueda].vue': [
    'components/computadoras/Directory.vue',
    'components/computadoras/Results.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/computadoras-usadas-uruguay/[busqueda].vue': [
    'components/computadoras/Directory.vue',
    'components/computadoras/Results.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/autos-usados-uruguay/en-[departamento].vue': [
    'components/cars/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/autos-usados-uruguay/index.vue': [
    'components/cars/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  // Los 0 km (23/12/2026): el mismo buscador, en su página.
  'pages/autos-0km-uruguay.vue': [
    'components/cars/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/oportunidades-autos-usados-uruguay.vue': ['components/cars/SidebarLayout.vue'],
  'pages/autos-chocados-y-con-deuda-uruguay.vue': ['components/cars/SidebarLayout.vue'],
  // Motos tomó la forma de autos el 23/11/2026: la misma columna de filtros + grilla.
  'pages/motos-usadas-uruguay/index.vue': [
    'components/motos/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/motos-usadas-uruguay/motos-[busqueda].vue': [
    'components/motos/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  // Computadoras nació con la forma de motos (2026-11-24): la misma columna de filtros + grilla.
  'pages/computadoras-usadas-uruguay/index.vue': [
    'components/computadoras/Directory.vue',
    'components/computadoras/Results.vue',
    'components/cars/SidebarLayout.vue',
  ],
  // Y sus oportunidades, con la forma de las de autos (24/11/2026).
  'pages/oportunidades-computadoras-usadas-uruguay.vue': ['components/cars/SidebarLayout.vue'],
  // Componentes de PC (23/12/2026), con la forma de equipos solares.
  'pages/componentes-pc-uruguay/index.vue': ['components/cars/SidebarLayout.vue'],
  // Cortadoras de césped y tractores (4/12/2026), con la forma de computadoras.
  'pages/cortadoras-de-cesped-uruguay/index.vue': [
    'components/cortacesped/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/cortadoras-de-cesped-uruguay/[busqueda].vue': [
    'components/cortacesped/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  // Consolas, tablets, monitores, relojes, lectores y proyectores (29/12/2026): la misma grilla.
  ...Object.fromEntries(
    [
      'pages/consolas-uruguay/index.vue',
      'pages/consolas-uruguay/[busqueda].vue',
      'pages/tablets-uruguay/index.vue',
      'pages/tablets-uruguay/[busqueda].vue',
      'pages/monitores-uruguay/index.vue',
      'pages/monitores-uruguay/[busqueda].vue',
      'pages/smartwatches-uruguay/index.vue',
      'pages/smartwatches-uruguay/[busqueda].vue',
      'pages/lectores-de-libros-uruguay/index.vue',
      'pages/lectores-de-libros-uruguay/[busqueda].vue',
      'pages/proyectores-uruguay/index.vue',
      'pages/cuatriciclos-uruguay/index.vue',
      'pages/cuatriciclos-uruguay/[busqueda].vue',
    ].map(file => [
      file,
      [
        'components/tecnologia/Page.vue',
        'components/tecnologia/Directory.vue',
        'components/cars/SidebarLayout.vue',
      ],
    ])
  ),
  // Casas contenedor y contenedores (26/12/2026): la misma grilla para dos ámbitos.
  'pages/casas-contenedor-uruguay.vue': [
    'components/contenedores/Page.vue',
    'components/contenedores/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/contenedores-uruguay.vue': [
    'components/contenedores/Page.vue',
    'components/contenedores/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  // Depósitos y galpones (26/12/2026): la misma grilla para alquilar y para comprar.
  'pages/depositos-y-galpones-en-alquiler-uruguay.vue': [
    'components/depositos/Page.vue',
    'components/depositos/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/depositos-y-galpones-en-venta-uruguay.vue': [
    'components/depositos/Page.vue',
    'components/depositos/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  // Equipos solares (21/12/2026), con la forma de cortadoras.
  'pages/paneles-solares-uruguay/equipos.vue': ['components/cars/SidebarLayout.vue'],
  // Repuestos (21/12/2026): una grilla para el directorio y para la página de cada marca.
  'pages/repuestos-de-autos-uruguay/index.vue': [
    'components/repuestos/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/repuestos-de-autos-uruguay/[marca].vue': [
    'components/repuestos/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/equipar-casa-uruguay/productos/index.vue': [
    'components/equipar/Directorio.vue',
    'components/equipar/ListaBar.vue',
  ],
  'pages/equipar-casa-uruguay/productos/[categoria]/[marca].vue': [
    'components/equipar/Directorio.vue',
    'components/ContentPage.vue',
  ],
  'pages/equipar-casa-uruguay/productos/[categoria]/index.vue': [
    'components/equipar/Directorio.vue',
    'components/equipar/ListaBar.vue',
  ],
  'pages/venta-viviendas-uruguay/index.vue': ['components/property-sales/Directory.vue'],
  'pages/oportunidades-inmobiliarias-uruguay.vue': [
    'pages/oportunidades-inmobiliarias-uruguay.vue',
  ],
  'pages/celulares-uruguay/index.vue': [
    'components/phones/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  'pages/celulares-uruguay/celulares-[busqueda].vue': [
    'components/phones/Directory.vue',
    'components/cars/SidebarLayout.vue',
  ],
  // Lo que ya no se ofrece de cada directorio (26/12/2026), con el mismo directorio adentro.
  'pages/monopatines-electricos-uruguay/vendidos.vue': CLOSED('components/equipar/Directorio.vue'),
  'pages/bicicletas-electricas-uruguay/vendidas.vue': CLOSED('components/equipar/Directorio.vue'),
  'pages/equipar-casa-uruguay/productos/vendidos.vue': CLOSED('components/equipar/Directorio.vue'),
  'pages/computadoras-usadas-uruguay/vendidas.vue': CLOSED(
    'components/computadoras/Results.vue',
    'components/cars/SidebarLayout.vue'
  ),
  'pages/autos-usados-uruguay/vendidos.vue': CLOSED(
    'components/cars/Directory.vue',
    'components/cars/SidebarLayout.vue'
  ),
  'pages/motos-usadas-uruguay/vendidas.vue': CLOSED(
    'components/motos/Directory.vue',
    'components/cars/SidebarLayout.vue'
  ),
  'pages/repuestos-de-autos-uruguay/vendidos.vue': CLOSED(
    'components/repuestos/Directory.vue',
    'components/cars/SidebarLayout.vue'
  ),
  'pages/cortadoras-de-cesped-uruguay/vendidas.vue': CLOSED(
    'components/cortacesped/Directory.vue',
    'components/cars/SidebarLayout.vue'
  ),
  'pages/alquileres-uruguay/alquilados.vue': CLOSED('components/rentals/Directory.vue'),
  'pages/venta-viviendas-uruguay/vendidas.vue': CLOSED('components/property-sales/Directory.vue'),
}

const DECLARES_WIDE = /definePageMeta\(\{[\s\S]*?\bwide:\s*true\b/
const LISTING_CLASS = /class="[^"]*\bcu-listing\b[^"]*"/

const layout = read('layouts/default.vue')
const [, scoped = ''] = layout.match(/<style scoped>([\s\S]*?)<\/style>/) ?? []
const [, unscoped = ''] = layout.match(/<style>([\s\S]*?)<\/style>/) ?? []

/** The declarations of the first rule whose selector is exactly `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return (
    css.match(
      new RegExp(`(?:^|[}{])\\s*(?:\\/\\*[\\s\\S]*?\\*\\/\\s*)*${escaped}\\s*\\{([^}]*)\\}`)
    )?.[1] ?? ''
  )
}

interface TemplateNode {
  type: number
  tag?: string
  props?: Array<{ type: number; name: string; value?: { content: string } }>
  children?: TemplateNode[]
}
const ELEMENT = 1
const ATTRIBUTE = 6

const templateRoots = (path: string): TemplateNode[] =>
  (parse(read(path)).descriptor.template?.ast?.children ?? []) as unknown as TemplateNode[]

/** El nombre con que Nuxt registra un componente: components/cars/SidebarLayout.vue → CarsSidebarLayout. */
const componentName = (path: string): string =>
  path
    .replace(/^components\/|\.vue$/g, '')
    .split(/[/-]/)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')

/**
 * ¿Alguno de estos nodos, tal como queda de hijo directo del <VContainer>, lleva `cu-listing`? Un
 * componente se mira por sus raíces; un <div> sin la clase corta todo lo que tiene adentro.
 */
function reachesFrame(
  nodes: readonly TemplateNode[],
  files: readonly string[],
  slotted: readonly TemplateNode[] = []
): boolean {
  return nodes.some(node => {
    if (node.type !== ELEMENT) return false
    const classes = node.props?.find(prop => prop.type === ATTRIBUTE && prop.name === 'class')
    if (classes?.value?.content.split(/\s+/).includes('cu-listing')) return true
    if (node.tag === 'template' || node.tag === 'ClientOnly' || node.tag === 'Suspense')
      return reachesFrame(node.children ?? [], files, slotted)
    if (node.tag === 'slot') return reachesFrame(slotted, files)
    const file = files.find(path => componentName(path) === node.tag)
    return file ? reachesFrame(templateRoots(file), files) : false
  })
}

function containerOf(nodes: readonly TemplateNode[]): TemplateNode | null {
  for (const node of nodes) {
    if (node.tag === 'VContainer') return node
    const inner = containerOf(node.children ?? [])
    if (inner) return inner
  }
  return null
}

function px(declarations: string, property: string): number | undefined {
  const value = declarations.match(new RegExp(`(?:^|;|\\s)${property}\\s*:\\s*([^;]+)`))?.[1]
  const number = value?.match(/(\d+)px/)?.[1]
  return number === undefined ? undefined : Number(number)
}

function vuePages(dir = 'pages'): string[] {
  return (readdirSync(join(ROOT, dir), { recursive: true }) as string[])
    .filter(file => file.endsWith('.vue'))
    .map(file => `${dir}/${file.replaceAll('\\', '/')}`)
}

describe('directorios con marco ancho', () => {
  it('sólo las páginas de la lista declaran `wide` (un directorio nuevo se suma acá)', () => {
    const declared = vuePages().filter(page => DECLARES_WIDE.test(read(page)))
    expect(declared.sort()).toEqual(Object.keys(WIDE).sort())
  })

  it.each(Object.entries(WIDE))('%s marca qué usa el ancho', (_page, files) => {
    expect(files.some(file => LISTING_CLASS.test(read(file)))).toBe(true)
  })

  // El layout corta a 1224 px todo HIJO DIRECTO del contenedor sin `cu-listing`. Repuestos la tenía
  // puesta, pero dentro de un <div> sin clase: tres tarjetas por fila y 800 px vacíos a la derecha en
  // una pantalla de 2560 (21/12/2026). Que la clase exista no alcanza: tiene que quedar a esa altura.
  it.each(Object.entries(WIDE))('%s la lleva un hijo directo del contenedor', (page, files) => {
    const components = files.filter(file => file.startsWith('components/'))
    // El contenedor es de la página o, en Ventas, del componente que ella monta.
    const container = [page, ...components]
      .map(file => containerOf(templateRoots(file)))
      .find(Boolean)
    // Lo que la página le pone adentro a su componente llega al contenedor por el slot.
    const slotted = templateRoots(page).flatMap(node => node.children ?? [])
    expect(reachesFrame(container?.children ?? [], components, slotted)).toBe(true)
  })

  it('la ficha de una venta es lectura: apaga el marco que hereda del directorio padre', () => {
    expect(read('pages/venta-viviendas-uruguay/[key].vue')).toMatch(
      /definePageMeta\(\{\s*wide:\s*false\s*\}\)/
    )
  })

  it('el layout enciende el marco con la meta de la ruta, en servidor y cliente', () => {
    expect(layout).toMatch(/'container_custom--wide':\s*wideOn/)
    expect(layout).toMatch(/const wideOn = computed\(\(\) => route\.meta\.wide === true\)/)
  })

  it('el marco contiene página y riel, centrado, con el riel a la distancia del texto', () => {
    const frame = rule(scoped, '.container_custom--wide')
    expect(px(frame, 'max-width')).toBe(2200)
    expect(rule(scoped, '.container_custom')).toMatch(/margin:\s*0 auto/)
    // El margen crece con la pantalla: + los 16 del <VContainer> da clamp(28px, 5vw, 80px), con
    // los 28 del teléfono de todo el sitio como piso (DESIGN.md → "The Page Brings Its Container").
    expect(frame).toMatch(/--frame-gutter:\s*clamp\(12px,\s*5vw - 16px,\s*64px\)/)
    expect(frame).toMatch(/padding-inline:\s*var\(--frame-gutter\)/)
    // Junto a la grilla del riel: sin scope y sólo desde 1280 (adRail.test.ts exige las dos cosas).
    // Del lado del riel no hay <VContainer>, así que el marco le suma esos 16.
    const media = unscoped.slice(unscoped.indexOf('@media (min-width: 1280px)'))
    const railGap = rule(media, '.container_custom.container_custom--wide.container_custom--rail')
    expect(railGap).toMatch(/padding-inline-end:\s*calc\(var\(--frame-gutter\) \+ 16px\)/)
  })

  it('un solo borde izquierdo: la lectura va a 1224 sin centrar, y el pie del layout también', () => {
    const tail = rule(scoped, '.layout-tail')
    const tailInner = px(tail, 'max-width')! - 2 * px(tail, 'padding-inline')!
    const reading = rule(
      unscoped,
      '.container_custom.container_custom--wide > .v-container > :not(.cu-listing, .page-crumbs)'
    )
    expect(px(reading, 'max-width')).toBe(tailInner)
    expect(reading).not.toMatch(/margin/)
    expect(rule(scoped, '.container_custom--wide .layout-tail')).toMatch(/margin-inline:\s*0\b/)
    expect(rule(unscoped, '.container_custom.container_custom--wide > .v-container')).toMatch(
      /max-width:\s*none/
    )
  })
})

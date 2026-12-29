// El mapa de alquileres y el filtro que comparte con la lista.
//
// Dos cosas que este test cuida, y las dos son defectos que el sitio ya tuvo en otras familias:
//
//  1. UN SOLO armado de filtro. Si el mapa armara el suyo, un filtro aplicado en la lista y no en
//     el mapa daría un mapa que muestra propiedades que la lista no lista — la misma clase de
//     contradicción que la home tuvo entre su meta description y su propio FAQ.
//  2. Los puntos NO viajan en el payload del SSR. Son hasta 3.000, y esta página se usa sobre todo
//     como lista: meterlos en el HTML le cobraría a todos el peso de una vista que abren algunos.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildRentalFilter, normalizeRentalQuery } from '../../utils/rentals'

const APP = join(__dirname, '..', '..')
const pagina = readFileSync(join(APP, 'components', 'rentals', 'Directory.vue'), 'utf8')
const mapa = readFileSync(join(APP, 'server', 'api', 'rentals', 'mapa.get.ts'), 'utf8')
const lista = readFileSync(join(APP, 'server', 'api', 'rentals', 'index.get.ts'), 'utf8')
// Since 2026-11-20 (P5) the list reaches `rentallistings` through its memo module: the filter, the
// aggregate call and the facet stages live there, the route only decorates the cards.
const datos = readFileSync(join(APP, 'server', 'utils', 'rentalDirectoryData.ts'), 'utf8')

describe('el filtro es uno solo', () => {
  it('las dos rutas lo piden a la misma función', () => {
    for (const route of [mapa, datos])
      expect(route).toMatch(
        /buildRentalFilter\(\s*query,\s*staleDays,\s*usdUyu,\s*serviceZones\s*\)/
      )
    // The neighbourhood-service filter is resolved the same way in both, or map and list diverge.
    for (const route of [mapa, datos])
      expect(route).toMatch(
        /serviceZones = query\.servicios\?\.length\s*\?\s*await loadRentalServiceZoneIds\(query\.servicios\)\s*:\s*undefined/
      )
  })

  it('lista, mapa, conteos y facetas comparan barrios sin distinguir mayúsculas ni tildes', () => {
    // The list route itself issues no aggregation: every one goes through the module's helper.
    expect(lista).not.toMatch(/\.aggregate\(/)
    expect(lista).toContain("from '../../utils/rentalDirectoryData'")
    for (const route of [mapa, datos]) {
      const queries =
        route.match(/RentalListingModel\.aggregate\(|return model\s*\.aggregate\(/g) || []
      const collations = route.match(/\.collation\(\s*RENTAL_COLLATION\s*\)/g) || []
      expect(queries.length).toBeGreaterThan(0)
      expect(collations).toHaveLength(queries.length)
    }
    const filters = readFileSync(join(APP, 'components', 'rentals', 'SearchFilters.vue'), 'utf8')
    expect(filters).toContain(':custom-filter="rentalTextMatches"')
  })

  it('filtra la vigencia de cada aviso antes de contar, filtrar y producir las facetas', () => {
    for (const route of [mapa, datos]) {
      expect(route).toContain('rentalPublicStages(')
      expect(route).not.toContain('.countDocuments(')
    }
    expect(lista).not.toContain('.countDocuments(')
    expect(datos).toContain('rentalPublicStages(nonLocation, staleDays, excluded)')
    expect(datos).toContain('rentalPublicStages(withoutNeighborhood, staleDays, excluded)')
  })

  it('la lista ya no arma el suyo a mano', () => {
    for (const source of [lista, datos])
      expect(source).not.toContain('nonLocation.propertyType = query.type')
  })

  it('los dos usan la misma ventana de frescura', () => {
    // La de lo publicado; sólo la página de lo que ya no se ofrece pasa otra.
    expect(mapa).toMatch(/const STALE_DAYS = RENTAL_STALE_DAYS\n/)
    expect(mapa).toContain('model: RentalListingModel, staleDays: STALE_DAYS')
    expect(datos).toContain('const staleDays = options.staleDays ?? RENTAL_STALE_DAYS')
  })
})

describe('buildRentalFilter', () => {
  const q = (over: Record<string, unknown> = {}) => normalizeRentalQuery(over)

  it('siempre excluye lo que dejó de publicarse', () => {
    const { filter } = buildRentalFilter(q(), 10)
    expect(filter.lastSeen).toBeTruthy()
  })

  it('el departamento entra en el filtro pero NO en el de las facetas', () => {
    // Contar el facet de departamento con el departamento aplicado dejaría "1" al lado de todos
    // los demás.
    const { filter, nonLocation } = buildRentalFilter(q({ department: 'Montevideo' }), 10)
    expect(filter.department).toBe('Montevideo')
    expect(nonLocation.department).toBeUndefined()
  })

  it('el filtro de varios portales mira la segunda fuente', () => {
    const { filter } = buildRentalFilter(q({ multi: '1' }), 10)
    expect(filter['sources.1']).toEqual({ $exists: true })
  })

  it('escapa lo que el usuario escribe, para que un paréntesis no rompa la consulta', () => {
    const { filter } = buildRentalFilter(q({ q: 'pocitos (frente)' }), 10)
    const [first, second] = filter.$and as Array<{ $or: Array<{ title: RegExp }> }>
    expect(first!.$or[0]!.title.test('Apartamento en Pocitos')).toBe(true)
    expect(second!.$or[0]!.title.source).toContain(String.raw`\(`)
    expect(second!.$or[0]!.title.test('Al frente')).toBe(false)
  })
})

describe('la página no manda los puntos en el SSR', () => {
  it('el mapa se pide sólo cuando alguien lo abre', () => {
    const at = pagina.indexOf('`rental-directory-map:')
    expect(at).toBeGreaterThan(-1)
    const bloque = pagina.slice(at, at + 400)
    expect(bloque).toContain('server: false')
    expect(bloque).toContain('immediate: false')
  })

  it('sigue los filtros una vez abierto', () => {
    const at = pagina.indexOf('`rental-directory-map:')
    const block = pagina.slice(at, at + 400)
    expect(block).toContain('watch([view, mapKey]')
    expect(block).toContain("if (view.value === 'mapa') void loadMap()")
  })

  it('reutiliza LocationsMap en vez de escribir otro mapa', () => {
    expect(pagina).toContain('<LocationsMap')
    expect(pagina).toContain(':popups="false"')
    expect(pagina).toContain('@marker-click=')
  })
})

/*
 * A pantalla completa el mapa era sólo mapa (5/12/2026): para cambiar un filtro había que salir, y
 * el panel de un punto quedaba DEBAJO de la capa de pantalla completa, o sea que tocar un punto no
 * mostraba nada. Lo que flota sobre el mapa va dentro de su marco, por el slot `overlay`.
 */
describe('el mapa a pantalla completa se puede usar', () => {
  const componente = readFileSync(join(APP, 'components', 'map', 'LocationsMap.vue'), 'utf8')
  const overlay = pagina.slice(
    pagina.indexOf('<template #overlay='),
    pagina.indexOf('</LocationsMap>')
  )

  it('la barra y el panel del punto viajan dentro del marco del mapa', () => {
    expect(overlay).toContain('<RentalsMapBar')
    expect(overlay).toContain('v-if="fullscreen"')
    expect(overlay).toContain('<MapPropertyDetail')
    expect(overlay).toContain(':fullscreen="fullscreen"')
    // Fuera del slot no queda otra copia del panel.
    expect(pagina.split('<MapPropertyDetail').length - 1).toBe(1)
    expect(componente).toContain('<slot name="overlay" :fullscreen="fullscreen"')
    expect(componente).toContain('data-map-layer')
  })

  it('los filtros se abren encima del mapa en cualquier ancho', () => {
    expect(pagina).toContain(':mobile="smAndDown || mapFullscreen"')
    expect(pagina).toContain('@filters="openMobileFilters"')
    expect(pagina).toContain('@remove="removeFilter"')
    expect(pagina).toContain('@fullscreen-change="onMapFullscreen"')
  })

  it('el mapa no se desmonta si un filtro lo deja sin puntos', () => {
    expect(pagina).toMatch(/referencePoint \|\| mapFullscreen\) &&\s+!mapError/)
  })

  it('cada punto lleva su precio escrito y los grupos van en un solo tono', () => {
    expect(pagina).toContain(
      'label: rentalTight(rentalMoney(point.price, point.currency, locale.value))'
    )
    expect(pagina).toContain('cluster-tone="brand"')
    expect(componente).toContain('if (b.label) return labelIcon(b, highlighted)')
    // Las mismas clases que el punto: pruebas y páginas encuentran un marcador por ellas.
    expect(componente).toContain('className: `casa-pin casa-pin--label${state}`')
    expect(componente).toContain("className: 'marker-cluster map-group-anchor'")
  })

  it('la entrada del historial sólo se repone si la navegación se quedó en la página', () => {
    expect(componente).toContain('if (to.path === from.path) historyPaused.value = false')
  })

  it('Atrás y Esc cierran primero lo que está encima', () => {
    expect(componente).toMatch(
      /useOverlayHistory\(\(\) => fullscreen\.value && !historyPaused\.value/
    )
    expect(componente).toContain('.v-dialog.v-overlay--active, .v-menu.v-overlay--active')
    expect(componente).toContain('event.defaultPrevented')
    expect(pagina).toContain("window.addEventListener('keydown', onMapEscape, true)")
    expect(pagina).toContain("window.removeEventListener('keydown', onMapEscape, true)")
  })
})

/**
 * Dos defectos que sólo se vieron con datos reales, a pantalla completa (5/12/2026):
 *
 *  - De 2.387 avisos de «Montevideo», tres traían el pin en Salto, Durazno y Treinta y Tres, y el
 *    encuadre sobre TODOS los marcadores mostraba el país con un solo grupo de 2.384. El mapa
 *    encuadra dentro de la caja de donde se busca (`utils/mapFit.ts`, `utils/uruguayBounds.ts`).
 *  - «Presupuesto mensual máximo ($): 35.000» salía en dos renglones dentro de la barra, porque
 *    la regla global deja partir el texto de un chip. El renglón de chips se desliza: no parte.
 */
describe('el mapa encuadra donde se busca', () => {
  const componente = readFileSync(join(APP, 'components', 'map', 'LocationsMap.vue'), 'utf8')
  // La barra es la común de los mapas de avisos; la de alquileres le pone sus textos.
  const barra = readFileSync(join(APP, 'components', 'directory', 'MapBar.vue'), 'utf8')
  const barraAlquileres = readFileSync(join(APP, 'components', 'rentals', 'MapBar.vue'), 'utf8')

  it('la página le dice al mapa la caja del departamento elegido', () => {
    expect(pagina).toContain(':fit-within="mapFitBox"')
    expect(pagina).toContain('uruguayFitBox(mapParams.value.department)')
    // Cambiar de departamento vuelve a encuadrar: la caja sola no mueve la cámara.
    expect(pagina).toMatch(/const mapFitKey = computed\(\(\) => \{\s+const \{ department,/)
  })

  it('el mapa encuadra con los de adentro y, si no hay ninguno, con todos', () => {
    expect(componente).toContain('boundsWithin([...props.branches, ...zones], props.fitWithin)')
    expect(componente).toMatch(/if \(within\) \{\s+bounds = L\.latLngBounds\(/)
    expect(componente).toMatch(/\} else \{\s+bounds = cluster\.getBounds\(\)/)
  })

  it('los chips de la barra van en un renglón que se desliza', () => {
    expect(barra).toContain('class="map-bar__chips text-no-wrap"')
    const rule = barra.slice(barra.indexOf('.map-bar__chips > .v-chip {'))
    expect(rule.slice(0, rule.indexOf('}'))).not.toContain('max-width')
    expect(barra).toMatch(/\.map-bar__chips \{[^}]*overflow-x: auto/)
    // Alquileres no dibuja una barra propia: usa la común, con la clase que mide su página.
    expect(barraAlquileres).toContain('<DirectoryMapBar')
    expect(barraAlquileres).toContain('class="rental-map-bar"')
    expect(barraAlquileres).not.toContain('<style')
  })

  it('al cambiar de tamaño vuelve a encuadrar, salvo que alguien haya movido el mapa', () => {
    // El encuadre recuerda su caja y dónde dejó la cámara.
    expect(componente).toMatch(/hasFitted = true\s+frameOn\(bounds\)/)
    expect(componente).toContain('framed = { bounds, center: map.unproject(middle, zoom), zoom }')
    // La pregunta va antes de medir el lienzo nuevo, y el encuadre nuevo no se anima.
    expect(componente).toMatch(
      /const reframe = cameraUnmoved\(\)\s+map\.invalidateSize\(\)\s+if \(reframe && framed\) frameOn\(framed\.bounds, false\)/
    )
    // Mismo zoom y el centro a pocos píxeles: si no, la vista es de quien la eligió.
    expect(componente).toContain('map.getZoom() !== framed.zoom) return false')
    // Elegir un punto a mano tampoco se pisa.
    expect(componente).toMatch(
      /hasFitted = true\s+framed = null\s+map\.setView\(\[point\.lat, point\.lng\], zoom/
    )
  })

  it('en escritorio la barra se ensancha sin meterse debajo del panel del aviso', () => {
    expect(barra).toMatch(/@media \(min-width: 1280px\) \{\s+\.map-bar \{\s+max-width: 720px;/)
    // 12 de margen + 720 de barra tiene que terminar antes de donde empieza el panel a 1.280 px.
    const detalle = readFileSync(
      join(APP, 'components', 'rentals', 'MapPropertyDetail.vue'),
      'utf8'
    )
    const ancho = Number(/width: min\((\d+)px, calc\(100% - 72px\)\)/.exec(detalle)?.[1])
    expect(ancho).toBeGreaterThan(0)
    expect(12 + 720).toBeLessThan(1280 - 12 - ancho)
  })
})

describe('lo que el mapa no puede mostrar, lo dice', () => {
  it('la respuesta separa el total de las que tienen coordenada', () => {
    expect(mapa).toContain('located: locatedCount')
    expect(mapa).toContain('shown: points.length')
  })

  it('la página avisa cuándo hay propiedades sin ubicación', () => {
    expect(pagina).toContain("t('mapCoverage'")
    expect(pagina).toContain('located: numberFormat(mapData.located)')
    expect(pagina).toContain('total: numberFormat(mapData.total)')
  })

  it('descarta el 0,0 que los feeds usan como nulo', () => {
    // Cae en el Golfo de Guinea y arrastraría el encuadre del mapa a África.
    expect(mapa).toContain('lat === 0 && lng === 0')
  })
})

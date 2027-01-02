import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * «Atrás cierra el popup» (composables/useOverlayHistory.ts, utils/overlayHistory.ts). Medido en
 * producción el 4/12/2026: con ocho paneles distintos de /alquileres-uruguay abiertos, Atrás sacaba
 * de la página en los ocho. Dos cosas se vigilan acá:
 *
 *  1. ADOPTION: los popups de alquileres que lo usan. Si alguien saca la llamada, vuelve el defecto
 *     sin que nada se ponga rojo (Atrás «funciona», sólo que te lleva a otra página).
 *  2. Todo archivo que llama a `useOverlayHistory` apaga el `closeOnBack` de Vuetify en cada
 *     diálogo que abre: con los dos mecanismos a la vez, un mismo Atrás lo manejan dos y el router
 *     retrocede de más (overlays.md, riesgo 2).
 *
 * Los menús chicos anclados (VMenu, búsquedas recientes, ⋮) NO lo usan a propósito. La lista de un
 * campo sí en el teléfono, donde es un popup: composables/usePhonePopup.ts, phonePicker.test.ts.
 */
const APP = join(__dirname, '..', '..')

const ADOPTION: readonly string[] = Object.freeze([
  'components/rentals/SearchFilters.vue',
  'components/rentals/zones/Picker.vue',
  'components/rentals/SavedPanel.vue',
  'components/rentals/RentalAlertDialog.vue',
  'components/rentals/AvailabilityReport.vue',
  'components/media/PhotoViewer.vue',
  'components/rentals/Directory.vue',
  // El mapa a pantalla completa de todas las páginas que lo usan (alquileres, ventas, descuentos…).
  'components/map/LocationsMap.vue',
  // Condiciones y avisos de /descuentos-con-tarjeta-uruguay: Atrás sacaba de la página (20/12/2026).
  'components/bankos/OfferConditionsDialog.vue',
  'components/bankos/DiscountAlertsDialog.vue',
  // El popup de compartir de todo el sitio: mismo defecto, medido en descuentos.
  'components/ShareButtons.vue',
  // Las conversaciones del asistente: sobre el chat a pantalla completa, Atrás cierra sólo la lista.
  'components/assistant/Chats.vue',
  // El índice de una ficha larga en el celular: Atrás cierra la lista, no la ficha.
  'components/listing/SectionNav.vue',
  // Los filtros de los demás directorios (salvo los que escriben la dirección al elegir), los de
  // ventas y los de oportunidades.
  'components/directory/FilterPanel.vue',
  'components/property-sales/SearchFilters.vue',
  'components/property-opportunities/Filters.vue',
])

/** Lo usan sin ser un overlay de Vuetify: no hay `closeOnBack` que apagar. */
const WITHOUT_VUETIFY_OVERLAY: Readonly<Record<string, string>> = Object.freeze({
  'components/rentals/Directory.vue':
    'El detalle del mapa es un <aside> (MapPropertyDetail): en el celular se ve como una hoja.',
  'components/map/LocationsMap.vue':
    'La pantalla completa es el propio marco del mapa llevado a <body> con CSS, no un diálogo.',
})

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

const files = ['components', 'pages', 'layouts']
  .flatMap(dir => vueFiles(join(APP, dir)))
  .map(file => ({
    name: relative(APP, file).replace(/\\/g, '/'),
    text: readFileSync(file, 'utf8')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/^\s*\/\/.*$/gm, ''),
  }))
const byName = new Map(files.map(file => [file.name, file.text]))
const callers = files.filter(({ text }) => /\buseOverlayHistory\(/.test(text))

/** Las etiquetas de apertura de VDialog / VBottomSheet, con atributos que pueden traer `=>`. */
function overlayTags(text: string): string[] {
  const tags: string[] = []
  const opening = /<(?:VDialog|VBottomSheet)\b/g
  for (let match = opening.exec(text); match; match = opening.exec(text)) {
    let quote = ''
    let end = match.index
    for (; end < text.length; end++) {
      const char = text[end]
      if (quote) {
        if (char === quote) quote = ''
      } else if (char === '"' || char === "'") quote = char
      else if (char === '>') break
    }
    tags.push(text.slice(match.index, end + 1))
  }
  return tags
}
/** `<component :is="mobile ? VDialog : 'div'" v-bind="dialogProps">`: las props van en el script. */
const dynamicDialog = (text: string) => /:is="[^"]*\bVDialog\b/.test(text)

describe('Atrás cierra el popup', () => {
  it('cada popup de la lista llama a useOverlayHistory', () => {
    const missing = ADOPTION.filter(name => !/\buseOverlayHistory\(/.test(byName.get(name) ?? ''))
    expect(missing).toEqual([])
  })

  it('cada uno apaga el closeOnBack de Vuetify en sus diálogos', () => {
    const offenders = callers.flatMap(({ name, text }) => {
      const loose = overlayTags(text)
        .filter(tag => !/:close-on-back="false"/.test(tag))
        .map(tag => `${name}: ${tag.split('\n')[0]}`)
      if (dynamicDialog(text) && !/closeOnBack:\s*false/.test(text))
        loose.push(`${name}: <component :is="…VDialog…"> sin closeOnBack: false`)
      return loose
    })
    expect(offenders).toEqual([])
  })

  // Un velo de carga no es un popup: con el closeOnBack de Vuetify (prendido por defecto), Atrás
  // mientras la lista cargaba se anulaba y la dirección quedaba donde estaba (22/12/2026).
  it('un VOverlay contenido (velo de carga) no se come el Atrás', () => {
    const veils = files.flatMap(({ name, text }) =>
      text
        .split('<VOverlay\n')
        .slice(1)
        .map(rest => rest.split(/\n *>/, 1)[0]!)
        .filter(tag => /^ *contained\b/m.test(tag))
        .map(tag => ({ name, free: /:close-on-back="false"/.test(tag) }))
    )
    expect(veils.length).toBeGreaterThan(0)
    expect(veils.filter(veil => !veil.free).map(veil => veil.name)).toEqual([])
  })

  it('quien lo llama abre un diálogo, o dice por qué no hace falta', () => {
    const bare = callers
      .filter(({ text }) => !overlayTags(text).length && !dynamicDialog(text))
      .map(({ name }) => name)
      .filter(name => !WITHOUT_VUETIFY_OVERLAY[name])
    expect(bare).toEqual([])
  })

  it('las listas no guardan archivos que ya no existen o que ya no lo llaman', () => {
    const names = new Set(callers.map(({ name }) => name))
    expect(ADOPTION.filter(name => !byName.has(name))).toEqual([])
    expect(Object.keys(WITHOUT_VUETIFY_OVERLAY).filter(name => !names.has(name))).toEqual([])
  })

  it('el visor de fotos de alquileres es el compartido, así cubre tarjeta, mapa y ficha', () => {
    const viewers = ['components/property/PhotoLightbox.vue', 'components/property/PhotoGrid.vue']
    expect(viewers.filter(name => !/<MediaPhotoViewer\b/.test(byName.get(name) ?? ''))).toEqual([])
  })

  // Con el cajón abierto, su entrada del historial es la actual: quien escribe la dirección en cada
  // elección la pisaba, y el cajón se cerraba solo o la dirección quedaba sin filtros.
  it('un panel de filtros que escribe la dirección al elegir lo dice con writes-url', () => {
    const panel = /<DirectoryFilterPanel\b(?:[^>"]|"[^"]*")*>/g
    const offenders = files
      .filter(({ text }) => /\b(?:usePreciosQuerySync|syncQuery|replaceUrlInPlace)\(/.test(text))
      .flatMap(({ name, text }) => (text.match(panel) ?? []).map(tag => ({ name, tag })))
    expect(offenders.length).toBeGreaterThan(0)
    expect(offenders.filter(({ tag }) => !/\swrites-url\b/.test(tag)).map(o => o.name)).toEqual([])
  })
})

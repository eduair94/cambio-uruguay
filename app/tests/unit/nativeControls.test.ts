import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * UN CONTROL HECHO A MANO DONDE VUETIFY YA TIENE EL COMPONENTE ES DEUDA.
 *
 * Pedido del dueño del sitio (2026-11-30), a continuación del de las tablas: auditar los elementos
 * «inferiores» que se pueden reemplazar por lo que da la biblioteca, conservando el aspecto del
 * sitio con los ajustes del propio framework (`utils/vuetifyDefaults.ts`) y no con CSS por página.
 *
 * Un `<select>`, un `<input>`, un `<textarea>`, un `<button>` o una `<table>` escritos a mano traen
 * cada uno su hoja de estilos, su foco, su estado deshabilitado y su modo oscuro, y ninguno queda
 * igual al del resto del sitio. El componente de Vuetify trae todo eso resuelto una vez:
 *
 *   <select>    → VSelect (o VAutocomplete si la lista es larga)
 *   <input>     → VTextField, VCheckbox, VSwitch, VRadioGroup, VSlider
 *   <textarea>  → VTextarea
 *   <button>    → VBtn; un grupo excluyente, VBtnToggle o VChipGroup
 *   <table>     → VDataTable para registros (ordena y se apila sola en el teléfono) o VTable
 *
 * QUÉ MIDE. Lee el `<template>` de cada .vue (sin comentarios) y cuenta esas cinco etiquetas. El
 * `<input type="hidden">` no cuenta. Dos listas, y entre las dos tienen que dar EXACTAMENTE lo que
 * hay:
 *
 *   - `DEBT`: lo que falta reemplazar. Sólo puede bajar: un control nativo nuevo pone esto en rojo,
 *     y uno reemplazado también, hasta que se borre de la lista.
 *   - `KEEP`: lo que se queda nativo A PROPÓSITO, con el motivo escrito al lado. El motivo es la
 *     entrada: «todavía no se hizo» no es un motivo y va en `DEBT`.
 *
 * No mide `<details>`: eso lo decidió el dueño el 2026-11-30 (todo plegable es un VExpansionPanel,
 * con el contenido en el HTML por `eager`) y lo vigila `collapsiblesVuetify.test.ts`, con los tres
 * menús desplegables que siguen siendo `<details>` y por qué. Lo que se resignó a sabiendas: abrir
 * antes de hidratar y que el buscador del navegador despliegue un panel cerrado.
 *
 * Para regenerar las listas después de un barrido: contar con el mismo criterio que `audit()`.
 */
const APP = join(__dirname, '..', '..')

type Kind = 'select' | 'textarea' | 'input' | 'button' | 'table'

const PATTERNS: Readonly<Record<Kind, RegExp>> = {
  select: /<select\b/g,
  textarea: /<textarea\b/g,
  input: /<input(?=[\s/>])(?![^>]*\stype="hidden")/g,
  button: /<button\b/g,
  table: /<table\b/g,
}

const DEBT: Readonly<Record<Kind, Readonly<Record<string, number>>>> = {
  select: {
    'components/rentals/AnalysisMap.vue': 3,
    'components/rentals/MarketDetails.vue': 1,
    'components/rentals/PriceEstimator.vue': 8,
    'components/rentals/ZoneComparison.vue': 1,
    'pages/analisis-alquileres-uruguay.vue': 5,
    'pages/inmobiliarias-uruguay/index.vue': 2,
  },
  textarea: {
    'pages/alquilar-en-uruguay.vue': 1,
    'pages/reclamo-sodimac-compra-cancelada.vue': 1,
  },
  input: {
    'components/casa/HowItWorks.vue': 1,
    'components/emprendimientos/EmprendimientosForm.vue': 1,
    'components/feedback/FeedbackForm.vue': 3,
    'components/LocationPopup.vue': 1,
    'components/NewsletterSignup.vue': 1,
    'components/rentals/BudgetPlanner.vue': 4,
    'components/rentals/feedback/MicroSurvey.vue': 3,
    'components/rentals/PriceEstimator.vue': 2,
    'components/rentals/ReferenceAddress.vue': 1,
    'components/SearchPalette.vue': 1,
    'components/TopicSubscribe.vue': 1,
    'components/usefulApps/UsefulAppsKit.vue': 1,
    'pages/alquileres/[key].vue': 1,
    'pages/analisis-alquileres-uruguay.vue': 4,
    'pages/buscar.vue': 1,
    'pages/cuanto-gastar-en-un-sommier-uruguay.vue': 2,
    'pages/equipar-casa-uruguay/index.vue': 3,
    'pages/inmobiliarias-uruguay/index.vue': 1,
    'pages/opinion-alquileres.vue': 4,
    'pages/pizarra.vue': 1,
    'pages/primer-alquiler-uruguay.vue': 3,
  },
  button: {
    'components/analysis/MovesTimeline.vue': 1,
    'components/armadores/PriceLadder.vue': 1,
    'components/AssistantChat.vue': 2,
    'components/cars/compare/PriceChart.vue': 1,
    'components/cars/DirectoryMarket.vue': 4,
    'components/cars/SellerPhone.vue': 1,
    'components/casa/HowItWorks.vue': 2,
    'components/feedback/FeedbackForm.vue': 1,
    'components/feedback/PageHelpful.vue': 2,
    'components/feedback/ReviewAsk.vue': 1,
    'components/Footer.vue': 2,
    'components/LanguageHint.vue': 1,
    'components/listing/PresentationButton.vue': 1,
    'components/listing/PresentationPlayer.vue': 2,
    'components/media/PhotoViewer.vue': 1,
    'components/MemoryMonitor.vue': 3,
    'components/mercadoIt/SearchPanel.vue': 1,
    'components/MobileNavList.vue': 1,
    'components/movilidad/MovilidadCompareTable.vue': 1,
    'components/movilidad/MovilidadCompareTray.vue': 1,
    'components/PreciosSortTh.vue': 1,
    'components/property-opportunities/OpportunityCard.vue': 1,
    'components/property-sales/ListingCard.vue': 1,
    'components/property/Description.vue': 1,
    'components/property/PhotoCarousel.vue': 3,
    'components/property/PhotoGrid.vue': 1,
    'components/PwaInstallAction.vue': 1,
    'components/rentals/AnalysisMap.vue': 4,
    'components/rentals/feedback/MicroSurvey.vue': 2,
    'components/rentals/PriceEstimator.vue': 2,
    'components/rentals/ReferenceAddress.vue': 1,
    'components/rentals/RentalJourney.vue': 1,
    'components/rentals/RentalPhotoFacts.vue': 1,
    'components/rentals/SearchFilters.vue': 1,
    'components/rentals/ZoneComparison.vue': 2,
    'components/rentals/zones/Explorer.vue': 2,
    'components/SavingsHighlight.vue': 1,
    'components/TableTools.vue': 1,
    'components/usefulApps/UsefulAppsFilters.vue': 1,
    'components/videos/Embed.vue': 1,
    'pages/alquiler-ideal-uruguay.vue': 1,
    'pages/analisis-alquileres-uruguay.vue': 1,
    'pages/autos-usados-uruguay/[key].vue': 1,
    'pages/clonacion-de-tarjetas-uruguay.vue': 1,
    'pages/comisiones-de-transferencia-uruguay.vue': 1,
    'pages/comparar-autos-usados-uruguay.vue': 1,
    'pages/conviene-pasar-dolares-a-pesos-uruguay.vue': 1,
    'pages/cuanto-gastar-en-un-sommier-uruguay.vue': 1,
    'pages/cuenta/sin-publicidad.vue': 1,
    'pages/derechos-consumidor-compras-online.vue': 1,
    'pages/empresas.vue': 1,
    'pages/estafas-uruguay.vue': 1,
    'pages/index.vue': 1,
    'pages/mejores-bancos-uruguay.vue': 6,
    'pages/mejores-prestamos-uruguay.vue': 6,
    'pages/motos-usadas-uruguay/aviso/[key].vue': 1,
    'pages/motos-usadas-uruguay/index.vue': 3,
    'pages/origen-del-trafico.vue': 1,
    'pages/pizarra.vue': 2,
    'pages/problemas-con-la-aduana-uruguay.vue': 2,
    'pages/reclamo-sodimac-compra-cancelada.vue': 1,
    'pages/sillas-escritorio-uruguay/[slug].vue': 1,
    'pages/sillas-escritorio-uruguay/index.vue': 4,
    'pages/tarjetas-de-debito-uruguay/index.vue': 1,
  },
  table: {
    'components/cars/compare/EvidenceTable.vue': 1,
    'components/chairs/ChairMarketDirectory.vue': 1,
    'components/computadoras/PartsBreakdown.vue': 1,
    'components/computadoras/ReportTable.vue': 1,
    'components/ine/McpDemo.vue': 1,
    'components/LongformArticle.vue': 1,
    'components/movilidad/MovilidadCompareTable.vue': 1,
    'components/moving/ProviderRow.vue': 1,
    'components/property-sales/Comparison.vue': 1,
    'components/rentals/AnalysisMap.vue': 1,
    'components/rentals/MarketDetails.vue': 4,
    'components/rentals/PriceEstimator.vue': 1,
    'components/rentals/SavedPanel.vue': 1,
    'components/rentals/zones/PriceImpact.vue': 2,
    'components/watchlist/WatchlistBoard.vue': 1,
    'components/watchlist/WatchlistCards.vue': 1,
    'pages/alquilar-sin-recibo-de-sueldo.vue': 1,
    'pages/alquiler-ideal-uruguay.vue': 1,
    'pages/analisis-alquileres-uruguay.vue': 1,
    'pages/analiticas.vue': 1,
    'pages/apostillar-un-documento-uruguay.vue': 2,
    'pages/autos-usados-uruguay/comparar.vue': 1,
    'pages/banco-o-casa-de-cambio-uruguay.vue': 1,
    'pages/casa/[origin]/[intent].vue': 6,
    'pages/certificado-de-antecedentes-judiciales-uruguay.vue': 2,
    'pages/coeficiente-de-reajuste-de-alquileres-uruguay.vue': 1,
    'pages/comparativas/[familia]/[par].vue': 2,
    'pages/comprar-auto-con-deuda-uruguay.vue': 1,
    'pages/computadoras-usadas-uruguay/aviso/[slug].vue': 1,
    'pages/conviene-comprar-en-cuotas.vue': 3,
    'pages/conviene-pagar-todo-con-credito-uruguay.vue': 2,
    'pages/conviene-pasar-dolares-a-pesos-uruguay.vue': 1,
    'pages/couriers-uruguay/[courier].vue': 2,
    'pages/cuanto-gastar-en-un-sommier-uruguay.vue': 2,
    'pages/cuanto-vale-una-milla-itau-uruguay.vue': 2,
    'pages/cuenta-remunerada-uruguay.vue': 5,
    'pages/declarar-compra-exterior-uruguay.vue': 2,
    'pages/declarar-dinero-en-efectivo-uruguay.vue': 1,
    'pages/denunciar-ruidos-molestos-uruguay.vue': 6,
    'pages/descuento-de-iva-con-tarjeta-uruguay.vue': 1,
    'pages/descuentos-con-tarjeta-uruguay/[banco].vue': 2,
    'pages/descuentos-con-tarjeta-uruguay/index.vue': 2,
    'pages/descuentos-con-tarjeta-uruguay/rubro/[rubro].vue': 1,
    'pages/donde-te-entregan-el-paquete-uruguay.vue': 1,
    'pages/envio-directo-o-casillero-uruguay.vue': 1,
    'pages/facturar-en-monotributo-uruguay.vue': 4,
    'pages/feriados-2027-uruguay.vue': 1,
    'pages/franquicia-aduana-uruguay.vue': 2,
    'pages/grabacion-sin-consentimiento-uruguay.vue': 3,
    'pages/guias/[slug].vue': 1,
    'pages/herramientas/calculadora-aguinaldo.vue': 1,
    'pages/herramientas/calculadora-subsidio-por-enfermedad.vue': 1,
    'pages/herramientas/costo-de-vida.vue': 1,
    'pages/importar/[categoria].vue': 1,
    'pages/impuesto-a-las-trasmisiones-patrimoniales-uruguay.vue': 3,
    'pages/impuesto-autos-electricos-uruguay.vue': 2,
    'pages/impuesto-temu-uruguay.vue': 1,
    'pages/licencia-de-la-construccion-uruguay.vue': 3,
    'pages/me-cobran-algo-que-no-autorice.vue': 1,
    'pages/motos-usadas-uruguay/comparar.vue': 1,
    'pages/pensiones-estudiantiles-uruguay.vue': 3,
    'pages/pizarra.vue': 1,
    'pages/precios-componentes-pc-uruguay.vue': 1,
    'pages/precios-notebooks-usadas-uruguay.vue': 2,
    'pages/que-auto-comprar-uruguay.vue': 2,
    'pages/sillas-escritorio-uruguay/[slug].vue': 2,
    'pages/sucursal/[slug].vue': 2,
    'pages/tarjetas-de-credito-uruguay/[programa].vue': 1,
    'pages/tarjetas-de-debito-uruguay/[tarjeta].vue': 2,
    'pages/tarjetas-de-debito-uruguay/index.vue': 2,
    'pages/tendencias-uruguay.vue': 1,
    'pages/trabajo-para-menores-de-edad-uruguay.vue': 2,
    'pages/valor-catastral-uruguay.vue': 2,
    'pages/vivir-con-el-salario-minimo-uruguay.vue': 1,
    'pages/widget.vue': 1,
  },
}

const KEEP: Readonly<Record<Kind, Readonly<Record<string, readonly [number, string]>>>> = {
  select: {},
  textarea: {},
  input: {},
  button: {},
  table: {},
}

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

function templateOf(source: string): string {
  const start = source.indexOf('<template')
  if (start < 0) return ''
  const end = source.lastIndexOf('</template>')
  return source.slice(start, end < 0 ? undefined : end).replace(/<!--[\s\S]*?-->/g, '')
}

function audit(): Record<Kind, Record<string, number>> {
  const found: Record<Kind, Record<string, number>> = {
    select: {},
    textarea: {},
    input: {},
    button: {},
    table: {},
  }
  const files = ['components', 'layouts', 'pages'].flatMap(dir => vueFiles(join(APP, dir)))
  for (const file of files) {
    const template = templateOf(readFileSync(file, 'utf8'))
    const name = relative(APP, file).replace(/\\/g, '/')
    for (const kind of Object.keys(PATTERNS) as Kind[]) {
      const count = (template.match(PATTERNS[kind]) ?? []).length
      if (count) found[kind][name] = count
    }
  }
  return found
}

describe('controles nativos donde Vuetify tiene el componente', () => {
  const found = audit()
  const kinds = Object.keys(PATTERNS) as Kind[]

  it.each(kinds)('<%s>: no aparece ninguno nuevo', kind => {
    const grew: string[] = []
    for (const [file, count] of Object.entries(found[kind])) {
      const allowed = (DEBT[kind][file] ?? 0) + (KEEP[kind][file]?.[0] ?? 0)
      if (count > allowed) grew.push(`${file}: ${count} (declarados ${allowed})`)
    }
    expect(grew, `<${kind}> nuevo hecho a mano: usá el componente de Vuetify`).toEqual([])
  })

  it.each(kinds)('<%s>: lo declarado es exacto, lo reemplazado se borra de la lista', kind => {
    const declared: Record<string, number> = {}
    for (const [file, count] of Object.entries(DEBT[kind])) declared[file] = count
    for (const [file, [count]] of Object.entries(KEEP[kind]))
      declared[file] = (declared[file] ?? 0) + count
    expect(found[kind]).toEqual(declared)
  })

  it('lo que se queda nativo dice por qué', () => {
    for (const kind of kinds) {
      for (const [file, [count, reason]] of Object.entries(KEEP[kind])) {
        expect(count, `${kind} ${file}`).toBeGreaterThan(0)
        expect(reason.length, `${kind} ${file}: falta el motivo`).toBeGreaterThan(20)
      }
    }
  })
})

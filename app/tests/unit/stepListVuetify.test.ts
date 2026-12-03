import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * TODO PASO A PASO ES <StepList> (VTimeline de Vuetify), DESDE EL 2026-12-01.
 *
 * Hasta ese día cada página dibujaba su secuencia con un `<ol>` y la numeración del navegador, o
 * con su propia insignia de número en CSS; el dueño lo vio en «Cómo cambiar en Prex» («queda
 * horrible») y pidió uno solo, de Vuetify, para todas las secciones parecidas. Se convirtieron
 * ~60 bloques en ~50 archivos.
 *
 * Lo que sigue siendo `<ol>` no es un paso a paso: un ranking, fuentes, una leyenda, un registro
 * en vivo, reglas sin orden, condiciones de uso. Cada archivo está en KEEP con cuántos tiene y por
 * qué. Un `<ol>` nuevo hace fallar este test: si es una secuencia que el lector sigue, va con
 * <StepList>/<StepListItem>; si no, se agrega acá con su motivo. DESIGN.md, «Step lists».
 */
const APP = join(__dirname, '..', '..')

const KEEP: Record<string, number> = {
  'components/armadores/ZoneMap.vue': 1, // leyenda del mapa
  'components/assistant/Links.vue': 1, // fuentes de una respuesta
  'components/assistant/Steps.vue': 1, // progreso en vivo del asistente (aria-live)
  'components/equipar/TamanoAsesor.vue': 1, // ranking de recomendados
  'components/home/RateRanking.vue': 1, // ranking de casas
  'components/ine/McpDemo.vue': 2, // demo con estado en vivo por paso + registro
  'components/ine/StepsStrip.vue': 1, // tira ilustrada horizontal
  'components/listing/PresentationPlayer.vue': 1, // transcripción del video
  'components/movilidad/MovilidadBicicletaAsesor.vue': 1, // ranking
  'components/movilidad/MovilidadMonopatinAsesor.vue': 1, // ranking
  'components/property-opportunities/OpportunityCard.vue': 1, // comparables
  'components/rentals/PriceEstimator.vue': 1, // etapas de filtro con su conteo
  'pages/acerca.vue': 1, // archivo histórico
  'pages/adelanto-de-efectivo-tarjeta-de-credito.vue': 1, // fuentes
  'pages/apps-utiles-uruguay.vue': 1, // consejos sin orden
  'pages/clonacion-de-tarjetas-uruguay.vue': 1, // resumen de hallazgos
  'pages/comparar-plataformas-dolar-uruguay.vue': 1, // criterios de método
  'pages/compensacion-por-corte-de-luz-uruguay.vue': 1, // reglas del mecanismo
  'pages/descuentos-con-tarjeta-uruguay/index.vue': 1, // reglas
  'pages/donde-vivir-uruguay.vue': 1, // lista de control sin orden
  'pages/embargo-de-sueldo-uruguay.vue': 1, // prioridad legal
  'pages/empresas.vue': 1, // condiciones de uso
  'pages/equipar-casa-uruguay/index.vue': 1, // presupuesto por prioridad
  'pages/equipar-casa-uruguay/mi-lista.vue': 1, // la lista del lector
  'pages/equipar-casa-uruguay/[categoria].vue': 2, // ofertas
  'pages/franquicia-aduana-uruguay.vue': 1, // tres trampas, no una secuencia
  'pages/historico/[origin]/[currency]/[[type]].vue': 1, // registro de cambios
  'pages/importar-a-uruguay-siendo-extranjero.vue': 1, // tira horizontal del encabezado
  'pages/inversiones-uruguay.vue': 1, // cosas a juntar, sin orden
  'pages/llevar-el-auto-a-brasil-o-argentina.vue': 1, // documentos
  'pages/mejores-bancos-uruguay.vue': 1, // ranking
  'pages/novedades.vue': 1, // novedades
  'pages/prestamos-p2p-uruguay.vue': 1, // historia con fechas
  'pages/prestamos-para-jubilados-uruguay.vue': 2, // prioridad legal + señales de estafa
  'pages/productos-que-te-cambian-la-vida-uruguay/index.vue': 1, // ranking
  'pages/reclamar-sin-abogado-uruguay.vue': 1, // contenido del escrito
  'pages/tarjetas-sin-recibo-de-sueldo-uruguay.vue': 1, // ranking de débito (np-top)
}

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

function templateOf(source: string): string {
  return source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<style\b[\s\S]*?<\/style>/g, '')
}

describe('paso a paso con StepList', () => {
  it('no hay <ol> fuera de KEEP', () => {
    const found: Record<string, number> = {}
    const files = ['components', 'pages', 'layouts'].flatMap(dir => vueFiles(join(APP, dir)))
    for (const file of files) {
      const count = templateOf(readFileSync(file, 'utf8')).match(/<ol[\s>]/g)?.length ?? 0
      if (count) found[relative(APP, file).replace(/\\/g, '/')] = count
    }
    expect(found).toEqual(KEEP)
  })

  it('StepList es un VTimeline de Vuetify que sigue siendo una lista', () => {
    const list = readFileSync(join(APP, 'components/StepList.vue'), 'utf8')
    expect(list).toMatch(/import \{ VTimeline \} from 'vuetify\/components'/)
    expect(templateOf(list)).toMatch(/<VTimeline[^>]*role="list"/)
    const item = readFileSync(join(APP, 'components/StepListItem.vue'), 'utf8')
    expect(templateOf(item)).toMatch(/<VTimelineItem[\s\S]*?role="listitem"/)
    // El número va escrito en el punto (lo lee un lector de pantalla y está en el HTML).
    expect(templateOf(item)).toMatch(
      /<template #icon>\s*<span class="step-list__number">\{\{ n \}\}/
    )
  })
})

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
  select: {},
  textarea: {},
  input: {},
  button: {},
  table: {},
}

const KEEP: Readonly<Record<Kind, Readonly<Record<string, readonly [number, string]>>>> = {
  select: {},
  textarea: {},
  input: {
    'components/rentals/ReferenceAddress.vue': [
      1,
      'Combobox ARIA propio de la dirección de referencia (aria-activedescendant sobre una lista propia). VTextField pone el role también en su envoltorio: quedaban dos combobox, uno sin aria-expanded.',
    ],
    'components/cars/InsuranceAnswer.vue': [
      1,
      'Campo trampa para bots (name="website", tabindex="-1", oculto): una persona nunca lo ve ni lo llena.',
    ],
    'components/cars/OwnerReviewDialog.vue': [
      1,
      'Campo trampa para bots (name="website", tabindex="-1", oculto): una persona nunca lo ve ni lo llena.',
    ],
    'components/cars/SellRequestForm.vue': [
      1,
      'Campo trampa para bots (name="website", tabindex="-1", oculto): una persona nunca lo ve ni lo llena.',
    ],
    'components/holidayHomeSite/HolidayHomeSiteRequestForm.vue': [
      1,
      'Campo trampa para bots (name="website", tabindex="-1", oculto): una persona nunca lo ve ni lo llena.',
    ],
    'components/withdrawal/WithdrawalForm.vue': [
      1,
      'Campo trampa para bots (name="website", tabindex="-1", oculto): una persona nunca lo ve ni lo llena.',
    ],
    'components/dentist/PaidReport.vue': [
      1,
      'Campo trampa para bots (name="website", tabindex="-1", oculto): una persona nunca lo ve ni lo llena.',
    ],
    'components/emprendimientos/EmprendimientosForm.vue': [
      1,
      'Campo trampa para bots (name="website", tabindex="-1", oculto): una persona nunca lo ve ni lo llena.',
    ],
    'components/feedback/FeedbackForm.vue': [
      1,
      'Campo trampa para bots (name="website", fuera de pantalla y con tabindex="-1").',
    ],
    'components/NewsletterSignup.vue': [
      1,
      'Campo trampa para bots (name="website", tabindex="-1", oculto): una persona nunca lo ve ni lo llena.',
    ],
    'components/assistant/Attach.vue': [
      1,
      'Selector de archivos sin aspecto (hidden): lo abre el VBtn «Adjuntar una imagen» y nadie lo ve ni lo enfoca. VFileInput dibujaría un campo entero para esconderlo.',
    ],
    'components/bankos/DiscountAlertsDialog.vue': [
      1,
      'Campo trampa para bots (name="website", fuera de pantalla y con tabindex="-1") del aviso de descuentos sin cuenta.',
    ],
    'components/GuestRateAlert.vue': [
      1,
      'Campo trampa para bots (name="website", fuera de pantalla y con tabindex="-1"): una persona nunca lo ve ni lo llena.',
    ],
    'components/rentals/feedback/MicroSurvey.vue': [
      3,
      'Campos trampa para bots (name="website", ocultos, tabindex="-1"), uno por cada formulario de la encuesta.',
    ],
    'components/SearchPalette.vue': [
      1,
      'Combobox ARIA propio de la paleta de búsqueda: aria-activedescendant sobre una lista agrupada propia y teclado en onKeydown; VAutocomplete traería su menú y su modelo de teclado.',
    ],
    'components/solar/UteBillUpload.vue': [
      1,
      'Campo trampa para bots (name="website", oculto, tabindex="-1").',
    ],
    'components/TopicSubscribe.vue': [
      1,
      'Campo trampa para bots (name="website", tabindex="-1", oculto): una persona nunca lo ve ni lo llena.',
    ],
    'pages/opinion-alquileres.vue': [
      1,
      'Campo trampa para bots (name="website", oculto, tabindex="-1").',
    ],
    'pages/opinion-detallada.vue': [
      1,
      'Campo trampa para bots (name="website", oculto, tabindex="-1").',
    ],
  },
  button: {
    'components/rentals/ReferenceAddress.vue': [
      1,
      'La ✕ que limpia la dirección, dentro del marco del combobox propio de arriba.',
    ],
    'components/analysis/MovesTimeline.vue': [
      1,
      'Encabezado clickeable de un evento de la línea de tiempo (fecha y variación) que lo elige en el gráfico.',
    ],
    'components/armadores/PriceLadder.vue': [
      1,
      'Fila de la escalera de precios con una barra de rango dibujada, que filtra por mueble.',
    ],
    'components/AssistantChat.vue': [
      1,
      'Tarjeta de sugerencia entera clickeable (ícono, rubro y pregunta de hasta tres líneas) en la grilla de bienvenida.',
    ],
    'components/assistant/Images.vue': [1, 'La foto que mandó el visitante, que abre el visor.'],
    'components/cars/compare/PriceChart.vue': [
      1,
      'Asa arrastrable con role="slider" dibujada sobre el gráfico.',
    ],
    'components/Footer.vue': [
      1,
      'El enlace de texto «cookies» de la línea del copyright (polishTargets lo fija nativo y de 44 px).',
    ],
    'components/listing/PresentationButton.vue': [
      1,
      'Miniatura de foto con ícono de play que abre la presentación.',
    ],
    'components/listing/PresentationPlayer.vue': [
      2,
      'Botón de play superpuesto al video y segmentos de la barra de progreso del reproductor.',
    ],
    'components/media/PhotoViewer.vue': [1, 'Miniaturas de las fotos del visor.'],
    'components/movilidad/ModelPhoto.vue': [
      1,
      'La foto de la ficha del modelo, que abre el visor.',
    ],
    'components/MobileNavList.vue': [
      1,
      'Fila-acordeón del menú móvil, en marcado plano a propósito por rendimiento (con VList eran ~1.000 instancias).',
    ],
    'components/NavMoreMenu.vue': [
      1,
      'Tema del riel del panel «Más» (role="tab" con tabindex móvil y flechas), en marcado plano como el menú móvil: el panel no arma componentes por enlace.',
    ],
    'components/PreciosSortTh.vue': [
      1,
      'Encabezado ordenable de una tabla: hereda la tipografía y el ancho de la celda de encabezado.',
    ],
    'components/property/Card.vue': [1, 'La foto de la tarjeta, que abre el visor.'],
    'components/property/PhotoCarousel.vue': [
      1,
      'Cada foto del carrusel, que abre el visor (las flechas sí son VBtn).',
    ],
    'components/property/PhotoGrid.vue': [
      1,
      'Mosaico de fotos de la ficha: cada foto abre el visor.',
    ],
    'components/PwaInstallAction.vue': [
      1,
      'Fila «Instalar» dentro de la lista de enlaces del pie; como VBtn quedaba desalineada con las demás filas.',
    ],
    'components/rentals/AnalysisMap.vue': [
      1,
      'Nombre del barrio dentro de una celda de la tabla de valores; selectRow lo usa como destino de foco (data-map-row).',
    ],
    'components/rentals/zones/Explorer.vue': [
      2,
      'Fila entera clickeable del listado de zonas (barrio, departamento y valor en dos columnas) y resumen desplegable de criterios a ancho completo, con texto que se parte en varias líneas.',
    ],
    'components/videos/Embed.vue': [
      1,
      'Fachada del video de YouTube: miniatura con play que carga el reproductor.',
    ],
    'pages/alquiler-ideal-uruguay.vue': [
      1,
      'Pasos del editor (número + nombre): como VBtn desbordaba 44 px a 390 px y el spec exige 320 px sin desborde.',
    ],
    'pages/analisis-alquileres-uruguay.vue': [
      1,
      'Nombre de la zona en cada fila del gráfico de rangos: se lee como enlace y tiene que partirse en varias líneas en una columna de 130–170 px; VBtn no parte el texto.',
    ],
    'pages/apps-hechas-en-uruguay/[slug].vue': [
      3,
      'Las capturas de la ficha: cada imagen abre el visor, como en PhotoGrid.',
    ],
    'pages/clonacion-de-tarjetas-uruguay.vue': [
      1,
      'Nombre del emisor dentro de la tarjeta apilada: tiene que partirse en dos renglones; como VBtn ensanchaba la tarjeta a 557 px y la página 168 px a 390 px (medido).',
    ],
    'pages/cuenta/sin-publicidad.vue': [
      1,
      'Tarjetas de medio de pago de dos líneas; como VBtnToggle el grupo no envolvía en el teléfono.',
    ],
    'pages/derechos-consumidor-compras-online.vue': [
      1,
      'Tarjetas de escenario (ícono, título y descripción) en grilla, que eligen qué plan se muestra.',
    ],
    'pages/estafas-uruguay.vue': [
      1,
      'Tarjetas de escenario (ícono, título y descripción) en grilla, que eligen qué plan se muestra.',
    ],
    'pages/mejores-bancos-uruguay.vue': [
      2,
      'Fila de la lista de los tres primeros (nombre, puntaje y «Ver ficha») y ficha del tier list con monograma y animación.',
    ],
    'pages/mejores-prestamos-uruguay.vue': [1, 'Ficha del tier list con monograma y animación.'],
    'pages/motos-usadas-uruguay/index.vue': [
      3,
      'Filas de lista clickeables (rótulo, mediana y cantidad de avisos) que aplican un filtro.',
    ],
    'pages/origen-del-trafico.vue': [
      1,
      'Cada columna del gráfico mes a mes es un botón dibujado como barra del gráfico, no un botón de acción con texto.',
    ],
    'pages/problemas-con-la-aduana-uruguay.vue': [
      1,
      'Tarjetas de escenario (ícono, título y descripción) en grilla; el spec e2e de aduana las cuenta.',
    ],
    'pages/sillas-escritorio-uruguay/[slug].vue': [
      1,
      'Miniatura de foto de la galería de la ficha.',
    ],
    'pages/sillas-escritorio-uruguay/index.vue': [
      4,
      'Miniaturas de fotos que abren el visor, no botones de acción con texto.',
    ],
  },
  table: {
    'components/cars/compare/EvidenceTable.vue': [
      1,
      'Comparación de autos lado a lado: su encabezado queda pegado a la PÁGINA al bajar (top: 64px), y la caja con scroll propio de un VTable lo soltaría; en el teléfono arma su propia grilla por fila.',
    ],
    'components/CompareTable.vue': [
      1,
      'La tabla de los comparadores (avisos de autos, monopatines y bicicletas), la misma forma que la de autos: encabezado pegado a la página y grilla propia en el teléfono.',
    ],
    'pages/alquiler-ideal-uruguay.vue': [
      1,
      'Grilla de comparación con primera columna fija dentro de una caja con foco de teclado (tabindex y aria-label): un VTable se quedaría con el scroll y la caja dejaría de desplazarse con las flechas.',
    ],
    'pages/feriados-2027-uruguay.vue': [
      1,
      'El almanaque: una grilla de siete columnas por mes, no filas de registros. El alto y el relleno de un VTable la deformarían, y tiene hoja de impresión propia.',
    ],
    'pages/analiticas.vue': [
      1,
      'Panel de control del gráfico, no una tabla de datos: lista con encabezado fijo dentro de una caja con scroll vertical propio y diseño de teléfono escrito a mano.',
    ],
    'pages/widget.vue': [
      1,
      'El recuadro que otros sitios pegan en un iframe con alto fijo: tres columnas cortas, sin nada que deslizar; un VTable le cambiaría el alto en todos los sitios donde ya está pegado.',
    ],
  },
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

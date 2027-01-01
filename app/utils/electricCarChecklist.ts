// Content of `/que-revisar-al-comprar-un-auto-electrico-uruguay`. PURE module: no Vue or Nuxt,
// relative imports only.
//
// What to look at before paying for an electric car, as a list to tick. `/comparar-autos-electricos-
// uruguay` chooses between new models and every advert has steps that fit any car; neither says how
// to check a battery, a plug or the wiring at home. Three traps met while writing it:
//
//   * Decreto 225/022 (art. 3) asks each PUBLIC CHARGER for at least one Tipo 2 and one CCS2. The
//     car's own plug follows another rule with exceptions (arts. 2 and 8), so there are cars on sale
//     with a different one: the buyer has to look at the plug.
//   * ADAC publishes four values of battery health (50, 100, 150 and 200 thousand km). Between them
//     the line is ours, and the page says so; outside them there is no reference to compare with.
//   * BYD's rule for the next owner comes from its EUROPEAN manual. The Uruguayan one is not
//     published, so the page never says that the guarantee passes here.

import type { ChecklistGroup, ChecklistItem } from './checklist'
import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import type { PhotoTile } from './photoTile'
import { carPath, carTitleWithYear, formatCarKm, formatCarUsd } from './cars'
import type { PublicCarListing } from './carsPublic'
import { ELECTRIC_CAR_CHECKLIST_PATH, type EvCheckCondition } from './electricCarChecklistLink'

/** Day every figure below was read from its source. */
export const ELECTRIC_CAR_CHECKLIST_VERIFIED_AT = '2026-12-31'

// -- The list ----------------------------------------------------------------------------------

export interface EvChecklistItem extends ChecklistItem {
  /** Only for that kind of car. Without it, for both. */
  readonly only?: EvCheckCondition
}

export const EV_CHECKLIST_STORAGE = 'cu_electric_car_checklist'

export const EV_CHECKLIST: readonly ChecklistGroup<EvChecklistItem>[] = [
  {
    id: 'mensaje',
    title: 'Antes de ir a verlo',
    icon: 'mdi-message-text-outline',
    items: [
      {
        id: 'enchufe',
        title: 'Qué enchufe trae',
        text: 'Pedí una foto de la tapa de carga abierta. Los cargadores públicos de Uruguay tienen que ofrecer Tipo 2 (lenta) y CCS2 (rápida). Con otro enchufe dependés de un adaptador o del cargador que tenga el tuyo.',
      },
      {
        id: 'rapida',
        title: 'Si tiene carga rápida, y de cuántos kW',
        text: 'Algunos sólo cargan lento. En un viaje largo, eso es parar varias horas.',
      },
      {
        id: 'garantia',
        title: 'La garantía de la batería, por escrito',
        text: 'Tres datos: años, kilómetros y capacidad mínima. BYD Uruguay publica 8 años o 150.000 km, con un mínimo del 60 %.',
      },
      {
        id: 'segundo-dueno',
        only: 'usado',
        title: 'Si la garantía pasa al segundo dueño',
        text: 'Preguntale al importador con el número de chasis. Pedí también el libro de service: un service salteado puede dejarte sin garantía.',
      },
      {
        id: 'taller',
        title: 'Quién lo arregla en Uruguay',
        text: 'Qué taller atiende la batería, cuánto demoran los repuestos y para cuándo dan fecha.',
      },
      {
        id: 'bajo-80',
        only: 'usado',
        title: 'Que te esperen con la batería por debajo del 80 %',
        text: 'Casi llena, la batería carga despacio y no podés probar la carga rápida.',
      },
      {
        id: 'precio-final',
        only: '0km',
        title: 'El precio final, con fecha de entrega',
        text: 'Desde enero de 2027 los eléctricos pagan otro impuesto. Preguntá si el precio ya lo incluye y si se mantiene el día que te lo entregan.',
        link: {
          label: 'Qué impuesto pagan',
          to: '/impuesto-autos-electricos-uruguay',
        },
      },
    ],
  },
  {
    id: 'casa',
    title: 'Dónde lo vas a cargar',
    icon: 'mdi-home-lightning-bolt-outline',
    items: [
      {
        id: 'lugar',
        title: 'Un lugar fijo para cargarlo',
        text: 'Cochera con luz propia, edificio o cargador público cerca. Hacé la cuenta con el que vas a usar: el precio cambia mucho.',
        link: {
          label: 'Cuánto sale cargarlo',
          to: '/guias/cuanto-sale-cargar-un-auto-electrico-uruguay',
        },
      },
      {
        id: 'instalador',
        title: 'La instalación, vista por un instalador autorizado',
        text: 'Para sumar la carga a una instalación que ya existe, UTE pide un trámite con firma instaladora.',
        link: {
          label: 'Lista de instaladores de UTE',
          to: 'https://portal.ute.com.uy/firmas-y-tecnicos-instaladores/listado',
        },
      },
      {
        id: 'sin-alargue',
        title: 'Que el cable llegue sin alargue',
        text: 'El reglamento de UTE prohíbe cargar con un prolongador. Medí de la tapa de carga a la toma.',
      },
      {
        id: 'edificio',
        title: 'Si es un edificio, de qué medidor sale la luz',
        text: 'UTE admite llevarla desde tu medidor o con un servicio aparte. Preguntale antes a la administración.',
      },
      {
        id: 'kw-lenta',
        title: 'Cuántos kW acepta en carga lenta',
        text: 'Si el auto acepta 3 kW, un cargador de pared de 7 kW no lo carga más rápido.',
      },
    ],
  },
  {
    id: 'bateria',
    title: 'La batería',
    icon: 'mdi-battery-heart-variant',
    items: [
      {
        id: 'soh',
        only: 'usado',
        title: 'La salud de la batería, en un informe con fecha',
        text: 'Se llama SoH y dice qué parte de la capacidad le queda. Vale más un informe de taller que una foto de la pantalla.',
      },
      {
        id: 'soh-km',
        only: 'usado',
        title: 'Que ese número cierre con los kilómetros',
        text: 'El club alemán ADAC espera 92 % o más a los 50.000 km y 84 % o más a los 150.000.',
      },
      {
        id: 'reparada',
        only: 'usado',
        title: 'Si la batería se cambió, se reparó o se golpeó',
        text: 'Pedí la factura. Tiene que decir qué se hizo, quién lo hizo y cuándo.',
      },
      {
        id: 'uso',
        only: 'usado',
        title: 'Cómo la cargaban',
        text: 'La carga rápida muy seguida la gasta más: hasta 3,0 % por año, contra 1,5 % con poca, según Geotab.',
      },
      {
        id: 'autonomia-usado',
        only: 'usado',
        title: 'Cuántos kilómetros marca con la carga completa',
        text: 'Comparalos con los que daba nuevo. Con el 88 % de salud, esperá cerca del 88 % de la distancia.',
      },
      {
        id: 'autonomia-nuevo',
        only: '0km',
        title: 'La autonomía en ruta, no la del folleto',
        text: 'La del folleto sale de un laboratorio y no todas las marcas usan la misma norma. En ruta es menos.',
        link: {
          label: 'Cuatro modelos medidos en ruta',
          to: '/comparar-autos-electricos-uruguay#diferencias',
        },
      },
      {
        id: 'fabricado',
        only: '0km',
        title: 'Cuándo se fabricó',
        text: 'Un 0 km puede llevar meses parado. Preguntá desde qué día corre la garantía de la batería.',
      },
    ],
  },
  {
    id: 'auto',
    title: 'Con el auto adelante',
    icon: 'mdi-car-search-outline',
    items: [
      {
        id: 'tapa',
        title: 'El enchufe del auto',
        text: 'Sin óxido, sin pines torcidos y sin marcas de calor. La tapa tiene que cerrar bien.',
      },
      {
        id: 'prueba-lenta',
        title: 'Enchufalo y mirá que cargue',
        text: 'Con el cable que te van a entregar, no con otro.',
      },
      {
        id: 'prueba-rapida',
        only: 'usado',
        title: 'Probá un cargador rápido',
        text: 'Anotá los kW que muestra y comparalos con los de la ficha. Con la batería fría o casi llena son menos.',
      },
      {
        id: 'cables',
        title: 'Los cables que vienen con el auto',
        text: 'El de la toma de casa y el de los cargadores públicos, porque algunos no tienen cable. Que figuren en el papel de la venta.',
      },
      {
        id: 'abajo',
        only: 'usado',
        title: 'El auto, desde abajo',
        text: 'Subilo a un elevador. Buscá golpes en la caja de la batería: el manual europeo de BYD los deja fuera de la garantía.',
      },
      {
        id: 'frenos',
        only: 'usado',
        title: 'Los discos de freno, sin óxido profundo',
        text: 'El motor frena buena parte del tiempo. Los discos se usan poco y se pueden oxidar.',
      },
      {
        id: 'cubiertas',
        only: 'usado',
        title: 'Las cuatro cubiertas, gastadas parejo',
        text: 'La batería pesa. Un desgaste desparejo avisa de un problema de alineación o de suspensión.',
      },
      {
        id: 'doce-voltios',
        only: 'usado',
        title: 'La batería chica, la de 12 V',
        text: 'También la tiene un eléctrico. Si se agota, el auto no prende. Preguntá cuándo la cambiaron.',
      },
      {
        id: 'seguridad',
        only: '0km',
        title: 'Si frena solo y avisa del punto ciego',
        text: 'Las versiones baratas de algunos modelos no lo traen. Pedí que figure la versión exacta.',
      },
      {
        id: 'avisos',
        title: 'El tablero sin avisos prendidos',
        text: 'Ni al prender ni después de manejar. Probá también el aire y la calefacción.',
      },
      {
        id: 'pantalla',
        title: 'La pantalla, con tu celular conectado',
        text: 'En español, con tu mapa abierto. Preguntá quién hace las actualizaciones en Uruguay.',
      },
    ],
  },
  {
    id: 'pago',
    title: 'Antes de pagar',
    icon: 'mdi-file-sign',
    items: [
      {
        id: 'deudas',
        only: 'usado',
        title: 'Patente, multas y prenda',
        text: 'La patente impaga la hereda quien compra.',
        link: { label: 'Cómo revisar las deudas', to: '/comprar-auto-con-deuda-uruguay' },
      },
      {
        id: 'cuenta',
        only: 'usado',
        title: 'Que el dueño saque el auto de su cuenta',
        text: 'Si el auto tiene app, hacelo juntos antes de pagar. Después entrá con tu cuenta y probá que abre.',
      },
      {
        id: 'retiro',
        only: 'usado',
        title: 'Campañas de retiro',
        text: 'Preguntá en el taller oficial, con el número de chasis, si quedó algún arreglo gratis pendiente.',
      },
      {
        id: 'patente-usado',
        only: 'usado',
        title: 'Cuánta patente vas a pagar por año',
        text: 'Un eléctrico tiene su propio porcentaje, que depende del año en que se empadronó.',
        link: { label: 'Calcular la patente', to: '/calculadora-de-patente-uruguay' },
      },
      {
        id: 'patente-nuevo',
        only: '0km',
        title: 'Cuánta patente vas a pagar por año',
        text: 'Desde 2027 es el 3, el 4 o el 5 % del valor sin IVA: cuanto más caro el auto, más porcentaje.',
        link: { label: 'Calcular la patente', to: '/calculadora-de-patente-uruguay' },
      },
      {
        id: 'seguro',
        title: 'El seguro, cotizado antes de señar',
        text: 'Preguntá si cubre la batería, los cables y el cargador de pared.',
      },
      {
        id: 'escrito',
        title: 'Todo lo prometido, en el papel de la venta',
        text: 'Batería, cables, garantía, versión y fecha de entrega. Lo que queda de palabra no lo podés reclamar.',
      },
    ],
  },
]

/** The groups with what applies to that car. The ticks of the rest stay stored. */
export const evChecklistFor = (
  condition: EvCheckCondition
): readonly ChecklistGroup<EvChecklistItem>[] =>
  EV_CHECKLIST.map(group => ({
    ...group,
    items: group.items.filter(item => !item.only || item.only === condition),
  }))

/** Any of these, and the deposit waits. */
export const EV_STOP_SIGNS: readonly string[] = [
  '**No te dejan medir la batería**, o el número que te pasan no tiene fecha.',
  '**No carga en la prueba**, o corta a los pocos minutos.',
  '**Nadie en Uruguay atiende esa batería**: ni el importador ni un taller con nombre y teléfono.',
  '**Todavía no sabés dónde lo vas a cargar.**',
]

// -- Battery health against the kilometres -------------------------------------------------------

/** ADAC's lowest expected health (SoH, %) at each mileage. */
export const ADAC_BATTERY_HEALTH: readonly { readonly km: number; readonly soh: number }[] = [
  { km: 50_000, soh: 92 },
  { km: 100_000, soh: 88 },
  { km: 150_000, soh: 84 },
  { km: 200_000, soh: 80 },
]

export type BatteryVerdict = 'bien' | 'bajo' | 'sin-referencia'

export interface BatteryCheck {
  readonly verdict: BatteryVerdict
  /** The health expected at those kilometres. Null outside ADAC's table. */
  readonly expected: number | null
}

/**
 * Reads the health a seller declares against ADAC's table. Between two rows, a straight line. Under
 * the first row ADAC says nothing, but a battery already under its 50,000 km value is low for less;
 * over the last one, a battery still at the 200,000 km value is fine for more.
 */
export function checkBattery(km: number | null, soh: number | null): BatteryCheck | null {
  if (km === null || soh === null || km < 0 || km > 1_000_000 || soh <= 0 || soh > 100) return null
  const first = ADAC_BATTERY_HEALTH[0]!
  const last = ADAC_BATTERY_HEALTH.at(-1)!
  if (km < first.km) return { verdict: soh < first.soh ? 'bajo' : 'sin-referencia', expected: null }
  if (km > last.km) return { verdict: soh >= last.soh ? 'bien' : 'sin-referencia', expected: null }
  const next = ADAC_BATTERY_HEALTH.findIndex(row => row.km >= km)
  const to = ADAC_BATTERY_HEALTH[next]!
  const from = ADAC_BATTERY_HEALTH[next - 1] ?? to
  const share = to.km === from.km ? 1 : (km - from.km) / (to.km - from.km)
  // Judged against the number the reader sees: 91 % is not «under» an expected 91 %.
  const expected = Math.round(from.soh + (to.soh - from.soh) * share)
  return { verdict: soh >= expected ? 'bien' : 'bajo', expected }
}

// -- Cars for sale ---------------------------------------------------------------------------------

type TileCar = Pick<
  PublicCarListing,
  'key' | 'title' | 'year' | 'km' | 'priceUsd' | 'picture' | 'marketSlug' | 'condition'
>

/**
 * One advert per model, in the order the directory gives them, and only with a photo. A price under
 * half of the dearest advert of its model is most often a down payment: the next advert goes in.
 */
export function evTiles(
  cars: readonly TileCar[],
  link: (path: string) => string,
  max = 8
): PhotoTile[] {
  const dearest = new Map<string, number>()
  for (const { marketSlug, priceUsd } of cars)
    dearest.set(marketSlug, Math.max(priceUsd, dearest.get(marketSlug) ?? 0))
  const seen = new Set<string>()
  const picked = cars.filter(car => {
    if (!car.picture || seen.has(car.marketSlug)) return false
    if (car.priceUsd < dearest.get(car.marketSlug)! / 2) return false
    seen.add(car.marketSlug)
    return true
  })
  // Two per row on a phone and four on a desktop: a multiple of four closes the last row.
  const whole = Math.min(max, picked.length - (picked.length % 4))
  return picked.slice(0, whole).map(car => ({
    key: car.key,
    title: carTitleWithYear(car),
    href: link(carPath(car.key)),
    photo: car.picture,
    value: formatCarUsd(car.priceUsd),
    note: car.condition === 'new' ? '0 km' : formatCarKm(car.km),
  }))
}

// -- The page ----------------------------------------------------------------------------------------

export const ELECTRIC_CAR_CHECKLIST_SOURCES: readonly PageSource[] = [
  {
    label: 'Decreto 225/022: enchufes de los cargadores públicos',
    url: 'https://www.impo.com.uy/bases/decretos/225-2022',
    publisher: 'IMPO',
  },
  {
    label: 'Reglamento de Baja Tensión, capítulo XXX: carga de vehículos eléctricos',
    url: 'https://www.ute.com.uy/sites/default/files/docs/C-30.pdf',
    publisher: 'UTE',
  },
  {
    label: 'Movilidad sostenible: preguntas frecuentes',
    url: 'https://portal.ute.com.uy/movilidad-sostenible-preguntas-frecuentes',
    publisher: 'UTE',
  },
  {
    label: 'Instalaciones para la carga en edificios',
    url: 'https://portal.ute.com.uy/sites/default/files/files-cuerpo-paginas/Art%C3%ADculo%20-%20Instalaciones%20para%20la%20carga%20de%20VE%20en%20edificios%20%28002%29.pdf',
    publisher: 'UTE',
  },
  {
    label: 'Preguntas frecuentes: garantía, service y enchufe',
    url: 'https://byd.com.uy/preguntas-frecuentes/',
    publisher: 'BYD Uruguay',
  },
  {
    label: 'Manual de garantía para Europa: batería y dueños siguientes',
    url: 'https://www.byd.com/material/byd-site/eu/support/service/warranty/20251120-warranty-manual-battery-wty-manual-update-v3-dolphin-atto-3/Manual%20de%20garant%C3%ADa%20limitada%20de%20BYD-ES.pdf',
    publisher: 'BYD',
  },
  {
    label: 'Comprar un eléctrico usado: salud mínima de la batería (en alemán)',
    url: 'https://www.adac.de/rund-ums-fahrzeug/elektromobilitaet/elektroauto/elektroautos-gebraucht-kaufen/',
    publisher: 'ADAC',
  },
  {
    label: 'Lista para revisar la batería de un eléctrico usado (en alemán)',
    url: 'https://www.ace.de/content/dam/ace/dokumente/elektromobilitaet/checkliste_e-auto-batterie.pdf',
    publisher: 'ACE',
  },
  {
    label: 'Cuánto se gasta la batería: 22.700 eléctricos (en inglés)',
    url: 'https://www.geotab.com/blog/ev-battery-health/',
    publisher: 'Geotab',
  },
  {
    label: 'Seis cosas para mirar en un eléctrico usado (en inglés)',
    url: 'https://recurrentauto.com/research/6-things-to-check-before-buying-a-used-electric-car',
    publisher: 'Recurrent',
  },
  {
    label: 'Cómo revisar un eléctrico usado: cubiertas, cables y enchufe (en inglés)',
    url: 'https://www.eonnext.com/electric-vehicles/guides/inspecting-a-used-ev',
    publisher: 'E.ON Next',
  },
  {
    label: 'Averías de 2026: la batería de 12 V (en alemán)',
    url: 'https://www.adac.de/rund-ums-fahrzeug/unfall/adac-pannenstatistik/',
    publisher: 'ADAC',
  },
  {
    label: 'Informe TÜV 2027: frenos y suspensión de los eléctricos (en alemán)',
    url: 'https://ecomento.de/2026/11/18/tuev-report-2027-tesla-model-y/',
    publisher: 'ecomento',
  },
]

export const ELECTRIC_CAR_CHECKLIST_FAQS: readonly FaqItem[] = [
  {
    id: 'desgaste',
    question: '¿Cuánto se gasta la batería por año?',
    answer:
      'En promedio, 2,3 % por año, según Geotab, que midió más de 22.700 eléctricos. Con poca carga rápida es 1,5 %. Con mucha carga rápida de más de 100 kW llega a 3,0 %.',
  },
  {
    id: 'salud-buena',
    question: '¿Qué salud de batería es buena en un usado?',
    answer:
      'El club alemán ADAC espera como mínimo 92 % a los 50.000 km, 88 % a los 100.000, 84 % a los 150.000 y 80 % a los 200.000. Un número bueno no descarta otra falla: probá también la carga.',
  },
  {
    id: 'enchufe',
    question: '¿Qué enchufe usan los cargadores públicos de Uruguay?',
    answer:
      'El Decreto 225/022 les exige al menos un Tipo 2 para la carga lenta y un CCS2 para la rápida. El auto puede traer otro, por eso conviene ver el enchufe antes de señar.',
  },
  {
    id: 'toma-comun',
    question: '¿Lo puedo cargar en un enchufe común?',
    answer:
      'Sí, con un cargador portátil. UTE dice que toma entre 2,2 y 3,5 kW y recomienda que un instalador autorizado revise antes la instalación. Nunca con un alargue.',
  },
  {
    id: 'segundo-dueno',
    question: '¿La garantía de la batería me queda si lo compro usado?',
    answer:
      'Depende de la marca. En Europa, BYD la pasa sin costo al comprador siguiente, con los services al día. No encontramos publicado el manual de Uruguay: pedile la respuesta por escrito al importador.',
  },
]

export const ELECTRIC_CAR_CHECKLIST_PAGE: ContentPageMeta = {
  path: ELECTRIC_CAR_CHECKLIST_PATH,
  title: 'Qué revisar al comprar un auto eléctrico',
  description:
    'Lista para marcar antes de comprar un auto eléctrico en Uruguay, 0 km o usado: batería, enchufe, garantía, carga en tu casa y papeles.',
  h1: 'Qué revisar al comprar un auto eléctrico',
  eyebrow: 'AUTOS ELÉCTRICOS',
  icon: 'mdi-clipboard-check-outline',
  lead: 'Mirá tres cosas antes que el resto: la salud de la batería, el enchufe y dónde lo vas a cargar. Marcá lo que ya revisaste: la lista queda guardada en este navegador.',
  verifiedAt: ELECTRIC_CAR_CHECKLIST_VERIFIED_AT,
  sources: ELECTRIC_CAR_CHECKLIST_SOURCES,
  faqs: ELECTRIC_CAR_CHECKLIST_FAQS,
  related: [
    { to: '/comparar-autos-electricos-uruguay', label: 'Comparar los eléctricos más vendidos' },
    {
      to: '/guias/cuanto-sale-cargar-un-auto-electrico-uruguay',
      label: 'Cuánto sale cargar un auto eléctrico',
    },
    { to: '/impuesto-autos-electricos-uruguay', label: 'Qué impuesto pagan desde enero de 2027' },
    { to: '/comprar-auto-con-deuda-uruguay', label: 'Qué pasa si el auto tiene deudas' },
  ],
}

// Los textos fijos de /services-oficiales-de-autos-uruguay y de la página de cada marca.
import type { PageLink } from './contentPage'
import type { FaqItem } from './faqAnswers'
import { OFFICIAL_SERVICES_PATH, WORKSHOPS_RUBRO } from './officialServices'
import type { PageSource } from './pageSeo'

export const WORKSHOPS_PATH = `/negocios-uruguay/${WORKSHOPS_RUBRO}`

/** Las que se buscan más (Google Uruguay, diciembre de 2026). Van primero en la portada. */
export const MOST_SEARCHED: readonly string[] = [
  'volkswagen',
  'fiat',
  'hyundai',
  'chevrolet',
  'renault',
  'suzuki',
  'nissan',
  'byd',
  'chery',
  'peugeot',
  'toyota',
  'ford',
]

/** La lista de precios de service por kilómetro que publica la propia marca (classes/autos/care/official.ts). */
export const OFFICIAL_PRICE_LISTS: readonly { brand: string; name: string; url: string }[] = [
  { brand: 'peugeot', name: 'Peugeot', url: 'https://mantenimientopeugeot.com.uy/' },
  { brand: 'opel', name: 'Opel', url: 'https://mantenimientoopel.com.uy/' },
  { brand: 'byd', name: 'BYD', url: 'http://mantenimiento.byd.com.uy/' },
]

export const WARRANTY_LAW: PageSource = {
  label: 'Ley 17.250, artículo 23',
  url: 'https://www.impo.com.uy/bases/leyes/17250-2000/23',
  publisher: 'IMPO',
}
/** Textual del artículo 23. */
export const WARRANTY_QUOTE =
  'Condiciones de validez de la garantía, su plazo y cobertura, especificando las partes del producto o servicio cubiertas por la misma.'

const MEANING: FaqItem = {
  id: 'que-es',
  question: '¿Qué quiere decir «service oficial» en esta lista?',
  answer:
    'Que la marca lo nombra como taller, service o posventa en su sitio de Uruguay.\nNo visitamos ninguno. Tampoco quiere decir que trabaje mejor que otro taller.',
}
const WARRANTY: FaqItem = {
  id: 'garantia',
  question: '¿Pierdo la garantía si hago el service en otro taller?',
  answer:
    'Depende de lo que diga la garantía de tu auto.\n- La ley obliga a darla por escrito, con sus condiciones de validez.\n- Leé en el manual de garantía qué pide sobre el service.\n- Si no está claro, pedile a la marca la respuesta por escrito antes de ir a otro taller.',
}
const BODYWORK: FaqItem = {
  id: 'chapa',
  question: '¿Por qué algunos hacen sólo chapa y pintura?',
  answer:
    'Porque varias marcas nombran aparte los talleres de chapa y pintura. Ésos no hacen el service por kilómetros. En la lista están al final y lo dicen.',
}
const UPDATES: FaqItem = {
  id: 'actualiza',
  question: '¿Cada cuánto se actualiza?',
  answer:
    'Una vez por semana volvemos a leer las páginas que se pueden leer solas. Si la marca deja de nombrar un taller en dos lecturas seguidas, sale de la lista.\nLas demás las leemos a mano. Cada taller dice qué día lo nombraba la marca.',
}
const FIX: FaqItem = {
  id: 'corregir',
  question: 'Es mi taller y hay algo mal. ¿Cómo se corrige?',
  answer:
    'Escribinos con el nombre del taller y qué hay que cambiar. Lo corregimos sin costo. Nadie paga por aparecer.',
  link: { label: 'Ir a la página de contacto', to: '/contacto' },
}

export const OFFICIAL_HUB_FAQ: readonly FaqItem[] = [
  MEANING,
  WARRANTY,
  {
    id: 'falta-marca',
    question: 'Mi marca no está. ¿No tiene service oficial?',
    answer:
      'Puede tenerlo. En esta lista están sólo las que publican sus talleres en un sitio de Uruguay. Si la tuya no está, preguntale al importador o a la automotora que la vende.',
  },
  BODYWORK,
  UPDATES,
  FIX,
]
export const officialBrandFaq = (hasBodywork: boolean): FaqItem[] => [
  MEANING,
  WARRANTY,
  ...(hasBodywork ? [BODYWORK] : []),
  UPDATES,
  FIX,
]

export const OFFICIAL_NEXT: readonly PageLink[] = [
  {
    to: WORKSHOPS_PATH,
    label: 'Talleres mecánicos',
    note: 'También los que no son oficiales, con opiniones y mapa',
  },
  {
    to: '/autos-usados-uruguay/precios',
    label: 'Service y retiros de cada modelo',
    note: 'Campañas abiertas y cuánto sale el service',
  },
  {
    to: '/repuestos-de-autos-uruguay',
    label: 'Repuestos de autos',
    note: 'Usados y nuevos, con precio',
  },
]
export const OFFICIAL_BRAND_NEXT: readonly PageLink[] = [
  {
    to: OFFICIAL_SERVICES_PATH,
    label: 'Services oficiales de las demás marcas',
    note: 'Una página por marca',
  },
  ...OFFICIAL_NEXT,
]

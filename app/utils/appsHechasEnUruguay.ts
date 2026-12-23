// app/utils/appsHechasEnUruguay.ts
// Las apps, webs y herramientas de /apps-hechas-en-uruguay: lo que hacen desarrolladores uruguayos
// por su cuenta. La lista arrancó con el hilo «Recopilatorio apps uruguayas» de r/CharruaDevs
// (17/11/2026) y suma lo que llega por la invitación de la página («¿Hiciste una app o una web?
// Mandala») y las que sus autores presentan en otras comunidades uruguayas de Reddit, pero NADA de
// lo que dice una tarjeta sale del hilo, de un post ni del mensaje de quien la manda:
// cada frase se leyó en la web o en la ficha de tienda del propio proyecto, abierta el día de
// `verifiedAt` (la URL de `source`).
//
// Reglas que este archivo cumple y su test vigila (tests/unit/appsHechasEnUruguay.test.ts):
// - Ningún usuario de Reddit, ningún perfil personal de GitHub, ningún nombre de persona. Si la
//   tienda nombra a una persona como desarrollador (pasa con dos de estas apps), la tarjeta no dice
//   quién la publica: `publisher` sólo se completa con una marca u organización que el propio
//   proyecto declara.
// - Un precio sólo si el proyecto lo publica, con sus palabras.
// - `uruguayBy` + `origin` dicen EXACTAMENTE qué afirma la fuente sobre Uruguay: «hecha por
//   uruguayos» (sus palabras), un domicilio en sus términos o su ficha, una web hecha para el
//   mercado uruguayo que no dice quién la hace, o nada (sólo el hilo). Una web para «tiendas de
//   Uruguay» no dice que la haga alguien de acá, y la tarjeta no lo afirma por ella.
// - Una app que sí cumpla la regla de /apps-utiles-uruguay (en tienda, publicada por quien presta el
//   servicio, o no oficial pero muy usada) va ALLÁ, no acá. Al 20/11/2026 ninguna del hilo la cumplía.
//
// Desde el 1/12/2026 los DATOS ya no viven acá: la lista es la colección `hechasenuyapps` de la base
// del app (la carga `npm run apps_uy_upsert`, validada por classes/apps-uy/validate.ts, donde ahora
// viven estas reglas) y la sirven /api/apps-hechas y /api/apps-hechas/<slug>. Este módulo conserva los
// tipos, categorías, etiquetas y los ayudantes puros, que reciben la lista como parámetro.
//
// Módulo puro (sin Vue ni Nuxt) para que lo cargue vitest. `utils/` es un espacio de auto-import
// plano: todo lo exportado lleva el prefijo HECHAS_EN_UY / hechasEnUy para no chocar con moneyApps.ts
// ni con usefulApps.ts.
import type { FaqItem } from './faqAnswers'
import { usefulAppAppStoreUrl, usefulAppPlayUrl } from './usefulApps'

export type HechaEnUyCategoryId =
  | 'transporte'
  | 'plata'
  | 'salidas'
  | 'deporte'
  | 'dia-a-dia'
  | 'herramientas'
  | 'juegos'
  | 'negocios'
  | 'codigo-abierto'

export type HechaEnUyPlatform = 'web' | 'android' | 'ios' | 'api' | 'biblioteca'

export interface HechaEnUyCategory {
  id: HechaEnUyCategoryId
  label: string
  /** Una línea debajo del título de la sección. */
  blurb: string
  icon: string
}

/**
 * De dónde sale lo de "hecho en Uruguay", de más fuerte a más débil. No es lo mismo decir «hecha por
 * uruguayos» que estar hecha PARA Uruguay: un buscador de tiendas uruguayas lo puede hacer cualquiera.
 * - `hecha-por-uruguayos`: el proyecto lo dice con esas palabras en su web o su ficha.
 * - `domicilio-en-uruguay`: sus términos o su ficha de tienda ubican a quien lo hace en Uruguay.
 * - `para-uruguay`: su web está hecha para el mercado uruguayo, pero no dice quién lo hace.
 * - `hilo`: su web no dice nada de Uruguay; llegó porque su autor lo compartió en el hilo.
 */
export type HechaEnUyOrigin =
  'hecha-por-uruguayos' | 'domicilio-en-uruguay' | 'para-uruguay' | 'hilo'

export interface HechaEnUy {
  /** kebab-case, único: también es el #ancla de la tarjeta. */
  id: string
  /** Como lo escribe el proyecto (se dibuja con translate="no"). */
  name: string
  /** La web propia del proyecto, en https. Falta sólo si el proyecto no tiene otra cosa que su ficha. */
  url?: string
  /** Texto del botón de `url` cuando no es "Ir al sitio" (p. ej. el código en GitHub). */
  urlLabel?: string
  /** Documentación propia, si el proyecto la publica aparte. */
  docs?: string
  platforms: readonly HechaEnUyPlatform[]
  /** Paquete de Google Play; el botón se arma con usefulAppPlayUrl(). */
  android?: { id: string }
  /** Id numérico del App Store; el botón se arma con usefulAppAppStoreUrl(). */
  ios?: { id: string }
  category: HechaEnUyCategoryId
  /** Qué hace, en una o dos frases, con lo que dice su web o su ficha. */
  what: string
  /** `what` en pocas palabras, para la pregunta frecuente que lista todos («que traduce subtítulos con IA»). */
  tagline: string
  /** Sólo si el proyecto lo publica. */
  price?: string
  /** Sólo una marca u organización que el propio proyecto declara; nunca una persona. */
  publisher?: string
  /** Qué dice la fuente sobre lo de "hecho en Uruguay" (ver HechaEnUyOrigin). */
  uruguayBy: HechaEnUyOrigin
  /** La línea de la tarjeta, con lo que dice exactamente esa fuente y nada más. */
  origin: string
  /** Dónde se leyó `origin`, cuando no es `source` (p. ej. los términos del servicio). */
  originSource?: string
  /** Dónde se leyó `what` (y el resto de la tarjeta). */
  source: string
  /** YYYY-MM-DD: el día en que se abrió `source`. */
  verifiedAt: string
  /** Una aclaración corta (p. ej. el nombre exacto en la tienda). */
  note?: string
}

export type HechaEnUyPriceKind = 'gratis' | 'pago' | 'freemium' | 'codigo-abierto'

export interface HechaEnUyStep {
  title: string
  text: string
}

export interface HechaEnUySource {
  label: string
  url: string
  readAt: string
}

export interface HechaEnUyShot {
  kind: 'desktop' | 'mobile'
  /** /api/apps-hechas/shot/<slug>/<kind>-<hash>.webp: el hash cambia con cada captura. */
  src: string
  w: number
  h: number
  alt: string
}

/**
 * Lo que sirve /api/apps-hechas: la tarjeta de siempre (`id` = slug, `what` = resumen) más lo que
 * dibuja la ficha. Armado campo por campo en server/utils/appsHechas.ts (sin historial ni salud cruda).
 */
export interface HechaEnUyPublic extends HechaEnUy {
  howItWorks: HechaEnUyStep[]
  features: string[]
  audience: string
  priceKind: HechaEnUyPriceKind | null
  faq: { q: string; a: string }[]
  sources: HechaEnUySource[]
  shots: HechaEnUyShot[]
  /** La web del proyecto no contesta hace más de 14 días: aviso, fuera del sitemap y noindex. */
  stale: boolean
  listedAt: string
  updatedAt: string
}

/** El documento crudo de `hechasenuyapps` (espejo de classes/apps-uy/types.ts `AppUy`). */
export interface AppUyDoc {
  slug: string
  status: 'published' | 'draft' | 'hidden'
  name: string
  url?: string
  urlLabel?: string
  docs?: string
  platforms: HechaEnUyPlatform[]
  android?: { id: string }
  ios?: { id: string }
  category: HechaEnUyCategoryId
  summary: string
  tagline: string
  howItWorks: HechaEnUyStep[]
  features: string[]
  audience: string
  price?: string
  priceKind: HechaEnUyPriceKind | null
  publisher?: string
  uruguayBy: HechaEnUyOrigin
  origin: string
  originSource?: string
  note?: string
  faq: { q: string; a: string }[]
  sources: HechaEnUySource[]
  verifiedAt: string
  listedAt: string
  updatedAt: string
  shots: {
    kind: 'desktop' | 'mobile'
    hash: string
    w: number
    h: number
    capturedAt: string
    alt: string
  }[]
  health: {
    checkedAt: string | null
    ok: boolean | null
    status: number | null
    downSince: string | null
  } | null
  history: { at: string; by: string; fields: string[] }[]
}

/** La última revisión de la lista: el `verifiedAt` más reciente de sus fichas ('' sin fichas). */
export function hechasEnUyVerifiedAt(items: readonly Pick<HechaEnUy, 'verifiedAt'>[]): string {
  return items.reduce((max, item) => (item.verifiedAt > max ? item.verifiedAt : max), '')
}

/** La única referencia a Reddit de la página: el hilo, con su fecha. Sin usuarios ni citas. */
export const HECHAS_EN_UY_THREAD = Object.freeze({
  url: 'https://www.reddit.com/r/CharruaDevs/comments/1xyrlpa/recopilatorio_apps_uruguayas/',
  title: 'Recopilatorio apps uruguayas',
  subreddit: 'r/CharruaDevs',
  date: '2026-11-17',
})

export const HECHAS_EN_UY_CATEGORIES: readonly HechaEnUyCategory[] = Object.freeze([
  {
    id: 'transporte',
    label: 'Para moverte en ómnibus',
    blurb: 'Dónde viene el ómnibus, cuánto falta y cómo llegar, en Montevideo y el interior.',
    icon: 'mdi-bus-marker',
  },
  {
    id: 'plata',
    label: 'Plata y compras',
    blurb: 'Gastos compartidos, descuentos y cuentas que conviene hacer antes de pagar.',
    icon: 'mdi-wallet-outline',
  },
  {
    id: 'salidas',
    label: 'Salidas y fiestas',
    blurb: 'Cine, fiestas y casamientos.',
    icon: 'mdi-ticket-outline',
  },
  {
    id: 'deporte',
    label: 'Deporte',
    blurb: 'Para entrenar, correr, surfear o juntar cuatro para el pádel.',
    icon: 'mdi-run',
  },
  {
    id: 'dia-a-dia',
    label: 'Para el día a día',
    blurb: 'Para la casa, la ciudad y los datos de todos los días.',
    icon: 'mdi-account-group-outline',
  },
  {
    id: 'herramientas',
    label: 'Herramientas y creatividad',
    blurb: 'Servicios web que resuelven una tarea puntual.',
    icon: 'mdi-star-four-points-outline',
  },
  {
    id: 'juegos',
    label: 'Para jugar',
    blurb: 'Juegos para el navegador o el teléfono, varios con cosas de acá.',
    icon: 'mdi-gamepad-variant-outline',
  },
  {
    id: 'negocios',
    label: 'Para tu negocio',
    blurb: 'Software para comercios, consultorios, gimnasios y unipersonales.',
    icon: 'mdi-store-outline',
  },
  {
    id: 'codigo-abierto',
    label: 'Código abierto',
    blurb: 'Para quien programa: bibliotecas, herramientas y una comunidad donde contribuir.',
    icon: 'mdi-code-braces',
  },
])

export const HECHAS_EN_UY_PLATFORM_LABELS: Readonly<Record<HechaEnUyPlatform, string>> =
  Object.freeze({
    web: 'Web',
    android: 'Android',
    ios: 'iPhone',
    api: 'API',
    biblioteca: 'Biblioteca de Python',
  })

export const HECHAS_EN_UY_PLATFORM_ICONS: Readonly<Record<HechaEnUyPlatform, string>> =
  Object.freeze({
    web: 'mdi-web',
    android: 'mdi-android',
    ios: 'mdi-apple',
    api: 'mdi-api',
    biblioteca: 'mdi-code-braces',
  })

export interface HechaEnUyLink {
  label: string
  href: string
  icon: string
  ariaLabel: string
}

/**
 * Los botones de una tarjeta, en dos grupos porque llevan `rel` distinto: los del proyecto son una
 * elección editorial (sólo `noopener`, para que el desarrollador vea de dónde llegó la visita) y los
 * de tienda copian a /apps-utiles-uruguay (`noopener noreferrer nofollow`).
 */
export function hechasEnUyLinks(item: HechaEnUy): {
  site: HechaEnUyLink[]
  stores: HechaEnUyLink[]
} {
  const site: HechaEnUyLink[] = []
  if (item.url) {
    const label = item.urlLabel ?? 'Ir al sitio'
    site.push({
      label,
      href: item.url,
      icon: new URL(item.url).hostname === 'github.com' ? 'mdi-github' : 'mdi-web',
      ariaLabel: `${label} de ${item.name} (se abre en otra pestaña)`,
    })
  }
  if (item.docs) {
    site.push({
      label: 'Documentación',
      href: item.docs,
      icon: 'mdi-book-open-page-variant-outline',
      ariaLabel: `Documentación de ${item.name} (se abre en otra pestaña)`,
    })
  }
  const stores: HechaEnUyLink[] = []
  if (item.android) {
    stores.push({
      label: 'Google Play',
      href: usefulAppPlayUrl(item.android.id),
      icon: 'mdi-google-play',
      ariaLabel: `${item.name} en Google Play (se abre en otra pestaña)`,
    })
  }
  if (item.ios) {
    stores.push({
      label: 'App Store',
      href: usefulAppAppStoreUrl(item.ios.id),
      icon: 'mdi-apple',
      ariaLabel: `${item.name} en el App Store (se abre en otra pestaña)`,
    })
  }
  return { site, stores }
}

/** El nombre corto de un proyecto, para la prosa: «Clara: Bienestar Digital» → «Clara». */
export function hechasEnUyShortName(item: HechaEnUy): string {
  return item.name.split(':')[0]!.trim()
}

/** «a; b; y c» (las partes llevan comas adentro, así que se separan con punto y coma). */
function joinParts(parts: string[]): string {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join('; ')}; y ${parts[parts.length - 1]}`
}

/** Cuántas apps nombra cada categoría en la respuesta: con toda la lista el texto no se podía leer. */
const FAQ_APPS_POR_CATEGORIA = 3

/**
 * Las dos respuestas que nombran proyectos se ARMAN con la lista que llega de la base: la página invita a mandar apps,
 * y una lista escrita a mano quedaría vieja con la primera que se sume.
 */
function faqQueApps(items: readonly HechaEnUy[]): string {
  return hechasEnUyByCategory(items)
    .map(({ category, items: inGroup }) => {
      const named = inGroup
        .slice(0, FAQ_APPS_POR_CATEGORIA)
        .map(item => `${hechasEnUyShortName(item)}, ${item.tagline}`)
      const more = inGroup.length - named.length
      return `${category.label}: ${joinParts(more > 0 ? [...named, `${more} más`] : named)}.`
    })
    .join(' ')
}

type HechaEnUyConPrecio = HechaEnUy & { priceKind?: HechaEnUyPriceKind | null }

const HECHAS_EN_UY_PRICE_LABELS: Record<HechaEnUyPriceKind, string> = {
  gratis: 'Gratis',
  'codigo-abierto': 'Gratis, código abierto',
  freemium: 'Gratis, con parte paga',
  pago: 'De pago',
}

/** Precio y dónde se usa, en una línea para la tarjeta del índice: «Gratis · Web · Android». */
export function hechasEnUyFacts(item: HechaEnUyConPrecio): string {
  return [
    ...(item.priceKind ? [HECHAS_EN_UY_PRICE_LABELS[item.priceKind]] : []),
    ...item.platforms.map(platform => HECHAS_EN_UY_PLATFORM_LABELS[platform]),
  ].join(' · ')
}

/** Un conteo y no la lista de precios: el de cada app va en su ficha, con las palabras del proyecto. */
function faqSonGratis(items: readonly HechaEnUyConPrecio[]): string {
  const count = (...kinds: HechaEnUyPriceKind[]) =>
    items.filter(item => item.priceKind && kinds.includes(item.priceKind)).length
  const unpriced = items.filter(item => !item.priceKind).length
  const parts = [
    { n: count('gratis', 'codigo-abierto'), one: 'es gratis', many: 'son gratis' },
    { n: count('freemium'), one: 'tiene una parte paga', many: 'tienen una parte paga' },
    { n: count('pago'), one: 'es paga', many: 'son pagas' },
    { n: unpriced, one: 'no publica un precio', many: 'no publican un precio' },
  ]
    .filter(part => part.n > 0)
    .map(part => `${part.n} ${part.n === 1 ? part.one : part.many}`)
  return `Depende de cada una. De las ${items.length} de la lista: ${joinParts(parts)}. El precio, con lo que dice el propio proyecto, va en cada ficha.`
}

/** Preguntas frecuentes, en texto plano (FaqSection emite el FAQPage con estas mismas palabras). */
export function hechasEnUyFaq(items: readonly HechaEnUyConPrecio[]): FaqItem[] {
  return [
    {
      id: 'que-apps',
      question: '¿Qué apps hechas en Uruguay hay en esta lista?',
      answer: faqQueApps(items),
    },
    {
      id: 'sumar-mi-app',
      question: '¿Cómo sumo mi app a la lista?',
      answer:
        'Mandanos el nombre, el enlace a su web o a su ficha de tienda y qué hace en una frase, desde el formulario de esta misma página. La revisamos en su propia web y, si encaja, la sumamos con lo que dice ella. No se cobra nada por aparecer.',
    },
    {
      id: 'por-que-no-apps-utiles',
      question: '¿Por qué estas apps no están en Apps útiles?',
      answer:
        'Ese directorio sólo lleva apps de Google Play o del App Store de Uruguay que publica quien presta el servicio, como la del BPS o la de UTE, y alguna no oficial sólo si la usa muchísima gente. Las de esta lista son proyectos independientes, que no hablan en nombre de ningún organismo, y muchas funcionan sólo en la web.',
      link: { label: 'Apps útiles en Uruguay', to: '/apps-utiles-uruguay' },
    },
    {
      id: 'son-gratis',
      question: '¿Son gratis?',
      answer: faqSonGratis(items),
    },
    {
      id: 'quien-elige',
      question: '¿Quién elige qué entra?',
      answer:
        'Es una lista editorial de Cambio Uruguay. Empezó con lo que la gente compartió en un hilo de r/CharruaDevs, suma lo que llega por el formulario de esta página o se presenta en otras comunidades uruguayas de Reddit, y cada proyecto se revisa a mano en su propia web o ficha de tienda. Nadie paga por aparecer y los enlaces no son de afiliados.',
    },
  ]
}

/** Las categorías en orden, cada una con sus proyectos; una categoría vacía no se devuelve. */
export function hechasEnUyByCategory<T extends HechaEnUy>(
  items: readonly T[]
): { category: HechaEnUyCategory; items: T[] }[] {
  return HECHAS_EN_UY_CATEGORIES.map(category => ({
    category,
    items: items.filter(item => item.category === category.id),
  })).filter(group => group.items.length > 0)
}

/** Cuántos tienen ficha en Google Play o en el App Store. */
export function hechasEnUyWithStore(items: readonly HechaEnUy[]): number {
  return items.filter(item => Boolean(item.android || item.ios)).length
}

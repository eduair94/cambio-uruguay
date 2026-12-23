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
// Desde el 23/12/2026 los juegos tienen su página propia, /juegos-hechos-en-uruguay, con la misma
// colección, la misma API paginada y las mismas fichas (utils/appsHechasDirectory.ts decide qué va en
// cada lista). La portada, el precio de lista y las reseñas de un juego de Steam los lee el job.
//
// Módulo puro (sin Vue ni Nuxt) para que lo cargue vitest. `utils/` es un espacio de auto-import
// plano: todo lo exportado lleva el prefijo HECHAS_EN_UY / hechasEnUy para no chocar con moneyApps.ts
// ni con usefulApps.ts.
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

export type HechaEnUyPlatform =
  'web' | 'android' | 'ios' | 'windows' | 'mac' | 'linux' | 'consola' | 'api' | 'biblioteca'

/** El género de un juego: sólo lo llevan las fichas de la categoría «juegos». */
export type HechaEnUyGenreId =
  | 'estrategia'
  | 'accion'
  | 'rol'
  | 'terror'
  | 'aventura'
  | 'deporte'
  | 'cartas'
  | 'ingenio'
  | 'simulacion'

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
 * - `camara-uruguaya`: el estudio figura entre los socios de la Cámara Uruguaya de Videojuegos.
 * - `para-uruguay`: su web está hecha para el mercado uruguayo, pero no dice quién lo hace.
 * - `hilo`: su web no dice nada de Uruguay; llegó porque su autor lo compartió en el hilo.
 */
export type HechaEnUyOrigin =
  'hecha-por-uruguayos' | 'domicilio-en-uruguay' | 'camara-uruguaya' | 'para-uruguay' | 'hilo'

export type HechaEnUySteamState = 'disponible' | 'acceso-anticipado' | 'proximamente'

/** Lo que el job lee de Steam (espejo de `AppUySteamInfo` en classes/apps-uy/types.ts). */
export interface HechaEnUySteamInfo {
  state: HechaEnUySteamState
  /** YYYY-MM-DD; `releasePrecision` dice hasta dónde vale. */
  releaseDate: string | null
  releasePrecision: 'dia' | 'mes' | 'trimestre' | 'anio' | null
  isFree: boolean
  /** En pesos uruguayos, sin rebajas. null = gratis o todavía sin precio. */
  listPriceUyu: number | null
  coverUrl: string | null
  screenshots: string[]
  reviews: { count: number; percentPositive: number } | null
  checkedAt: string
}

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
  /** Id numérico de la ficha de Steam. */
  steam?: { id: string }
  category: HechaEnUyCategoryId
  genre?: HechaEnUyGenreId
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
  steamInfo?: HechaEnUySteamInfo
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
  steam?: { id: string }
  category: HechaEnUyCategoryId
  genre?: HechaEnUyGenreId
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
  steamInfo?: HechaEnUySteamInfo | null
  history: { at: string; by: string; fields: string[] }[]
}

/** La última revisión de la lista: el `verifiedAt` más reciente de sus fichas ('' sin fichas). */
export function hechasEnUyVerifiedAt(items: readonly Pick<HechaEnUy, 'verifiedAt'>[]): string {
  return items.reduce((max, item) => (item.verifiedAt > max ? item.verifiedAt : max), '')
}

export const HECHAS_EN_UY_PATH = '/apps-hechas-en-uruguay'
export const JUEGOS_HECHOS_EN_UY_PATH = '/juegos-hechos-en-uruguay'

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

export const HECHAS_EN_UY_GENRES: readonly {
  id: HechaEnUyGenreId
  label: string
  icon: string
}[] = Object.freeze([
  { id: 'estrategia', label: 'Estrategia', icon: 'mdi-chess-rook' },
  { id: 'accion', label: 'Acción', icon: 'mdi-sword' },
  { id: 'rol', label: 'Rol', icon: 'mdi-sword-cross' },
  { id: 'terror', label: 'Terror', icon: 'mdi-ghost-outline' },
  { id: 'aventura', label: 'Aventura', icon: 'mdi-compass-outline' },
  { id: 'deporte', label: 'Deporte', icon: 'mdi-soccer' },
  { id: 'cartas', label: 'Cartas', icon: 'mdi-cards-outline' },
  { id: 'ingenio', label: 'Ingenio y palabras', icon: 'mdi-puzzle-outline' },
  { id: 'simulacion', label: 'Simulación', icon: 'mdi-tractor-variant' },
])

export const HECHAS_EN_UY_PLATFORM_LABELS: Readonly<Record<HechaEnUyPlatform, string>> =
  Object.freeze({
    web: 'Web',
    android: 'Android',
    ios: 'iPhone',
    windows: 'Windows',
    mac: 'Mac',
    linux: 'Linux',
    consola: 'Consola',
    api: 'API',
    biblioteca: 'Biblioteca de Python',
  })

export const HECHAS_EN_UY_PLATFORM_ICONS: Readonly<Record<HechaEnUyPlatform, string>> =
  Object.freeze({
    web: 'mdi-web',
    android: 'mdi-android',
    ios: 'mdi-apple',
    windows: 'mdi-microsoft-windows',
    mac: 'mdi-laptop',
    linux: 'mdi-linux',
    consola: 'mdi-controller',
    api: 'mdi-api',
    biblioteca: 'mdi-code-braces',
  })

/** La ficha de un juego en Steam, sin parámetros de seguimiento. */
export function hechasEnUySteamUrl(id: string): string {
  return `https://store.steampowered.com/app/${encodeURIComponent(id)}/`
}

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
export type HechaEnUyLinkable = Pick<
  HechaEnUy,
  'name' | 'url' | 'urlLabel' | 'docs' | 'android' | 'ios' | 'steam'
>

export function hechasEnUyLinks(item: HechaEnUyLinkable): {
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
  if (item.steam) {
    stores.push({
      label: 'Steam',
      href: hechasEnUySteamUrl(item.steam.id),
      icon: 'mdi-steam',
      ariaLabel: `${item.name} en Steam (se abre en otra pestaña)`,
    })
  }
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
export function hechasEnUyShortName(item: Pick<HechaEnUy, 'name'>): string {
  return item.name.split(':')[0]!.trim()
}

/** «Ironhide Game Studio, según su web» → «Ironhide Game Studio». */
export function hechasEnUyStudio(item: Pick<HechaEnUy, 'publisher'>): string | null {
  return item.publisher?.split(',')[0]!.trim() || null
}

const HECHAS_EN_UY_PRICE_LABELS: Record<HechaEnUyPriceKind, string> = {
  gratis: 'Gratis',
  'codigo-abierto': 'Gratis, código abierto',
  freemium: 'Gratis, con parte paga',
  pago: 'De pago',
}

/** `$ 1.234`, como lo escribe el sitio. */
export function hechasEnUyPesos(value: number): string {
  return `$ ${Math.round(value).toLocaleString('es-UY')}`
}

type HechaEnUyPriced = Pick<HechaEnUy, 'android' | 'steam'> & {
  priceKind?: HechaEnUyPriceKind | null
  steamInfo?: Pick<HechaEnUySteamInfo, 'state' | 'listPriceUyu'> | null
}

/**
 * El precio de la tarjeta. El de Steam es el de lista (sin rebajas, que duran días); un juego que
 * todavía no salió no tiene precio aunque su ficha lo adelante. '' = el proyecto no publica ninguno.
 */
export function hechasEnUyPriceLine(item: HechaEnUyPriced): string {
  if (item.steamInfo?.state === 'proximamente') return 'Todavía no salió'
  const listed = item.steamInfo?.listPriceUyu
  if (listed && item.priceKind === 'pago') return `${hechasEnUyPesos(listed)} en Steam`
  if (listed && item.priceKind === 'freemium' && item.android)
    return `Gratis en Android, ${hechasEnUyPesos(listed)} en Steam`
  return item.priceKind ? HECHAS_EN_UY_PRICE_LABELS[item.priceKind] : ''
}

/** «97 % positivas en Steam (17.693 reseñas)». */
export function hechasEnUyReviewsLine(reviews: HechaEnUySteamInfo['reviews'] | undefined): string {
  if (!reviews) return ''
  const noun = reviews.count === 1 ? 'reseña' : 'reseñas'
  return `${reviews.percentPositive} % positivas en Steam (${reviews.count.toLocaleString('es-UY')} ${noun})`
}

/** Género o categoría y dónde se usa, en una línea: «Estrategia · Android · Windows». */
export function hechasEnUyFacts(item: Pick<HechaEnUy, 'category' | 'genre' | 'platforms'>): string {
  const topic = item.genre
    ? HECHAS_EN_UY_GENRES.find(genre => genre.id === item.genre)?.label
    : HECHAS_EN_UY_CATEGORIES.find(category => category.id === item.category)?.label
  return (
    [topic, ...item.platforms.map(platform => HECHAS_EN_UY_PLATFORM_LABELS[platform])]
      .filter(Boolean)
      // El punto queda al final del renglón cuando la línea se parte, nunca al principio del siguiente.
      .join('\u00A0· ')
  )
}

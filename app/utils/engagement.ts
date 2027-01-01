import { normalizeAdPath } from './ads'
import { isBareRoute } from './bareRoutes'
import { captureAllowedForPath } from './capture'
import { normalizeSharePath } from './sharedLinks'

export const ENGAGEMENT_SESSION_KEY = 'cu_followup_seen'
export const ENGAGEMENT_DISMISS_KEY = 'cu_followup_dismissed'
export const ENGAGEMENT_DISMISS_DAYS = 60

export type FollowUpKind = 'account' | 'newsletter'

// Offer rate alerts where they answer the reader's current task. Other tools and
// directories already have their own save/search-alert actions.
const RATE_ROUTES = ['/', '/dolar-hoy', '/cotizacion', '/historico', '/dolar', '/casa']
const NO_ASK = [
  '/privacidad',
  '/terminos',
  '/acerca',
  '/newsletter',
  '/contacto',
  '/boton-de-arrepentimiento',
]

export function followUpForPath(path: string): FollowUpKind | null {
  const clean = normalizeAdPath(path)
  if (NO_ASK.some(p => clean === p || clean.startsWith(`${p}/`))) return null
  if (RATE_ROUTES.some(p => clean === p || (p !== '/' && clean.startsWith(`${p}/`))))
    return 'account'
  return captureAllowedForPath(clean) ? 'newsletter' : null
}

export function mayShowFollowUp(opts: {
  seen: boolean
  dismissedAt: string | null
  now: number
}): boolean {
  if (opts.seen) return false
  if (!opts.dismissedAt) return true
  const dismissedAt = Number(opts.dismissedAt)
  if (!Number.isFinite(dismissedAt) || dismissedAt <= 0) return true
  // A clock moving backwards must not turn a refusal into a new invitation.
  return opts.now - dismissedAt >= ENGAGEMENT_DISMISS_DAYS * 86_400_000
}

/**
 * Where the end-of-page "share" invitation goes. Not tied to the follow-up above: sharing is not
 * a sales ask, it is how a reader passes on something useful, so every public page a reader can
 * land on offers it — directories, maps and calculators included (until 20/12/2026 they had
 * none, because the invitation rode on the newsletter/account rule). Out: the NO_ASK pages, the
 * embeds, forms and private dashboards, and the pages whose content is somebody else's text.
 */
const NO_SHARE = [
  ...NO_ASK,
  '/cuenta',
  '/conectar',
  '/offline',
  '/estado',
  '/s',
  '/estadisticas-de-busqueda',
  '/estadisticas-por-pagina',
  '/estadisticas-de-uso',
  '/opinion-alquileres',
  '/opiniones-alquileres',
  '/opinion-detallada',
  '/contactos-comerciales',
  '/oportunidades-reddit',
]

export function shareInviteAllowed(path: string): boolean {
  if (isBareRoute(path)) return false
  const clean = normalizeAdPath(path)
  if (NO_SHARE.some(p => clean === p || clean.startsWith(`${p}/`))) return false
  // The button (ShareButtons) hides itself on a path it cannot share. Without this check the
  // invitation asked "¿Con quién salís…? Mandale el enlace" over an empty space (/cerca-de-mi,
  // not shareable on purpose, 20/12/2026): the question and the button answer to one rule.
  return normalizeSharePath(path) !== null
}

/**
 * Who the reader could send this page to. "Would this help someone?" makes the reader search
 * their head for a person; naming the situation ("someone looking for a rental") hands them one,
 * and a share is a person before it is a button. Each key has its title in
 * i18n/locales/readerFollowUp.ts (`shareTitle_<key>`); `default` keeps the generic one.
 */
export type ShareAudience = 'rent' | 'home' | 'vehicle' | 'rates' | 'product' | 'discounts'

const SHARE_AUDIENCES: ReadonlyArray<readonly [ShareAudience, readonly string[]]> = [
  ['rent', ['/alquileres', '/alquilar', '/alquiler-', '/coeficiente-de-reajuste-de-alquileres']],
  [
    'home',
    [
      '/venta-viviendas',
      '/casas-en-venta',
      '/apartamentos-en-venta',
      '/oportunidades-inmobiliarias',
      '/terrenos-en-venta',
      '/chacras-en-venta',
      '/campos-en-venta',
      '/oportunidades-terrenos',
      '/oportunidades-compra-para-alquilar',
      '/apartamentos-en-pozo',
      '/cooperativas-de-vivienda',
    ],
  ],
  [
    'vehicle',
    [
      '/autos-',
      '/oportunidades-autos',
      '/mercado-de-autos',
      '/que-auto-comprar',
      '/motos-',
      '/comprar-auto',
    ],
  ],
  [
    'rates',
    [
      '/dolar',
      '/cotizacion',
      '/convertir',
      '/casa',
      '/mejor-casa-de-cambio',
      '/casas-de-cambio',
      '/historico',
      '/sucursales',
    ],
  ],
  [
    'product',
    [
      '/computadoras-',
      '/laptops-',
      '/oportunidades-computadoras',
      '/celulares-',
      '/equipar-casa',
      '/monopatines-',
      '/bicicletas-',
      '/cortadoras-',
      '/consolas-',
      '/tablets-',
      '/monitores-',
      '/smartwatches-',
      '/lectores-de-libros-',
      '/proyectores-',
      '/cuatriciclos-',
      '/casas-contenedor-',
      '/contenedores-',
      '/depositos-y-galpones-',
      '/sillas-',
      '/productos-que-te-cambian',
    ],
  ],
  ['discounts', ['/descuentos-']],
]

/** `/dolar` matches `/dolar`, `/dolar/…` and `/dolar-hoy`; a prefix ending in `-` matches as is. */
function audiencePrefix(clean: string, prefix: string): boolean {
  if (prefix.endsWith('-')) return clean.startsWith(prefix)
  return clean === prefix || clean.startsWith(`${prefix}/`) || clean.startsWith(`${prefix}-`)
}

export function shareAudienceFor(path: string): ShareAudience | null {
  const clean = normalizeAdPath(path)
  if (clean === '/') return 'rates'
  const hit = SHARE_AUDIENCES.find(([, prefixes]) => prefixes.some(p => audiencePrefix(clean, p)))
  return hit ? hit[0] : null
}

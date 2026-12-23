// Un navegador manejado por un programa no es una visita.
//
// Medido el 16/11/2026: 388 de las 1.190 sesiones "directas" de Uruguay en 28 días duraron cero
// segundos y repetían la misma firma de dispositivo sobre la misma URL. Eran las auditorías del
// propio sitio (Playwright contra producción, con User-Agent `cu-seo-audit` y
// `cambio-uruguay-audit`) contándose como lectores, y son parte de por qué el canal directo
// "rebotaba" 46 %. Fuera de Uruguay, el 73 % de las sesiones de la propiedad era tráfico
// automatizado de terceros.
//
// `navigator.webdriver` es la señal estándar: lo pone en `true` el navegador cuando lo maneja
// WebDriver, Playwright o Puppeteer, y un lector nunca lo tiene. Un programa que se esfuerza por
// esconderse lo apaga, así que esto no es un filtro de bots: saca de la medición a quien no se
// esconde, que incluye a todas nuestras herramientas.
//
// LA TRAMPA QUE DEJA: una auditoría con Playwright ya no ve salir ningún hit de Analytics, y eso
// se lee igual que "GA está roto". Para medir la medición, la prueba pone
// `localStorage.cu_measure_automation = '1'` antes de cargar (o en un `addInitScript`).
//
// PURE: el plugin le pasa lo que leyó del navegador.

/** localStorage: esta sesión automatizada SÍ quiere ver salir los hits (para probar la medición). */
export const MEASURE_AUTOMATION_KEY = 'cu_measure_automation'

/**
 * localStorage: esta sesión automatizada SÍ quiere el service worker (para probar la PWA).
 *
 * `plugins/pwa-automation-guard.client.ts` no deja registrar el worker a un navegador manejado por
 * un programa: al instalarse, el worker baja el precache entero (unos 280 archivos) y una visita
 * automatizada, que carga una página y se va, pasaba a costar todo eso. La marca interna
 * (`cu_internal`) NO cuenta acá: es de medición, y el navegador del dueño sí usa la PWA.
 */
export const WORKER_AUTOMATION_KEY = 'cu_worker_automation'

/**
 * localStorage: esta sesión automatizada SÍ quiere cargar anuncios (para probar AdSense).
 *
 * El 22/12/2026 las auditorías propias abrieron unas 2.700 páginas desde Uruguay. GA4 y Clarity no
 * las contaron, pero AdSense sí: la marca interna sólo apagaba la medición. Ese día
 * tres de cada cuatro pedidos de anuncios uruguayos salieron de computadoras, y Google llenó menos
 * del 3 % de ésos. Un anuncio pedido por un programa es tráfico inválido, y la
 * cuenta es una sola para todo el sitio.
 */
export const ADS_AUTOMATION_KEY = 'cu_ads_automation'

/**
 * localStorage: este navegador es NUESTRO y no es una visita (`'1'`).
 *
 * El hueco que deja `navigator.webdriver`: un Chrome de verdad manejado por CDP (el del dueño en la
 * OMEN 15, el del servidor que usan los agentes por `chrome-devtools-mcp`) no lo pone, y su
 * User-Agent es el de un Chrome cualquiera. El 30/11/2026 eso sumó ~4.000 "visitas" uruguayas en
 * Cloudflare y GA4 —Chrome en Windows, Montevideo, ventanas de 390×844 y 1536×864, ~80 páginas
 * por sesión—, que eran auditorías propias. La marca se pone UNA vez por perfil de navegador
 * (consola: `localStorage.cu_internal = '1'` en cambio-uruguay.com) y el ayudante
 * `~/.claude/tools/cdp-own-window.mjs` la inyecta en cada documento. Saca de la medición también
 * las visitas del dueño desde ese perfil, que tampoco son lectores.
 */
export const INTERNAL_BROWSER_KEY = 'cu_internal'

const OWN_AUTOMATION = /HeadlessChrome|cu-seo-audit|cambio-uruguay-audit/i

export function isAutomatedClient(
  client: { webdriver?: boolean; userAgent?: string } | null | undefined,
  optedIn = false,
  internal = false
): boolean {
  if (optedIn) return false
  if (internal) return true
  if (!client) return false
  return client.webdriver === true || OWN_AUTOMATION.test(client.userAgent || '')
}

/** Lee la marca de navegador interno; sin almacenamiento, no es interno. */
export function isMarkedInternal(storage: Pick<Storage, 'getItem'> | null | undefined): boolean {
  try {
    return storage?.getItem(INTERNAL_BROWSER_KEY) === '1'
  } catch {
    return false
  }
}

/** Si este navegador no debe pedir anuncios: es nuestro o lo maneja un programa. */
export function adsRefusedHere(
  client: { webdriver?: boolean; userAgent?: string } | null | undefined,
  storage: Pick<Storage, 'getItem'> | null | undefined
): boolean {
  let optedIn = false
  try {
    optedIn = storage?.getItem(ADS_AUTOMATION_KEY) === '1'
  } catch {
    // Sin almacenamiento no hay permiso explícito.
  }
  return isAutomatedClient(client, optedIn, isMarkedInternal(storage))
}

/** `window.localStorage`, o null cuando el navegador tira al tocarlo (cookies bloqueadas). */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

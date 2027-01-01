import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { CONSENT_STRICT_REGIONS } from './utils/consent'
import { EXTRA_LOCALES } from './utils/locales'
import { ORGANIZATION_SAME_AS } from './utils/organizationProfiles'
import {
  ANY_LOCALE_PREFIX_PATTERN,
  SHARED_LINK_PATTERN,
  SITEMAP_NOINDEX_PATTERN,
  localePrefixPattern,
} from './utils/sitemapFilters'
import { extraMessagesVersion } from './i18n/extraMessagesVersion'
import { I18N_MESSAGE_SOURCES, i18nMessagesVersion } from './i18n/messagesVersion'
import { hashedChunkFileNames, letBuildAssetsFallThrough } from './utils/deploySkew'
import { ROBOTS_INDEXABLE } from './utils/robotsMeta'
import { preloadLatinTextFont } from './utils/textFont'

// The machine-translated messages, served as public JSON (i18n/locales/extra.ts explains why
// they are not bundled). The hash goes in their URL so a deploy with new copy is a new URL.
const EXTRA_MESSAGES_DIR = fileURLToPath(new URL('./i18n/extra', import.meta.url))
const extraLocalesVersion = extraMessagesVersion(EXTRA_MESSAGES_DIR)

// The route the browser fetches vue-i18n messages from before hydrating, versioned by CONTENT
// (i18n/messagesVersion.ts explains why the module's own hash is not enough). With the version in
// the path the response is immutable: server/plugins/i18n-messages-cache.ts says so, and
// server/routes/_i18n/[...path].ts forwards a stale version to this one.
const I18N_DIR = fileURLToPath(new URL('./i18n', import.meta.url))
const ATOMIC_FS_DRIVER = fileURLToPath(new URL('./server/storage/atomicFs.mjs', import.meta.url))
// The atomic driver is for POSIX, which is where the site builds and runs. On Windows it can do
// neither of its two jobs: `rename` over a file another process has open is refused (EPERM), and
// Nitro hands the driver's absolute path to Node's import(), where `C:\\...` is not a specifier
// ("Received protocol 'c:'"). From 2026-11-20 (#350) to this line, `nuxi prepare` and `nuxt build`
// failed on every Windows checkout. A Windows machine keeps unstorage's own `fs` driver: it only
// ever serves one local process.
const SITEMAP_CACHE_DRIVER = process.platform === 'win32' ? 'fs' : ATOMIC_FS_DRIVER
const i18nMessagesVersionId = i18nMessagesVersion(I18N_DIR, I18N_MESSAGE_SOURCES)

// Read only this checkout: app remains a self-contained deploy surface. PM2
// need not load .env again; Nuxt serializes these build defaults into runtimeConfig.
const sentryRelease = (() => {
  if (process.env.SENTRY_RELEASE) return process.env.SENTRY_RELEASE
  const revision =
    process.env.GITHUB_SHA ||
    (() => {
      try {
        return execFileSync('git', ['rev-parse', 'HEAD'], {
          cwd: fileURLToPath(new URL('.', import.meta.url)),
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
          timeout: 3000,
        }).trim()
      } catch {
        return 'unknown'
      }
    })()
  return `cambio-uruguay-app@${revision}`
})()
const sentryDefaults = {
  enabled: process.env.SENTRY_ENABLED !== '0' && process.env.SENTRY_ENABLED !== 'false',
  environment: process.env.SENTRY_ENVIRONMENT || 'production',
  release: sentryRelease,
}

// robots.txt: the translated used-car adverts (`/fr/autos-usados-uruguay/ml-…`). An advert is
// noindex in every language and expires within weeks; since every page answers in every locale,
// ClaudeBot alone asked for 3.729 of them on 2026-11-06 (none the day before), a full SSR each,
// and the site workers stalled. The Spanish advert stays crawlable (noindex, follow). The longer
// Allow rules win over the Disallow: the translated model, make and budget pages stay open, and so do
// the share cards (`/__og-image__/image/en/autos-usados-uruguay/og.png`), which the `*` also
// reaches and which social crawlers read through the wildcard group.
// Both robots groups list these: an explicit group does not inherit the wildcard group's rules.
const TRANSLATED_ADVERTS_DISALLOW = [
  '/*/autos-usados-uruguay/',
  // The advert comparison with a selection (`?autos=<key>`): every car card in the directory, the
  // model and the budget pages links to its own one, so each advert minted a noindex URL that
  // crawlers kept fetching. Clarity (2026-11-19/21): ~30 sessions of 0 s on those URLs, all
  // Windows Chrome from the US, Brazil, Colombia, Malaysia, Hong Kong, Russia and China. The bare
  // comparison page stays open.
  '/autos-usados-uruguay/comparar?',
  // Lo mismo en motos (2026-11-23): la ficha de cada aviso traducida y la comparación con
  // selección (`?motos=<key>`). Las fichas por MODELO traducidas siguen abiertas: no van acá.
  '/*/motos-usadas-uruguay/aviso/',
  '/motos-usadas-uruguay/comparar?',
  // Y en computadoras (2026-11-24): la ficha de cada aviso traducida. Vence en días y responde en
  // los 38 idiomas; la española sigue abierta (noindex, follow), como las de autos y motos.
  '/*/computadoras-usadas-uruguay/aviso/',
  // Y la ficha de cada local de /descuentos-con-tarjeta-uruguay traducida (2026-12-21): ~7.270
  // locales × 37 idiomas, ninguna indexable (sin traducir, 301 a la española; en portugués,
  // noindex con canónica española). ClaudeBot pidió 22.442 en 3 horas sin caché (16.959 de esos
  // 301 a 320 ms de origen cada uno, 5.475 páginas enteras), con el sitio respondiendo timeouts.
  // La ficha española sigue abierta y en el sitemap.
  '/*/descuentos-con-tarjeta-uruguay/local/',
]
// La tarjeta para compartir de cada terreno, que desde el 27/12/2026 es una imagen fija. Las direcciones
// viejas siguen dibujando una por aviso y por idioma, y PerplexityBot pedía 2,4 por segundo: los cuatro
// procesos del sitio al 113 % y dos deploys caídos porque la app no contestaba a tiempo.
// Sólo para los rastreadores de IA: las redes no las piden.
const ADVERT_CARDS_DISALLOW = ['infocasas-', 'casasweb-'].map(
  key => `/__og-image__/image/*terrenos-en-venta-uruguay/${key}`
)
// Los directorios traducidos CON filtros en la query (`/no/autos-usados-uruguay?model=…&yearMin=…`),
// sólo para los rastreadores de IA. Cada combinación por idioma es un render entero sin caché y su
// canónica es la página sin query. Access log del 2026-12-21, 85 minutos: 4.660 pedidos, 3.567 de
// ClaudeBot, 533 de OAI-SearchBot, 400 de PerplexityBot, 155 de GPTBot; Googlebot y Bingbot, 7.
// No va en el grupo `*`: ahí leen los robots de las redes, y un enlace compartido con filtros
// perdería su tarjeta. Alquileres queda afuera porque su `?page=N` es indexable.
const TRANSLATED_FILTERS_DISALLOW = [
  '/*/autos-usados-uruguay?',
  '/*/autos-0km-uruguay?',
  '/*/venta-viviendas-uruguay?',
  '/*/terrenos-en-venta-uruguay?',
  '/*/descuentos-con-tarjeta-uruguay?',
  '/*/cuanto-vale-mi-auto-uruguay?',
]
// Los repuestos con filtros, también en español. La tabla de precios de cada marca enlaza cada pieza
// (`/repuestos-de-autos-uruguay/fiat?pieza=capot`): 81 marcas × hasta 40 piezas de páginas `noindex`.
// Access log del 2026-12-21, el día que se publicaron, 19 minutos: 1.240 pedidos, casi todos de
// ClaudeBot y PerplexityBot. El directorio y las páginas de marca siguen abiertos.
const PARTS_FILTERS_DISALLOW = ['/*repuestos-de-autos-uruguay*?']
// The rules every crawler gets (the `*` group and the search-engine group below). /_nuxt/ serves
// the public JS, CSS and fonts needed to render the site, so it is never here.
const SITE_DISALLOW = [
  '/admin/',
  '/*/admin/',
  '/server/',
  '/*/server/',
  '/api-reference',
  ...[
    // The owner's Search Console dashboard: it renders the queries visitors typed, so it is
    // disallowed here AND noindexed on the page AND gated server-side.
    '/estadisticas-de-busqueda',
    // El ranking privado de páginas por visita: misma lógica que el tablero de Search Console.
    '/estadisticas-por-pagina',
    // El tablero privado de uso (currency-usage-insights): tráfico por página, requireAdmin.
    '/estadisticas-de-uso',
    // El panel privado de contactos comerciales (requireAdmin).
    '/contactos-comerciales',
    // La encuesta de alquileres (se llega desde los correos) y su panel privado de respuestas.
    '/opinion-alquileres',
    '/opiniones-alquileres',
    // Lista de autores de r/CharruaDevs con nombre propio: noindex en la pagina y fuera del
    // rastreo. Los mismos datos, agregados y sin nombres, estan en /mercado-it-uruguay.
    '/ranking-usuarios-charruadevs',
  ].flatMap(path => [path, `/*${path}`]),
  // El teléfono del vendedor de un aviso o del anunciante de una vivienda: se pide con un clic,
  // con noindex y sin caché. Ningún rastreador tiene nada que hacer ahí
  // (docs/app/AUTOS_CONTACTOS.md, PROPERTY_ADVERTISERS.md y PRODUCT_LEADS.md).
  '/api/cars/contact/',
  '/api/property-contact/',
  '/api/advert-contact/',
  ...TRANSLATED_ADVERTS_DISALLOW,
]
// The site's API, closed to crawlers that do not render pages (see the `robots` block), and the
// open data under it that stays open to all of them.
const API_DISALLOW = ['/api/']
// Without the trailing slash: /llms.txt links the index `/api/datos` itself.
const API_OPEN = ['/api/datos']
const TRANSLATED_ADVERTS_ALLOW = [
  '/*/autos-usados-uruguay/precios/',
  '/*/autos-usados-uruguay/marcas/',
  '/*/autos-usados-uruguay/hasta-',
  '/__og-image__/image/*autos-usados-uruguay/',
]
// Los rastreadores de IA. Un grupo propio NO hereda el disallow general: el teléfono del vendedor de
// un aviso y el del anunciante de una vivienda van repetidos acá, o quedan habilitados a pedirlos.
const AI_CRAWLER_RULES = {
  allow: ['/', ...TRANSLATED_ADVERTS_ALLOW, ...API_OPEN],
  disallow: [
    '/admin/',
    '/*/admin/',
    '/server/',
    '/*/server/',
    '/api/cars/contact/',
    '/api/property-contact/',
    '/api/advert-contact/',
    ...TRANSLATED_ADVERTS_DISALLOW,
    ...ADVERT_CARDS_DISALLOW,
    ...TRANSLATED_FILTERS_DISALLOW,
    ...PARTS_FILTERS_DISALLOW,
    ...API_DISALLOW,
  ],
}

// The cookie banner travels in the edge-cached HTML of every visitor (first-visit variant, in the
// flow: see the `routeRules` comment). A visitor who already decided used to see it until
// hydration removed it, and the whole column jumped 123 px (CLS 0.135 on /alquileres-uruguay).
// This inline <head> script runs before the <body> is painted and only marks <html
// data-cu-consent> when `cu_consent` holds a decision the app itself would accept (what
// `useCookie` decodes — decodeURIComponent + destr — then `parseConsent`: granted|denied, bare
// or between balanced quotes); critical.css then skips painting the inline banner. The banner
// stays in the server HTML for everyone and Consent Mode is untouched (plugins/consent.client.ts).
// A literal and not an import: tests/unit/gtagEnvironment and workerEntryConfig evaluate this file
// with a closed set of imports. tests/unit/prepaint.test.ts runs this exact string and checks the
// cookie name against CONSENT_COOKIE_NAME.
const PREPAINT_CONSENT_SCRIPT =
  '(function(){try{var m=document.cookie.match(/(?:^|;\\s*)cu_consent=([^;]*)/),' +
  'v=m&&decodeURIComponent(m[1]).match(/^("?)(granted|denied)\\1$/);' +
  "if(v)document.documentElement.setAttribute('data-cu-consent',v[2])}catch(e){}})()"

// The saved theme (utils/theme.ts). The edge caches ONE light HTML per URL and Vuetify switches to
// dark only after hydration, so a reader who chose dark saw the whole page flash white on every
// load. Before the <body> is painted this reads localStorage `cu_theme` (`system` follows the OS)
// and, when it resolves to dark, marks <html data-theme="dark" data-theme-pending> and swaps every
// `v-theme--light` class the parser inserts for `v-theme--dark`: a MutationObserver callback runs
// before the next paint, so the first frame already carries Vuetify's dark classes — and with them
// the ~300 site rules keyed on `.v-theme--dark` (the app bar paints `#fff !important` under the
// light class; re-aiming the palette alone left it white, 2026-12-05). Only explicit
// `theme="dark"` props exist, so no element is meant to stay light. Vue does not patch classes on
// hydration, and `useThemeMode().init()` switches Vuetify for real and removes the mark, which
// disconnects the observer. critical.css paints the body dark and the Vuetify plugin's style
// (darkPrepaintCss) covers `:root`. A literal, like the scripts below;
// tests/unit/themePrepaint.test.ts runs this exact string and checks the key, the attribute and the
// class swap against utils/theme.ts.
const PREPAINT_THEME_SCRIPT =
  '(function(){try{var m=window.localStorage.getItem("cu_theme");' +
  'if(!(m==="dark"||(m==="system"&&window.matchMedia&&' +
  'window.matchMedia("(prefers-color-scheme: dark)").matches)))return;' +
  'var e=document.documentElement,c=document.getElementsByClassName("v-theme--light"),' +
  'f=function(){for(var a=[].slice.call(c),i=0;i<a.length;i++)' +
  'a[i].classList.replace("v-theme--light","v-theme--dark")},' +
  'o=new MutationObserver(function(){if(!e.hasAttribute("data-theme-pending"))return o.disconnect();f()});' +
  'e.setAttribute("data-theme","dark");e.setAttribute("data-theme-pending","");' +
  'o.observe(e,{childList:true,subtree:true,attributes:true,' +
  'attributeFilter:["class","data-theme-pending"]})}catch(_){}})()'

// Who browses without ads (utils/adFree.ts). The edge keeps ONE HTML per URL, with the manual
// units' reserved boxes, the desktop rail's column and the «Quitar anuncios» entries for everyone;
// `viewer` turns `free` only after hydration (plugins/ad-free.client.ts), so a donor saw every
// page load with the ad boxes and then re-flow when they left: the reading column widened by
// 324 px and everything under an in-article unit jumped (CLS 0.34 on
// /descuentos-con-tarjeta-uruguay, measured 2026-12-21). Before the <body> is painted this reads
// the hint the plugin stores in localStorage `cu_adfree_v1` and, for a period that has not ended,
// marks <html data-cu-adfree>; critical.css then never paints those pieces and the layout drops
// the rail column. Same rule as `decideFromHint` → `free`; the plugin removes the mark if the
// server says the period is over. A literal, like the scripts around it;
// tests/unit/adFreePrepaint.test.ts runs this exact string against utils/adFree.ts.
const PREPAINT_ADFREE_SCRIPT =
  '(function(){try{var h=JSON.parse(window.localStorage.getItem("cu_adfree_v1")||"null");' +
  'if(h&&typeof h.uid==="string"&&h.uid&&typeof h.until==="string"&&' +
  'new Date(h.until).getTime()>Date.now())' +
  'document.documentElement.setAttribute("data-cu-adfree","")}catch(_){}})()'

// The A/B arms (utils/abTests.ts, docs/analytics/AB_TESTS.md). Same reason as the consent script:
// the edge keeps ONE copy of the HTML per URL, so the server cannot split visitors. Before the
// <body> is painted this reads (or creates) a random browser id in localStorage `cu_ab` and marks
// <html data-ab-<test>="a|b"> for each test inside its UTC date window; CSS shows the arm, so no
// variant ever moves a painted page. FNV-1a of `<id>:<test>` plus Murmur3's final mix (FNV's low
// bit is only the parity of the characters: without the mix the arms of two tests came out
// perfectly correlated) — one salt per test, so the arms of two tests are independent. A program-driven browser (navigator.webdriver: e2e, honest bots) gets
// no mark and sees the control. Blocked storage throws inside the try: no mark, control.
// A literal, like the consent script; tests/unit/abTests.test.ts runs this exact string and checks
// the list and the hash against AB_TESTS.
const PREPAINT_AB_SCRIPT =
  '(function(){try{if(navigator.webdriver)return;var s=window.localStorage,k="cu_ab",' +
  'v=s.getItem(k);if(!v||!/^[a-z0-9]{12,40}$/.test(v)){v="";' +
  'while(v.length<16)v+=Math.random().toString(36).slice(2);v=v.slice(0,16);s.setItem(k,v)}' +
  'var d=new Date().toISOString().slice(0,10),' +
  't=[["jubilaciones","2026-11-28","2027-02-15"],["seguimiento","2026-11-28","2027-01-31"],' +
  '["apoyo","2026-12-30","2027-01-31"]],' +
  'e=document.documentElement;' +
  'for(var i=0;i<t.length;i++){if(d<t[i][1]||d>t[i][2])continue;' +
  'var x=v+":"+t[i][0],h=2166136261;for(var j=0;j<x.length;j++){h^=x.charCodeAt(j);' +
  'h=Math.imul(h,16777619)>>>0}h^=h>>>16;h=Math.imul(h,2246822507);h^=h>>>13;' +
  'h=Math.imul(h,3266489909);h^=h>>>16;e.setAttribute("data-ab-"+t[i][0],h&1?"b":"a")}}' +
  'catch(_){}})()'

export default defineNuxtConfig({
  // Keep opt-in validation/CI builds isolated from a running dev server or another staging build.
  // Normal builds retain Nuxt's default cache directory.
  ...(process.env.NUXT_BUILD_DIR ? { buildDir: process.env.NUXT_BUILD_DIR } : {}),

  // A cached HTML/JS generation otherwise depends on one build-specific JSON
  // file. Replacing that file during a rolling deploy makes Nuxt abort
  // hydration in already-open or CDN-cached pages. Client-side route-rule
  // matching is not needed here, so keep route rules on the server.
  experimental: {
    appManifest: false,
  },

  // Link route-specific CSS through the SSR manifest instead of duplicating it
  // in the HTML. Keep this independent of Vite's CSS splitting below.
  features: {
    inlineStyles: false,
  },

  // Enable Nuxt 4 features
  future: {
    compatibilityVersion: 4,
  },

  // SSR Configuration
  ssr: true,

  // No sourcemaps in the production build.
  //
  // Nuxt defaults to `server: true`, which emitted 955 `.mjs.map` files (11 MB
  // of the 59 MB output) on every deploy. Measured on the same machine: 195s
  // with them, 163s without — 16%, and the VPS that runs the real build is
  // about twice as slow, so it is worth roughly a minute per deploy.
  //
  // Nothing a browser or a crawler ever sees changes: these are server chunks,
  // never served to the client, and `client` was already false by default. The
  // cost is elsewhere — Sentry server stack traces now point at bundled code.
  // If reading those traces ever matters more than the deploy minute, flip
  // `server` back to true.
  sourcemap: { server: false, client: false },

  // Site Configuration (required for @nuxt/sitemap and SEO)
  site: {
    url: 'https://cambio-uruguay.com',
    name: 'Cambio Uruguay - Cotización del Dólar en Uruguay Hoy',
    description:
      'Cotización del dólar en Uruguay hoy actualizada cada 10 minutos. Compara precios de compra y venta en más de 40 casas de cambio en Montevideo y todo Uruguay.',
    defaultLocale: 'es',
    // La identidad va ACÁ y no en el layout, y descubrirlo costó dos intentos. `defineOrganization`
    // en una página o layout emite un nodo con @id `#organization`, mientras el `WebPage` que arma
    // el módulo apunta su `about` a `#identity` — el nodo que sale de esta clave. Verificado en
    // producción el 2026-09-03: la Organization rica (logo, contactPoint, address, founder,
    // knowsAbout) colgaba de `#organization`, sin que ningún otro nodo la referenciara, y la que
    // Google resuelve para la página traía tres campos. Pasarle un @id explícito a
    // `defineOrganization` no alcanza: la librería lo ignora.
    identity: {
      type: 'Organization',
      name: 'Cambio Uruguay',
      url: 'https://cambio-uruguay.com',
      // SIN `logo` acá, y NO porque eso arregle nada: probado, quitarlo no cambió el resultado.
      //
      // Lo que la librería hace, medido en producción contra el origen (con cache-buster, porque
      // `/` se cachea una hora en el borde): PARTE el `defineOrganization` del layout en dos nodos
      // — todo menos el logo va a `#identity`, que es el que el `WebPage` referencia en su `about`,
      // y un nodo aparte `#organization` se queda con el logo. Pasa igual con el logo declarado
      // como ImageObject o como cadena, y esté o no declarado en esta clave.
      //
      // Cinco intentos: useSchemaOrg en el layout, @id explícito, enriquecer esta clave, logo como
      // cadena, y sacarlo de acá. El único que movió la aguja fue el tercero, y para bien: el nodo
      // que Google resuelve para la página pasó de tres campos a trece. El residuo —el logo en un
      // nodo que nada referencia— queda así a propósito: doblarlo requiere leer el código de la
      // librería, y no vale lo que costaría.
      sameAs: [...ORGANIZATION_SAME_AS],
    },
    twitter: '@cambio_uruguay',
    trailingSlash: false,
  },

  // App Configuration
  app: {
    head: {
      // Fallback only — app.vue registers a brand-dedup function titleTemplate
      // that wins at render (a function can't be serialized in nuxt.config).
      titleTemplate: '%s | Cambio Uruguay',
      title: 'Cotización del Dólar en Uruguay Hoy | Compara +40 Casas de Cambio',
      meta: [
        { charset: 'utf-8' },
        {
          name: 'viewport',
          content: 'width=device-width, initial-scale=1, user-scalable=yes, maximum-scale=5',
        },
        {
          name: 'description',
          content:
            'Cotización del dólar en Uruguay hoy actualizada cada 10 minutos. Compara precios de compra y venta en más de 40 casas de cambio. Dólar, euro, real y peso argentino.',
        },
        {
          name: 'keywords',
          content:
            'cotización del dólar en uruguay, cotización dólar uruguay hoy, precio del dólar en uruguay, dólar en uruguay hoy, casas de cambio uruguay, tipo de cambio uruguay, cotización euro uruguay, cotización real uruguay, cotización peso argentino uruguay, dólar BROU, comprar dólares montevideo, vender dólares uruguay, cambio de moneda uruguay',
        },
        { name: 'author', content: 'Eduardo Airaudo - Cambio Uruguay' },
        { name: 'creator', content: 'Eduardo Airaudo' },
        { name: 'publisher', content: 'Eduardo Airaudo' },
        { name: 'robots', content: ROBOTS_INDEXABLE },
        // No `googlebot` / `bingbot` here. A page that wants out of the index
        // replaces `robots` above with `noindex, follow`, but a per-bot tag set
        // site-wide stayed `index, follow` next to it: every used-car advert, every
        // sale dossier outside the reviewed pilot and every filtered directory told
        // Bingbot the opposite of what it told everyone else, and Bing reported them
        // as "important pages missing from the sitemap" (2026-10-20). `robots`
        // already speaks to every crawler. Tripwire: tests/unit/robotsMetaContract.test.ts.
        // Same value as the Referrer-Policy header on '/': other sites see only the
        // origin, never the path or query. Was 'no-referrer' until 2026-09-17, which
        // got every OSM map tile replaced by an "Access blocked" image. Checked
        // before switching: every external image host the site shows (ML, Fenicio,
        // Shopify, VTEX, WooCommerce stores, InfoCasas, Casasweb, fbcdn, YouTube)
        // serves identical bytes with or without a Referer.
        { name: 'referrer', content: 'strict-origin-when-cross-origin' },

        // Open Graph / Facebook. og:image and twitter:image are generated PER PAGE
        // by nuxt-og-image (see `ogImage` config + defineOgImageComponent), so they
        // are intentionally NOT hardcoded here — avoids duplicate/competing tags.
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'Cambio Uruguay' },
        { property: 'og:locale', content: 'es_ES' },
        { property: 'og:locale:alternate', content: 'en_US' },
        { property: 'og:locale:alternate', content: 'pt_BR' },

        // Twitter Card
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:site', content: '@cambio_uruguay' },
        { name: 'twitter:creator', content: '@cambio_uruguay' },

        // Additional SEO meta tags
        { name: 'geo.region', content: 'UY' },
        { name: 'geo.placename', content: 'Uruguay' },
        { name: 'geo.position', content: '-34.9011;-56.1645' },
        { name: 'ICBM', content: '-34.9011, -56.1645' },

        // App meta tags
        { name: 'application-name', content: 'Cambio Uruguay' },
        { name: 'format-detection', content: 'telephone=no' },

        // Theme colors
        { name: 'msapplication-TileColor', content: '#f6f7f9' },
        { name: 'theme-color', content: '#f6f7f9' },
      ],
      link: [
        {
          rel: 'apple-touch-icon',
          sizes: '180x180',
          href: '/apple-touch-icon.png',
        },
        {
          rel: 'icon',
          type: 'image/png',
          sizes: '32x32',
          href: '/favicon-32x32.png',
        },
        {
          rel: 'icon',
          type: 'image/png',
          sizes: '16x16',
          href: '/favicon-16x16.png',
        },
        {
          rel: 'mask-icon',
          href: '/safari-pinned-tab.svg',
          color: '#5bbad5',
        },
        {
          rel: 'author',
          href: '/humans.txt',
          type: 'text/plain',
        },
        { rel: 'manifest', href: '/manifest.json' },
        { rel: 'manifest', href: '/manifest.webmanifest' }, //
        {
          rel: 'author',
          href: 'https://www.linkedin.com/in/eduardo-airaudo/',
        },
        {
          rel: 'preconnect',
          href: 'https://api.cambio-uruguay.com',
        },
        {
          rel: 'preconnect',
          href: 'https://www.googletagmanager.com',
        },
      ],
      // Marca <html data-cu-consent> antes del primer pintado si el visitante ya decidió sobre
      // las cookies, lo único que el HTML compartido del borde no puede saber; critical.css no
      // pinta el aviso ya decidido. Ver PREPAINT_CONSENT_SCRIPT, arriba.
      script: [
        // Pinta oscuro desde el primer cuadro a quien eligió el tema oscuro. Ver
        // PREPAINT_THEME_SCRIPT, arriba.
        { innerHTML: PREPAINT_THEME_SCRIPT, tagPosition: 'head' },
        { innerHTML: PREPAINT_CONSENT_SCRIPT, tagPosition: 'head' },
        // Reparte los brazos de los experimentos A/B antes del primer pintado. Ver
        // PREPAINT_AB_SCRIPT, arriba.
        { innerHTML: PREPAINT_AB_SCRIPT, tagPosition: 'head' },
        // A quien navega sin anuncios no se le pintan las cajas reservadas ni el riel. Ver
        // PREPAINT_ADFREE_SCRIPT, arriba.
        { innerHTML: PREPAINT_ADFREE_SCRIPT, tagPosition: 'head' },
      ],
    },
  },

  // Global CSS
  // NOTE: '~/assets/variables.scss' (not 'vuetify/styles') is the base Vuetify
  // stylesheet — it `@use`s Vuetify with the v4→v3 look-preserving reverts
  // (typography/grid/font). Loading the precompiled 'vuetify/styles' as well
  // would emit an un-customized duplicate that overrides those reverts under
  // v4 cascade layers, so it is intentionally omitted. Per-component CSS is
  // still injected by the component JS imports (build.transpile: ['vuetify']).
  // legacy-vuetify.css restores the MD2 elevation shadows + overline/button case.
  css: [
    '~/assets/variables.scss',
    // Right after Vuetify, which declares the layer order: modern-normalize and our base text
    // spacing go into its lowest layer, `vuetify-core` (assets/css/reset.css).
    '~/assets/css/reset.css',
    // Tokens and primitives first: every other global sheet and every page may use them
    // (docs/app/ESTILOS.md).
    '~/assets/css/tokens.css',
    '~/assets/css/primitives.css',
    '@mdi/font/css/materialdesignicons.min.css',
    '~/assets/css/critical.css',
    '~/assets/css/legacy-vuetify.css',
    // El aspecto de todo plegable (VExpansionPanels), en capa: DESIGN.md, «Collapsibles».
    '~/assets/css/collapsibles.css',
    '~/assets/css/dialogs.css',
    // El menú de un select mide lo que su campo, no lo que la opción más larga montada: DESIGN.md.
    '~/assets/css/menus.css',
    '~/assets/css/records.css',
    '~/assets/css/listing-cards.css',
    '~/assets/css/responsive-tables.css',
    // En el teléfono las pestañas se acomodan en filas en vez de esconderse: DESIGN.md, «Tabs».
    '~/assets/css/tabs.css',
  ],
  // Server Configuration
  devServer: {
    port: 3311,
    host: '0.0.0.0',
  },

  // Build Configuration
  build: {
    transpile: ['vuetify'],
    analyze: {
      analyzerMode: 'static',
      openAnalyzer: false,
    },
  }, // Vite Configuration
  vite: {
    define: {
      'process.env.DEBUG': false,
    },
    css: {
      devSourcemap: false, // Disable CSS sourcemaps in production
    },
    optimizeDeps: {
      exclude: ['@nuxtjs/i18n'],
    },
    ssr: {
      noExternal: ['@nuxtjs/i18n', 'vue-i18n'],
    },
    build: {
      // A single sheet made every page download styles for the entire site.
      // Vite/Nuxt load each route's CSS in SSR and before client navigation.
      cssCodeSplit: true,
      minify: 'esbuild', // Switch to esbuild for more reliable minification
      chunkSizeWarningLimit: 1000,
    },
  },

  routeRules: {
    '/s/**': {
      sitemap: false,
      headers: {
        'cache-control': 'private, no-store, max-age=0, must-revalidate',
        'X-Robots-Tag': 'noindex, follow',
      },
    },
    '/en/s/**': {
      sitemap: false,
      headers: {
        'cache-control': 'private, no-store, max-age=0, must-revalidate',
        'X-Robots-Tag': 'noindex, follow',
      },
    },
    '/pt/s/**': {
      sitemap: false,
      headers: {
        'cache-control': 'private, no-store, max-age=0, must-revalidate',
        'X-Robots-Tag': 'noindex, follow',
      },
    },
    // The browser half is stated out loud here, but this line alone does NOT
    // decide what a visitor gets — the zone's Browser Cache TTL does, and this
    // comment exists because that took two measurements to learn.
    //
    // Symptom: the site sometimes just span, on any page, at random. HTML pinned
    // in the browser for a year names `_nuxt/<hash>.js` files that a later deploy
    // renames, so a repeat visitor loads a document whose 45 scripts all 404,
    // nothing hydrates, and the tab never finishes. A hard refresh hides it until
    // the next deploy, which is what made it look random.
    //
    // Measured 2026-09-04, before and after shipping `max-age=0` here:
    //
    //   origin  /         public, max-age=0, must-revalidate, s-maxage=3600
    //   edge    /         public, max-age=31536000, must-revalidate, s-maxage=3600
    //   origin  /sw.js    public, max-age=0, must-revalidate
    //   edge    /sw.js    public, max-age=0, must-revalidate      (untouched)
    //
    // So Cloudflare does not fill a gap, it OVERWRITES max-age — but only where it
    // considers the response edge-cacheable. `/sw.js` survives precisely because it
    // declares no `s-maxage`. Which means that while Browser Cache TTL is set to a
    // year, edge-cached HTML and a revalidating browser are mutually exclusive, and
    // no value written on this line can buy both.
    //
    // Fixed in the dashboard on 2026-09-06: Caching → Configuration → Browser
    // Cache TTL → "Respect Existing Headers". Verified against public HITs:
    // / and /widget now return max-age=0 while keeping their shared-cache TTL.
    // Keep BOTH the origin header and that zone setting. A production probe,
    // not a unit test alone, must check the header the browser actually receives.
    // See docs/app/LOADING_INCIDENT_2026-09-06.md.
    '/': {
      ssr: true,
      headers: {
        'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600',
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
    },
    // Embeddable widget: must be framable from any third-party domain. Clear any
    // X-Frame-Options and allow all frame-ancestors so the iframe snippet works.
    '/widget': {
      ssr: true,
      headers: {
        'cache-control': 'public, max-age=0, must-revalidate, s-maxage=300',
        'X-Frame-Options': '',
        'Content-Security-Policy': 'frame-ancestors *',
      },
    },
    // Scalar's standalone reference (the @scalar/nuxt module always mounts one).
    // @scalar/api-reference can't be imported under Node SSR (web-worker shim),
    // so render it client-side only. It's robots-disallowed; the canonical,
    // SSR-chromed entry point is /desarrolladores.
    // Sin regla `ogImage` para los avisos de autos: su tarjeta estática la pide la página
    // (`pages/autos-usados-uruguay/[key].vue`, `defineOgImage({ url })`). nuxt-og-image 5.1.6 NO
    // respeta `ogImage: { url }` en routeRules: su plugin `route-rule-og-image.server` corre en
    // `app:rendered`, ve la regla y vuelve a emitir og:image/twitter:image con la URL generada
    // `/__og-image__/image/<página>/og.png`, pisando la estática: el 7/10/2026 las tres reglas que
    // hubo acá no aparecían en el HTML de ningún aviso. Ver tests/unit/autosOgImage.test.ts.
    // Páginas por barrio y por presupuesto (2026-10-04): sólo en español, sin /en ni /pt.
    // El patrón `hasta-*` no existe en el matcher (el comodín es de segmento entero), así que
    // los cinco tramos van uno por uno.
    '/alquiler/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=300' },
    },
    '/autos-usados-uruguay/preguntas/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=900' },
    },
    '/autos-usados-uruguay/hasta-6000-dolares': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=900' },
    },
    '/autos-usados-uruguay/hasta-10000-dolares': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=900' },
    },
    '/autos-usados-uruguay/hasta-15000-dolares': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=900' },
    },
    '/autos-usados-uruguay/hasta-20000-dolares': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=900' },
    },
    '/autos-usados-uruguay/hasta-30000-dolares': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=900' },
    },
    // Caché de borde por familia (propuesta F1.1). Medido en producción el 22/9/2026:
    // /guias/<slug> 0,52-0,60 s de TTFB en DYNAMIC contra 0,32 s en HIT en /. Cada familia
    // se declara tres veces (sin prefijo, /en, /pt) porque con `prefix_except_default` el
    // glob `/guias/**` NO cubre `/en/guias/**`, y dos veces por idioma porque el matcher de
    // Nitro tampoco hace que `/guias/**` cubra el índice pelado `/guias`. Escritas una por
    // una y con el valor literal A PROPÓSITO: `routeRules-browser-cache.test.ts` lee este
    // archivo como TEXTO y una regla generada por un helper o una constante no la ve — y
    // entonces tampoco vigila que diga `max-age=0, must-revalidate`, que acá es obligatorio y
    // no decorativo (el HTML nombra `_nuxt/<hash>.js` que cada deploy renombra; ver el
    // comentario de `/` más arriba y docs/app/LOADING_INCIDENT_2026-09-06.md).
    //
    // TTL por familia: 24 h para lo editorial (guías, comparativas, glosario, importar), 1 h
    // para las fichas de casas y sucursales (cambian con la cotización pero la página lleva
    // texto que la ancla), 10 min para histórico y cotización (son el número). Cada deploy
    // purga el borde entero desde `scripts/deploy.sh` (`purge_edge_cache`), así que el
    // TTL acota lo viejo que puede ser un dato, no un asset.
    //
    // EL HTML ANÓNIMO DE ESTAS FAMILIAS ES EL MISMO PARA TODOS, con un asterisco. El idioma
    // lo decide la URL: desde el 2026-09-30 `detectBrowserLanguage: false` (ver la config de
    // i18n más abajo), así que ninguna ruta mira cookie ni Accept-Language, y
    // `server/middleware/lang-cookie-cache.ts` saca el `Set-Cookie: lang=<idioma del
    // prefijo>` que volvía BYPASS a todo /en y /pt. Nada más del render lee cookie, cabecera
    // ni sesión (auth, tema, avisos y AdSense son client-only). El asterisco es el aviso de
    // cookies: `CookieConsent.vue` se renderiza en el servidor y es el mismo para todos — NO lee
    // `cu_consent` hasta que monta en el navegador (`consentBannerRendered`, utils/consent.ts) —,
    // así que la copia del borde es siempre la de "primera visita", la pida quien la pida. Hasta el
    // 20/11/2026 el servidor sí miraba la cookie y el borde guardaba la respuesta al primero que
    // preguntaba: un visitante que ya había decidido dejaba guardado el HTML SIN aviso para el
    // siguiente visitante nuevo. Moverlo a client-only choca con app/AGENTS.md y
    // tests/e2e/consent.spec.ts; a quien ya decidió no se le pinta porque el script de
    // `app.head.script` (PREPAINT_CONSENT_SCRIPT) marca <html data-cu-consent> antes del primer
    // pintado y critical.css lo esconde, y sale del DOM al montar. La decisión sigue en su cookie y
    // Consent Mode se actualiza igual.
    //
    // LO QUE NO VIVE ACÁ: el `s-maxage` es inerte hasta que en Cloudflare exista una Cache
    // Rule (Caching → Cache Rules) que marque estas rutas como cacheables respetando el TTL del
    // origen. Al 22/9/2026 la zona tenía reglas sólo para `/`, `/widget` y `/sw.js`; el
    // nivel "aggressive" no cachea HTML sin una. Y el Browser Cache TTL tiene que seguir en
    // "Respect Existing Headers" (2026-09-06), o el `max-age=0` no llega al navegador. Un
    // 301 de `lowercase-routes.ts` (grafía de /historico y /sucursales) hereda el
    // `s-maxage` de su familia: queda fijado en el borde 10 min / 1 h, y es permanente por
    // diseño, así que no importa.
    // guias: s-maxage=86400 las guías, 3600 el índice. El índice (/guias) se ordena por las
    // visitas que el job de analítica publica una vez por día: con 24 h, la copia que el borde
    // guardó justo después de un deploy —antes de que existiera el orden— se quedó un día entero
    // mostrando la lista por fecha (medido el 2026-12-03, el día en que salió).
    '/guias': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/guias/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/en/guias': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/en/guias/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/pt/guias': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/pt/guias/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    // comparativas: s-maxage=86400
    '/comparativas': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/comparativas/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/en/comparativas': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/en/comparativas/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/pt/comparativas': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/pt/comparativas/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    // glosario: s-maxage=86400
    '/glosario': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/glosario/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/en/glosario': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/en/glosario/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/pt/glosario': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/pt/glosario/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    // importar: s-maxage=86400
    '/importar': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/importar/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/en/importar': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/en/importar/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/pt/importar': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    '/pt/importar/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=86400' },
    },
    // casa: s-maxage=3600
    '/casa/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/en/casa/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/pt/casa/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    // sucursales: s-maxage=3600
    '/sucursales': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/sucursales/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/en/sucursales': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/en/sucursales/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/pt/sucursales': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/pt/sucursales/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    // sucursal: s-maxage=3600
    '/sucursal': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/sucursal/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/en/sucursal': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/en/sucursal/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/pt/sucursal': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    '/pt/sucursal/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=3600' },
    },
    // historico: s-maxage=600
    '/historico': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    '/historico/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    '/en/historico': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    '/en/historico/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    '/pt/historico': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    '/pt/historico/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    // cotizacion: s-maxage=600
    '/cotizacion': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    '/cotizacion/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    '/en/cotizacion': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    '/en/cotizacion/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    '/pt/cotizacion': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    '/pt/cotizacion/**': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=600' },
    },
    // Páginas de pregunta (slug plano, top-level): las filas de más impresiones de Search
    // Console fuera de las familias de directorio. Ruta EXACTA y no un glob, porque comparten
    // el nivel raíz con /cuenta, /conectar, /mi-lista, /estado, /buscar, /asistente-ia, /widget
    // y /pizarra, que no se pueden cachear. 6 h: son texto que se edita a mano y a veces varias
    // veces en un día (el deploy purga igual). `/tarjetas-de-credito-uruguay` y
    // `/descuentos-con-tarjeta-uruguay` son directorios: acá entra SÓLO su índice, nunca sus
    // subrutas (`/[programa]`, `/[banco]`, `/cerca-de-mi`...). Mismo asterisco del aviso de
    // cookies que arriba.
    '/denunciar-ruidos-molestos-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/denunciar-ruidos-molestos-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/denunciar-ruidos-molestos-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/tarjetas-de-credito-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/tarjetas-de-credito-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/tarjetas-de-credito-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/inversiones-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/inversiones-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/inversiones-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/trabajo-para-menores-de-edad-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/trabajo-para-menores-de-edad-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/trabajo-para-menores-de-edad-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/sala-vip-aeropuerto-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/sala-vip-aeropuerto-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/sala-vip-aeropuerto-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/multas-de-transito-y-patente-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/multas-de-transito-y-patente-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/multas-de-transito-y-patente-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/cambiar-de-mutualista-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/cambiar-de-mutualista-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/cambiar-de-mutualista-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/cuanto-sale-la-cedula-de-identidad-uruguaya': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/cuanto-sale-la-cedula-de-identidad-uruguaya': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/cuanto-sale-la-cedula-de-identidad-uruguaya': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/comisiones-de-transferencia-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/comisiones-de-transferencia-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/comisiones-de-transferencia-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/cambiar-dolares-itau-prex-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/cambiar-dolares-itau-prex-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/cambiar-dolares-itau-prex-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/alquilar-estando-en-clearing': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/alquilar-estando-en-clearing': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/alquilar-estando-en-clearing': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/retirar-efectivo-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/retirar-efectivo-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/retirar-efectivo-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/impuesto-autos-electricos-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/impuesto-autos-electricos-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/impuesto-autos-electricos-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/precio-de-la-nafta-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/precio-de-la-nafta-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/precio-de-la-nafta-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/devolucion-fonasa-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/devolucion-fonasa-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/devolucion-fonasa-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/salir-del-clearing': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/salir-del-clearing': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/salir-del-clearing': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/prestamo-sin-recibo-de-sueldo-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/prestamo-sin-recibo-de-sueldo-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/prestamo-sin-recibo-de-sueldo-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/garantia-de-alquiler-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/garantia-de-alquiler-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/garantia-de-alquiler-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/impuesto-temu-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/impuesto-temu-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/impuesto-temu-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/franquicia-aduana-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/franquicia-aduana-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/franquicia-aduana-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/declaracion-de-irpf-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/declaracion-de-irpf-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/declaracion-de-irpf-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/fecha-de-cobro-bps-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/fecha-de-cobro-bps-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/fecha-de-cobro-bps-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/mejores-prestamos-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/mejores-prestamos-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/mejores-prestamos-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/descuentos-con-tarjeta-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/en/descuentos-con-tarjeta-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/pt/descuentos-con-tarjeta-uruguay': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate, s-maxage=21600' },
    },
    '/api-reference': { ssr: false },
    '/_nuxt/**': {
      headers: { 'cache-control': 'max-age=31536000, immutable' },
    },
    '/favicon.*': {
      headers: { 'cache-control': 'max-age=31536000, immutable' },
    },
    '/**/*.{png,jpg,jpeg,gif,webp,svg,ico}': {
      headers: { 'cache-control': 'max-age=31536000, immutable' },
    },
    // The service worker and the FCM handler it importScripts MUST NOT be immutable: the glob
    // below matches every .js, so /sw.js was being served `max-age=31536000, immutable` and
    // Cloudflare pinned it at the edge — a deploy could ship a new SW that users never received
    // (measured: origin had the new file, cf-cache-status HIT served one 20 minutes older).
    // Exact paths win over the glob in Nitro's matcher, so these two rules fix it for good.
    '/sw.js': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate' },
    },
    '/firebase-messaging-extra.js': {
      headers: { 'cache-control': 'public, max-age=0, must-revalidate' },
    },
    '/**/*.{js,css,woff,woff2,ttf,eot}': {
      headers: { 'cache-control': 'max-age=31536000, immutable' },
    },
    '/.well-known/**': {
      headers: {
        'cache-control': 'max-age=86400',
        'Content-Type': 'application/json',
      },
    },
    // ChatGPT plugin directory: OpenAI reads this token as plain text to prove we own the
    // domain of mcp.cambio-uruguay.com (integrations/chatgpt-plugin/README.md).
    '/.well-known/openai-apps-challenge': {
      headers: { 'cache-control': 'max-age=300', 'Content-Type': 'text/plain; charset=utf-8' },
    },
  },

  hooks: {
    // Nuxt busca `<srcDir>/app/router.options.ts`, y acá srcDir es este directorio: la carpeta
    // `app/app/` no existe y crearla la volvería el srcDir de Nuxt 4. Sin este registro el archivo
    // de la raíz no se cargaba y producción seguía con el `scrollBehavior` de fábrica (7/12/2026).
    'pages:routerOptions'({ files }) {
      files.push({ path: fileURLToPath(new URL('./router.options.ts', import.meta.url)) })
    },
    // The text font is asked for with the HTML, not after the CSS (utils/textFont.ts): it lands
    // before or right at the first paint, so the swap from the stand-in moves less or nothing.
    'build:manifest'(manifest) {
      if (!preloadLatinTextFont(manifest))
        console.warn('[text-font] no Latin Open Sans file in the client manifest: no preload')
    },
    'nitro:config'(config) {
      // Nitro's development worker needs its own entry and IPC bridge for HMR.
      // Only production workers join PM2's shared socket after warming SSR.
      if (!config.dev) config.entry = fileURLToPath(new URL('./server/entry.ts', import.meta.url))
      // Old tabs ask for client files a later deploy kept on disk but Nitro would 404 by itself;
      // server/routes/_nuxt/[...path].ts serves them (utils/deploySkew.ts, half 1).
      if (!config.dev && !letBuildAssetsFallThrough(config.publicAssets))
        throw new Error('[deploy-skew] no public asset directory for /_nuxt/ to make fallthrough')
    },
    'nitro:init'(nitro) {
      // A worker of the previous build must never load this build's server chunks under the same
      // name (utils/deploySkew.ts, half 2): every chunk name carries its content hash.
      nitro.hooks.hook('rollup:before', (_nitro, config) => {
        const outputs = Array.isArray(config.output) ? config.output : [config.output]
        for (const output of outputs) {
          if (output) output.chunkFileNames = hashedChunkFileNames(output.chunkFileNames as never)
        }
      })
    },
  },

  nitro: {
    // Zero-downtime deploys: when NITRO_OUTPUT_DIR is set (by scripts/deploy.sh)
    // the build writes to a staging dir so the live .output keeps serving during
    // the build; the deploy script then atomically swaps it into place. Unset in
    // normal/dev builds -> Nitro keeps its default `.output`.
    ...(process.env.NITRO_OUTPUT_DIR ? { output: { dir: process.env.NITRO_OUTPUT_DIR } } : {}),
    prerender: {
      // SEO endpoints are generated at runtime. Initializing the whole SSR app
      // to prerender these files made every build depend on catalogue growth.
      routes: [],
      ignore: ['/manifest.json'],
      crawlLinks: false,
    },
    compressPublicAssets: {
      gzip: true,
      brotli: true,
    },
    // /i18n-messages/<code>.json — the extra locales' messages (i18n/locales/extra.ts). A day
    // of cache is safe: the loader asks for `?v=<hash of the files>`.
    publicAssets: [{ baseURL: '/i18n-messages', dir: EXTRA_MESSAGES_DIR, maxAge: 60 * 60 * 24 }],
    // Client assets stay minified by Vite. Minifying the private Node server
    // bundle adds substantial CPU/RAM cost without reducing browser payloads.
    minify: false,
    // Avoid the expensive dependency trace/copy pass and let Node resolve
    // production packages from app/node_modules at runtime. The bundle then
    // names those packages by ABSOLUTE path, so it only runs at the path it was
    // built at: since 2026-11-27 CI builds at the server's path
    // (/root/cambio-uruguay, bind-mounted) and scripts/externals-versions.mjs
    // makes the server refuse a build whose package versions differ from its
    // own app/node_modules. Turning tracing on would make the output
    // self-contained, but changes how every server dependency resolves: it needs
    // its own verified build.
    externals: {
      trace: false,
    },
    storage: {
      redis: {
        driver: 'memory', // Use memory storage for development
      },
      // What every defineCachedEventHandler/defineCachedFunction keeps (Nitro's base `/cache`),
      // per worker, bounded in BYTES. Unmounted, it falls into Nitro's root memory storage, which
      // never evicts: Nitro hands its `ttl` to a driver that ignores it, so every distinct key
      // (each filter combination of /api/rentals, each store of /api/precios/store…) stays until
      // the worker dies. Measured 2026-12-18 with a bot crawling every variant: a fresh worker grew
      // ~70 MiB a minute and pm2 restarted it at the 1400M limit in under two hours ("exceeds
      // --max-memory-restart"), against 780–880 MB of RSS on 2026-11-22. The entry is the handler's
      // object, not a string, so its heap is a few times the JSON length the driver counts: 64 MB
      // of JSON keeps it well inside a 1024 MB heap while the hot keys stay. Same driver and reason
      // as `ogImage.runtimeCacheStorage` below; `getKeys`/`removeItem` (drivers/ingest,
      // analysis/backfill) work the same. Rollback: remove this entry.
      cache: { driver: 'lru-cache', max: 4000, maxSize: 64 * 1024 * 1024 },
      // Durable store for the AI daily blog (one post per category per day).
      // Filesystem-backed so posts survive restarts and accumulate as history.
      blog: {
        driver: 'fs',
        base: './.data/blog',
      },
      // Durable store for the public newsletter archive (one issue per day).
      // Same reasoning as `blog`: `.data` sits beside the build and deploy.sh
      // only swaps `.output`, so the back catalogue survives every release.
      newsletter: {
        driver: 'fs',
        base: './.data/newsletter',
      },
      // Durable store for daily-scraped courier per-kg rates (keeps last good value).
      couriers: {
        driver: 'fs',
        base: './.data/couriers',
      },
      // NOTE: the `loans` mount is gone — lender TEA scraping (regex + Gemini fallback) and its
      // daily history moved to the backend (classes/loans/*, GET /loan-rates, pm2
      // currency-loans). This app only proxies + merges (server/api/prestamos.get.ts).
      // Durable store for the tourist-IVA re-verify watchdog (withdraw:iva-check).
      withdraw: {
        driver: 'fs',
        base: './.data/withdraw',
      },
      // Durable store for refreshed exchange-house review snapshots (casas:reviews).
      'casas-reviews': {
        driver: 'fs',
        base: './.data/casas-reviews',
      },
      // Durable store for the drift watchdog's dedupe state (figures:drift). The live figures
      // themselves no longer live here — the Gemini refresh moved to the backend (classes/figures/*,
      // GET /uy-figures) and this app only proxies + caches them.
      figures: {
        driver: 'fs',
        base: './.data/figures',
      },
      // Durable store for the live company-formation figures (company:daily).
      company: {
        driver: 'fs',
        base: './.data/company',
      },
    },
    // UN SOLO bloque `experimental`, y la razón de la nota: había DOS, separados por las ~50
    // líneas de `storage`, así que el segundo ganaba por semántica de objeto y el primero
    // —`bundleRuntimeDependencies: false`, puesto a propósito junto a `externals.trace`— nunca
    // estuvo en efecto. Vite lo venía avisando ("Duplicate key experimental") en cada corrida de
    // tests, mezclado entre miles de líneas de salida. El peligro no es sólo esa opción perdida:
    // mientras hubiera dos bloques, cualquier opción agregada al de arriba se descartaba igual y
    // en silencio.
    //
    // Se conserva EXACTAMENTE lo que estaba vigente (wasm + tasks): activar
    // `bundleRuntimeDependencies: false` cambiaría cómo el build de producción resuelve los
    // paquetes y no se puede verificar sin hacer ese build, así que queda como decisión del
    // mantenedor y no como efecto colateral de arreglar la clave repetida.
    experimental: {
      wasm: true,
      tasks: true, // enable Nitro scheduled tasks (daily blog generation)
    },
    scheduledTasks: {
      // 09:15 UTC ≈ 06:15 Uruguay: refresh macro-driver snapshots + archive daily news.
      // NOTE: this task USED TO also record move explanations (Gemini). That stage moved to the
      // backend (pm2 currency-explain, 10:07 UTC) — it now writes the SAME moveexplanations
      // collection (classes/appdb.ts) that /api/analysis/[currency].get.ts already reads.
      '15 9 * * *': ['drivers:daily'],
      // NOTE: predictions:daily (AI price-lean + external forecasts) moved to the backend
      // (pm2 currency-predictions, 09:23 UTC) — it now writes the SAME pricepredictions
      // collection (classes/appdb.ts) that /api/predictions/[currency].get.ts already reads.
      // 09:30 UTC ≈ 06:30 Uruguay: generate the day's blog posts.
      '30 9 * * *': ['blog:daily'],
      // 10:05 UTC ≈ 07:05 Uruguay: compare the backend's freshly-refreshed figures (pm2
      // currency-figures, 09:52 UTC) with the constants baked into this app, and ping the admin
      // when they drift. Spends no AI call — the Gemini refresh moved to the backend.
      '5 10 * * *': ['figures:drift'],
      // 12:00 UTC = 09:00 Uruguay: send the daily newsletter to confirmed subs.
      '0 12 * * *': ['newsletter:daily'],
      // 09:20 UTC ≈ 06:20 Uruguay: push the card discounts that appeared since yesterday to the
      // people who opted in. Runs AFTER the backend's Bankos snapshot (pm2 currency-bankos, 08:33
      // UTC) so a live outage still has fresh data to diff. Seeds silently on first run.
      '20 9 * * *': ['bankos:alerts'],
      // Every 10 minutes: evaluate rate alerts and notify (push + email + telegram).
      '*/10 * * * *': ['alerts:check'],
      // Rental subscriptions use a Mongo lease and a per-channel outbox across both workers.
      '2,12,22,32,42,52 * * * *': ['rentals:alerts'],
      // :25 de cada hora: si el dato de un aviso por tema cambió de estado (el aumento de las
      // jubilaciones, con un deploy), un correo a cada aviso confirmado. Reclamo atómico por
      // suscriptor: los dos workers la corren y nadie recibe dos (server/tasks/topics/notify.ts).
      '25 * * * *': ['topics:notify'],
      // :51 y :56 de cada hora: recalienta el memo de /api/rentals (portada sin filtros, Montevideo,
      // Canelones, Maldonado y página 2) justo después de que el backend escribe la horaria de
      // alquileres (pm2 currency-rentals-hourly, :47 UTC) y lejos de rentals:alerts (:52). Los dos
      // workers del cluster lo disparan y ESO es lo deseado: la caché de Nitro es memoria por proceso
      // y cada worker calienta la suya. Ver server/utils/rentalDirectoryWarm.ts.
      '51,56 * * * *': ['rentals:directory-warm'],
      // Cada 5 minutos (:03, :08 … :58): mantiene armado el catálogo del ranking por hogar
      // (/alquiler-ideal-uruguay, POST /api/rentals/fit). Rearmarlo tarda 50–60 s; así lo paga esta
      // tarea y no la persona que busca. Revalida barato y rearma sólo si cambió la cosecha o cumplió
      // 10 minutos, y sólo mientras hubo demanda en las últimas horas. Cada worker calienta el suyo.
      '3-58/5 * * * *': ['rentals:fit-warm'],
      // 11:00 UTC = 08:00 Uruguay: personalized Telegram summary for linked users.
      '0 11 * * *': ['telegram:summary'],
      // 08:15 UTC ≈ 05:15 Uruguay: refresh courier per-kg shipping rates.
      '15 8 * * *': ['couriers:scrape'],
      // NOTE: lender TEA scraping (loans:scrape) moved to the backend (pm2 currency-loans,
      // 08:47 UTC) — this app no longer spends a Gemini call for /prestamos-uruguay.
      // 09:00 UTC Mondays ≈ 06:00 Uruguay: re-verify tourist-IVA facts watchdog.
      '0 9 * * 1': ['withdraw:iva-check'],
      // 15:22 and 17:22 UTC Mondays = 12:22 and 14:22 Uruguay: the week of each panel that asked for
      // it, after pm2 currency-property-panel (14:51 UTC). The second one retries what failed.
      '22 15,17 * * 1': ['panel:weekly'],
      // 07:30 UTC Mondays ≈ 04:30 Uruguay: refresh exchange-house review snapshots.
      '30 7 * * 1': ['casas:reviews'],
      // 10:10 UTC ≈ 07:10 Uruguay: harvest Reddit threads about banks/fintech and
      // re-score the sentiment snapshot for /mejores-bancos-uruguay. Runs after the other
      // dailies so it never contends with them for the API/AI budget.
      '10 10 * * *': ['reddit:sentiment'],
      // 08:00 UTC Mondays ≈ 05:00 Uruguay: refresh the BCU's list of entities it has warned
      // about (~1 new entry a month, so weekly is plenty).
      '0 8 * * 1': ['bcu:warnings'],
      // 07:13 UTC Mondays ≈ 04:13 Uruguay: rebuild the weekly rental analysis snapshot — the ONLY
      // time /analisis-alquileres-uruguay reads the whole catalogue (requests read the stored
      // snapshot). After the daily full rental sweep (04:52 UTC) and away from the hourly one (:47),
      // whose new generation mid-scan would force a retry. Both workers fire; the disk lock and the
      // 6-day freshness check make it run once.
      '13 7 * * 1': ['rentals:analysis-weekly'],
      // 06:37 UTC ≈ 03:37 Uruguay: an API key moved to `business` by the Empresa tier of the
      // ad-free donation goes back to `free` once the tier ends (server/utils/apiKeyPlanSync.ts).
      // Both workers fire; every step is idempotent.
      '37 6 * * *': ['adfree:empresa'],
      // 13:40 UTC = 10:40 Uruguay: los avisos de que vence el aporte (30 y 3 días antes) y el único
      // correo de un pago que no se completó, si la persona lo pidió (server/tasks/adfree/reminders.ts).
      '40 13 * * *': ['adfree:reminders'],
      // 01:29 y 13:29 UTC: cada aporte mensual se vuelve a preguntar al medio de pago, la red para
      // un cobro cuyo aviso no llegó; la de las 13:29 corre antes de los avisos de vencimiento
      // (server/tasks/adfree/subscriptions.ts). Los dos workers la corren: cada paso es idempotente.
      '29 1,13 * * *': ['adfree:subscriptions'],
      // Cada 30 min (:17, :47): la lista de promociones de Brevo sigue a los permisos guardados.
      // Inerte sin la clave de Brevo que deja la CI (server/tasks/marketing/brevo-sync.ts).
      '17,47 * * * *': ['marketing:brevo-sync'],
      // Cada 30 min (:11, :41): los correos del «Botón de arrepentimiento» que no salieron a la primera
      // (server/tasks/withdrawal/notices.ts). Los dos workers la corren; cada pedido se reclama antes.
      '11,41 * * * *': ['withdrawal:notices'],
    },
  },

  // Modules
  modules: [
    '@nuxtjs/seo',
    // NOT '@nuxtjs/leaflet' — that module unconditionally pushes
    // leaflet/dist/leaflet.css into Nuxt's GLOBAL css array, shipping it on
    // every route (measured: 82KiB of the homepage's 87KiB stylesheet was
    // unused). Only LocationPopup.vue (on /avanzado) uses the Vue wrapper
    // components, so it imports '@vue-leaflet/vue-leaflet' + the CSS itself,
    // scoping both to that route's own chunk. /mapa uses raw Leaflet only.
    '@nuxtjs/i18n',
    '@nuxtjs/sitemap',
    '@pinia/nuxt',
    '@nuxtjs/robots',
    // Scalar API reference. We do NOT use its standalone route — the
    // `ScalarApiReference` component is embedded inside /desarrolladores so the
    // site chrome + a custom dev-hub header wrap the docs. See that page.
    '@scalar/nuxt',
    [
      '@nuxtjs/google-fonts',
      {
        families: {
          'Open Sans': [400, 600, 700],
        },
        display: 'swap',
        prefetch: false, // Reduce preconnects
        preload: false, // Load fonts only when needed
        download: true, // Download fonts locally
        inject: true,
      },
    ],
    [
      'nuxt-gtag',
      {
        enabled: process.env.NODE_ENV === 'production',
        id: 'G-F97PNVRMRF',
        loadingStrategy: 'defer', // Defer loading for better performance
        // `plugins/gtag-init.client.ts` starts GA on every page EXCEPT the
        // chrome-free ones (`utils/bareRoutes.ts`): /widget is an iframe inside
        // somebody else's page and /pizarra promises no third-party request at
        // all, and auto-init was loading gtag on both.
        //
        // `initMode`, NOT `enabled: false` — the latter disables the whole
        // module (composable included), which silently killed analytics
        // site-wide. `initCommands` above still applies: initialize() runs them
        // before the tag id, so the Consent Mode v2 defaults are unchanged.
        initMode: 'manual',
        // Google Consent Mode v2, scoped by region.
        //
        // Two `consent default` calls. The first is the world-wide baseline; the
        // second overrides it for the EEA, the UK and Switzerland, where Google's
        // EU user consent policy requires prior consent. Region-scoped values take
        // precedence over the unscoped ones, so order is documentation, not logic.
        //
        // Denying everywhere was costing measurement and revenue for no legal gain:
        // GA4 was recording 621 organic sessions against Search Console's 2.475
        // clicks in the same 28 days, because a visitor who ignores the banner is
        // never counted and this site is far too small for Google's behavioural
        // modelling to fill the gap. See utils/consent.ts for the full reasoning
        // and the regions list.
        //
        // The opt-out stays real: the banner shows on the first visit either way,
        // "Rechazar" applies denied immediately, and plugins/consent.client.ts
        // replays a stored rejection on every boot so it survives the session.
        initCommands: [
          [
            'consent',
            'default',
            {
              ad_user_data: 'granted',
              ad_personalization: 'granted',
              ad_storage: 'granted',
              analytics_storage: 'granted',
            },
          ],
          [
            'consent',
            'default',
            {
              ad_user_data: 'denied',
              ad_personalization: 'denied',
              ad_storage: 'denied',
              analytics_storage: 'denied',
              // Gives the banner a moment before tags fire, so an acceptance in the
              // first half-second is not lost.
              wait_for_update: 500,
              region: [...CONSENT_STRICT_REGIONS],
            },
          ],
        ],
        // No static page_title/page_location here: those would stamp EVERY
        // session's first page_view with the home URL/title regardless of the
        // real landing page, wrecking the "most-visited pages" report. Let GA4
        // read the actual per-page URL + document.title (SPA route changes are
        // captured by GA4 Enhanced Measurement / nuxt-gtag's page tracking).
        // Google Ads conversion tag (v3 multi-destination syntax). Inherits the
        // consent default above — closes the previously ungated tag.
        tags: [
          {
            id: 'AW-972399920',
            config: {
              send_page_view: true,
            },
          },
        ],
      },
    ],
    [
      '@vite-pwa/nuxt',
      {
        registerType: 'autoUpdate',
        disable: process.env.NODE_ENV === 'development',
        workbox: {
          importScripts: ['firebase-messaging-extra.js'],
          // SSR pages are served by Nitro, not a precached SPA shell. '/' is
          // absent from the precache: binding it throws non-precached-url on
          // every worker startup, before the runtime routes below can register.
          navigateFallback: null,
          globPatterns: ['**/*.{js,css,html,png,svg,ico}'],
          cleanupOutdatedCaches: true,
          // Limit file size to prevent memory issues
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024, // 4MB max
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 20, // Increased from 10 but still reasonable
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days instead of 365
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 20, // Increased from 10 but still reasonable
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days instead of 365
                },
              },
            },
            {
              // The discount map is the one payload worth keeping offline: it is big, it changes
              // about once a day, and the page is most useful standing in a shop with bad signal.
              // Match only this public endpoint; private account/admin APIs must
              // never enter Cache Storage, which does not honor HTTP no-store.
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin && url.pathname === '/api/bankos/discounts',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'bankos-discounts-cache',
                networkTimeoutSeconds: 6,
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24, // a day
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        client: {
          // plugins/pwa-install.client.ts owns the install button. The module's prompt read
          // localStorage during app init, and where the browser blocks site storage that throws
          // and aborts the whole Nuxt startup (CAMBIO-URUGUAY-BACKEND-17).
          installPrompt: false,
          // Our pwa-updates plugin preserves polling and handles transient network failures.
          periodicSyncForUpdates: 0,
        },
        devOptions: {
          enabled: false,
          suppressWarnings: true,
          navigateFallbackAllowlist: [/^\/$/],
          type: 'module',
        },
        manifest: {
          name: 'Cambio Uruguay - Cotización del Dólar en Uruguay Hoy',
          short_name: 'Cambio Uruguay',
          description:
            'Cotización del dólar en Uruguay hoy. Compara precios de compra y venta en más de 40 casas de cambio en tiempo real.',
          theme_color: '#f6f7f9',
          background_color: '#f6f7f9',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          lang: 'es',
          categories: ['finance', 'business', 'currency'],
          icons: [
            {
              src: '/android-chrome-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any maskable',
            },
            {
              src: '/android-chrome-384x384.png',
              sizes: '384x384',
              type: 'image/png',
              purpose: 'any maskable',
            },
            {
              src: '/favicon-32x32.png',
              sizes: '32x32',
              type: 'image/png',
            },
            {
              src: '/favicon-16x16.png',
              sizes: '16x16',
              type: 'image/png',
            },
            {
              src: '/icon.png',
              sizes: '512x512',
              type: 'image/png',
            },
          ],
          shortcuts: [
            {
              name: 'Cotizaciones USD',
              short_name: 'USD',
              description: 'Ver cotizaciones de dólares americanos',
              url: '/?currency=USD',
              icons: [{ src: '/favicon-32x32.png', sizes: '32x32' }],
            },
            {
              name: 'Cotizaciones ARS',
              short_name: 'ARS',
              description: 'Ver cotizaciones de pesos argentinos',
              url: '/?currency=ARS',
              icons: [{ src: '/favicon-32x32.png', sizes: '32x32' }],
            },
          ],
        },
      },
    ],
    // No animation module: motion is Motion (motion.dev) imported where it is used —
    // `motion/mini`'s `animate` over the Web Animations API plus `inView`/`stagger`, a few KB in
    // the entry for `v-reveal` and the page arrival (plugins/reveal.ts, plugins/page-arrive.client.ts).
    // '@vueuse/motion/nuxt' put @vueuse/motion + popmotion (~30 KB) in every page's entry chunk.
  ],

  // Web Vitals tracking
  // webVitals: {
  //   provider: 'log', // Can be 'ga' for Google Analytics
  //   debug: process.env.NODE_ENV === 'development',
  //   disabled: false,
  // },

  // Robots Configuration
  robots: {
    // Every rule written ONCE, with `/*/…` standing for "under any locale prefix". With
    // `autoI18n` the module copied each rule under the 35 locales (776 rules), and
    // @nuxtjs/sitemap tests every sitemap URL against every rule with a matcher that allocates
    // an array per rule: 41–47 s of synchronous CPU per 10.000 URLs, during which the site
    // worker answered nothing else (2026-11-06: a car advert took 10–74 s and es-ES.xml
    // answered 524). Tripwire: tests/unit/robotsRules.test.ts.
    // Checked against the 110.654 distinct paths of the access log: the only new verdicts are
    // the CSS chunks of the private pages themselves (`/_nuxt/estadisticas-de-busqueda.*.css`,
    // which only blocked pages load) and two bot probes (`/apps/admin/…`, `/wp-content/…/server/…`).
    autoI18n: false,
    // The site's own API (`/api/…`, the Nuxt server routes the pages call from the browser) is
    // closed to every crawler that does not render pages for a search engine. Clarity's bot
    // activity (Cloudflare logs, 2026-11-21): 4.390 bot requests to /api/ in one day — AhrefsBot
    // 1.815, Applebot 1.044, OpenAI 495 — on endpoints like /api/rentals/zone-profile that take
    // seconds without cache. Googlebot (375) and Bingbot (146) keep it: they run the page's
    // JavaScript, and a blocked call is a part of the page they would index empty. The open data
    // (`/api/datos`, published for reuse) stays open to everyone.
    disallow: [...SITE_DISALLOW, ...API_DISALLOW],
    // `/` and the exceptions to the translated adverts: nothing else disallowed above overlaps a
    // public section, so the per-section `Allow` lines it used to list (/guias, /historico…) never
    // changed a verdict — they only made every sitemap URL pay for 19 × 35 more rules.
    allow: ['/', ...TRANSLATED_ADVERTS_ALLOW, ...API_OPEN],
    // Explicitly welcome AI search/answer crawlers so the site can be cited by
    // Google AI Overviews/Gemini, ChatGPT Search, Perplexity and Claude. These
    // are answer engines (not just training scrapers); citation drives traffic.
    groups: [
      {
        userAgent: [
          'GPTBot',
          'OAI-SearchBot',
          'ChatGPT-User',
          'Claude-User',
          'anthropic-ai',
          'PerplexityBot',
          'Perplexity-User',
          'Google-Extended',
          'Applebot-Extended',
          'Amazonbot',
          'cohere-ai',
        ],
        ...AI_CRAWLER_RULES,
      },
      {
        // The two search engines that render pages: the general rules WITHOUT the API block (see
        // above). Bingbot moved here from the AI group on 2026-11-22; it is also Copilot's crawler,
        // and that group now closes /api/. Google's own ads crawlers (AdsBot, Mediapartners) never
        // read the `*` group, so they are unaffected either way.
        userAgent: ['Googlebot', 'Bingbot'],
        allow: ['/', ...TRANSLATED_ADVERTS_ALLOW],
        disallow: SITE_DISALLOW,
      },
      // ClaudeBot, con las mismas reglas que los demás rastreadores de IA y en grupo propio para que
      // su `Crawl-delay` (server/utils/robotsCrawlDelay.ts) no alcance a los otros.
      { userAgent: ['ClaudeBot'], ...AI_CRAWLER_RULES },
    ],
    // El índice, no /sitemap.xml.
    //
    // /sitemap.xml contesta 307 hacia /sitemap_index.xml —el módulo lo redirige cuando hay más de
    // un sitemap— así que declararlo mandaba a cada rastreador a un salto que no hacía falta, y
    // robots.txt terminaba anunciando las dos URLs para el mismo archivo.
    sitemap: 'https://cambio-uruguay.com/sitemap_index.xml',
    credits: false,
    // No X-Robots-Tag. The module computes it from the rules above, which know
    // nothing about a page's own `robots` meta, so it said `index, follow` on
    // every used-car advert, every sale dossier outside the pilot and every
    // filtered directory while their meta said `noindex` (measured 2026-10-20).
    // The meta tag is the one each page controls.
    header: false,
  },

  // Sitemap Configuration
  sitemap: {
    sources: ['/api/__sitemap__/urls'],
    // Keep the existing language URLs and isolate the growing image-rich rental
    // catalogue. Explicit locale filters replace the module's automatic mapping.
    sitemaps: {
      // RegExp rules only (utils/sitemapFilters.ts): string rules cost a radix router per URL.
      'en-US': { includeAppSources: true, include: [localePrefixPattern(['en'])] },
      'es-ES': { includeAppSources: true, exclude: [ANY_LOCALE_PREFIX_PATTERN] },
      'pt-PT': { includeAppSources: true, include: [localePrefixPattern(['pt'])] },
      // One per extra locale: what each language has translated enough to stand on its own
      // (server/utils/sitemapLocales.ts), and Search Console counts it per language.
      ...Object.fromEntries(
        EXTRA_LOCALES.map(({ code }) => [
          code,
          { includeAppSources: true, include: [localePrefixPattern([code])] },
        ])
      ),
      rentals: {
        includeAppSources: false,
        sources: [['/api/__sitemap__/rentals', { timeout: 60_000 }]],
        chunks: 1000,
      },
      // Agency profiles (/inmobiliarias-uruguay/<key>) in es/en/pt, gated by the
      // same `agencyIndexable` the profile's own robots meta uses. Own sitemap and
      // own cached source: the directory is two aggregations over the rental and
      // sale catalogues (~4 s live), past the module's 5 s default under load.
      inmobiliarias: {
        includeAppSources: false,
        sources: [['/api/__sitemap__/agencies', { timeout: 60_000 }]],
      },
    },
    // Serve the large sitemap on demand and reuse it for one hour. This keeps
    // production builds independent from catalogue growth while preserving the
    // same public /sitemap.xml URL for crawlers.
    cacheMaxAgeSeconds: 60 * 60,
    // The built XML, on disk: shared by the two site workers (pm2 cluster ×2, each with its own
    // memory) and kept across deploys (`.data` sits beside `.output`, which deploy.sh swaps).
    // In memory every worker rebuilt every sitemap, and every deploy started both cold: crawlers
    // asking for the 35 sitemaps right after a release kept the workers busy building them
    // (2026-11-06). Tripwire: tests/unit/sitemapCache.test.ts.
    // The driver is `fs` with atomic writes (server/storage/atomicFs.mjs): with the plain `fs`
    // driver a worker reading while the other was still writing got half a document and Nitro
    // reported "Malformed data read from cache." (CAMBIO-URUGUAY-BACKEND-1E).
    runtimeCacheStorage: { driver: SITEMAP_CACHE_DRIVER, base: './.data/sitemap' },
    // Keep non-search pages out of the sitemap so they don't waste crawl budget or show as
    // "not indexed" in Search Console: the always-noindex pages, in Spanish and under every
    // locale prefix (utils/sitemapFilters.ts — one RegExp, see why there).
    // y los enlaces guardados de Compartir (`/s/<id>`, selecciones del lector, noindex).
    exclude: [SITEMAP_NOINDEX_PATTERN, SHARED_LINK_PATTERN],
  },

  // Scalar API reference. The module always registers one standalone page; we
  // park it at /api-reference (full-screen docs of /openapi.json) and rely on
  // the embedded <ScalarApiReference> on /desarrolladores as the canonical,
  // site-chromed entry point. /api-reference is robots-disallowed below to
  // avoid duplicate-content indexing.
  scalar: {
    url: '/openapi.json',
    darkMode: true,
    pathRouting: { basePath: '/api-reference' },
  },

  // OG image generation (nuxt-og-image, bundled with @nuxtjs/seo).
  // Branded per-page social previews via the OgImage/Cambio component.
  ogImage: {
    fonts: ['Open Sans:400', 'Open Sans:600', 'Open Sans:800', 'Sora:700', 'Sora:800'],
    defaults: {
      width: 1200,
      height: 630,
    },
    // Rendered cards, per worker, bounded in BYTES. Without this the module caches in Nitro's root
    // memory storage, which never evicts: each distinct card URL stayed as base64 for its 3-day
    // TTL, on a heap capped at 1024 MB (ecosystem.config.cjs). A count alone bounds nothing, since
    // an entry weighs what its card weighs; with `maxSize` unstorage's lru-cache driver measures
    // each entry, ~350 ordinary cards fit, and the least recently used one goes first. Only clean
    // card URLs get this far (server/middleware/og-image-locale.ts redirects any with a query).
    // The `lru-cache` package is a dependency of unstorage and already in the server build: the
    // module's own payload cache uses the same driver. Rollback: remove this line.
    runtimeCacheStorage: { driver: 'lru-cache', max: 500, maxSize: 48 * 1024 * 1024 },
  },

  // i18n Configuration
  i18n: {
    // Required for @nuxtjs/i18n to emit absolute hreflang/canonical alternate
    // links (was missing -> no hreflang tags were rendered).
    baseUrl: 'https://cambio-uruguay.com',
    locales: [
      { code: 'en', language: 'en-US', name: 'English', file: 'en.ts' },
      { code: 'es', language: 'es-ES', name: 'Español', file: 'es.ts' },
      { code: 'pt', language: 'pt-PT', name: 'Português', file: 'pt.ts' },
      // Every page answers in each of them: the chrome comes from machine-translated vue-i18n
      // messages (scripts/i18n/translate.mjs), the body from the translation memory
      // (utils/autoTranslate.ts). See utils/locales.ts.
      ...EXTRA_LOCALES.map(({ code, language, name, dir }) => ({
        code,
        language,
        name,
        // `<html dir>` (useLocaleHead in the layout); Vuetify follows in plugins/vuetify.ts.
        ...(dir ? { dir } : {}),
        file: { path: 'extra.ts', cache: false },
      })),
    ],
    defaultLocale: 'es',
    strategy: 'prefix_except_default',
    // El idioma lo decide SÓLO la URL (2026-09-30). Con la detección por navegador, la raíz
    // mandaba a /en a cualquiera con el celular en inglés — y el sitio es uruguayo: GA4 1–28/9
    // midió 86 de ~100 entradas uruguayas a /en con navegador en inglés (45 desde Reddit), con
    // 26 s de permanencia contra 67 s en la portada en español. El selector de idioma navega por
    // URL (`switchLocalePath`) y las versiones /en y /pt siguen indexadas por hreflang, así que
    // quien quiere otro idioma lo encuentra; Googlebot no manda Accept-Language, no cambia nada.
    detectBrowserLanguage: false,
    // fallbackLocale for the extra locales (see the file).
    vueI18n: './i18n.config.ts',
    // `/_i18n/<content version>/<module hash>/<locale>/messages.json`. The version is what makes the
    // URL safe to cache for a year (see `i18nMessagesVersionId` above); the module's hash alone
    // stays the same when a JSON changes.
    serverRoutePrefix: `/_i18n/${i18nMessagesVersionId}`,
    // One `/:locale(en|pt|fr|…)/<path>` record per page instead of one per locale: every page
    // answers in all 35 locales and the entry chunk does not grow with them. Guarded by
    // modules/extra-locales.ts, which fails the build if no route comes out compacted.
    experimental: { compactRoutes: true },
    // imports: false, // Disable vue-i18n composable auto-imports (removed, not supported)
  },

  // Runtime Config
  runtimeConfig: {
    // Private keys (only available on server-side)
    sentry: {
      ...sentryDefaults,
      dsn: process.env.NUXT_SENTRY_DSN || process.env.SENTRY_DSN || '',
    },
    // Self-hosted scraper bases for the weekly casas:reviews refresh (Google
    // Places proxy + Trustpilot API). Baked from .env at build — prod reads
    // useRuntimeConfig, not process.env (runtime env is empty under pm2). Unset
    // -> the task no-ops and /casas-de-cambio serves the researched snapshot.
    casasReviews: {
      gmapsUrl: process.env.CASAS_REVIEWS_GMAPS_URL || '',
      trustpilotUrl: process.env.CASAS_REVIEWS_TRUSTPILOT_URL || '',
    },
    // Moving reviews are fetched only when a visitor opens a pinned business profile.
    // No Google scores or review text are stored in a scheduled snapshot.
    movingReviews: {
      enabled: !/^(?:0|false|off)$/i.test(process.env.MOVING_REVIEWS_ENABLED || ''),
      gmapsUrl: process.env.MOVING_REVIEWS_GMAPS_URL || process.env.CASAS_REVIEWS_GMAPS_URL || '',
    },
    // Server-side API URL (for SSR requests)
    apiBaseServer: process.env.NUXT_API_BASE_SERVER || 'http://104.234.204.107:3528',
    // Signs the image URL of every post in /feeds/x.xml and /feeds/linkedin.xml (utils/socialCards.ts).
    // The SAME value as SOCIAL_CARD_SECRET in the root .env: the API refuses to draw a card whose
    // signature it cannot check. Empty: the feeds fall back to the page's OG image.
    socialCardSecret: process.env.SOCIAL_CARD_SECRET || '',
    // Server-side proxy that resolves eBay item metadata (FlareSolverr-backed)
    // for the import-cart "add from URL" flow. eBay's Akamai bot shield 403s a
    // direct server fetch, so we hit this proxy for ebay.* hosts. Baked from .env
    // at build (pm2 runtime env is empty); unset -> eBay falls back to the
    // best-effort HTML scrape (which currently yields nothing).
    ebayApiUrl: process.env.EBAY_ITEM_API_URL || '',
    // Shared-secret gate for POST /api/drivers/ingest and /api/analysis/backfill
    // (server/utils/requireSharedToken.ts). Unset -> both routes answer 503: fail closed.
    driversIngestToken: process.env.NUXT_DRIVERS_INGEST_TOKEN || '',
    // Same gate for POST /api/blog/generate. It used to read process.env at request time, which is
    // empty under pm2 here, so the route was open in production. Unset -> 503.
    blogGenerateToken: process.env.NUXT_BLOG_GENERATE_TOKEN || '',
    // Token compartido con la API (`API_ADMIN_TOKEN` del backend) para las rutas /admin/* de las
    // claves de empresas (server/utils/apiAdmin.ts). Sólo servidor; se hornea en el build.
    apiAdminToken: process.env.NUXT_API_ADMIN_TOKEN || '',
    // Firma de la prueba de trabajo de los formularios públicos que mandan correo (alertas sin
    // cuenta, server/utils/proofOfWork.ts). Sin valor propio se deriva de apiAdminToken.
    botCheckSecret: process.env.NUXT_BOT_CHECK_SECRET || '',
    // Comma-separated emails allowed to read /api/search-console (the private Search Console
    // dashboard). Baked from .env at build like everything else here — pm2's runtime env is empty,
    // so a process.env read would be undefined in prod. UNSET MEANS THE ROUTE 503s, on purpose:
    // the failure mode of an open default is publishing every query the site ranks for.
    adminEmails: process.env.NUXT_ADMIN_EMAILS || '',
    // The admin gate also pins WHO signed in, not just the address the token claims: the Google `sub`
    // of the owner's account(s), comma-separated. The Firebase Admin key of this project leaked on
    // 2026-11-30 and can forge everything else (server/utils/requireAdmin.ts). Unset -> 503.
    adminGoogleSubs: process.env.NUXT_ADMIN_GOOGLE_SUBS || '',
    // Accounts that browse without ads without paying (the site's owners), on top of the admin
    // allowlist above, which already gets it. Separate so an owner account can skip the ads without
    // getting the private dashboards. server/utils/adFreeOwners.ts.
    adFreeEmails: process.env.NUXT_AD_FREE_EMAILS || '',
    // NOTE: predictionsIngestToken / POST /api/predictions/ingest is gone — the daily AI
    // price-lean + external-forecast record moved to the backend (classes/predictions/*, pm2
    // currency-predictions). The manual trigger it provided is now, on the VPS:
    // `cd /root/cambio-uruguay && node dist/sync_predictions.js`.
    // AI provider (server-only) for the daily blog generator. OpenAI-compatible
    // wormgpt endpoint; defaults to the latest model. Falls back to the backend
    // /ai/insights when no apiKey is present in this app's environment.
    ai: {
      baseUrl:
        process.env.NUXT_AI_BASE_URL ||
        process.env.AI_BASE_URL ||
        'https://wormgpt.checkleaked.com/v1',
      apiKey: process.env.NUXT_AI_API_KEY || process.env.AI_API_KEY || '',
      model: process.env.NUXT_AI_MODEL || 'wormv5.1',
    },
    // Reddit API (server-only) for the daily bank-sentiment harvest (`reddit:sentiment`).
    // App-only "installed_client" credentials — no user account needed. Reddit blocks
    // generic User-Agents, so keep it descriptive. Baked from .env at build like the keys
    // above (pm2 runtime env reads empty). Unset -> the task no-ops and
    // /mejores-bancos-uruguay serves the last snapshot already in MongoDB.
    reddit: {
      clientId: process.env.REDDIT_CLIENT_ID || '',
      clientSecret: process.env.REDDIT_CLIENT_SECRET || '',
      userAgent:
        process.env.REDDIT_USER_AGENT || 'nodejs:cambio-uruguay:v1.0 (+https://cambio-uruguay.com)',
    },
    // Shared secret gating POST /api/reddit-sentiment/refresh, /api/reddit-topics/refresh and
    // /api/advertencias-bcu/refresh. Must live in runtimeConfig, not process.env: pm2's runtime env
    // is empty here, so a process.env check would read undefined in prod. Unset -> 503.
    redditRefreshToken: process.env.NUXT_REDDIT_REFRESH_TOKEN || '',
    // User data store + Firebase Admin (server-only secrets)
    mongoUri: process.env.MONGO_URI || '',
    firebase: {
      // base64-encoded service account JSON (optional override).
      // File-based creds use FIREBASE_SERVICE_ACCOUNT_PATH / serviceAccount.json,
      // read directly from env in server/utils/firebaseAdmin.ts.
      serviceAccount: process.env.FIREBASE_SERVICE_ACCOUNT || '',
    },
    // Telegram account linking (bot token + deep-link username + internal-API secret)
    telegram: {
      token: process.env.TELEGRAM_BOT_TOKEN || '',
      username: process.env.TELEGRAM_BOT_USERNAME || '',
      secret: process.env.TELEGRAM_BOT_SECRET || '',
      // Optional admin chat id for ops alerts (e.g. withdraw:iva-check re-verify).
      // Empty -> watchdog records state + logs but sends no Telegram.
      adminChatId: process.env.TELEGRAM_ADMIN_CHAT_ID || '',
    },
    // El aporte único que deja la cuenta sin anuncios 12 meses (/cuenta/sin-publicidad,
    // server/utils/adFreeStore.ts). Sólo servidor; se hornea en el build como todo lo demás. Sin
    // credenciales el proveedor no aparece en la página y su checkout contesta 503.
    adFree: {
      mercadopagoAccessToken: process.env.MERCADOPAGO_ACCESS_TOKEN || '',
      // "Clave secreta" de la sección Webhooks del panel de la aplicación: firma `x-signature`.
      mercadopagoWebhookSecret: process.env.MERCADOPAGO_WEBHOOK_SECRET || '',
      paypalClientId: process.env.PAYPAL_CLIENT_ID || '',
      paypalClientSecret: process.env.PAYPAL_CLIENT_SECRET || '',
      // Id del webhook dado de alta en developer.paypal.com: sin él no se puede verificar la firma
      // y el endpoint rechaza todo aviso (la vuelta del checkout sigue confirmando igual).
      paypalWebhookId: process.env.PAYPAL_WEBHOOK_ID || '',
      paypalEnv: process.env.PAYPAL_ENV === 'sandbox' ? 'sandbox' : 'live',
    },
    // Discord OAuth2 login (server-side code exchange -> Firebase custom token).
    // Secrets are server-only; the client never sees clientSecret.
    discord: {
      clientId: process.env.DISCORD_CLIENT_ID || '',
      clientSecret: process.env.DISCORD_CLIENT_SECRET || '',
      redirectUri:
        process.env.DISCORD_REDIRECT_URI || 'https://cambio-uruguay.com/api/auth/discord/callback',
    },
    // Email newsletter (server-only). SMTP creds gate the whole feature: when
    // host/user/from are absent, signup returns 503 and the daily task no-ops.
    smtp: {
      host: process.env.SMTP_HOST || '',
      port: process.env.SMTP_PORT || '587',
      secure: process.env.SMTP_SECURE || 'false',
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
      from: process.env.SMTP_FROM || '',
    },
    newsletter: {
      delayMs: process.env.NEWSLETTER_SEND_DELAY_MS || '1000',
    },
    // The promotional list in Brevo (server/utils/brevo.ts). On the server the key comes from the
    // file CI writes, not from here (app/.env is baked into the build); these are for development
    // and overrides. Only addresses with a stored permission are uploaded.
    brevo: {
      apiKey: process.env.BREVO_API_KEY || '',
      marketingListId: process.env.BREVO_MARKETING_LIST_ID || '',
    },
    // Site feedback (suggestion box, bug reports): where the email goes. The owner's own inbox is
    // set as FEEDBACK_EMAIL in the server's app/.env, never in the repo (it is public); until then
    // it goes to the site's public contact address. Runtime override: NUXT_FEEDBACK_TO.
    feedback: {
      to: process.env.FEEDBACK_EMAIL || 'admin@cambio-uruguay.com',
    },
    rentalAlerts: {
      enabled: process.env.RENTAL_ALERTS_ENABLED !== '0',
    },
    // Server-only: where server/routes/_i18n/[...path].ts sends a request for a previous version.
    i18nMessagesVersion: i18nMessagesVersionId,
    // Public keys (exposed to client-side)
    public: {
      extraLocalesVersion,
      // DSN is the public ingestion address, never an auth token. Runtime
      // overrides are NUXT_PUBLIC_SENTRY_* / NUXT_SENTRY_* respectively.
      sentry: {
        ...sentryDefaults,
        dsn: process.env.NUXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN || '',
      },
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://cambio-uruguay.com',
      // Client-side API URL
      apiBase: process.env.NUXT_PUBLIC_API_BASE || 'https://api.cambio-uruguay.com',
      // Leaflet tile source. Default = public OSM tiles (fine for low traffic).
      // Switch to a tile-provider/CDN URL via NUXT_PUBLIC_TILE_URL before heavy traffic
      // (OSM's tile usage policy forbids heavy use of its public tiles).
      // OSM refuses tiles requested without a Referer. Every tile layer also sets
      // referrerPolicy itself (utils/mapTiles.ts), so the maps keep working if the
      // page-wide referrer meta above ever changes again.
      tileUrl: process.env.NUXT_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      // Public at runtime, but sourced from the environment so it is never
      // committed to Git.
      maptilerApiKey: process.env.NUXT_PUBLIC_MAPTILER_API_KEY || '',
      // Telegram bot username (public) for the Login Widget on /cuenta.
      telegramBotUsername: process.env.TELEGRAM_BOT_USERNAME || '',
      // Optional Discord community invite shown on /conectar. Empty -> login-only card.
      discordInviteUrl: process.env.DISCORD_INVITE_URL || '',
      // Microsoft Clarity project id (session replay + heatmaps). Empty -> disabled.
      // Set via env NUXT_PUBLIC_CLARITY_ID. See plugins/clarity.client.ts.
      clarityId: process.env.NUXT_PUBLIC_CLARITY_ID || '',
      // Google AdSense publisher id (ca-pub-XXXXXXXXXXXXXXXX). Empty until the
      // AdSense account is created; when set, app.vue injects the loader script
      // on the routes `utils/ads.ts` allows.
      adsensePubId: process.env.NUXT_PUBLIC_ADSENSE_PUB_ID || '',
      // Manual ad-unit ids (AdSense → Ads → By ad unit → the 10-digit slot id).
      // Empty by default ON PURPOSE: fill these in only after auto ads' in-page
      // format is turned down in the console, otherwise the manual units stack
      // on top of the automatic ones and the page gets denser, not calmer.
      adsenseSlots: {
        contentEnd: process.env.NUXT_PUBLIC_ADSENSE_SLOT_CONTENT_END || '',
        inArticle: process.env.NUXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE || '',
        // Riel de escritorio: 300x600 fijo a la DERECHA de la columna de lectura, desde 1280 px y
        // sólo con densidad normal (composables/useAds.ts, DESIGN.md → "The Rail Is Not The Column
        // Rule"). Vacío → sin riel y sin segunda columna: el layout queda como estaba. Se lee al
        // BUILD (el build corre en el servidor), así que tiene que estar en app/.env del host antes
        // de `nuxt build`, no sólo al arrancar pm2.
        sidebar: process.env.NUXT_PUBLIC_ADSENSE_SLOT_SIDEBAR || '',
        // La unidad de las calculadoras (`placement="after-tool"`, components/ToolShell.vue).
        // Opcional: vacío → usa el id de `contentEnd`. Con id propio la unidad sale en una fila
        // aparte del informe por unidad de AdSense y se mide sin mezclarse con los cierres.
        tools: process.env.NUXT_PUBLIC_ADSENSE_SLOT_TOOLS || '',
      },
      // Interruptor de anuncios en las calculadoras (`/herramientas/<x>`, no el índice). APAGADO por
      // defecto: sin él las calculadoras no cargan el loader de AdSense (utils/ads.ts). Prenderlo
      // (`1`) sólo DESPUÉS de excluir esas URL de "Anuncios automáticos" en la consola de AdSense:
      // con el loader en la página y sin la exclusión, Google vuelve a meter anuncios entre los
      // campos y el resultado. Pasos en docs/seo/adsense-growth-loop.md. Igual que los ids de
      // unidad, se lee al BUILD: va en app/.env del host antes de `nuxt build`.
      adsTools: process.env.NUXT_PUBLIC_ADS_TOOLS || '',
      // Patrocinios (/publicidad): el id de `utils/sponsorships.ts` que ocupa la fila patrocinada
      // de la home. Vacío por defecto A PROPÓSITO: sin id la fila no existe en el DOM, y un id que
      // no está en el registro tampoco dibuja nada (composables/useSponsorships.ts). Un patrocinio
      // se firma con su copia y su URL revisadas en un commit, no con una env suelta.
      sponsorships: {
        homeRow: process.env.NUXT_PUBLIC_SPONSORSHIPS_HOME_ROW || '',
      },
      // Qué medios de pago del aporte sin anuncios están configurados: la página sólo ofrece esos.
      // Booleanos derivados de las credenciales privadas de arriba, nunca las credenciales.
      adFree: {
        mercadopago: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN),
        paypal: Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET),
        // La clave pública de la misma aplicación: la usa el navegador para el formulario de tarjeta
        // (components/account/CardPayment.vue) y no permite cobrar: por eso va acá, a la vista.
        // Si Mercado Pago renueva las credenciales hay que cambiarla junto con el Access Token.
        mercadopagoPublicKey:
          process.env.MERCADOPAGO_PUBLIC_KEY || 'APP_USR-558dd2ef-dd22-4d3d-b1e3-7c742b7530db',
      },
      // Enlaces de afiliado (utils/affiliates.ts), una clave por id en camelCase. NUNCA en el
      // repo: un enlace de afiliado con el id de la cuenta adentro es media credencial. Vacío ->
      // `AffiliateLink` no dibuja nada, ni siquiera el enlace orgánico.
      affiliates: {
        payoneer: process.env.NUXT_PUBLIC_AFFILIATES_PAYONEER || '',
        wise: process.env.NUXT_PUBLIC_AFFILIATES_WISE || '',
        seguroViaje: process.env.NUXT_PUBLIC_AFFILIATES_SEGURO_VIAJE || '',
      },
      // Firebase Web SDK config (public by design)
      firebase: {
        apiKey: process.env.NUXT_PUBLIC_FIREBASE_API_KEY || '',
        authDomain: process.env.NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
        projectId: process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID || '',
        appId: process.env.NUXT_PUBLIC_FIREBASE_APP_ID || '',
        messagingSenderId: process.env.NUXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
      },
      // FCM web-push VAPID public key (Cloud Messaging → Web Push certificates)
      fcmVapidKey: process.env.NUXT_PUBLIC_FCM_VAPID_KEY || '',
    },
  },

  // Dev Tools
  devtools: { enabled: false },
  compatibilityDate: '2024-08-17',
})

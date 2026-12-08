<template>
  <VApp>
    <!-- Keyboard / screen-reader skip link: first focusable element, jumps past
         the nav straight to the page content. -->
    <a class="skip-link" href="#main">{{ $t('a11y.skipToContent') }}</a>

    <!-- Navigation Drawer for mobile. Every item is generated from NAV_SECTIONS,
         so the drawer can no longer drift away from the desktop nav (it used to
         be a hand-written list that had silently lost /mapa and /estado).
         Vuetify omits layout width until mounted: explicit width and display
         keep the closed SSR drawer out of view even before hydration/CSS. -->
    <VNavigationDrawer
      id="mobile-navigation"
      v-model="drawer"
      location="left"
      temporary
      width="288"
      :style="{ width: '288px', display: navigationReady || drawer ? undefined : 'none' }"
      class="mobile-navigation-drawer"
      :aria-label="$t('a11y.primaryNav')"
    >
      <!-- The drawer itself is the <nav> landmark (labelled above). Build the large
           mobile menu only when requested, and keep it mounted after the first opening
           so closing transitions and expanded sections survive. Plain markup, no
           Vuetify list: see the header of components/MobileNavList.vue for the cost it
           removes. It takes no slot and stable props on purpose, so the drawer's own
           re-renders (hover, open, close) skip it. -->
      <MobileNavList
        v-if="drawerContentReady"
        :search-href="searchHref"
        @close="drawer = false"
        @search="onSearchTrigger"
      />
    </VNavigationDrawer>

    <VAppBar class="app-bar px-2 px-sm-4" flat>
      <!-- Mobile menu button -->
      <VAppBarNavIcon
        class="d-flex mr-1 mr-sm-2"
        :class="{ 'd-lg-none': !navCramped }"
        :aria-label="$t('a11y.menu')"
        :title="$t('a11y.menu')"
        aria-controls="mobile-navigation"
        :aria-expanded="drawer"
        @click.stop="drawer = !drawer"
      />

      <!-- Mobile search. A real anchor: before hydration a tap navigates to the
           SSR /buscar page (this app drops pre-hydration clicks), after
           hydration the handler cancels that and opens the palette instead. -->
      <a
        class="search-trigger-icon d-flex d-lg-none"
        :href="searchHref"
        :aria-label="$t('search.triggerLabel')"
        :title="$t('search.triggerLabel')"
        data-cta="search-open-mobile"
        @pointerenter="paletteActivated = true"
        @click="onSearchTrigger"
      >
        <VIcon>mdi-magnify</VIcon>
      </a>

      <NuxtLink :to="localePath('/')" class="no_link d-flex logo_link" :aria-label="$t('inicio')">
        <img
          width="227"
          height="33"
          alt="Cambio Uruguay - Logo oficial para comparar cotizaciones de cambio"
          class="logo_image"
          src="/img/logo.webp"
          loading="eager"
        />
      </NuxtLink>

      <!-- Desktop primary navigation (secondary links live under the "Más" menu). From `lg`, unless
           its entries do not fit the bar (bigger text, a longer translation): then the menu
           button above takes over (composables/useNavFits.ts). -->
      <nav
        ref="navRow"
        class="primary-nav d-none align-center ml-6"
        :class="{ 'd-lg-flex': !navCramped }"
        :aria-label="$t('a11y.menu')"
      >
        <VBtn
          v-for="item in primaryNav"
          :key="item.to"
          :to="localePath(item.to as string)"
          :exact="item.exact"
          variant="text"
          class="nav-btn text-none"
          :class="{ 'nav-btn--active': isActiveRoute(item.to as string) }"
        >
          <VIcon start size="small" class="d-none d-xl-inline-flex">{{ item.icon }}</VIcon>
          {{ navLabel(item) }}
        </VBtn>

        <!-- "Más" is grouped by section rather than a flat list of links. The
             panel is a mega-menu of `MEGA_MENU_COLUMNS` explicit columns (not a
             single-column VList) so 11 sections / ~56 links reflow into short
             columns instead of one column behind a ~78vh scrollbar. Columns are
             pre-balanced by entry count (see `bucketIntoColumns` below) rather
             than left to CSS `columns: N`, whose auto-balance heuristic proved
             ~20% less even than a plain greedy bin-pack against this section's
             very uneven section sizes (3 to 8 entries each). -->
        <VMenu location="bottom start" transition="slide-y-transition">
          <template #activator="{ props, isActive }">
            <VBtn
              v-bind="props"
              variant="text"
              class="nav-btn text-none"
              :class="{ 'nav-btn--active': isActive }"
            >
              <VIcon start size="small">mdi-dots-horizontal</VIcon>
              {{ $t('navMore') }}
              <VIcon end size="small">mdi-chevron-down</VIcon>
            </VBtn>
          </template>
          <div class="mega-menu">
            <nav class="mega-menu__grid" :aria-label="$t('navMore')">
              <div v-for="(column, ci) in megaMenuColumns" :key="ci" class="mega-menu__col">
                <div v-for="section in column" :key="section.id" class="mega-menu__section">
                  <p class="mega-menu__heading">{{ $t(section.titleKey) }}</p>
                  <ul class="cu-list-reset">
                    <li v-for="entry in section.entries" :key="entry.to ?? entry.href">
                      <NuxtLink
                        v-if="entry.to"
                        :to="localePath(entry.to)"
                        class="mega-menu__link"
                        :class="{ 'mega-menu__link--active': isActiveRoute(entry.to) }"
                      >
                        <VIcon size="18" class="mega-menu__icon">{{ entry.icon }}</VIcon>
                        <span class="mega-menu__label">{{ $t(entry.labelKey) }}</span>
                        <span
                          v-if="entry.fresh"
                          class="mega-menu__live"
                          :title="$t('nav.liveDataHint')"
                          :aria-label="$t('nav.liveDataHint')"
                        />
                      </NuxtLink>
                      <a
                        v-else
                        :href="entry.href"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="mega-menu__link"
                      >
                        <VIcon size="18" class="mega-menu__icon">{{ entry.icon }}</VIcon>
                        <span class="mega-menu__label">{{ $t(entry.labelKey) }}</span>
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
            </nav>
            <div class="mega-menu__footer">
              <NuxtLink :to="localePath('/mapa-del-sitio')" class="mega-menu__all">
                {{ $t('nav.viewFullSitemap') }}
                <VIcon size="16">mdi-arrow-right</VIcon>
              </NuxtLink>
            </div>
          </div>
        </VMenu>
      </nav>

      <VSpacer />

      <!-- Account + language cluster: kept together with its own gap so the login
           CTA never collides with the logo or the nav. -->
      <div ref="navActions" class="nav-actions d-flex align-center ga-1 ga-sm-2">
        <!-- Desktop search. Same real-anchor trick as the mobile trigger: it is a
             working link to /buscar until Vue takes over the click. -->
        <a
          class="search-trigger d-none d-lg-flex"
          :href="searchHref"
          :aria-label="$t('search.triggerLabel')"
          aria-keyshortcuts="Control+K"
          data-cta="search-open-desktop"
          @pointerenter="paletteActivated = true"
          @click="onSearchTrigger"
        >
          <VIcon size="small">mdi-magnify</VIcon>
          <!-- Label + shortcut hint only from xl up; below that the pill collapses
               to its icon so the full nav + action cluster fits the bar. -->
          <span class="search-trigger__label d-none d-xl-inline">{{
            $t('search.triggerLabel')
          }}</span>
          <kbd class="search-trigger__kbd d-none d-xl-inline">{{ $t('search.triggerHint') }}</kbd>
        </a>
        <!-- Hidden on phones: the drawer header carries its own ThemeToggle, and
             the 48px it costs here is what pushed the language menu off-screen. -->
        <ThemeToggle class="d-none d-sm-flex" />
        <!-- «Quitar anuncios» on every page with ads, phones included: most of what a phone shows
             is Auto Ads, which nothing of ours can sit next to (components/AdFreeHeaderButton.vue). -->
        <AdFreeHeaderButton />
        <AccountMenu />
        <LanguageMenu />
      </div>
    </VAppBar>

    <ClientOnly>
      <LazySearchPalette v-if="paletteActivated" v-model="paletteOpen" />
    </ClientOnly>

    <VMain id="main" tabindex="-1" :class="formatNameRoute()">
      <CookieConsent />
      <!-- A quien lee español y cayó en otra versión: la misma página, en español (un enlace, nunca
           una redirección). Regla en utils/languageHint.ts. -->
      <LanguageHint />
      <!-- `--rail` sólo cuando el riel de escritorio va a renderizar: sin el id de la unidad la
           clase no se aplica y la grilla no existe (una grilla vacía robaría 300 px a toda página
           de densidad normal y dejaría de colapsar los márgenes entre hijos). -->
      <div
        class="container_custom"
        :class="{ 'container_custom--rail': railOn, 'container_custom--wide': wideOn }"
      >
        <!-- La familia de la página (directorio, sus páginas y sus análisis), ARRIBA: el bloque del
             pie no alcanzaba en páginas de 15.000 px. Sale de utils/directorios.ts. -->
        <FamiliaNav />
        <slot />
        <!-- Lo que el layout agrega después de la página va en una columna propia: las rutas
             que liberan el tope global (directorios, mapas) lo liberan para su grilla, no para
             esto. Ver `.layout-tail` abajo y tests/unit/layoutTail.test.ts. -->
        <div class="layout-tail">
          <!-- Where to go next, server-rendered so crawlers follow it too. Routes
               opt out through `utils/relatedPages.ts`; it sits above the ad
               because the reader's next page is worth more than the impression. -->
          <!-- Ampliaciones que el bot escribió para esta ruta a partir de lo que Reddit preguntó
               y la página no contestaba. Vive acá y no en cada página para que un job automático
               nunca tenga que parchear un .vue escrito a mano. Ver utils/generated/addenda.ts. -->
          <PageAddenda />
          <!-- Un directorio lleva a los análisis que se hacen con sus datos, y cada análisis lleva de
               vuelta a su directorio. Sale del registro (utils/directorios.ts → `analisis`), así
               que ninguna página lo pega a mano. "Seguí leyendo" no repite lo que muestra. -->
          <DirectorioAnalisis />
          <!-- "Más sobre este tema": el tema de la página y las demás páginas y términos del mismo
               tema, desde utils/guideHubs.ts. Recíproco por construcción. -->
          <TemaVecinos />
          <RelatedPages />
          <!-- "¿Te sirvió esta página?": one tap, then the review ask or a line of what was missing.
               Client-only (it reads what this browser already answered) and lazy, so it costs the
               entry chunk nothing. Rules in utils/siteFeedback.ts. -->
          <ClientOnly><LazyFeedbackPageHelpful /></ClientOnly>
          <!-- One contextual invitation after the content (share + newsletter or account), sharing
               the same attention budget; the newsletter card (`NewsletterCapture`, long reads only)
               now lives inside it. -->
          <ReaderFollowUp />
          <!-- El anuncio de cierre y la oferta de leer sin anuncios van en la MISMA columna que
               lo de arriba: afuera quedaban 16 px más anchos por lado que el pedido de compartir
               y que la página (reportado el 1/12/2026, «width inconsistente»). -->
          <!-- The one ad every allowed route carries: after the content, before
               the footer, never in the middle of a tool. Routes opt out through
               `utils/ads.ts` or `definePageMeta({ ads: false })`; long articles
               may add a single <AdSlot placement="in-article" /> of their own. -->
          <!-- Home spends its one-unit budget in the page itself (pages/index.vue, after the rate
               lookup and the nearby-casa finder): nobody scrolls the home page to its footer. -->
          <ClientOnly v-if="normalizeAdPath(route.path) !== '/'">
            <!-- The layout survives navigation. A new page needs its own lazy slot,
                 including after an ad-free page or an unfilled response. Query and
                 hash changes keep this instance: filtering is not a new page. -->
            <AdSlot :key="route.path" placement="content-end" />
            <!-- The offer to browse without ads, right AFTER the ad it removes: appearing or being
                 closed, it never moves the ad (a moved ad under the pointer invites accidental
                 clicks). components/AdFreeNudge.vue decides whether this viewer and page get it. -->
            <LazyAdFreeNudge :key="`ad-free-${route.path}`" />
          </ClientOnly>
        </div>
        <!-- El riel de escritorio: 300x600 fijo a la DERECHA de la columna de lectura, nunca
             adentro (DESIGN.md → "The Rail Is Not The Column Rule"). ÚLTIMO hijo de
             `.container_custom` a propósito: la grilla de abajo lo manda a la columna 2 y todo lo
             demás —incluido lo que Auto Ads inserte— queda en la 1, `<slot />` sigue siendo hijo
             directo (las reglas :first-child del aire de arriba y los `+` de FamiliaNav no cambian)
             y adSlotLifecycle.test.ts sigue encontrando primero la unidad de cierre. Sólo con
             densidad normal y sólo si `NUXT_PUBLIC_ADSENSE_SLOT_SIDEBAR` existe (useAds.ts). -->
        <ClientOnly v-if="railOn">
          <AdSlot :key="`rail-${route.path}`" placement="sidebar" class="cu-ad-rail" />
        </ClientOnly>
      </div>
    </VMain>

    <Footer />
    <ClientOnly><LazyAuthDialog v-if="authDialogActivated" /></ClientOnly>
    <ClientOnly><ExternalNavigationDialog /></ClientOnly>

    <!-- Memory Monitor for debugging (only shows in development) -->
    <!-- <ClientOnly>
      <MemoryMonitor />
    </ClientOnly> -->
  </VApp>
</template>

<script setup lang="ts">
import { useLocalePath } from '#imports'
import { useLoadingStore } from '~/stores/loading'
import { normalizeAdPath } from '~/utils/ads'
import { isNavPathActive } from '~/utils/navActive'
import { authorReference } from '~/utils/authorEntity'
import { NAV_SECTIONS, type NavEntry, type NavSection } from '~/utils/siteNav'
import { feedDiscoveryLinks } from '~/utils/publicFeeds'

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const loadingStore = useLoadingStore()

// El riel de escritorio. `canRender` ya encierra publisher + id de la unidad + densidad, y es
// determinista desde runtimeConfig + ruta, así que servidor y cliente coinciden (sin desajuste de
// hidratación); el <ClientOnly> envuelve sólo la unidad, como en newsletter/[fecha].vue.
const { canRender: canRenderAd } = useAds()
const railOn = computed(() => canRenderAd('sidebar'))
// Los directorios declaran `definePageMeta({ wide: true })` y usan un marco de 2200 en vez de la
// columna de 1280 (ver `.container_custom--wide`). Es de la ruta, así que SSR y cliente coinciden.
const wideOn = computed(() => route.meta.wide === true)

const formatNameRoute = () => {
  // Format the route name to be used in class names
  return (route.name ? (route.name as string).split('_')[0] : 'default') + '_main'
}

// Navigation drawer state
const drawer = ref(false)
const drawerContentReady = ref(false)
watch(drawer, open => {
  if (open) drawerContentReady.value = true
})
const navigationReady = ref(false)
// After hydration, retain Vuetify's native edge-swipe and closing transitions.
onMounted(() => {
  navigationReady.value = true
})

// Route change loading management. router.beforeEach/afterEach add GLOBAL guards
// and return their removers; capture them and dispose on scope teardown so a
// layout swap (error/widget layout) or HMR can't stack duplicate guards.
const removeBeforeEach = router.beforeEach((to, from) => {
  // Only show loading if navigating to a different page and we're on client side
  if (to.path !== from.path && typeof window !== 'undefined') {
    loadingStore.showRouteLoading()
  }
})

const removeAfterEach = router.afterEach(() => {
  // Hide loading after route change completes
  if (typeof window !== 'undefined') {
    nextTick(() => {
      loadingStore.hideRouteLoading()
    })
  }
})

onScopeDispose(() => {
  removeBeforeEach()
  removeAfterEach()
})

// Watch for route changes and ensure drawer is closed
watch(
  () => route.path,
  () => {
    if (drawer.value) {
      drawer.value = false
    }
  }
)

// Methods
const isActiveRoute = (path: string) => isNavPathActive(route.path, path)

// Every navigation surface below is a projection of NAV_SECTIONS (app/utils/siteNav.ts):
// the inline bar, the grouped "Más" menu, the mobile drawer and the footer. Add a
// page there and it appears in all of them; a page that is in none fails the
// `siteNav-coverage` unit test.
const { t } = useI18n()
const primaryNav = computed(() => NAV_SECTIONS.flatMap(s => s.entries.filter(e => e.primary)))
const navRow = ref<HTMLElement | null>(null)
const navActions = ref<HTMLElement | null>(null)
const navBar = computed(() => navRow.value?.parentElement ?? null)
const { cramped: navCramped } = useNavFits(navRow, navBar, navActions)
const moreGroups = computed(() =>
  NAV_SECTIONS.map(s => ({ ...s, entries: s.entries.filter(e => !e.primary) })).filter(
    s => s.entries.length > 0
  )
)

/**
 * Split sections into `columnCount` columns balanced by entry count (a header
 * plus one row per entry), longest section first (LPT scheduling) so no
 * single column ends up disproportionately tall. Columns keep each section's
 * relative order intact and are themselves ordered by their earliest section,
 * so column 1 still opens with whatever leads `NAV_SECTIONS`.
 */
function bucketIntoColumns(sections: readonly NavSection[], columnCount: number) {
  const weighted = sections.map((section, index) => ({
    section,
    index,
    weight: section.entries.length + 1,
  }))
  const byWeightDesc = [...weighted].sort((a, b) => b.weight - a.weight)
  const columns = Array.from({ length: columnCount }, () => ({
    items: [] as typeof weighted,
    total: 0,
  }))
  for (const item of byWeightDesc) {
    const shortest = columns.reduce((min, col) => (col.total < min.total ? col : min))
    shortest.items.push(item)
    shortest.total += item.weight
  }
  return columns
    .map(col => ({
      minIndex: Math.min(...col.items.map(item => item.index)),
      sections: col.items.sort((a, b) => a.index - b.index).map(item => item.section),
    }))
    .sort((a, b) => a.minIndex - b.minIndex)
    .map(col => col.sections)
}

const MEGA_MENU_COLUMNS = 4
const megaMenuColumns = computed(() => bucketIntoColumns(moreGroups.value, MEGA_MENU_COLUMNS))
const navLabel = (entry: NavEntry): string => t(entry.labelKey)

// Search palette. `paletteActivated` defers loading the component (and, inside
// it, the ~220-document index) until the first hint that someone wants to
// search, so the sessions that never search pay nothing for it.
const paletteOpen = ref(false)
const paletteActivated = ref(false)
const searchHref = computed(() => localePath('/buscar'))
const track = useTrack()

// Login dialog: loaded the first time it opens, like the palette. Once loaded it stays mounted.
const authStore = useAuthStore()
const authDialogActivated = ref(false)
watch(
  () => authStore.dialogOpen,
  open => {
    if (open) authDialogActivated.value = true
  },
  { immediate: true }
)

function openPalette() {
  paletteActivated.value = true
  paletteOpen.value = true
}

/**
 * Handle a click on a search trigger.
 *
 * The trigger is a real `<a href="/buscar">`. Before hydration no listener is
 * attached, so the browser follows the link to the server-rendered search page —
 * a dropped first click is impossible. After hydration we cancel the navigation
 * and open the palette instead. Modified clicks keep their native meaning.
 */
function onSearchTrigger(event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  drawer.value = false
  openPalette()
}

// Only Ctrl/⌘+K. A bare «/» used to open the search too, and a single-key shortcut fires by
// accident under voice control (saying «barra» outside a field): WCAG 2.1.4, site-audit 2026-12-08.
function onGlobalKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    track('search_open', { search_trigger: 'hotkey' })
    openPalette()
  }
}

onMounted(() => window.addEventListener('keydown', onGlobalKeydown))
onUnmounted(() => window.removeEventListener('keydown', onGlobalKeydown))

// hreflang alternates: feed @nuxtjs/i18n's localized head (rel=alternate
// hreflang links for es/en/pt + x-default, plus htmlAttrs lang/dir) into useHead
// at the layout level so every page emits them. Kept separate from the static
// useHead below to avoid clobbering the existing canonical/meta/JSON-LD.
// Unhead deduplicates `id`; i18n's legacy default `hid` is no longer recognized.
const i18nHead = useLocaleHead()
useHead(() => {
  const head = i18nHead.value
  // i18n emits an og:locale:alternate for EVERY configured locale, page or no page — with the
  // machine-translated locales (utils/locales.ts) that was 34 tags on every Spanish-only page.
  // Keep the ones whose hreflang link exists, which i18n only emits for routes that exist.
  const linked = new Set(
    (head.link ?? []).map(link => String(link.hreflang ?? '').replace(/-/g, '_'))
  )
  return {
    htmlAttrs: head.htmlAttrs ?? {},
    link: head.link ?? [],
    meta: (head.meta ?? []).filter(
      meta => meta.property !== 'og:locale:alternate' || linked.has(String(meta.content))
    ),
  }
})

// RSS autodiscovery: a `<link rel="alternate" type="application/rss+xml">` per public feed
// (utils/publicFeeds.ts), on every page. It is what lets a reader, a browser extension or an
// automation tool find the feeds when someone pastes ANY page of the site instead of the feed URL.
// Static and absolute, so the edge-cached HTML is the same for everyone. See docs/app/RSS_FEEDS.md.
useHead({ link: feedDiscoveryLinks() })

// Head configuration
//
// SIN `preconnect` acá. Los cuatro que había servían para poco o para nada, y estaban en todas las
// páginas del sitio (531.351 impresiones en español en 28 días):
//   * api.cambio-uruguay.com y www.googletagmanager.com ya los declara nuxt.config.ts:149 y :153,
//     así que el HTML servía cada uno DOS veces;
//   * fonts.googleapis.com y fonts.gstatic.com abrían dos handshakes TLS que nadie usa — medido el
//     2026-09-03, cero peticiones a esos hosts en el HTML de seis páginas, en la hoja de estilos
//     compilada y en el módulo de entrada. El sitio no carga fuentes de Google.
// El presupuesto práctico de preconnect son tres o cuatro hosts, así que gastar dos en un
// proveedor que no se consulta es al revés de lo que la etiqueta existe para hacer.
// La identidad del sitio, por el módulo y no a mano.
//
// Este layout escribía su propio grafo JSON-LD con un WebSite y una Organization, y @nuxtjs/seo
// emite los suyos igual. Resultado medido en producción el 2026-09-03: DOS nodos `WebSite` con el
// MISMO @id (https://cambio-uruguay.com/#website), que es inválido — el consumidor los fusiona o
// elige uno, y el que puede perderse es el que lleva el SearchAction. Y dos Organizations con @id
// distinto (#organization a mano, #identity del módulo), de las cuales la que el WebPage referencia
// es la del módulo: la pobre, sin logo, sin contacto y sin sameAs.
//
// Ahora hay una sola de cada una. `defineWebSite` y `defineOrganization` escriben sobre los nodos
// del módulo en vez de agregar otros, así que el grafo queda con #website, #webpage e #identity.
useSchemaOrg([
  defineWebSite({
    name: 'Cambio Uruguay',
    description: 'Comparador en tiempo real de la cotización del dólar y otras divisas en Uruguay.',
    inLanguage: ['es', 'en', 'pt'],
    potentialAction: [defineSearchAction({ target: '/buscar?q={search_term_string}' })],
  }),
  defineOrganization({
    // El @id EXPLÍCITO es el arreglo, y costó una vuelta descubrirlo. Sin él la librería nombra a
    // este nodo `#organization`, mientras el `WebPage` que emite el módulo apunta su `about` a
    // `#identity` — o sea que toda la parte rica (logo, contactPoint, address, founder, knowsAbout)
    // colgaba de un identificador que ningún otro nodo referenciaba, y la entidad que Google
    // resuelve para la página traía sólo name, url y sameAs. Verificado en producción el
    // 2026-09-03, antes y después de consolidar: el problema no era escribir el grafo a mano, era
    // el identificador.
    //
    // Con el mismo @id los dos nodos se fusionan: JSON-LD une por @id a lo largo del documento,
    // aunque estén en <script> distintos.
    '@id': 'https://cambio-uruguay.com/#identity',
    name: 'Cambio Uruguay',
    alternateName: 'Cambio Uruguay - Cotización del Dólar',
    url: 'https://cambio-uruguay.com',
    // Decía '2023', pero Internet Archive tiene la portada funcionando el 2022-12-27 (la primera
    // captura, utils/archiveHistory.ts; tests/unit/archiveHistory.test.ts ata las dos fechas).
    foundingDate: '2022-12',
    description:
      'Plataforma líder en Uruguay para comparar cotizaciones del dólar y divisas en más de 40 casas de cambio en tiempo real.',
    areaServed: {
      '@type': 'Country',
      name: 'Uruguay',
      sameAs: 'https://www.wikidata.org/wiki/Q77',
    },
    // El logo va como CADENA, no como ImageObject. Con el objeto la librería lo descartaba: el
    // nodo #identity —el que el WebPage referencia— salía con trece campos y sin logo, mientras el
    // logo quedaba en el nodo que arma `site.identity`. Verificado en producción el 2026-09-03.
    // Las medidas del archivo, por si vuelve a hacer falta declararlas: 498 × 72 leídas del IHDR
    // del PNG (el valor viejo, 227 × 33, no era ni el tamaño real ni una escala de él).
    logo: 'https://cambio-uruguay.com/img/logo.png',
    contactPoint: {
      '@type': 'ContactPoint',
      email: 'admin@cambio-uruguay.com',
      contactType: 'Customer Service',
      areaServed: 'UY',
      availableLanguage: ['Spanish', 'English', 'Portuguese'],
    },
    // Perfiles que ya existen y que alguien puede verificar. No es una lista de deseos: cada URL
    // de acá tiene que devolver 200 y hablar de este proyecto, porque `sameAs` es lo que un motor
    // usa para atar la entidad a sus perfiles. Trustpilot estaba reclamado desde 2023 y faltaba;
    // npm es el paquete del servidor MCP.
    sameAs: [
      'https://twitter.com/cambio_uruguay',
      'https://www.linkedin.com/company/cambio-uruguay/',
      'https://github.com/eduair94/cambio-uruguay',
      'https://medium.com/@cambio-uruguay',
      'https://www.trustpilot.com/review/cambio-uruguay.com',
      'https://www.npmjs.com/package/cambio-uruguay-mcp',
    ],
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Montevideo',
      addressLocality: 'Montevideo',
      addressRegion: 'Montevideo',
      postalCode: '11000',
      addressCountry: 'UY',
    },
    // El fundador se referencia por @id (el nodo Person completo, con sameAs, vive en /acerca y
    // JSON-LD los fusiona), pero la referencia lleva nombre y URL: Google no sigue el @id a otra
    // página, y un founder pelado sería un founder sin nombre en todas las demás.
    founder: { ...authorReference(), jobTitle: 'Founder & Developer' },
    knowsAbout: [
      'Cotización del dólar en Uruguay',
      'Tipo de cambio Uruguay',
      'Casas de cambio Uruguay',
      'Mercado cambiario uruguayo',
      'Peso uruguayo (UYU)',
      'Unidad Indexada (UI)',
      'Unidad Reajustable (UR)',
      'Base de Prestaciones y Contribuciones (BPC)',
      'Cambio de divisas para turistas en Uruguay',
      'Precio del oro en Uruguay',
    ],
  }),
])
</script>

<style scoped>
.v-toolbar__content {
  padding: 4px 16px;
}

.no_link {
  text-decoration: none;
}

.logo_link {
  align-items: center;
}

.logo_image {
  max-height: 36px;
  max-width: 188px;
}

/* On phones the logo must leave room for the hamburger + account/language
   cluster, otherwise the spacer collapses and the logo butts against the login
   button (and the language menu overflows the viewport).

   599.98px rather than 600px: Vuetify's `d-sm-*` helpers switch on at exactly
   600px, so a `max-width: 600px` query overlapped them by one pixel — the bar
   got the wide desktop cluster and the phone logo at the same time, and the
   language menu spilled past the right edge. */
@media (max-width: 599.98px) {
  .logo_image {
    max-height: 30px;
    max-width: 34vw;
  }
}

/* Below 360px even a 34vw logo leaves the action cluster a few px short. */
@media (max-width: 359.98px) {
  .logo_image {
    max-width: 30vw;
  }
}

/* With «Quitar anuncios» in the bar (components/AdFreeHeaderButton.vue) the bar has no slack left
   at 360px: flex squeezed the logo to 108px and it touched the button (measured 2026-11-28, logo
   right edge = action cluster left edge = 212px). 27vw leaves ~10px. Where :has() is missing they
   just touch; nothing overflows. */
@media (max-width: 419.98px) {
  .app-bar:has(.ad-free-header-btn) .logo_image {
    max-width: 27vw;
  }
}

/* Navigation Button Styles — compact so the full bar fits from the lg
   breakpoint (1280px) without colliding with the account/language cluster. */
.nav-btn {
  margin: 0 4px;
  min-width: 0;
  /* 12 and not 14: with 14 the row ran 25 px under the search button at 1280 px. */
  padding-inline: 12px;
  border-radius: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    transform 0.2s ease;
}

/* Tighten the leading icon's gap inside nav buttons to reclaim width. */
.primary-nav .nav-btn :deep(.v-btn__prepend) {
  margin-inline-end: 6px;
}

.nav-btn:hover {
  background-color: rgba(var(--v-theme-on-surface), 0.08) !important;
  transform: translateY(-1px);
}

/* Active route: tinted pill + accent underline so the current section reads
   clearly without shouting. */
.nav-btn--active {
  color: var(--cu-info-ink) !important;
  background-color: rgba(var(--v-theme-info), 0.12) !important;
}

/* "Más" mega-menu panel. `megaMenuColumns` (default.vue script) pre-balances
   sections into MEGA_MENU_COLUMNS real columns, so the panel stays a few
   short columns tall instead of a single ~57-row column capped at 78vh
   behind a scrollbar. A max-height + scroll is kept only as a safety net for
   short viewports. */
.mega-menu {
  width: min(880px, 92vw);
  max-height: 88vh;
  overflow-y: auto;
  padding: 18px 22px 12px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background-color: rgb(var(--v-theme-surface));
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.32);
}

.mega-menu__grid {
  display: flex;
  align-items: flex-start;
  gap: 24px;
}

.mega-menu__col {
  display: flex;
  flex: 1 1 0;
  min-width: 0;
  flex-direction: column;
  gap: 14px;
}

.mega-menu__section {
  min-width: 0;
}

.mega-menu__heading {
  margin: 0 0 6px;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  opacity: 0.55;
}

.mega-menu__link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  color: inherit;
  text-decoration: none;
  font-size: 0.86rem;
  line-height: 1.3;
  transition: background-color 0.15s ease;
}

.mega-menu__icon {
  flex: 0 0 auto;
  opacity: 0.7;
}

.mega-menu__label {
  flex: 1 1 auto;
  min-width: 0;
}

.mega-menu__link:hover,
.mega-menu__link:focus-visible {
  background-color: rgba(255, 255, 255, 0.08);
}

.mega-menu__link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-info));
  outline-offset: -2px;
}

.mega-menu__link--active {
  color: rgb(var(--v-theme-info));
  background-color: rgba(var(--v-theme-info), 0.12);
}

/* Live-data signal: a quiet pulse on the ~1 in 4 links backed by data that
   updates on its own (rates, scraped news, daily-refreshed rankings), so
   "fresh" isn't just internal sitemap metadata — it tells the visitor which
   destinations are worth a second look today. */
.mega-menu__live {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  margin-inline-start: 4px;
  border-radius: 50%;
  background-color: rgb(var(--v-theme-info));
  animation: mega-menu-live-pulse 2.2s ease-in-out infinite;
}

@keyframes mega-menu-live-pulse {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(0.85);
  }
  50% {
    opacity: 1;
    transform: scale(1.15);
  }
}

@media (prefers-reduced-motion: reduce) {
  .mega-menu__live {
    animation: none;
  }
}

.mega-menu__footer {
  margin-top: 4px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  justify-content: flex-end;
}

.mega-menu__all {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px;
  border-radius: 8px;
  color: rgb(var(--v-theme-info));
  text-decoration: none;
  font-size: 0.82rem;
  font-weight: 600;
}

.mega-menu__all:hover,
.mega-menu__all:focus-visible {
  text-decoration: var(--cu-link-hover, underline);
}

.v-theme--light .mega-menu {
  border-color: #e3e6ea;
  box-shadow: 0 16px 40px rgba(20, 25, 40, 0.14);
}

.v-theme--light .mega-menu__heading {
  border-bottom-color: #e3e6ea;
}

.v-theme--light .mega-menu__link:hover,
.v-theme--light .mega-menu__link:focus-visible {
  background-color: rgba(0, 0, 0, 0.05);
}

.v-theme--light .mega-menu__footer {
  border-top-color: #e3e6ea;
}

/* Search triggers. Both reserve their footprint in the SSR HTML so hydration
   never shifts the app bar. The desktop one reads as a search field, which is
   what people look for; the mobile one is an icon next to the hamburger.

   NEITHER MAY DECLARE `display` HERE. Which of the two shows is `d-none
   d-lg-flex` / `d-flex d-lg-none`, and in Vuetify 4 those utilities lost the
   `!important` v3 gave them and moved into `@layer vuetify-utilities` — so any
   unlayered rule beats them, and a component's `<style scoped>` is unlayered.
   A `display: flex` here therefore outranked `d-none` at every width and the
   desktop pill rendered next to the mobile magnifier on every page of the site,
   two search icons in one app bar. The mobile trigger never had the bug because
   it never declared its own display; this one did. Everything else about the
   box is safe to declare — it is inert while the utility keeps it hidden.
   `node scripts/display-utility-audit.mjs` sweeps the site for the same
   collision. */
.search-trigger {
  align-items: center;
  gap: 8px;
  min-width: 196px;
  height: 36px;
  padding: 0 8px 0 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  background-color: rgba(255, 255, 255, 0.05);
  color: inherit;
  text-decoration: none;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

/* Collapsed (icon-only) below xl: no reserved label width, square so it reads
   as an icon button rather than a stretched empty field. */
@media (max-width: 1919.98px) {
  .search-trigger {
    min-width: 0;
    width: 36px;
    padding: 0;
    justify-content: center;
  }
}

.search-trigger:hover,
.search-trigger:focus-visible {
  border-color: rgba(var(--v-theme-info), 0.6);
  background-color: rgba(255, 255, 255, 0.09);
}

.search-trigger__label {
  flex: 1 1 auto;
  font-size: 0.86rem;
  opacity: 0.75;
}

.search-trigger__kbd {
  padding: 2px 6px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  font-family: inherit;
  font-size: 0.75rem;
  opacity: 0.7;
}

/* Under 360px the bar has no slack left and the logo ends up flush against the
   login pill. The drawer carries its own search row, so this icon is the one
   thing here that can go without losing a destination. */
@media (max-width: 359.98px) {
  .search-trigger-icon {
    display: none !important;
  }
}

.search-trigger-icon {
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  color: inherit;
  text-decoration: none;
}

.search-trigger-icon:hover,
.search-trigger-icon:focus-visible {
  background-color: rgba(255, 255, 255, 0.08);
}

/* The app bar is dark in both themes, except the trigger borders, which are
   tuned against white text — re-tone them when the light theme is applied. */
.v-theme--light .search-trigger {
  border-color: rgba(0, 0, 0, 0.18);
  background-color: rgba(0, 0, 0, 0.03);
}

.v-theme--light .search-trigger:hover,
.v-theme--light .search-trigger:focus-visible {
  background-color: rgba(0, 0, 0, 0.06);
}

.v-theme--light .search-trigger__kbd {
  border-color: rgba(0, 0, 0, 0.2);
}

.v-theme--light .search-trigger-icon:hover,
.v-theme--light .search-trigger-icon:focus-visible {
  background-color: rgba(0, 0, 0, 0.06);
}

/* Keep the account/language cluster from hugging the screen edge on mobile */
.nav-actions {
  flex: 0 0 auto;
}

/* The row may shrink below its content, so its width is the room it has and useNavFits can tell
   when the entries need more. */
.primary-nav {
  min-width: 0;
}

.container_custom {
  width: 100%;
  /* Global content cap: keep pages readable + centred on ultra-wide screens
     instead of spanning the whole viewport. Full-bleed pages opt out below. */
  max-width: 1280px;
  padding: 12px;
  margin: 0 auto;
}

/* Full-bleed pages: the home landing, the maps, and the wide all-casas table
   want the whole viewport (VMain gets a `<routeName>_main` class). */
.index_main .container_custom {
  padding: 0;
  max-width: none;
}
.mapa_main .container_custom,
.sucursales_main .container_custom,
.sucursales-origin-location_main .container_custom,
.avanzado_main .container_custom {
  max-width: none;
}
/* Directorios (`definePageMeta({ wide: true })`): filtros + grilla de resultados. Con el tope de
   1280 un monitor de 2048 mostraba dos tarjetas por fila con 376 px vacíos de cada lado. El marco
   sigue centrado y con tope, pero de 2200, y ADENTRO van la página y el riel juntos: pasado ese
   ancho el aire queda igual a los dos lados, nunca la página a un lado y el anuncio contra el borde.
   Lo que pasa adentro del marco (qué bloque usa el ancho y cuál es lectura) está en el bloque sin
   scope de abajo, junto al riel.
   El margen crece con la pantalla, como en cualquier listado a todo el ancho (Airbnb: 24, 40, 80):
   del borde al contenido hay clamp(28px, 5vw, 80px) — 28 en el teléfono (el de todo el sitio), 55 a
   1100, 72 a 1440 y 80 desde 1600. Con 28 fijos, a 2048 px la grilla quedaba pegada a los bordes.
   `--frame-gutter` es la parte del marco; los otros 16 son del <VContainer> de la página. */
.container_custom--wide {
  --frame-gutter: clamp(12px, 5vw - 16px, 64px);
  max-width: 2200px;
  padding-inline: var(--frame-gutter);
}
/* Los bloques del final arrancan en el mismo borde que la página (el margen del marco + 16), no
   centrados en una columna ancha: un solo borde izquierdo para todo. */
.container_custom--wide .layout-tail {
  margin-inline: 0;
}
/* Ampliaciones, "Seguí leyendo" y newsletter son lectura: conservan el ancho que tienen en
   cualquier ruta con tope (1280 menos el padding de 12 + 12) aunque la ruta lo haya liberado, y
   el margen interior del <VContainer> de cada página, así caen en la misma columna que el
   contenido (12 + 16 = 28 px del borde). Sin esto, a 1958 px en /alquileres-uruguay las tarjetas
   quedaban a 12 px del borde y el bloque medía 1919 de ancho. */
.layout-tail {
  max-width: 1256px;
  margin-inline: auto;
  padding-inline: 16px;
}
</style>

<style>
/* El aire ARRIBA de la página lo pone el layout, no la página. Cada página arranca con su propio
   <VContainer> y su padding-top era 16, 24, 32, 40 o 48 según la clase que le tocó (py-6 py-md-10
   en 56 páginas, py-8 py-md-12 en 43), más los 16 de las migas cuando abren la página: medido en
   producción el 2026-09-22, el texto de las migas de /celulares-uruguay quedaba a 67 px de la
   barra y el H1 a 115, y la miga estaba más lejos de la barra que del título al que pertenece.
   Ahora el primer contenedor lleva 16 y las migas que lo abren 0: 12 del layout + 16 = 28, el
   mismo margen que el contenido tiene a los costados (DESIGN.md → "The Layout Owns The Top Rule").
   Es el mismo mecanismo con el que FamiliaNav.vue anula el padding del contenedor que la sigue;
   cuando la barra está, ella es la primera hija y esta regla no toca nada. En un bloque SIN scope
   porque el contenedor es de la página y no lleva el atributo del layout (con scope la regla
   compila muerta, sin error), y con !important porque py-6/py-md-10 de Vuetify lo llevan.
   `tests/unit/layoutTop.test.ts` lo vigila. */
.container_custom > .v-container:first-child,
.container_custom > :first-child:not(.v-container) > .v-container:first-child {
  padding-top: 16px !important;
}
.container_custom > .v-container:first-child > .v-breadcrumbs:first-child,
.container_custom
  > :first-child:not(.v-container)
  > .v-container:first-child
  > .v-breadcrumbs:first-child {
  padding-top: 0 !important;
}

/* Y el aire DEBAJO de la miga que abre la página también es del layout. VBreadcrumbs es un <ul> y
   conserva los 16 px de margin-bottom del navegador, más los 16 de padding de Vuetify o el pb-* que
   la página eligió, y lo que sigue a veces trae su propio margin-top (un <h1> directo, 22,8 px que
   colapsan con el margen del <ul>; un header con 16 o 20 propios). Medido en producción el
   2026-09-22 en las 47 páginas que abren con migas: del texto de la miga al bloque siguiente había
   20, 24, 31, 32 o 40 px según la página. Ahora 8 en todas, con o sin barra de la familia (por eso
   acá el contenedor no lleva :first-child): la miga es la que siempre está, así que ella pone el
   hueco y el vecino no suma (DESIGN.md → "The Neighbour Owns The Gap Rule"). Lo que no alcanza es un
   margen que colapsa A TRAVÉS del vecino (el eyebrow de equipar, primer hijo de su header): eso lo
   anula la página. */
.container_custom > .v-container > .v-breadcrumbs:first-child,
.container_custom > :not(.v-container) > .v-container:first-child > .v-breadcrumbs:first-child {
  padding-bottom: 8px !important;
  margin-bottom: 0 !important;
}
.container_custom > .v-container > .v-breadcrumbs:first-child + *,
.container_custom > :not(.v-container) > .v-container:first-child > .v-breadcrumbs:first-child + * {
  margin-top: 0 !important;
}

/* El riel de escritorio sale de la columna, no la ensancha (DESIGN.md → "The Rail Is Not The
   Column Rule"). A 1280 px `.container_custom` ya ocupa todo el ancho (tope 1280, margen 0) y no
   hay canaleta libre hasta ~1928: un riel que exista desde lg tiene que salir de los 1280, así que
   la grilla parte el tope en columna de lectura + 24 de hueco + 300, y `max-width`/`padding` de
   `.container_custom` y `.layout-tail` no se tocan (layoutTop y layoutTail siguen sumando lo
   mismo; `.layout-tail` rinde 932 dentro de la columna). Sólo con `--rail` (ver el template): sin
   riel, la ruta es idéntica a antes. SIN scope porque la mitad de los hijos no lleva el atributo del
   layout: la raíz de la página la renderiza NuxtPage y el `div.google-auto-placed` lo inserta
   Google (components/cars/SidebarLayout.vue tuvo el mismo bug con :deep). Con scope la regla compila
   muerta, sin error, y el anuncio automático caería en la columna del riel. */
@media (min-width: 1280px) {
  .container_custom--rail {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    column-gap: 24px;
  }
  /* Todo lo que no es el riel vive en la columna de lectura, incluida la unidad que Auto Ads
     inserte por su cuenta (`.google-auto-placed`, `.ap_container`). */
  .container_custom--rail > :not(.cu-ad-rail) {
    grid-column: 1;
  }
  .container_custom--rail > .cu-ad-rail {
    grid-column: 2;
    /* NO `1 / -1`: sin grid-template-rows la grilla explícita tiene una sola línea, -1 colapsa a
       una fila y el sticky sólo viajaría la altura de esa fila. */
    grid-row: 1 / span 99;
    align-self: start;
  }
  /* En el marco de un directorio (`--wide`) el riel queda del borde derecho a la misma distancia
     que el contenido del izquierdo (el margen del marco + los 16 del <VContainer> de la página):
     con el margen del marco solo quedaba 16 px más cerca del borde. `.container_custom` repetido
     para ganarle al padding con scope del layout sin depender del orden. */
  .container_custom.container_custom--wide.container_custom--rail {
    padding-inline-end: calc(var(--frame-gutter) + 16px);
  }
}

/* Adentro del marco de un directorio (`--wide`, ver arriba). El <VContainer> de la página llena su
   columna: Vuetify lo topa en 1000/1400 y varias páginas le ponían 1120 o 1280 propios, así que la
   regla lleva `.container_custom` dos veces de especificidad para ganarles sin depender del orden.
   Lo que usa el ancho es lo que la página marca `cu-listing` (filtros, grilla, barra de la lista);
   todo lo demás es lectura y se queda en 1224, el ancho interior del pie del layout, alineado a la
   izquierda con todo lo demás. Un párrafo suelto en esos bloques (la bajada del título, la entrada
   de una sección) conserva los 56rem que tenía en la columna de 900. SIN scope por lo mismo que el
   riel: el contenedor y sus hijos son de la página. */
.container_custom.container_custom--wide > .v-container {
  max-width: none;
}
.container_custom.container_custom--wide > .v-container > :not(.cu-listing) {
  max-width: 1224px;
}
.container_custom.container_custom--wide > .v-container > :not(.cu-listing) > p {
  max-width: 56rem;
}
/* A block the page marks `cu-prose` (critical.css) reads at the site's measure, 72ch, not at
   those 56rem (~100 characters): the rule above out-specifies the utility. */
.container_custom.container_custom--wide > .v-container > .cu-prose:not(.cu-listing) > p,
.container_custom.container_custom--wide > .v-container.cu-prose > :not(.cu-listing) > p {
  max-width: 72ch;
}

/* Reading column: the page uses the column the layout gives it (reported 2026-12-01 on
   /tarjetas-de-debito-uruguay/oca-blue, «quedó súper chico»).
   1. Vuetify caps `.v-container` by VIEWPORT (700/1000/1400/2000 px), not by the column it sits
      in: between 1145 and 1544 px a page was 1000 px inside the 1256 px frame, its edges off from
      the blocks the layout appends after it. The frame (`.container_custom`, 1280) already caps
      the page, so the page container fills it.
   2. ~50 pages wrap their content in ONE centred column sized for that full-width container
      (`<VRow justify="center"><VCol md="10" lg="8|9">`). Next to the desktop rail the reading
      column is ~900 px and those spans left 621–700 px with a strip of nothing beside the ad.
      There a lone centred column takes the whole reading column, which is already a reading
      width. Without the rail (1256 px) the same spans keep their 837–942 px.
   In `vuetify-overrides` (after Vuetify's components, before its utilities): a page that sets its
   own width on purpose still wins. SIN scope: the containers and columns are the page's.
   `npm run audit:column` measures every template; tests/unit/readingColumn.test.ts keeps this. */
@layer vuetify-overrides.cu-frame {
  .container_custom > .v-container,
  .container_custom > :not(.v-container) > .v-container {
    max-width: none;
  }
  @media (min-width: 1280px) {
    .container_custom--rail
      > .v-container
      > .v-row:is(.justify--center, .justify-center)
      > .v-col:only-child,
    .container_custom--rail
      > :not(.v-container)
      > .v-container
      > .v-row:is(.justify--center, .justify-center)
      > .v-col:only-child {
      flex: 0 0 100%;
      max-width: 100%;
    }
  }
}
</style>

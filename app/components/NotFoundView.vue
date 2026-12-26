<!--
  The 404, inside the site's own layout (error.vue). Before 2026-12-17 it was a bare page outside
  the app: no header or footer, underlined links, and in the dark theme a near-black title on the
  dark canvas, because its ink variables keyed on a selector that never matched (owner's capture).
  Now it is a page of the site with three ways forward, best first:
    1. the pages that answer the words of the dead URL (utils/notFoundQuery.ts, the same index and
       scorer as /buscar), so `/alquileres-en-pocitos-2` offers the rentals directory;
    2. a search box already holding those words, which searches without reloading;
    3. the directory the link belonged to, then the site's main doors.
  The one authored moment is the site's own (DESIGN.md → Motion, «La pizarra»): the 404 rolls into
  place like the board of an exchange house. When the error is drawn on the client (a dead link
  followed inside the app) the street lamp is printed in, bottom to top, as the plate would be.
-->
<template>
  <section class="nf" aria-labelledby="nf-title">
    <div class="nf__head">
      <div class="nf__lead-col">
        <p ref="code" class="nf__code" aria-hidden="true">404</p>
        <PageHead align="start" :title="t('title')" title-id="nf-title" class="nf__page-head">
          {{ t('body') }}
          <template #after>
            <p v-if="shownPath" class="nf__path">
              {{ t('missing') }} <code class="nf__path-code">{{ shownPath }}</code>
            </p>
            <form
              class="nf__search"
              role="search"
              method="get"
              :action="localePath('/buscar')"
              @submit.prevent="search"
            >
              <VTextField
                v-model="input"
                name="q"
                type="text"
                autocomplete="off"
                prepend-inner-icon="mdi-magnify"
                :label="t('searchLabel')"
                hide-details
                class="nf__search-input"
              />
              <VBtn type="submit" color="primary" variant="flat" height="48">
                {{ t('search') }}
              </VBtn>
            </form>
          </template>
        </PageHead>
      </div>
      <span ref="art" class="nf__art" aria-hidden="true" />
    </div>

    <div class="nf__ways" :class="{ 'nf__ways--single': !suggestions.length }">
      <section v-if="suggestions.length" class="nf__block" aria-labelledby="nf-guess">
        <h2 id="nf-guess" class="cu-block-title nf__block-title">{{ t('guess') }}</h2>
        <RowList stack>
          <RowItem
            v-for="doc in suggestions"
            :key="doc.id"
            :to="localePath(doc.to!)"
            :icon="doc.icon"
            data-cta="not-found-suggestion"
          >
            {{ doc.title }}
            <template v-if="doc.description" #subtitle>{{ doc.description }}</template>
          </RowItem>
        </RowList>
      </section>

      <section class="nf__block" aria-labelledby="nf-doors">
        <h2 id="nf-doors" class="cu-block-title nf__block-title">{{ t('doors') }}</h2>
        <RowList stack>
          <RowItem
            v-for="door in doors"
            :key="door.path"
            :to="localePath(door.path)"
            :icon="door.icon"
            data-cta="not-found-door"
          >
            {{ t(door.label) }}
          </RowItem>
        </RowList>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { buildSearchIndex } from '~/utils/searchIndex'
import { notFoundSuggestions, slugToQuery } from '~/utils/notFoundQuery'
import { rollPizarra } from '~/utils/pizarraRoll'
import { EASE_ARRIVE, MOTION_DURATION, motionReduced } from '~/utils/motionPresets'

const props = defineProps<{
  /** The path that was asked for, without the locale prefix. */
  path: string
}>()

const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Página no encontrada',
      body: 'No encontramos esta página. Puede que el enlace haya cambiado o ya no esté disponible.',
      missing: 'Dirección pedida:',
      searchLabel: 'Buscar en el sitio',
      search: 'Buscar',
      guess: '¿Buscabas alguna de estas?',
      doors: 'Páginas para seguir',
      rentals: 'Alquileres en Uruguay',
      sales: 'Viviendas en venta',
      cars: 'Autos usados',
      dollar: 'Dólar hoy',
      exchanges: 'Casas de cambio',
      guides: 'Guías',
      tools: 'Herramientas',
    },
    en: {
      title: 'Page not found',
      body: 'We could not find this page. The link may have changed or is no longer available.',
      missing: 'Requested address:',
      searchLabel: 'Search the site',
      search: 'Search',
      guess: 'Were you looking for one of these?',
      doors: 'Pages to explore',
      rentals: 'Rentals in Uruguay',
      sales: 'Homes for sale',
      cars: 'Used cars',
      dollar: 'Dollar today',
      exchanges: 'Exchange houses',
      guides: 'Guides',
      tools: 'Tools',
    },
    pt: {
      title: 'Página não encontrada',
      body: 'Não encontramos esta página. O link pode ter mudado ou não estar mais disponível.',
      missing: 'Endereço pedido:',
      searchLabel: 'Buscar no site',
      search: 'Buscar',
      guess: 'Você procurava alguma destas?',
      doors: 'Páginas para explorar',
      rentals: 'Aluguéis no Uruguai',
      sales: 'Imóveis à venda',
      cars: 'Carros usados',
      dollar: 'Dólar hoje',
      exchanges: 'Casas de câmbio',
      guides: 'Guias',
      tools: 'Ferramentas',
    },
  },
})
const { t: tGlobal } = useI18n()
const localePath = useLocalePath()

// A broken link inside a family sends the reader back to that family's directory first: a dead
// rental ficha or barrio URL ended on «Dólar hoy» (site audit, 2026-12-04).
const SECTIONS = [
  {
    re: /^\/alquiler/,
    path: '/alquileres-uruguay',
    label: 'rentals',
    icon: 'mdi-home-city-outline',
  },
  {
    re: /^\/venta-viviendas/,
    path: '/venta-viviendas-uruguay',
    label: 'sales',
    icon: 'mdi-home-outline',
  },
  { re: /^\/autos/, path: '/autos-usados-uruguay', label: 'cars', icon: 'mdi-car-outline' },
] as const
const MAIN_DOORS = [
  { path: '/dolar-hoy', label: 'dollar', icon: 'mdi-currency-usd' },
  { path: '/casas-de-cambio', label: 'exchanges', icon: 'mdi-storefront-outline' },
  { path: '/guias', label: 'guides', icon: 'mdi-book-open-page-variant-outline' },
  { path: '/herramientas', label: 'tools', icon: 'mdi-calculator-variant-outline' },
] as const
const section = SECTIONS.find(entry => entry.re.test(props.path))
const doors = section ? [section, ...MAIN_DOORS] : [...MAIN_DOORS]

/** The path as the reader typed it, shortened: a 300-character tracking URL is not information. */
const shownPath = computed(() => {
  let p = props.path
  try {
    p = decodeURI(p)
  } catch {
    /* keep it */
  }
  if (!p || p === '/') return ''
  return p.length > 64 ? `${p.slice(0, 61)}…` : p
})

const query = slugToQuery(props.path)
const input = ref(query)
// A guide withdrawn without a build is still in the compiled list: never offer the page that is missing.
const docs = buildSearchIndex({ locale: locale.value, t: tGlobal }).filter(
  doc => doc.to !== props.path
)
const suggestions = notFoundSuggestions(query, docs, 5)

function search() {
  const q = input.value.trim()
  void navigateTo({ path: localePath('/buscar'), query: q ? { q } : {} })
}

// La pizarra rolls on every arrival; the plate prints only when the page is drawn on the client,
// so a server-rendered engraving never blinks out to be printed again.
const code = ref<HTMLElement | null>(null)
const art = ref<HTMLElement | null>(null)
const drawnOnClient = import.meta.client && !useNuxtApp().isHydrating
onMounted(() => {
  requestAnimationFrame(() => rollPizarra(code.value))
  const el = art.value
  if (!drawnOnClient || !el || motionReduced()) return
  import('motion/mini')
    .then(({ animate }) =>
      animate(
        el,
        { clipPath: ['inset(100% 0 0 0)', 'inset(0% 0 0 0)'], opacity: [0, 1] },
        { duration: MOTION_DURATION.board, ease: EASE_ARRIVE }
      )
    )
    .catch(() => {
      /* the lamp simply shows */
    })
})
</script>

<style scoped>
.nf {
  padding-bottom: 40px;
}

.nf__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  gap: 24px;
}

/* La pizarra: tabular figures so each rolling column is as wide as the digit it lands on. */
.nf__code {
  margin: 0 0 var(--cu-space-2);
  color: var(--cu-primary-ink);
  font-size: clamp(4.5rem, 16vw, 7.5rem); /* glyph */
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.04em;
  line-height: 1;
}

.nf .nf__page-head {
  margin-bottom: 0;
  padding-top: 0;
}

.nf__path {
  margin: 0 0 var(--cu-space-4);
  color: var(--cu-ink-soft);
  font-size: 0.95rem;
  overflow-wrap: anywhere;
}
.nf__path-code {
  padding: 2px 8px;
  border-radius: var(--cu-radius-xs);
  background: rgba(var(--v-theme-on-surface), 0.06);
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.875rem;
}

.nf__search {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
  width: 100%;
  max-width: 560px;
}
.nf__search-input {
  flex: 1 1 auto;
  min-width: 0;
}

/* The street lamp of the Ciudad Vieja and the coin someone lost under it, printed as a mask over
   the engraving ink so one file serves both themes (DESIGN.md, «Two ways to print one»). */
.nf__art {
  display: none;
  aspect-ratio: 397 / 454;
  width: 100%;
  max-width: 320px;
  justify-self: center;
  background-color: var(--engraving-ink, rgb(var(--v-theme-link)));
  -webkit-mask: url('/img/grabados/farol.webp') center / contain no-repeat;
  mask: url('/img/grabados/farol.webp') center / contain no-repeat;
  opacity: 0.85;
}
.v-theme--dark .nf__art {
  opacity: 0.6;
}

.nf__ways {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-6);
  margin-top: var(--cu-space-6);
}
.nf__block-title {
  margin: 0 0 var(--cu-space-3);
}

@media (min-width: 600px) {
  .nf__head {
    grid-template-columns: minmax(0, 1fr) 200px;
  }
  .nf__art {
    display: block;
  }
}

@media (min-width: 960px) {
  .nf__head {
    grid-template-columns: minmax(0, 1fr) minmax(240px, 320px);
    gap: var(--cu-space-6);
  }
  .nf__ways:not(.nf__ways--single) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
}
</style>

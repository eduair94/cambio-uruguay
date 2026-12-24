<template>
  <section v-if="recoveredHtml" class="ssr-recovery">
    <aside class="recovery-notice" role="alert" data-startup-recovery>
      <p>{{ text.incomplete }} {{ text.readOnly }}</p>
      <button type="button" :disabled="reloading" data-startup-reload @click="reload">
        {{ text.reload }}
      </button>
    </aside>
    <!-- Only the detached, non-executable copy of this document's original SSR reaches v-html. -->
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div data-startup-content @submit.prevent v-html="recoveredHtml" />
  </section>
  <!-- A 404 is the app working: the route just does not exist. It renders as a page of the site,
       inside its layout (header, menu, footer, theme), and every way out is a client-side
       navigation. Only the failures below keep the bare page that renders without the app. -->
  <DefaultLayout v-else-if="notFound">
    <!-- app.vue has its own bar, but it is not on screen while this page is. -->
    <NuxtLoadingIndicator />
    <VContainer>
      <NotFoundView :path="localPath" />
    </VContainer>
  </DefaultLayout>
  <main v-else class="error-page">
    <!-- The same skip link as the layout (critical.css `.skip-link`): the brand link comes first. -->
    <a class="skip-link" href="#error-title">{{ text.skip }}</a>
    <a :href="`${prefix}/`" class="error-brand">Cambio Uruguay</a>
    <h1 id="error-title" class="cu-page-title" tabindex="-1">{{ text.genericTitle }}</h1>
    <p>{{ text.genericBody }}</p>
    <button type="button" :disabled="reloading" @click="reload">
      {{ text.reload }}
    </button>
    <nav :aria-label="text.linksLabel">
      <a :href="`${prefix}/dolar-hoy`">{{ text.dollar }}</a>
      <a :href="`${prefix}/casas-de-cambio`">{{ text.exchanges }}</a>
      <a :href="`${prefix}/guias`">{{ text.guides }}</a>
      <a :href="`${prefix}/herramientas`">{{ text.tools }}</a>
    </nav>
  </main>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'
import { PageRouteSymbol } from '#app/components/injections'
import {
  fallbackErrorHead,
  isChunkLoadError,
  recoveredSsrHead,
  ssrRecovery,
  staticSsrHtml,
} from '~/utils/chunkError'

const props = defineProps<{ error: NuxtError }>()
const statusCode = props.error.statusCode ?? props.error.status ?? 500
const notFound = statusCode === 404
// During SSR, Nitro renders errors through /__nuxt_error; ssrContext keeps the original URL.
const path = import.meta.client ? window.location.pathname : useNuxtApp().ssrContext?.url || '/'
const locale = /^\/(en|pt)(?:\/|$)/.exec(path)?.[1] as 'en' | 'pt' | undefined
const prefix = locale ? `/${locale}` : ''

// The error path must work even when the failed module belongs to the layout or i18n.
const messages = {
  es: {
    incomplete: 'Esta página no terminó de cargar.',
    readOnly: 'Podés leerla y seguir sus enlaces; para usar los controles, recargá.',
    reload: 'Recargar',
    skip: 'Saltar al contenido principal',
    notFoundTitle: 'Página no encontrada',
    genericTitle: 'No pudimos mostrar esta página',
    genericBody: 'Algo falló al mostrar esta página. Probá recargar.',
    linksLabel: 'Páginas para seguir',
    dollar: 'Dólar hoy',
    exchanges: 'Casas de cambio',
    guides: 'Guías',
    tools: 'Herramientas',
  },
  en: {
    incomplete: 'This page did not finish loading.',
    readOnly: 'You can read it and follow its links. Reload to use the controls.',
    reload: 'Reload',
    skip: 'Skip to main content',
    notFoundTitle: 'Page not found',
    genericTitle: 'We could not display this page',
    genericBody: 'Something went wrong while displaying this page. Try reloading.',
    linksLabel: 'Pages to explore',
    dollar: 'Dollar today',
    exchanges: 'Exchange houses',
    guides: 'Guides',
    tools: 'Tools',
  },
  pt: {
    incomplete: 'Esta página não terminou de carregar.',
    readOnly: 'Você pode ler o conteúdo e seguir os links. Recarregue para usar os controles.',
    reload: 'Recarregar',
    skip: 'Pular para o conteúdo principal',
    notFoundTitle: 'Página não encontrada',
    genericTitle: 'Não foi possível exibir esta página',
    genericBody: 'Ocorreu um erro ao exibir esta página. Tente recarregar.',
    linksLabel: 'Páginas para explorar',
    dollar: 'Dólar hoje',
    exchanges: 'Casas de câmbio',
    guides: 'Guias',
    tools: 'Ferramentas',
  },
}
const text = messages[locale ?? 'es']
/** The asked-for path without its locale prefix: what NotFoundView reads the words from. */
const localPath = locale ? path.slice(locale.length + 1) || '/' : path
const snapshot = import.meta.client ? ssrRecovery.forUrl(window.location.href) : null
const recoveredHtml =
  snapshot && isChunkLoadError(props.error) ? staticSsrHtml(snapshot.html, document) : ''

useHead(
  snapshot
    ? recoveredSsrHead(snapshot)
    : fallbackErrorHead(
        notFound ? `${text.notFoundTitle} | Cambio Uruguay` : 'Cambio Uruguay',
        statusCode,
        import.meta.server || ssrRecovery.wasServerError()
      )
)

// Following a link from here, Nuxt keeps this page on screen until the next one is ready. <NuxtLayout>
// hands the layout the router's live route, so the menu, the related pages and the width changed to
// the next page's around the 404 for a second or two (2026-12-24). The layout is rendered directly,
// with the route this page was opened with. And without ads: Nuxt clears the error as soon as the URL
// changes, so useAds() no longer saw one and drew the ad column beside the 404.
const DefaultLayout = defineAsyncComponent(() => import('~/layouts/default.vue'))
const openedAt = useRouter().currentRoute.value
provide(PageRouteSymbol, { ...openedAt, meta: { ...openedAt.meta, ads: false } })

const reloading = ref(false)
function reload() {
  reloading.value = true
  ssrRecovery.requestReload(() => window.location.reload())
}
</script>

<style scoped>
.recovery-notice,
.error-page {
  /* The site's own type and ink (DESIGN.md), written out: this page renders even when the theme,
     the layout or Vuetify failed to load, so it cannot lean on their variables. */
  --error-ink: #1a1a1a;
  --error-link: #1565c0;
  --error-action: #1976d2;
  --error-rule: #c9d3df;
  color: var(--error-ink);
  font-family: 'Open Sans', system-ui, sans-serif;
  line-height: 1.6;
}
/* The whole selector inside :global(): Vue keeps only what is inside it. With just the `html`
   part inside, the rule compiled to `html[data-theme='dark']` alone and the page kept its light
   ink on the dark canvas (owner's capture, 2026-12-17). */
:global(html[data-theme='dark'] .recovery-notice),
:global(html[data-theme='dark'] .error-page) {
  --error-ink: #e8eef7;
  --error-link: #90caf9;
  --error-action: #1976d2;
  --error-rule: #2b3a52;
}
.recovery-notice {
  background: #fff;
}
:global(html[data-theme='dark'] .recovery-notice) {
  background: #0a0e1a;
}
.recovery-notice {
  position: sticky;
  top: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 2px solid var(--error-rule);
}
.recovery-notice p {
  margin: 0;
}
button {
  padding: 8px 16px;
  border: 1px solid var(--error-action);
  border-radius: 8px;
  background: var(--error-action);
  color: #fff;
  font: inherit;
  cursor: pointer;
}
button:disabled {
  opacity: 0.65;
  cursor: wait;
}
a:focus-visible,
button:focus-visible,
input:focus-visible {
  outline: 3px solid #ff8f00;
  outline-offset: 3px;
}
.error-page {
  box-sizing: border-box;
  width: min(100%, 760px);
  min-height: 100vh;
  margin: 0 auto;
  padding: 48px 28px;
}
.error-page h1 {
  margin: 24px 0 16px;
}
.error-page p {
  margin: 0 0 24px;
}
.error-page a {
  color: var(--error-link);
  font-weight: 600;
  text-decoration: none;
}
.error-brand {
  font-size: 1.125rem;
  font-weight: 700;
}
.error-page nav {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
}
</style>

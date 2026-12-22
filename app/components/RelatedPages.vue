<template>
  <nav
    v-if="rows.length"
    class="related-pages cu-tail-block"
    :aria-label="t('related.aria')"
    data-link-area="related_pages"
    @click="onSpaClick"
  >
    <h2 class="cu-block-title mb-1">{{ t('related.title') }}</h2>
    <p class="cu-tail-lead mb-4">{{ t('related.lead') }}</p>
    <LinkRows :items="rows" @pick="trackRelatedClick($event.to)" />
  </nav>
</template>

<script setup lang="ts">
// "Seguí leyendo": the crawlable, per-route list of what to read next.
//
// Rendered by the default layout under every content route rather than pasted
// into pages one at a time, because the pages that need it most are the ~1.255
// programmatic ones nobody would ever get around to editing by hand. The route
// policy and the ranking both live in `~/utils/relatedPages` (pure, unit
// tested); this file is only the surface.
//
// Deliberately NOT wrapped in <ClientOnly>: half the point is that the links are
// in the server-rendered HTML, where a crawler can follow them into the long
// tail. Housing uses the explicit search operation/mode too: route.query is
// available to both SSR and the client, with no saved browser state involved.
import { rutasDeLaFamilia } from '~/utils/familiaNav'
import type { LinkRow } from '~/utils/linkRows'
import { createSpaLinkHandler } from '~/utils/spaLinks'
import { temaVecinosRutas } from '~/utils/temaVecinos'
import { relatedEnabledForPath, relatedFor } from '~/utils/relatedPages'
import { relatedInlineItems } from '~/utils/relatedInline'

const route = useRoute()
const localePath = useLocalePath()
const { t } = useI18n()
const track = useTrack()
// Plain anchors and one delegated click handler instead of NuxtLink: see utils/spaLinks.ts.
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))

const sourcePath = computed(() => route.path)
// What `RelatedInline` puts next to the answer on this page (tools, indicators): the same pure
// call with the same arguments, so the server and the client exclude exactly what it rendered.
// It used to be a `useState` written from a `watchEffect`, which a page with a top-level await
// filled only AFTER the server had rendered this block: every card then hydrated with one page's
// label and another page's link.
const inlineShown = computed(() => relatedInlineItems(route.path, route.query).map(item => item.to))
const relatedExclusions = computed(() => {
  const above = [...rutasDeLaFamilia(route.path), ...inlineShown.value]
  return [...above, ...temaVecinosRutas(route.path, above)]
})
const items = computed(() =>
  relatedEnabledForPath(route.path)
    ? relatedFor(route.path, 6, {
        operation: route.query.operation,
        mode: route.query.mode,
        // The directory/analysis and topic blocks render right above this one: don't repeat
        // their links.
        exclude: relatedExclusions.value,
      })
    : []
)
const rows = computed(() =>
  items.value.map((item): LinkRow => ({
    to: item.to,
    href: localePath(item.query ? { path: item.to, query: item.query } : item.to),
    label: t(item.labelKey),
    icon: item.icon,
    meta: t(item.sectionKey),
  }))
)

function trackRelatedClick(destination: string) {
  const middleware = route.meta.middleware
  if (middleware === 'auth' || (Array.isArray(middleware) && middleware.includes('auth'))) return
  track('related_click', {
    content_path: sourcePath.value,
    destination_path: localePath(destination),
    placement: 'related_pages',
  })
}
</script>

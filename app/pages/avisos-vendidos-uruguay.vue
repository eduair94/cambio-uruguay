<!--
  El índice de las páginas de lo que ya no se ofrece (utils/closedPages.ts): cada directorio tiene la
  suya, con sus propios filtros, y acá se ve cuántos avisos tiene cada una y en cuánto se vende.
  docs/app/AVISOS_VENDIDOS.md
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Vendidos y retirados', disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead title="Avisos vendidos y retirados en Uruguay" align="start">
      Lo que dejó de ofrecerse en los últimos 60 días en los directorios del sitio: cuánto pedía y
      cuántos días estuvo publicado. Elegí un rubro para verlo con sus filtros.
    </PageHead>

    <LoadError v-if="data?.status !== 'ok'" class="my-6" @retry="refresh()" />
    <VRow class="mt-2">
      <VCol v-for="card in cards" :key="card.page.key" cols="12" sm="6" lg="4">
        <VCard
          :to="localePath(card.page.path)"
          variant="flat"
          class="cu-panel closed-hub__card pa-4 h-100"
          data-testid="closed-hub-card"
        >
          <h2 class="cu-block-title closed-hub__name">
            <VIcon :icon="card.page.icon" size="22" color="primary-ink" aria-hidden="true" />
            <span>{{ card.page.crumb }}</span>
          </h2>
          <template v-if="card.item">
            <p class="closed-hub__count">
              <strong>{{ closedNumber(card.item.total) }}</strong>
              <span>{{ card.item.total === 1 ? 'aviso' : 'avisos' }}</span>
            </p>
            <p v-if="card.sold" class="cu-ink-soft">{{ card.sold }}</p>
            <p v-if="card.pace" class="cu-ink-soft">{{ card.pace }}</p>
          </template>
          <p v-else class="cu-ink-soft">{{ card.page.lead }}</p>
        </VCard>
      </VCol>
    </VRow>

    <PageSection id="como-leer" class="cu-gap-above" title="Cómo leer estas páginas">
      <ClosedReading />
    </PageSection>
  </VContainer>
</template>

<script setup lang="ts">
import { CLOSED_PATH, closedNumber } from '~/utils/closedListings'
import {
  CLOSED_PAGES,
  closedLegacyTarget,
  type ClosedHubItem,
  type ClosedHubResponse,
} from '~/utils/closedPages'
import { closedPaceLine } from '~/utils/closedScope'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const localePath = useLocalePath()
const route = useRoute()
const legacy = closedLegacyTarget(route.query)
if (legacy)
  await navigateTo(
    { path: localePath(legacy.path), query: legacy.query },
    { redirectCode: 301, replace: true }
  )

const { data, refresh } = await useAsyncData('avisos-cerrados', () =>
  $fetch<ClosedHubResponse>('/api/avisos-cerrados')
)

const soldLine = (item: ClosedHubItem, rented: boolean) => {
  const total = closedNumber(item.sold)
  if (!item.sold) return ''
  if (rented) return item.sold === 1 ? 'Uno se alquiló' : `${total} se alquilaron`
  return item.sold === 1 ? 'Uno se vendió' : `${total} se vendieron`
}
const cards = computed(() =>
  CLOSED_PAGES.map(page => {
    const item = data.value?.items.find(row => row.key === page.key)
    return {
      page,
      item,
      sold: item ? soldLine(item, page.rubro === 'alquileres') : '',
      pace: item?.pace ? closedPaceLine(item.pace, page.rubro) : '',
    }
  })
)

usePageSeo(() => ({
  path: CLOSED_PATH,
  title: 'Avisos vendidos y retirados en Uruguay',
  description:
    'Qué se vendió, se alquiló o se retiró en Uruguay en los últimos 60 días, cuánto pedía y en cuántos días: autos, alquileres, viviendas, computadoras y motos.',
  crumb: 'Vendidos y retirados',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website',
  card: { subtitle: 'Cuánto pedía y en cuánto se vendió', tag: 'DIRECTORIO' },
  robots:
    data.value?.status !== 'ok' || Object.keys(route.query).length
      ? 'noindex, follow'
      : ROBOTS_INDEXABLE,
}))
</script>

<style scoped>
.closed-hub__card p {
  margin: 0;
}
.closed-hub__name {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
  margin: 0 0 var(--cu-space-2);
}
.closed-hub__count {
  display: flex;
  align-items: baseline;
  gap: var(--cu-space-1);
}
.closed-hub__count strong {
  font-size: 1.5rem;
  font-variant-numeric: tabular-nums;
}
</style>

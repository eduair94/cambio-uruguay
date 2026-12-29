<!--
  El índice de lo más visto (utils/mostViewed.ts): cada directorio tiene su ranking y acá se ven los
  tres primeros de cada uno. docs/app/MAS_VISTOS.md
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Lo más visto', disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead title="Lo más visto en Uruguay: autos, alquileres, casas y más" align="start">
      Qué mira la gente en los directorios del sitio en los últimos 30 días. Cada rubro tiene su
      ranking entero, con las marcas, los barrios y los precios que más se miran y las visitas de
      cada día.
      <template #share><ShareButtons corner text="Lo más visto en Uruguay" /></template>
    </PageHead>

    <LoadError v-if="!data || data.status === 'unavailable'" class="my-6" @retry="refresh()" />
    <div class="mv-hub" data-testid="most-viewed-hub">
      <SurfaceCard
        v-for="card in cards"
        :key="card.page.key"
        class="mv-hub__card"
        stretch
        padding="compact"
      >
        <h2 class="cu-block-title mv-hub__name">
          <VIcon :icon="card.page.icon" size="22" color="primary-ink" aria-hidden="true" />
          <NuxtLink :to="localePath(card.page.path)" class="cu-link">{{
            card.page.crumb
          }}</NuxtLink>
        </h2>
        <p v-if="card.item?.visits" class="mv-hub__count">
          <b>{{ visitsLabel(card.item.visits) }}</b> en 30 días
        </p>
        <p v-else class="cu-ink-soft">{{ card.page.lead }}</p>
        <MostViewedList
          v-if="card.item?.top.length"
          class="mv-hub__top"
          :page="card.page"
          :items="card.item.top.map(row => ({ row, visits: row.visits }))"
        />
        <template #footer>
          <VBtn
            :to="localePath(card.page.path)"
            variant="outlined"
            size="small"
            append-icon="mdi-arrow-right"
          >
            Ver el ranking
          </VBtn>
        </template>
      </SurfaceCard>
    </div>

    <PageSection id="como-se-cuenta" class="cu-gap-above" title="Cómo se cuenta">
      <MostViewedMethod :own-since="data?.ownSince ?? null" sold />
    </PageSection>
  </VContainer>
</template>

<script setup lang="ts">
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import {
  MOST_VIEWED_PAGES,
  MOST_VIEWED_PATH,
  visitsLabel,
  type MostViewedHubResponse,
} from '~/utils/mostViewed'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const localePath = useLocalePath()
const { data, refresh } = await useAsyncData('mas-vistos', () =>
  $fetch<MostViewedHubResponse>('/api/directorios/mas-vistos').catch(() => null)
)
/** De más a menos visitas; los que todavía no tienen quedan al final, en el orden del registro. */
const cards = computed(() =>
  MOST_VIEWED_PAGES.map(page => ({
    page,
    item: data.value?.items.find(item => item.key === page.key),
  })).sort((a, b) => (b.item?.visits ?? 0) - (a.item?.visits ?? 0))
)

usePageSeo(() => ({
  path: MOST_VIEWED_PATH,
  title: 'Lo más visto en Uruguay: autos, alquileres, casas y más',
  description:
    'Los autos, alquileres, viviendas, motos, computadoras y celulares que más se miran en Uruguay esta semana y este mes, con el ranking de cada rubro.',
  crumb: 'Lo más visto',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website',
  card: { subtitle: 'Qué mira la gente en cada rubro', tag: 'DIRECTORIO' },
  robots: data.value?.status === 'ok' ? ROBOTS_INDEXABLE : 'noindex, follow',
}))
</script>

<style scoped>
.mv-hub {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: var(--cu-card-gap);
}
.mv-hub__name {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
}
.mv-hub__name,
.mv-hub__count {
  margin-bottom: var(--cu-space-2);
}
/* Son dieciocho rubros: en el teléfono, el primero de cada uno, con su foto arriba. La caja es la del
   aviso: una adentro de otra le quitaba ancho a la foto. */
@media (max-width: 599.98px) {
  .mv-hub {
    gap: 40px;
  }
  .mv-hub .mv-hub__card {
    overflow: visible;
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
  }
  /* La barra compara con el primero: sola, siempre está llena. */
  .mv-hub :deep(.mv-row__track),
  .mv-hub :deep(.mv-hub__top > :not(:first-child)) {
    display: none;
  }
}
</style>

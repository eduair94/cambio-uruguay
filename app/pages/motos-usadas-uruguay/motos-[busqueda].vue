<template>
  <VContainer class="py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Motos usadas', to: localePath(MOTOS_PATH) },
        { title: landing.name },
      ]"
      class="px-0 pb-2"
    />
    <header class="mb-6">
      <h1 class="cu-page-title mb-2">{{ landing.name }}</h1>
      <DirectoryLead>
        {{ landing.lead }}
        <template v-if="readAt">
          Última lectura el {{ readAt }}. Son precios pedidos en avisos, no precios de venta
          cerrados.
        </template>
      </DirectoryLead>
    </header>

    <MotosDirectory
      :query="query"
      :payload="payload"
      :loaded="Boolean(data)"
      :searching="searching"
      @update="update"
    >
      <template #status>
        <VAlert
          v-if="payload.status !== 'ok'"
          type="warning"
          variant="tonal"
          density="comfortable"
          icon="mdi-database-off-outline"
          class="mb-6"
        >
          No pudimos leer el catálogo en este momento. Probá de nuevo en unos minutos.
        </VAlert>
      </template>
    </MotosDirectory>

    <section v-if="models.length" class="cu-gap-above" aria-labelledby="modelos">
      <h2 id="modelos" class="cu-section-title mb-4">Cuánto sale cada modelo</h2>
      <LinkRows :items="models" />
    </section>
    <SearchLandingsLinks :landings="MOTO_LANDINGS" :current="landing.path" />
  </VContainer>
</template>

<script setup lang="ts">
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import {
  MOTOS_PATH,
  MOTO_NO_MODEL,
  motoAvisoPath,
  motoFichaSlug,
  motoKeyValid,
  motoLongDate,
  motoName,
} from '~/utils/motos'
import { MOTO_LANDINGS } from '~/utils/searchLandings/motos'

// El directorio de motos usadas con un filtro puesto: /motos-usadas-uruguay/motos-honda.
// Sólo en español: se armó para lo que se busca acá (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const localePath = useLocalePath()
const landing = useSearchLanding(MOTO_LANDINGS)
const { query, data, payload, searching, update } = await useMotosDirectory({ landing })

const readAt = computed(() => motoLongDate(payload.value.coverage?.lastReadAt || null))

/** Los modelos con más avisos de esta búsqueda, con su página de precios. */
const models = computed(() =>
  payload.value.facets.models
    .filter(model => model.count > 1 && model.label !== MOTO_NO_MODEL && motoKeyValid(model.value))
    .slice(0, 12)
    .map(model => {
      const slug = motoFichaSlug({
        marketSlug: model.value,
        fuel: model.electric ? 'electrica' : null,
      })
      return {
        to: `${MOTOS_PATH}/${slug}`,
        href: `${MOTOS_PATH}/${slug}`,
        label: model.label,
        meta: `${model.count.toLocaleString('es-UY')} avisos`,
      }
    })
)

useSearchLandingSeo({
  landing,
  directory: { label: 'Motos usadas', path: MOTOS_PATH },
  tag: 'MOTOS USADAS',
  total: () => payload.value.total,
  failed: () => payload.value.status !== 'ok',
  items: () =>
    payload.value.items.map(item => ({ name: motoName(item), path: motoAvisoPath(item.key) })),
})
</script>

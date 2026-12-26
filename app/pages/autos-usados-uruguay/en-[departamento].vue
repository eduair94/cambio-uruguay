<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Autos usados', to: localePath(CARS_PATH) },
        { title: landing.name },
      ]"
      class="px-0 mb-2"
    />
    <CarsDirectory
      :query="query"
      :data="data"
      :failed="failed"
      :searching="searching"
      @update="update"
    >
      <template #header>
        <h1 class="cu-page-title mb-2">{{ landing.name }}</h1>
        <DirectoryLead>
          {{ landing.lead }}
          <template v-if="data">
            Última lectura el {{ formatCarDate(data.coverage.lastReadAt) }}. Son precios pedidos en
            avisos, no precios de venta cerrados.
          </template>
        </DirectoryLead>
      </template>

      <section v-if="brands.length" class="cu-gap-above" aria-labelledby="marcas">
        <h2 id="marcas" class="cu-section-title mb-4">
          Qué marcas se ofrecen en {{ landing.filters.department }}
        </h2>
        <LinkRows :items="brands" />
      </section>

      <SearchLandingsLinks
        :landings="CAR_LANDINGS"
        :current="landing.path"
        heading="Autos usados en otros departamentos"
      />
    </CarsDirectory>
  </VContainer>
</template>

<script setup lang="ts">
import { CARS_PATH, carPath, formatCarDate } from '~/utils/cars'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { CAR_LANDINGS } from '~/utils/searchLandings/cars'

// El directorio de autos usados de un departamento: /autos-usados-uruguay/en-salto.
// Sólo en español: se armó para lo que se busca acá (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const localePath = useLocalePath()
const landing = useSearchLanding(CAR_LANDINGS)
const { query, data, failed, searching, update } = await useCarsDirectory('usados', { landing })

const brands = computed(() =>
  (data.value?.facets.brands ?? []).slice(0, 10).map(brand => ({
    to: landing.path,
    href: `${landing.path}?brand=${brand.slug}`,
    label: brand.name,
    meta: `${brand.count.toLocaleString('es-UY')} avisos`,
  }))
)

useSearchLandingSeo({
  landing,
  directory: { label: 'Autos usados', path: CARS_PATH },
  tag: 'AUTOS USADOS',
  total: () => data.value?.total ?? 0,
  failed: () => failed.value,
  items: () => (data.value?.items ?? []).map(car => ({ name: car.title, path: carPath(car.key) })),
})
</script>

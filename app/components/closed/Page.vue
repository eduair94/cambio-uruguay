<!--
  La página de lo que ya no se ofrece de un directorio (utils/closedPages.ts): el encabezado con cuánto
  se tarda en vender, el MISMO directorio en el slot (sus filtros, sus tarjetas, su vista rápida) y qué
  quiere decir cada estado. La página crea el modo con `useClosedMode` y pone su directorio adentro.

    <ClosedPage :page="page" :response="data"><EquiparDirectorio … /></ClosedPage>
-->
<template>
  <VContainer class="closed-page">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: page.crumb, to: localePath(page.live) },
        { title: crumb, disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead :title="page.title" align="start">
      <template #share><ShareButtons corner /></template>
      {{ page.lead }}
      <template #after>
        <p v-if="pace" class="closed-page__pace mb-3" data-testid="closed-pace">
          <strong>{{ paceLine }}</strong>
          <span class="cu-ink-soft">{{ paceNote }}</span>
        </p>
        <div class="cu-actions">
          <VBtn
            :to="localePath(page.live)"
            variant="outlined"
            size="small"
            :prepend-icon="page.icon"
            >{{ page.liveLabel }}</VBtn
          >
          <VBtn
            :to="localePath(CLOSED_PATH)"
            variant="text"
            size="small"
            prepend-icon="mdi-archive-clock-outline"
            >Otros rubros</VBtn
          >
        </div>
      </template>
    </PageHead>

    <VAlert
      v-if="state === 'preparing'"
      type="info"
      variant="tonal"
      class="my-6"
      data-testid="closed-preparing"
    >
      Estamos juntando los avisos que dejaron de ofrecerse. En unas horas vas a verlos acá.
    </VAlert>
    <VAlert v-else-if="state === 'unavailable'" type="warning" variant="tonal" class="my-6">
      No pudimos leer la lista en este momento. Probá de nuevo en unos minutos.
    </VAlert>
    <slot v-else />

    <PageSection id="como-leer" class="cu-gap-above" title="Cómo leer esta página">
      <ClosedReading :rubro="page.rubro" />
    </PageSection>
  </VContainer>
</template>

<script setup lang="ts">
import { CLOSED_PATH, closedNumber } from '~/utils/closedListings'
import {
  closedAnswered,
  closedPageState,
  type ClosedPage,
  type ClosedResponse,
} from '~/utils/closedPages'
import { closedPaceLine } from '~/utils/closedScope'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const props = defineProps<{
  page: ClosedPage
  /** Lo que contestó la API del directorio; null si no contestó. */
  response: ClosedResponse | null | undefined
  /** El directorio tiene algo que mostrar sin respuesta: «Guardadas» sin ninguna guardada. */
  keep?: boolean
}>()
const localePath = useLocalePath()
const closed = useClosed()
const route = useRoute()
const rented = computed(() => props.page.rubro === 'alquileres')
const crumb = computed(() => (rented.value ? 'Alquilados y retirados' : 'Vendidos y retirados'))
const filtered = computed(() => Object.keys(route.query).length > 0)

/** Contestó alguna vez: desde ahí el directorio queda, con sus filtros y su propio aviso de error. */
const answered = ref(false)
watch(
  () => props.response,
  response => {
    if (closedAnswered(response)) answered.value = true
  },
  { immediate: true }
)
const state = computed(() =>
  closedPageState(props.response, {
    keep: answered.value || props.keep,
    filtered: filtered.value,
  })
)

usePageSeo(() => ({
  path: props.page.path,
  title: props.page.title,
  description: props.page.description,
  crumb: crumb.value,
  parents: [
    { label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path },
    { label: props.page.crumb, path: props.page.live },
  ],
  type: 'website',
  card: { subtitle: 'Cuánto pedía y cuánto estuvo publicado', tag: 'DIRECTORIO' },
  // Una búsqueda con filtros es una copia fina de esta página; vacía, no hay qué indexar.
  robots: filtered.value || !props.response?.total ? 'noindex, follow' : ROBOTS_INDEXABLE,
}))

const pace = computed(() => closed?.facets.value?.pace ?? null)
const paceLine = computed(() => (pace.value ? closedPaceLine(pace.value, props.page.rubro) : ''))
/** Sobre qué se midió: sigue a los filtros puestos. */
const paceNote = computed(() =>
  pace.value
    ? `Medido en ${closedNumber(pace.value.of)} avisos con fecha de publicación, con los filtros que elijas abajo.`
    : ''
)
</script>

<style scoped>
.closed-page__pace {
  display: grid;
  gap: var(--cu-space-1);
}
</style>

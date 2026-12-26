<!--
  La página de lo que ya no se ofrece de un directorio (utils/closedPages.ts): el encabezado con cuánto
  se tarda en vender, el MISMO directorio en el slot (sus filtros, sus tarjetas, su vista rápida) y qué
  quiere decir cada estado. La página crea el modo con `useClosedMode` y pone su directorio adentro.

    <ClosedPage :page="page" :state="data ? 'ok' : 'unavailable'"><EquiparDirectorio … /></ClosedPage>
-->
<template>
  <VContainer class="closed-page">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: page.crumb, to: localePath(page.live) },
        { title: rented ? 'Alquilados y retirados' : 'Vendidos y retirados', disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead :title="page.title" align="start">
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

    <VAlert v-if="empty" type="info" variant="tonal" class="my-6" data-testid="closed-preparing">
      Estamos juntando los avisos que dejaron de ofrecerse. En unas horas vas a verlos acá.
    </VAlert>
    <slot v-else />

    <PageSection id="como-leer" class="cu-gap-above" title="Cómo leer esta página">
      <ul class="cu-list cu-measure closed-page__notes">
        <li>
          <strong>{{ rented ? 'Alquilado' : 'Vendido' }}, reservado o pausado.</strong> Lo marcó
          quien publicó el aviso. La fecha es el día que lo vimos así.
        </li>
        <li>
          <strong>Ya no está publicado.</strong> Su portal lo dio de baja y nadie dijo por qué: pudo
          {{ rented ? 'alquilarse' : 'venderse' }}, vencer o que lo hayan borrado.
        </li>
        <li>
          <strong>El tiempo publicado</strong> va desde la fecha que da el portal hasta el día que
          lo vimos cerrado. Si el portal no da la fecha, contamos desde que lo vimos por primera vez
          y decimos «o más».
        </li>
        <li>
          <strong>El precio es el último que pedía.</strong> Por cuánto se cerró no lo publica
          nadie.
        </li>
      </ul>
    </PageSection>
  </VContainer>
</template>

<script setup lang="ts">
import { CLOSED_PATH, closedNumber } from '~/utils/closedListings'
import type { ClosedPage } from '~/utils/closedPages'

const props = defineProps<{
  page: ClosedPage
  /** Todavía no hay ninguna copia: el directorio vacío no diría nada. */
  empty?: boolean
}>()
const localePath = useLocalePath()
const closed = useClosed()
const rented = computed(() => props.page.rubro === 'alquileres')

const pace = computed(() => closed?.facets.value?.pace ?? null)
const paceLine = computed(() => {
  if (!pace.value) return ''
  const days = pace.value.median
  const verb = rented.value ? 'se alquiló' : 'se vendió'
  return days <= 1
    ? `La mitad ${verb} en un día o menos.`
    : `La mitad ${verb} en ${closedNumber(days)} días o menos.`
})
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
.closed-page__notes {
  display: grid;
  gap: var(--cu-space-2);
}
</style>

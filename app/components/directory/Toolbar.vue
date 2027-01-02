<template>
  <div
    class="car-toolbar"
    :class="{ 'car-toolbar--phone': phoneOnly }"
    data-results-bar
    data-testid="car-toolbar"
  >
    <VBtn
      class="car-toolbar__filters"
      color="primary"
      variant="tonal"
      prepend-icon="mdi-tune-variant"
      aria-haspopup="dialog"
      aria-controls="car-mobile-filters-dialog"
      :aria-expanded="open"
      data-testid="car-filters-trigger"
      @click="emit('open')"
    >
      {{ filtersLabel }}<span v-if="active" class="car-toolbar__count">({{ active }})</span>
    </VBtn>
    <!-- La IA a la vista en la barra pegajosa; la tarjeta va después del primer aviso. -->
    <AssistantCta
      v-if="assistant"
      :topic="assistant"
      :filters="assistantFilters"
      compact
      class="car-toolbar__assistant"
    />
    <VMenu v-model="sorting" v-bind="popupProps">
      <template #activator="{ props: menuProps }">
        <VBtn
          v-bind="menuProps"
          class="car-toolbar__sort"
          variant="text"
          append-icon="mdi-chevron-down"
          data-testid="car-sort-trigger"
        >
          <VIcon start icon="mdi-swap-vertical" aria-hidden="true" />
          <span class="car-toolbar__sort-label">{{ sortLabel }}</span>
        </VBtn>
      </template>
      <DialogHeader
        v-if="phone"
        compact
        :title="$t('chairMarket.sortLabel')"
        :close-label="$t('close')"
        @click.stop
        @close="sorting = false"
      />
      <VList density="comfortable" :selected="[sort]" data-testid="car-sort-menu">
        <VListItem
          v-for="item in items"
          :key="item.value"
          :value="item.value"
          :active="item.value === sort"
          @click="emit('update:sort', item.value)"
        >
          <VListItemTitle>{{ item.title }}</VListItemTitle>
        </VListItem>
      </VList>
    </VMenu>
  </div>
</template>

<script setup lang="ts">
// La barra de Filtros y Orden de todos los directorios en el celular: nació en autos y la usan
// motos, computadoras, equipar, casas de cambio y armadores. Las clases y los `data-testid` siguen
// diciendo `car-` porque los miran las pruebas y el CSS de esas páginas. Abre el cajón de
// `directory/FilterPanel.vue`.
import type { AssistantTopic } from '~/utils/assistantPrompt'

const props = withDefaults(
  defineProps<{
    /** El valor de orden vigente, tal cual viaja en la URL. */
    sort: string
    items: ReadonlyArray<{ title: string; value: string; short?: string }>
    activeCount: number
    open: boolean
    /** El rótulo del botón, para las páginas traducidas a mano. */
    filtersLabel?: string
    /** Para la página que dibuja la barra siempre (también en el servidor) y en el escritorio tiene
     *  su fila de filtros. Un `d-md-none` de afuera no alcanza: Vuetify lo pone en una capa y el
     *  `display: flex` de acá le gana. */
    phoneOnly?: boolean
    /** El tema del asistente con IA; sin él, la barra no lleva el botón «IA». */
    assistant?: AssistantTopic
    /** Los filtros puestos, para escribir la pregunta. Nunca una dirección. */
    assistantFilters?: readonly string[]
  }>(),
  {
    filtersLabel: 'Filtros',
    phoneOnly: false,
    assistant: undefined,
    assistantFilters: () => [],
  }
)
const emit = defineEmits<{ open: []; 'update:sort': [value: string] }>()

const { t } = useI18n()
// En el teléfono, el popup de los demás selectores del sitio (composables/usePhonePopup.ts).
const sorting = ref(false)
const { phone, popupProps } = usePhonePopup(sorting, { label: () => t('chairMarket.sortLabel') })

const closed = useClosed()
const active = computed(() => props.activeCount + (closed?.chips.value.length ?? 0))

// El menú dice qué orden rige. Un VSelect acá mostraba "Vistos más recientem…" cortado:
// el texto largo es el valor, no la etiqueta, y en 390 px no entra. El botón usa la forma
// corta cuando la hay; el menú, siempre la larga, que es la que explica qué ordena.
const sortLabel = computed(() => {
  const item = props.items.find(entry => entry.value === props.sort)
  return item?.short ?? item?.title ?? 'Ordenar'
})
</script>

<style scoped>
.car-toolbar {
  position: sticky;
  /* Debajo del encabezado del sitio, como la barra de /alquileres-uruguay. */
  top: var(--cu-header-offset);
  transition: top var(--cu-header-motion);
  z-index: 8;
  display: flex;
  /* Con el texto al 200 % los tres botones no entran en un renglón: el orden baja al segundo. */
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  background: rgb(var(--v-theme-background));
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  /* La barra se hace cargo del aire que va DEBAJO suyo. Asi lo que la siga —los chips de
     filtros activos o directamente el encabezado del listado— arranca siempre a la misma
     distancia, en vez de que cada pagina se lo ponga con una clase distinta (habia `mt-2`
     en una y `mt-3` en las otras dos) y los chips quedaran pegados al borde. */
  margin-bottom: 12px;
}
@media (min-width: 960px) {
  .car-toolbar--phone {
    display: none;
  }
}
.car-toolbar :deep(.v-btn) {
  min-height: 44px;
  height: 44px;
  /* Vuetify pone los botones en versales. Acá el rotulo es una FRASE variable
     ("Vistos mas recientemente"), y en versales ocupa mas y se corta antes. */
  text-transform: none;
}
.car-toolbar__filters {
  padding-inline: 16px;
  letter-spacing: 0;
  font-size: 0.875rem;
  font-weight: 700;
}
.car-toolbar__count {
  /* El espacio del template lo come el compilador y quedaba "Filtros(1)". */
  margin-left: 4px;
}
.car-toolbar__assistant {
  flex: none;
  padding-inline: 12px;
  letter-spacing: 0;
}
/* A 320 px con filtros puestos, los tres rótulos no entran: «IA» y el orden quedan sin su ícono. */
@media (max-width: 379px) {
  .car-toolbar__assistant {
    min-width: 44px;
    padding-inline: 0;
  }
  .car-toolbar__sort :deep(.v-btn__content > .v-icon),
  .car-toolbar__assistant :deep(.v-btn__prepend) {
    display: none;
  }
}
.car-toolbar__sort {
  /* Empuja el orden contra el borde derecho; los filtros quedan bajo el pulgar. Con lo que queda
     del renglón recorta su texto, desde 5rem: en 320 px con un filtro puesto se salía 16 px. */
  flex: 1 1 5rem;
  max-width: max-content;
  margin-left: auto;
  min-width: 0;
  padding-inline: 8px;
  letter-spacing: 0;
  font-size: 0.875rem;
}
.car-toolbar__sort :deep(.v-btn__content) {
  min-width: 0;
}
.car-toolbar__sort-label {
  display: block;
  min-width: 0;
  max-width: 42vw;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

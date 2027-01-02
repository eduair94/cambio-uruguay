<!--
  La lista navegable de un directorio de negocios (residenciales, /negocios-uruguay): búsqueda, filtros,
  orden, lista o mapa (si el directorio dibuja uno), y la página pedida a la API. No guarda nada: avisa qué cambió y cada directorio lo
  escribe en la URL. La tarjeta, el mapa y el texto de «ninguno» llegan por slots.
-->
<template>
  <section :id="RESULTS_ID" class="dir-browser" :aria-labelledby="`${RESULTS_ID}-title`">
    <VTextField
      v-model="q"
      label="Buscar"
      :placeholder="searchPlaceholder"
      prepend-inner-icon="mdi-magnify"
      variant="outlined"
      density="comfortable"
      clearable
      persistent-placeholder
      hide-details
      maxlength="60"
      class="dir-browser__search"
      :data-testid="`${testid}-q`"
      @click:clear="search('')"
    />

    <DirectoryFilterPanel
      v-model:open="filtersOpen"
      mobile
      :total="payload.matched"
      :noun="noun"
      :noun-plural="nounPlural"
      @apply="applyDraft"
      @clear="draft = emptyDraft()"
    >
      <DirectoryFilterFields
        :fields="fields"
        :filters="draft"
        :facets="payload.facets"
        :testid="testid"
        @update="patch => Object.assign(draft, patch)"
      />
    </DirectoryFilterPanel>
    <DirectoryToolbar
      phone-only
      :sort="query.orden"
      :items="[...sorts]"
      :active-count="chips.length"
      :open="filtersOpen"
      @open="openFilters"
      @update:sort="orden => emit('update', { orden })"
    />
    <div class="dir-browser__filters" :data-testid="`${testid}-filters`">
      <DirectoryFilterFields
        :fields="fields"
        :filters="chosen"
        :facets="payload.facets"
        :testid="testid"
        @update="patch => emit('update', patch)"
      />
      <VSelect
        :model-value="query.orden"
        :items="[...sorts]"
        label="Orden"
        variant="outlined"
        density="comfortable"
        hide-details
        @update:model-value="orden => emit('update', { orden })"
      />
    </div>

    <DirectoryFilterChips
      :chips="chips"
      @remove="chip => emit('remove', chip.keys)"
      @clear="emit('clear')"
    />

    <div class="dir-browser__head">
      <h2
        :id="`${RESULTS_ID}-title`"
        class="cu-block-title"
        aria-live="polite"
        :data-testid="`${testid}-count`"
      >
        {{ payload.matched.toLocaleString('es-UY') }}
        {{ payload.matched === 1 ? noun : nounPlural }}
      </h2>
      <VBtnToggle
        v-if="$slots.map"
        :model-value="query.vista"
        mandatory
        divided
        density="comfortable"
        variant="outlined"
        :aria-label="`Cómo ver ${feminine ? 'las' : 'los'} ${nounPlural}`"
        :data-testid="`${testid}-vista`"
        @update:model-value="setView"
      >
        <VBtn value="lista" prepend-icon="mdi-view-list-outline">Lista</VBtn>
        <VBtn value="mapa" prepend-icon="mdi-map-outline">Mapa</VBtn>
      </VBtnToggle>
    </div>

    <VAlert v-if="payload.unavailable" type="warning" variant="tonal">
      No pudimos cargar la lista en este momento. Probá de nuevo en unos minutos.
    </VAlert>
    <!-- Antes que «ninguno»: el mapa dibujado se queda, y el filtro se saca desde su barra. -->
    <slot
      v-else-if="query.vista === 'mapa'"
      name="map"
      :filters-open="filtersOpen"
      :open-filters="openFilters"
      :remove="removeChip"
      :show-list="() => setView('lista')"
    />
    <EmptyResults
      v-else-if="!payload.items.length"
      :title="`${feminine ? 'Ninguna' : 'Ningún'} ${noun} con estos filtros`"
      :suggestions="suggestions"
      :clearable="chips.length > 1"
      :noun="noun"
      :noun-plural="nounPlural"
      @remove="removeChip"
      @clear="emit('clear')"
    >
      <slot name="empty" />
    </EmptyResults>
    <!-- Un directorio con vista rápida dibuja su lista entera; el resto pone sólo la tarjeta. -->
    <slot v-else name="list" :change-page="changePage" :anchor="RESULTS_ID">
      <DirectoryResultsLoading :busy="pending" :label="`Buscando ${nounPlural}…`">
        <ul
          class="dir-browser__grid cu-listing-grid cu-list-reset"
          :class="{ 'dir-browser__grid--narrow': narrow }"
        >
          <li v-for="item in payload.items" :key="item.id">
            <slot name="item" :item="item" />
          </li>
        </ul>
      </DirectoryResultsLoading>
      <VPagination
        v-if="pages > 1"
        :model-value="payload.page"
        :length="pages"
        :total-visible="3"
        class="mt-6"
        @update:model-value="changePage"
      />
    </slot>
  </section>
</template>

<script setup lang="ts" generic="Item extends { id: string }">
import { useDisplay } from 'vuetify'
import { VPagination } from 'vuetify/components'
import type { EmptyResultsSuggestion } from '~/components/EmptyResults.vue'
import type { DirectoryFilterField, ListChip, ListOption } from '~/utils/listSearch'

/** El ancla de la lista: los atajos de cada página llevan acá. */
const RESULTS_ID = 'lista'

const props = defineProps<{
  /** Prefijo de los `data-testid`: el nombre del directorio. */
  testid: string
  noun: string
  nounPlural: string
  feminine?: boolean
  /** Tarjetas angostas (videos verticales): dos por fila en el teléfono. */
  narrow?: boolean
  searchPlaceholder: string
  fields: readonly DirectoryFilterField[]
  sorts: readonly { value: string; title: string; short: string }[]
  /** La búsqueda de la URL: los filtros de `fields`, más estas cuatro. */
  query: Readonly<{ q: string; orden: string; vista: 'lista' | 'mapa'; pagina: number }>
  chips: readonly ListChip<string>[]
  payload: {
    items: readonly Item[]
    matched: number
    page: number
    unavailable: boolean
    facets: Readonly<Record<string, readonly ListOption[]>>
  }
  /** Cuántas páginas tiene la lista. */
  pages: number
  pending: boolean
  /** Qué filtro sacar cuando no queda ninguno (`useRelaxCounts`). */
  suggestions: EmptyResultsSuggestion[]
}>()
const emit = defineEmits<{
  update: [patch: Record<string, string | number>]
  remove: [keys: readonly string[]]
  clear: []
}>()

const chosen = computed<Record<string, string>>(() => {
  const query = props.query as unknown as Record<string, string>
  return Object.fromEntries(props.fields.map(({ key }) => [key, query[key] ?? '']))
})
const setView = (vista: string) => emit('update', { vista })
function removeChip(key: string) {
  const chip = props.chips.find(item => item.key === key)
  if (chip) emit('remove', chip.keys)
}
function changePage(pagina: number) {
  emit('update', { pagina })
  scrollToPageTop(RESULTS_ID)
}

// La búsqueda llega a la URL 400 ms después de la última tecla.
const q = ref(props.query.q)
watch(
  () => props.query.q,
  value => {
    if (value !== (q.value ?? '').trim()) q.value = value
  }
)
let timer: ReturnType<typeof setTimeout> | undefined
watch(q, value => {
  clearTimeout(timer)
  timer = setTimeout(() => search(value ?? ''), 400)
})
function search(value: string) {
  clearTimeout(timer)
  const next = value.replace(/\s+/g, ' ').trim().slice(0, 60)
  if (next !== props.query.q) emit('update', { q: next })
}
onBeforeUnmount(() => clearTimeout(timer))

// El cajón del celular junta los cambios y navega una sola vez.
const emptyDraft = () => Object.fromEntries(props.fields.map(({ key }) => [key, '']))
const draft = ref<Record<string, string>>(emptyDraft())
const filtersOpen = ref(false)
function openFilters() {
  draft.value = { ...chosen.value }
  filtersOpen.value = true
}
function applyDraft() {
  filtersOpen.value = false
  emit('update', { ...draft.value })
}
const { mdAndUp } = useDisplay()
watch(mdAndUp, wide => {
  if (wide) filtersOpen.value = false
})
</script>

<style scoped>
.dir-browser {
  scroll-margin-top: var(--cu-anchor-offset);
}
.dir-browser__search {
  margin-bottom: var(--cu-space-3);
}
/* La fila del escritorio; en el teléfono y la tablet están la barra y el cajón. */
.dir-browser__filters {
  display: none;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--filter-min, 160px)), 1fr));
  /* Un campo con ayuda abajo no estira a los de al lado. */
  align-items: start;
  gap: var(--cu-space-3);
  margin-bottom: var(--cu-space-3);
}
@media (min-width: 960px) {
  .dir-browser__filters {
    display: grid;
  }
}
.dir-browser__head {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2) var(--cu-space-4);
  align-items: center;
  justify-content: space-between;
  margin: var(--cu-space-4) 0 var(--cu-space-3);
}
.dir-browser__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
/* Videos verticales: dos por fila en el teléfono, como en el resto del sitio. */
.dir-browser__grid--narrow {
  grid-template-columns: repeat(auto-fill, minmax(min(calc(50% - 0.5rem), 200px), 1fr));
}
.dir-browser__grid > li {
  min-width: 0;
}
@media (min-width: 600px) {
  .dir-browser__grid {
    gap: var(--cu-space-4);
  }
  .dir-browser__grid:not(.dir-browser__grid--narrow) {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  }
}
</style>

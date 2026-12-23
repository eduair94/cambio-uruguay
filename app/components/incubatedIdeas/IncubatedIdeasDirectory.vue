<!-- Every evaluated idea: the four paths, the filters and the cards. It filters in the browser. -->
<template>
  <div>
    <IncubatedIdeasPaths v-model="filters.path" :ideas="ideas" />

    <div class="idea-filters">
      <VTextField
        v-model="filters.search"
        label="Buscar"
        placeholder="Restaurantes, mascotas, obra…"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="comfortable"
        clearable
        persistent-placeholder
        hide-details
        @click:clear="filters.search = ''"
      />
      <DirectoryManySelect v-model="sectors" label="Rubro" :items="sectorOptions" />
      <DirectoryManySelect v-model="sources" label="De dónde sale" :items="sourceOptions" />
      <VSelect
        v-model="sort"
        label="Orden"
        :items="[...IDEA_SORTS]"
        variant="outlined"
        density="comfortable"
        hide-details
      />
    </div>

    <p :id="RESULTS_ID" class="idea-count" aria-live="polite">
      <strong>{{ results.length }}</strong> {{ results.length === 1 ? 'idea' : 'ideas' }}
    </p>

    <template v-if="results.length">
      <ul class="idea-grid cu-list-reset">
        <li v-for="idea in results.slice(0, shown)" :key="idea.key">
          <IncubatedIdeasCard :idea="idea" @open="emit('open', idea)" />
        </li>
      </ul>
      <div v-if="results.length > shown" class="cu-actions justify-center mt-6">
        <VBtn color="primary" variant="tonal" @click="shown += PAGE_SIZE">
          Ver más ideas ({{ results.length - shown }})
        </VBtn>
      </div>
    </template>
    <EmptyResults v-else title="Ninguna idea con estos filtros" clearable @clear="clear" />
  </div>
</template>

<script setup lang="ts">
import {
  IDEA_SECTORS,
  IDEA_SORTS,
  IDEA_SOURCES,
  NO_IDEA_FILTERS,
  filterIdeas,
  ideaOptions,
  type IdeaRow,
  type IdeaSort,
} from '~/utils/ideaEvaluation'
import { multiFilterList } from '~/utils/multiFilter'

const PAGE_SIZE = 12
const RESULTS_ID = 'resultados'

const props = defineProps<{ ideas: readonly IdeaRow[] }>()
const emit = defineEmits<{ open: [idea: IdeaRow] }>()

const filters = reactive({ ...NO_IDEA_FILTERS })
const sort = ref<IdeaSort>('puntaje')
const shown = ref(PAGE_SIZE)

/** The control works with a list; the filter, with the comma-joined text of the whole site. */
const asList = (field: 'sector' | 'source') =>
  computed({
    get: () => multiFilterList(filters[field]),
    set: values => (filters[field] = values.join(',')),
  })
const sectors = asList('sector')
const sources = asList('source')

const sectorOptions = computed(() => ideaOptions(IDEA_SECTORS, props.ideas, 'sector'))
const sourceOptions = computed(() => ideaOptions(IDEA_SOURCES, props.ideas, 'source'))
const results = computed(() => filterIdeas(props.ideas, filters, sort.value))

const searchKey = computed(() => JSON.stringify([filters, sort.value]))
watch(searchKey, () => (shown.value = PAGE_SIZE))
useScrollToResults(() => searchKey.value, RESULTS_ID)

const clear = () => Object.assign(filters, NO_IDEA_FILTERS)
</script>

<style scoped>
.idea-filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: var(--cu-space-3);
  margin-top: var(--cu-space-5);
}
.idea-count {
  margin: var(--cu-space-4) 0 var(--cu-space-3);
  scroll-margin-top: var(--cu-anchor-offset);
}
.idea-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: var(--cu-space-4);
}
</style>

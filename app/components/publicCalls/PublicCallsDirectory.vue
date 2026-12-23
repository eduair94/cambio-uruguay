<!-- The open calls with their filters. A hundred rows at most: it filters in the browser. -->
<template>
  <div>
    <JobSearchList
      :items="results"
      :search-key="searchKey"
      one="llamado abierto"
      many="llamados abiertos"
      empty-title="Ningún llamado con estos filtros"
      @clear="clear"
    >
      <template #quick>
        <JobSearchQuickChip
          :active="withoutTitle"
          icon="mdi-school-outline"
          @click="toggleWithoutTitle"
        >
          Sin título ni curso ({{ withoutTitleCount }})
        </JobSearchQuickChip>
      </template>
      <template #filters>
        <JobSearchTextField
          v-model="filters.search"
          placeholder="Chofer, administrativo, limpieza…"
        />
        <DirectoryManySelect v-model="studies" label="Estudios que pide" :items="options.studies" />
        <DirectoryManySelect
          v-model="departments"
          label="Departamento"
          :items="options.department"
        />
        <DirectoryManySelect v-model="traits" label="Que además…" :items="options.trait" />
        <VSelect
          v-model="sort"
          label="Orden"
          :items="[...CALL_SORTS]"
          variant="outlined"
          density="comfortable"
          hide-details
        />
      </template>
      <template #item="{ item }">
        <PublicCallsCard :call="item" :today="today" @open="show(item)" />
      </template>
      <template #empty>
        Los llamados cambian todas las semanas: probá con menos filtros o volvé en unos días.
      </template>
    </JobSearchList>
    <PublicCallsDialog v-model:open="dialogOpen" :call="opened" :today="today" />
  </div>
</template>

<script setup lang="ts">
import { multiFilterList } from '~/utils/multiFilter'
import {
  CALL_SORTS,
  NO_CALL_FILTERS,
  WITHOUT_TITLE,
  callFilterOptions,
  filterCalls,
  type CallRow,
  type CallSort,
} from '~/utils/publicCalls'

const props = defineProps<{ calls: readonly CallRow[]; today: string }>()

const filters = reactive({ ...NO_CALL_FILTERS })
const sort = ref<CallSort>('accesibles')
const studies = useMultiFilterField(filters, 'studies')
const departments = useMultiFilterField(filters, 'department')
const traits = useMultiFilterField(filters, 'trait')

const options = computed(() => callFilterOptions(props.calls))
const results = computed(() => filterCalls(props.calls, filters, sort.value))
const searchKey = computed(() => JSON.stringify([filters, sort.value]))
const clear = () => Object.assign(filters, NO_CALL_FILTERS)

/** The chip offers only the levels that exist today, so the field below never shows an empty one. */
const withoutTitleStudies = computed(() =>
  options.value.studies
    .map(option => option.value)
    .filter(value => multiFilterList(WITHOUT_TITLE).includes(value))
)
const withoutTitle = computed(
  () =>
    withoutTitleStudies.value.length > 0 &&
    studies.value.length === withoutTitleStudies.value.length &&
    withoutTitleStudies.value.every(value => studies.value.includes(value))
)
const withoutTitleCount = computed(
  () => filterCalls(props.calls, { ...NO_CALL_FILTERS, studies: WITHOUT_TITLE }).length
)
const toggleWithoutTitle = () => {
  studies.value = withoutTitle.value ? [] : withoutTitleStudies.value
}

const opened = ref<CallRow | null>(null)
const dialogOpen = ref(false)
function show(call: CallRow) {
  opened.value = call
  dialogOpen.value = true
}
</script>

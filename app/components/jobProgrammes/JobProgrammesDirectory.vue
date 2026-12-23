<!-- The programmes with their filters. The state of each comes from its official dates and today. -->
<template>
  <JobSearchList
    :items="results"
    :search-key="searchKey"
    one="programa"
    many="programas"
    empty-title="Ninguno con estos filtros"
    @clear="clear"
  >
    <template #filters>
      <DirectoryManySelect v-model="kinds" label="Qué buscás" :items="options.kind" />
      <DirectoryManySelect v-model="ages" label="Tu edad" :items="options.age" />
      <DirectoryManySelect v-model="states" label="Inscripción" :items="options.state" />
    </template>
    <template #item="{ item }"><JobProgrammesCard :programme="item" /></template>
    <template #empty>Sacá alguno: varios no tienen límite de edad.</template>
  </JobSearchList>
</template>

<script setup lang="ts">
import {
  NO_PROGRAMME_FILTERS,
  datedProgrammes,
  filterProgrammes,
  programmeFilterOptions,
} from '~/utils/jobProgrammes'
import { montevideoToday } from '~/utils/newsletterIssue'

// The server's day travels with the page; a copy served from a cache is put right in the browser.
const today = useState('job-programmes-today', () => montevideoToday())
onMounted(() => (today.value = montevideoToday()))

const filters = reactive({ ...NO_PROGRAMME_FILTERS })
const kinds = useMultiFilterField(filters, 'kind')
const ages = useMultiFilterField(filters, 'age')
const states = useMultiFilterField(filters, 'state')

const programmes = computed(() => datedProgrammes(today.value))
const options = computed(() => programmeFilterOptions(programmes.value))
const results = computed(() => filterProgrammes(programmes.value, filters))
const searchKey = computed(() => JSON.stringify(filters))
const clear = () => Object.assign(filters, NO_PROGRAMME_FILTERS)
</script>

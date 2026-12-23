<!-- The employers with their filters. The zone the reader lives in comes in the address (`?zona=`). -->
<template>
  <JobSearchList
    :items="results"
    :search-key="searchKey"
    one="lugar para postularte"
    many="lugares para postularte"
    empty-title="Nadie con estos filtros"
    @clear="clear"
  >
    <template #quick>
      <JobSearchQuickChip
        v-for="trait in options.trait"
        :key="trait.value"
        :active="traits.includes(trait.value)"
        :icon="TRAIT_ICONS[trait.value as EmployerTrait]"
        @click="toggleTrait(trait.value)"
      >
        {{ trait.title }}
      </JobSearchQuickChip>
    </template>
    <template #filters>
      <JobSearchTextField v-model="filters.search" placeholder="Caja, depósito, reparto…" />
      <DirectoryManySelect v-model="sectors" label="Rubro" :items="options.sector" />
      <DirectoryManySelect v-model="zones" label="Zona" :items="options.zone" />
    </template>
    <template #item="{ item }"><JobEmployersCard :employer="item" /></template>
    <template #empty>Probá con una zona más grande o con otro rubro.</template>
  </JobSearchList>
</template>

<script setup lang="ts">
import {
  JOB_SECTORS,
  JOB_ZONES,
  NO_EMPLOYER_FILTERS,
  employerFilterOptions,
  filterEmployers,
  type EmployerTrait,
} from '~/utils/jobEmployers'
import { JOB_EMPLOYERS } from '~/utils/jobEmployersData'
import { multiFilterOf } from '~/utils/multiFilter'

const TRAIT_ICONS: Record<EmployerTrait, string> = {
  'sin-experiencia': 'mdi-account-star-outline',
  'sin-aviso': 'mdi-inbox-arrow-down-outline',
  'part-time': 'mdi-clock-time-four-outline',
  zafra: 'mdi-white-balance-sunny',
}

const route = useRoute()
const ids = (terms: readonly { id: string }[]) => terms.map(term => term.id)
const filters = reactive({
  ...NO_EMPLOYER_FILTERS,
  sector: multiFilterOf(route.query.rubro, ids(JOB_SECTORS)),
  zone: multiFilterOf(route.query.zona, ids(JOB_ZONES)),
})
const sectors = useMultiFilterField(filters, 'sector')
const zones = useMultiFilterField(filters, 'zone')
const traits = useMultiFilterField(filters, 'trait')

const options = employerFilterOptions(JOB_EMPLOYERS)
const results = computed(() => filterEmployers(JOB_EMPLOYERS, filters))
const searchKey = computed(() => JSON.stringify(filters))
const clear = () => Object.assign(filters, NO_EMPLOYER_FILTERS)
const toggleTrait = (trait: string) => {
  traits.value = traits.value.includes(trait)
    ? traits.value.filter(item => item !== trait)
    : [...traits.value, trait]
}
</script>

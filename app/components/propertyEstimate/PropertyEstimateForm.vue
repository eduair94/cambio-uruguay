<!--
  «¿Cuánto vale mi propiedad?»: the question, and below it the answer (PropertyEstimateResult.vue).

  The question lives in the address, so an answer can be kept, sent and opened already worked out by
  the server. The form is a draft: nothing is asked until «Estimar».
-->
<template>
  <div class="property-estimator cu-gap-below">
    <SurfaceCard accent>
      <LoadError v-if="zonesError" @retry="reloadZones()" />
      <form v-else data-testid="property-estimator" @submit.prevent="ask">
        <VBtnToggle
          :model-value="draft.operation"
          mandatory
          color="primary"
          class="cu-btn-grid mb-4"
          aria-label="Qué querés hacer con la propiedad"
          @update:model-value="choose"
        >
          <VBtn
            v-for="option in PROPERTY_ESTIMATE_OPERATIONS"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </VBtn>
        </VBtnToggle>

        <div
          class="property-estimator__fields"
          :class="{ 'property-estimator__fields--season': draft.operation === 'season' }"
        >
          <VAutocomplete
            v-model="draft.place"
            :items="places"
            :custom-filter="rentalTextMatches"
            label="Barrio o ciudad"
            placeholder="Ej. Pocitos"
            persistent-placeholder
            variant="outlined"
            density="comfortable"
            :error-messages="missingPlace ? 'Elegí dónde queda.' : undefined"
            :hide-details="!missingPlace"
            auto-select-first
            no-data-text="No tenemos avisos ahí. Probá con la ciudad o el barrio de al lado."
            data-testid="estimate-place"
          />
          <VSelect
            v-model="draft.type"
            :items="TYPES"
            label="Tipo"
            variant="outlined"
            density="comfortable"
            hide-details
          />
          <VSelect
            v-model="draft.bedrooms"
            :items="BEDROOMS"
            label="Dormitorios"
            variant="outlined"
            density="comfortable"
            hide-details
          />
          <template v-if="draft.operation !== 'season'">
            <VSelect
              v-model="draft.bathrooms"
              :items="BATHROOMS"
              label="Baños"
              variant="outlined"
              density="comfortable"
              hide-details
            />
            <DecimalField
              v-model="draft.area"
              label="Superficie construida (m²)"
              placeholder="Ej. 65"
              persistent-placeholder
              variant="outlined"
              density="comfortable"
              hide-details
              data-testid="estimate-area"
            />
            <DecimalField
              v-model="draft.asking"
              thousands
              label="Precio que pedirías"
              :placeholder="askingExample"
              persistent-placeholder
              variant="outlined"
              density="comfortable"
              hide-details
              data-testid="estimate-asking"
            />
            <VSelect
              v-model="draft.currency"
              :items="CURRENCIES"
              label="Moneda"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </template>
        </div>

        <div class="property-estimator__send">
          <template v-if="draft.operation !== 'season'">
            <VCheckbox
              v-model="draft.garage"
              label="Con garaje"
              color="primary"
              density="compact"
              hide-details
            />
            <VCheckbox
              v-if="draft.operation === 'rent'"
              v-model="draft.furnished"
              label="Amueblada"
              color="primary"
              density="compact"
              hide-details
            />
            <VCheckbox
              v-model="draft.brandNew"
              label="A estrenar"
              color="primary"
              density="compact"
              hide-details
            />
          </template>
          <VBtn
            type="submit"
            color="primary"
            :loading="status === 'pending'"
            data-testid="estimate-send"
          >
            Estimar
          </VBtn>
        </div>
      </form>
    </SurfaceCard>

    <div ref="answer" class="property-estimator__answer" aria-live="polite">
      <template v-if="asked">
        <LoadError v-if="error" @retry="refresh()" />
        <PropertyEstimateResult v-else-if="reply" :reply="reply" :query="query" />
        <VSkeletonLoader v-else type="article" />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { VAutocomplete } from 'vuetify/components'
import {
  isPropertyEstimateAsked,
  PROPERTY_ESTIMATE_LIMITS,
  PROPERTY_ESTIMATE_OPERATIONS,
  propertyEstimateParams,
  propertyEstimateQueryOf,
  type PropertyEstimateOperation,
  type PropertyEstimateReply,
  type PropertyEstimateZones,
} from '~/utils/propertyEstimate'
import { rentalTextMatches } from '~/utils/rentals'

const TYPES = [
  { title: 'Apartamento', value: 'apartamento' },
  { title: 'Casa', value: 'casa' },
]
const BEDROOMS = [
  { title: 'Monoambiente', value: 0 },
  ...Array.from({ length: PROPERTY_ESTIMATE_LIMITS.bedrooms }, (_, index) => ({
    title: String(index + 1),
    value: index + 1,
  })),
]
const BATHROOMS = [
  { title: 'No sé', value: null },
  ...Array.from({ length: PROPERTY_ESTIMATE_LIMITS.bathrooms }, (_, index) => ({
    title: String(index + 1),
    value: index + 1,
  })),
]
const CURRENCIES = [
  { title: 'Pesos', value: 'UYU' },
  { title: 'Dólares', value: 'USD' },
]

const route = useRoute()
const router = useRouter()
const track = useTrack()

const query = computed(() => propertyEstimateQueryOf(route.query))
const asked = computed(() => isPropertyEstimateAsked(query.value))
const params = computed(() => propertyEstimateParams(query.value))

const [
  { data: zones, error: zonesError, refresh: reloadZones },
  { data: reply, error, status, refresh },
] = await Promise.all([
  useAsyncData('property-estimate-zones', () =>
    $fetch<PropertyEstimateZones>('/api/property-estimate/zonas')
  ),
  useAsyncData(
    'property-estimate',
    () =>
      asked.value
        ? $fetch<PropertyEstimateReply>('/api/property-estimate', { query: params.value })
        : Promise.resolve(null),
    { watch: [() => JSON.stringify(params.value)] }
  ),
])

const placeOf = (department: string, zone: string): string => `${department}|${zone}`
/** The form as the address has it. */
const draftOf = () => {
  const { department, zone, ...rest } = query.value
  const known = zones.value?.zones.find(
    item =>
      item.department.toLowerCase() === department.toLowerCase() &&
      item.name.toLowerCase() === zone.toLowerCase()
  )
  return { ...rest, place: known ? placeOf(known.department, known.name) : null }
}
const draft = reactive<ReturnType<typeof draftOf>>(draftOf())
watch(query, () => Object.assign(draft, draftOf()))

const places = computed(() =>
  (zones.value?.zones ?? [])
    .filter(zone => draft.operation === 'season' || zone[draft.operation] > 0)
    .map(zone => ({
      title: zone.name === zone.department ? zone.name : `${zone.name}, ${zone.department}`,
      value: placeOf(zone.department, zone.name),
    }))
)
const askingExample = computed(() => {
  if (draft.operation === 'sale') return 'Opcional. Ej. 180.000'
  return draft.currency === 'UYU' ? 'Opcional. Ej. 35.000' : 'Opcional. Ej. 850'
})
/** Homes are sold in dollars and rented in pesos, until the person says another thing. */
function choose(operation: PropertyEstimateOperation) {
  draft.operation = operation
  draft.asking = null
  draft.currency = operation === 'rent' ? 'UYU' : 'USD'
}

const missingPlace = ref(false)
watch(
  () => draft.place,
  () => (missingPlace.value = false)
)
const answer = ref<HTMLElement | null>(null)

async function ask() {
  const [department = '', zone = ''] = (draft.place ?? '').split('|')
  missingPlace.value = !zone
  if (!zone) return
  const { place: _, ...rest } = draft
  const next = propertyEstimateParams({ ...rest, department, zone })
  if (JSON.stringify(next) === JSON.stringify(params.value) && asked.value) await refresh()
  else await router.push({ path: route.path, query: next })
  track('property_estimate', { operation: draft.operation })
  await nextTick()
  answer.value?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}
</script>

<style scoped>
/* Three short words: they fit in one row of a phone. */
.property-estimator .cu-btn-grid {
  --cu-btn-grid-min: 5rem;
}
/* Every row is full: four and three fields, three and nothing else for the summer. */
.property-estimator__fields {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 12px;
}
.property-estimator__fields > * {
  grid-column: span 3;
}
.property-estimator__fields > :nth-child(n + 5),
.property-estimator__fields--season > * {
  grid-column: span 4;
}
.property-estimator__send {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 20px;
  margin-top: 12px;
}
.property-estimator__send .v-checkbox {
  flex: none;
}
.property-estimator__send .v-btn {
  margin-inline-start: auto;
}
.property-estimator__answer {
  scroll-margin-top: var(--cu-header-offset);
}
@media (max-width: 959px) {
  .property-estimator__fields:not(.property-estimator__fields--season) > :nth-child(-n + 4) {
    grid-column: span 6;
  }
}
@media (max-width: 599px) {
  .property-estimator__fields > :nth-child(-n + 2),
  .property-estimator__fields:not(.property-estimator__fields--season) > :nth-child(-n + 2),
  .property-estimator__fields > :nth-child(5),
  .property-estimator__fields--season > * {
    grid-column: 1 / -1;
  }
  .property-estimator__fields > :nth-child(6) {
    grid-column: span 7;
  }
  .property-estimator__fields > :nth-child(7) {
    grid-column: span 5;
  }
  .property-estimator__send .v-btn {
    width: 100%;
  }
}
</style>

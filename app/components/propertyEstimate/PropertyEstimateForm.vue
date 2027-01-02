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
              label="Superficie (m²)"
              placeholder="Ej. 65"
              persistent-placeholder
              variant="outlined"
              density="comfortable"
              :error-messages="wrongArea ? 'Entre 15 y 2.000 m².' : undefined"
              :hide-details="!wrongArea"
              data-testid="estimate-area"
            />
            <VSelect
              v-model="draft.currency"
              :items="CURRENCIES"
              label="Moneda"
              variant="outlined"
              density="comfortable"
              hide-details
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
import { VAutocomplete } from '~/pickers/VAutocomplete'
import {
  isPropertyEstimateAsked,
  PROPERTY_ESTIMATE_LIMITS,
  PROPERTY_ESTIMATE_OPERATIONS,
  propertyEstimateParams,
  propertyEstimateQueryOf,
  usualCurrency,
  type PropertyEstimateOperation,
  type PropertyEstimateReply,
  type PropertyEstimateZone,
  type PropertyEstimateZones,
} from '~/utils/propertyEstimate'
import { scrollMotion } from '~/utils/motionPresets'
import { rentalTextMatches } from '~/utils/rentals'

const TYPES = [
  { title: 'Apartamento', value: 'apartamento' },
  { title: 'Casa', value: 'casa' },
]
const BEDROOMS = [
  { title: 'Monoambiente', value: 0 },
  ...Array.from({ length: PROPERTY_ESTIMATE_LIMITS.bedrooms - 1 }, (_, index) => ({
    title: String(index + 1),
    value: index + 1,
  })),
  { title: '5 o más', value: PROPERTY_ESTIMATE_LIMITS.bedrooms },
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
const questionKey = computed(() => JSON.stringify(params.value))

const [
  { data: zones, error: zonesError, refresh: reloadZones },
  { data: answered, error, status, refresh },
] = await Promise.all([
  useAsyncData('property-estimate-zones', () =>
    $fetch<PropertyEstimateZones>('/api/property-estimate/zonas')
  ),
  useAsyncData(
    'property-estimate',
    async () => {
      const question = questionKey.value
      if (!asked.value) return null
      const reply = await $fetch<PropertyEstimateReply>('/api/property-estimate', {
        query: params.value,
      })
      return { question, reply }
    },
    { watch: [questionKey] }
  ),
])
/** The answer to the question on screen: while a new one is on its way the last one is not it. */
const reply = computed(() =>
  answered.value?.question === questionKey.value ? answered.value.reply : null
)
// The server that drew the page may have asked while the data was out: once more from the browser.
onMounted(() => {
  if (zonesError.value) void reloadZones()
  if (error.value) void refresh()
})

const placeOf = (department: string, zone: string): string => `${department}|${zone}`
const hasAdverts = (zone: PropertyEstimateZone, operation: PropertyEstimateOperation): boolean =>
  operation === 'season' || zone[operation] > 0
/** The form as the address has it. */
const draftOf = () => {
  const { department, zone, ...rest } = query.value
  const known = zones.value?.zones.find(
    item =>
      item.department.toLowerCase() === department.toLowerCase() &&
      item.name.toLowerCase() === zone.toLowerCase()
  )
  const offered = known && hasAdverts(known, rest.operation)
  return { ...rest, place: offered ? placeOf(known.department, known.name) : null }
}
const draft = reactive<ReturnType<typeof draftOf>>(draftOf())
watch([query, zones], () => Object.assign(draft, draftOf()))

const places = computed(() =>
  (zones.value?.zones ?? [])
    .filter(zone => hasAdverts(zone, draft.operation))
    .map(zone => ({
      title: zone.name === zone.department ? zone.name : `${zone.name}, ${zone.department}`,
      value: placeOf(zone.department, zone.name),
    }))
)
const askingExample = computed(() => {
  if (draft.operation === 'sale') return 'Opcional: 180.000'
  return draft.currency === 'UYU' ? 'Opcional: 35.000' : 'Opcional: 850'
})
function choose(operation: PropertyEstimateOperation) {
  draft.operation = operation
  draft.asking = null
  draft.currency = usualCurrency(operation)
  if (!places.value.some(place => place.value === draft.place)) draft.place = null
}

const missingPlace = ref(false)
watch(
  () => draft.place,
  () => (missingPlace.value = false)
)
const wrongArea = computed(() => {
  const [low, high] = PROPERTY_ESTIMATE_LIMITS.area
  return (
    draft.operation !== 'season' && draft.area !== null && (draft.area < low || draft.area > high)
  )
})
const answer = ref<HTMLElement | null>(null)

async function ask() {
  const [department = '', zone = ''] = (draft.place ?? '').split('|')
  missingPlace.value = !zone
  if (!zone || wrongArea.value) return
  const { place: _, ...rest } = draft
  const next = propertyEstimateParams({ ...rest, department, zone })
  if (JSON.stringify(next) === questionKey.value && asked.value) await refresh()
  else await router.push({ path: route.path, query: next })
  track('property_estimate', { operation: draft.operation })
  await nextTick()
  answer.value?.scrollIntoView({ block: 'start', behavior: scrollMotion() })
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
  .property-estimator__fields--season > * {
    grid-column: 1 / -1;
  }
  .property-estimator__fields > :nth-child(n + 5) {
    grid-column: span 6;
  }
  .property-estimator__fields > :nth-child(7) {
    grid-column: 1 / -1;
  }
  .property-estimator__send .v-btn {
    width: 100%;
  }
}
</style>

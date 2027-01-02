<template>
  <component
    :is="mobile ? VDialog : 'div'"
    v-bind="dialogProps"
    @update:model-value="emit('update:open', $event)"
    @after-enter="focusHeading"
    @after-leave="emit('closed')"
  >
    <form
      class="opportunity-filters"
      :class="{ 'opportunity-filters--dialog': mobile }"
      novalidate
      @submit.prevent="submit"
    >
      <header :class="{ 'cu-dialog-tone': mobile }">
        <h2 id="opportunity-filters-title" ref="heading" tabindex="-1" class="cu-block-title">
          {{ t('filters') }}
        </h2>
        <VBtn
          v-if="mobile"
          icon="mdi-close"
          variant="text"
          :aria-label="t('closeFilters')"
          @click="emit('update:open', false)"
        />
      </header>
      <div class="opportunity-filters__scroll">
        <VSelect
          v-model="draft.department"
          :items="departmentItems"
          :label="t('department')"
          v-bind="field"
          @update:model-value="draft.neighborhood = ''"
        />
        <!-- `null` y no '': con '' el campo se cree elegido y queda en blanco, sin decir «Todos». -->
        <VAutocomplete
          :model-value="draft.neighborhood || null"
          :items="neighborhoodItems"
          :label="t('neighborhood')"
          :placeholder="t('allZones')"
          persistent-placeholder
          clearable
          v-bind="field"
          @update:model-value="value => (draft.neighborhood = value ?? '')"
        />
        <DecimalField
          v-model="budget"
          thousands
          name="maxPrice"
          :label="t(query.operation === 'rent' ? 'maxRent' : 'maxSale')"
          clearable
          v-bind="field"
          :error="invalidBudget"
          :aria-describedby="invalidBudget ? 'opportunity-budget-error' : 'opportunity-budget-hint'"
        />
        <p
          v-if="invalidBudget"
          id="opportunity-budget-error"
          class="opportunity-filters__error"
          role="alert"
        >
          {{ t('invalidBudget') }}
        </p>
        <p id="opportunity-budget-hint" class="opportunity-filters__hint">
          {{ t(query.operation === 'rent' ? 'rentBudget' : 'saleBudget') }}
        </p>
        <VSelect v-model="draft.type" :items="typeItems" :label="t('type')" v-bind="field" />
        <VSelect
          v-model="draft.bedrooms"
          :items="bedroomItems"
          :label="t('bedrooms')"
          v-bind="field"
        />
        <!--
          En el diálogo, «Más filtros» es un panel de Vuetify (DESIGN.md, «Collapsibles»), como los
          grupos del directorio de alquileres; en la columna del escritorio, los campos a la vista.
          Un solo juego de campos para los dos: cambia sólo lo que los envuelve.
        -->
        <component
          :is="mobile ? VExpansionPanels : 'div'"
          class="opportunity-filters__advanced"
          v-bind="advancedPanelsProps"
        >
          <component :is="mobile ? VExpansionPanel : 'div'" v-bind="advancedPanelProps">
            <VExpansionPanelTitle v-if="mobile" data-testid="opportunity-advanced-toggle">
              <span class="opportunity-filters__advanced-title">
                {{ t('moreFilters') }}
                <span v-if="advancedSummary" class="opportunity-filters__selected">{{
                  advancedSummary
                }}</span>
              </span>
            </VExpansionPanelTitle>
            <component
              :is="mobile ? VExpansionPanelText : 'div'"
              class="opportunity-filters__advanced-fields"
            >
              <VSelect
                v-if="query.operation === 'rent'"
                v-model="draft.availability"
                :items="availabilityItems"
                :label="availabilityCopy.filter"
                v-bind="field"
              />
              <p v-if="query.operation === 'rent'" class="opportunity-filters__hint">
                {{ availabilityCopy.filterHint }}
              </p>
              <VSelect
                v-model="draft.signal"
                :items="signalItems"
                :label="t('signalFilter')"
                v-bind="field"
              />
              <VSelect
                v-model="draft.evidence"
                :items="evidenceItems"
                :label="t('evidenceFilter')"
                v-bind="field"
              />
              <p class="opportunity-filters__hint">{{ t('confidenceHint') }}</p>
            </component>
          </component>
        </component>
      </div>
      <footer>
        <VBtn variant="text" @click="clear">{{ t('reset') }}</VBtn
        ><VBtn type="submit" color="primary" :loading="pending">{{ t('apply') }}</VBtn>
      </footer>
    </form>
  </component>
</template>

<script setup lang="ts">
import { rentalAvailabilityCopy } from '~/utils/rentalAvailabilityMessages'
import { VDialog, VExpansionPanel, VExpansionPanels, VExpansionPanelText } from 'vuetify/components'
import { VAutocomplete } from '~/pickers/VAutocomplete'
import { propertyOpportunityMessages } from '~/utils/propertyOpportunityMessages'
import { normalizeOpportunityQuery, type OpportunityQuery } from '~/utils/propertyOpportunityQuery'

const props = defineProps<{
  query: OpportunityQuery
  departments: string[]
  neighborhoods: string[]
  mobile: boolean
  open: boolean
  pending: boolean
}>()
const emit = defineEmits<{
  search: [query: OpportunityQuery]
  clear: []
  department: [value: string]
  'update:open': [value: boolean]
  closed: []
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: propertyOpportunityMessages })
const availabilityCopy = computed(() => rentalAvailabilityCopy(locale.value))
const availabilityItems = computed(() =>
  ['all', 'hide_multiple', 'hide_any'].map(value => ({
    value,
    title: availabilityCopy.value[value as 'all' | 'hide_multiple' | 'hide_any'],
  }))
)
const heading = ref<HTMLElement | null>(null)
function focusHeading() {
  if (heading.value?.closest('form')?.contains(document.activeElement)) return
  heading.value?.focus({ preventScroll: true })
}
const draft = ref({ ...props.query })
const budget = ref<string | number | null>(props.query.maxPrice)
const invalidBudget = ref(false)
const advancedOpen = ref(false)
// Sólo en el diálogo hay panel: en el escritorio los envoltorios son <div> sin propiedades.
const advancedPanelsProps = computed(() =>
  props.mobile
    ? {
        modelValue: advancedOpen.value ? 'advanced' : null,
        'onUpdate:modelValue': (value: unknown) => {
          advancedOpen.value = value === 'advanced'
        },
      }
    : {}
)
const advancedPanelProps = computed(() => (props.mobile ? { value: 'advanced', eager: true } : {}))
const field = { variant: 'outlined' as const, density: 'comfortable' as const, hideDetails: true }
const departmentItems = computed(() =>
  [
    { title: t('allZones'), value: '' },
    ...new Set([draft.value.department, ...props.departments].filter(Boolean)),
  ].map(value => (typeof value === 'string' ? { title: value, value } : value))
)
const neighborhoodItems = computed(() => [
  ...new Set([draft.value.neighborhood, ...props.neighborhoods].filter(Boolean)),
])
const typeItems = computed(() => [
  { title: t('any'), value: 'all' },
  { title: t('apartment'), value: 'apartamento' },
  { title: t('house'), value: 'casa' },
])
const bedroomItems = computed(() => [
  { title: t('any'), value: '' },
  ...Array.from({ length: 9 }, (_, n) => ({ title: n ? `${n}` : t('studio'), value: n })),
])
const signalItems = computed(() => [
  { title: t('any'), value: 'all' },
  { title: t('total_price'), value: 'total_price' },
  { title: t('price_per_m2'), value: 'price_per_m2' },
])
const evidenceItems = computed(() => [
  { title: t('any'), value: 'all' },
  { title: t('standard'), value: 'standard' },
  { title: t('exploratory'), value: 'exploratory' },
])
const advancedSummary = computed(() =>
  [
    props.query.operation === 'rent' &&
      draft.value.availability !== 'all' &&
      availabilityCopy.value[draft.value.availability],
    draft.value.signal !== 'all' && t(draft.value.signal),
    draft.value.evidence !== 'all' && t(draft.value.evidence),
    draft.value.confidence !== 'all' && `${t('confidence')}: ${t(draft.value.confidence)}`,
  ]
    .filter(Boolean)
    .join(' · ')
)
// Pantalla completa en el teléfono, cajón de fin de línea en la tablet: la forma, la transición y
// el arreglo del teclado son los de todos los directorios (composables/useFilterDrawer.ts).
const { drawerProps } = useFilterDrawer(() => props.mobile && props.open)
// Atrás cierra los filtros en el teléfono. El de Vuetify sólo ve navegaciones del router: a quien
// llegó desde Google y los tenía abiertos, Atrás lo sacaba del sitio (27/12/2026).
useOverlayHistory(() => Boolean(props.open), {
  close: () => emit('update:open', false),
  enabled: () => props.mobile,
})
const dialogProps = computed(() =>
  props.mobile
    ? {
        ...drawerProps.value,
        modelValue: props.open,
        closeOnBack: false,
        id: 'opportunity-filter-dialog',
        class: [drawerProps.value.class, 'opportunity-filter-drawer'],
        'aria-labelledby': 'opportunity-filters-title',
      }
    : {}
)
watch(
  () => [props.query, props.open],
  () => {
    draft.value = { ...props.query }
    budget.value = props.query.maxPrice
    invalidBudget.value = false
    // Preserve manual disclosure state; active choices stay visible in the summary.
  },
  { deep: true }
)
watch(
  () => draft.value.department,
  value => emit('department', value)
)
function submit(event?: Event) {
  const form = event?.currentTarget as HTMLFormElement | null
  const amount =
    budget.value === null || String(budget.value).trim() === '' ? null : Number(budget.value)
  invalidBudget.value =
    Boolean(form?.querySelector<HTMLInputElement>('input[name="maxPrice"]')?.validity.badInput) ||
    (amount !== null && (!Number.isFinite(amount) || amount <= 0))
  if (invalidBudget.value) return
  emit('search', {
    ...draft.value,
    neighborhood: draft.value.neighborhood || '',
    maxPrice: amount,
    page: 1,
  })
}
function clear() {
  draft.value = normalizeOpportunityQuery({ operation: props.query.operation })
  budget.value = null
  invalidBudget.value = false
  advancedOpen.value = false
  if (!props.mobile) emit('clear')
}
</script>

<style scoped>
.opportunity-filters {
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 150px);
  min-width: 0;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}
.opportunity-filters--dialog {
  height: 100%;
  max-height: 100%;
  border: 0;
  border-radius: 0;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 0 0 auto;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
h2 {
  margin: 0;
}
.opportunity-filters__scroll {
  flex: 1 1 auto;
  display: grid;
  align-content: start;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  padding: 24px 16px;
  min-height: 0;
  overflow: auto;
  overscroll-behavior-y: contain;
}
.opportunity-filters__hint {
  margin: -8px 0 0;
  font-size: 0.8rem;
  line-height: 1.55;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.opportunity-filters__advanced-fields {
  display: grid;
  gap: 20px;
}
/* En el diálogo la grilla es la del contenido del panel: el componente envuelve los campos en
   su propio `__wrapper`. */
.opportunity-filters--dialog .opportunity-filters__advanced-fields {
  display: block;
}
.opportunity-filters--dialog
  .opportunity-filters__advanced-fields
  :deep(.v-expansion-panel-text__wrapper) {
  display: grid;
  gap: 12px;
}
.opportunity-filters__advanced-title {
  min-width: 0;
}
.opportunity-filters__selected {
  display: block;
  margin-top: 4px;
  font-size: var(--cu-font-list);
  font-weight: 400;
  line-height: 1.5;
  overflow-wrap: anywhere;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.opportunity-filters--dialog .opportunity-filters__scroll {
  gap: 12px;
  padding: 16px;
}
.opportunity-filters--dialog header,
.opportunity-filters--dialog footer {
  padding-block: 8px;
}
.opportunity-filters--dialog footer {
  padding-bottom: max(8px, env(safe-area-inset-bottom));
}
.opportunity-filters__error {
  margin: -8px 0 0;
  font-size: var(--cu-font-list);
  color: var(--cu-error-ink);
}
footer {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px;
  flex: 0 0 auto;
  padding: 12px 12px max(12px, env(safe-area-inset-bottom));
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
footer :deep(.v-btn) {
  min-height: 48px;
  padding-inline: 8px;
}
.opportunity-filters :deep(input),
.opportunity-filters :deep(.v-select__selection),
.opportunity-filters :deep(.v-autocomplete__selection) {
  font-size: var(--cu-font-body);
}
.opportunity-filters :deep(.v-field-label:not(.v-field-label--floating)) {
  font-size: var(--cu-font-list);
}
</style>

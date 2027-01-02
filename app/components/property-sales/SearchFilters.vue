<template>
  <component
    :is="mobile ? VDialog : 'div'"
    v-bind="dialogProps"
    @update:model-value="emit('update:open', $event)"
    @after-enter="focusHeading"
    @after-leave="emit('closed')"
  >
    <form
      class="sale-search"
      :class="{ 'sale-search--mobile': mobile, 'sale-search--sidebar': !mobile }"
      :aria-label="t('search')"
      novalidate
      @submit.prevent="submit"
    >
      <header :class="{ 'cu-dialog-tone': mobile }">
        <h2 id="sale-filter-title" ref="heading" tabindex="-1" class="cu-block-title">
          {{ t('filters') }}
        </h2>
        <VBtn
          v-if="mobile"
          icon="mdi-close"
          variant="text"
          :aria-label="t('closeFilters')"
          data-testid="sale-filter-close"
          @click="emit('update:open', false)"
        />
      </header>
      <div class="sale-search__body cu-scroll-stable">
        <!-- Con «Aplicar», como los demás campos de este panel. -->
        <ClosedScopeFilters :live="false" />
        <PropertyAgencyFilter v-model="draft.agency" />
        <fieldset v-if="!closed && mobile">
          <!-- La explicación va aparte: en `messages` sería un aviso (role="alert") que se anuncia solo. -->
          <VCheckbox
            v-model="draft.rentDeal"
            :label="t('rentalDeals')"
            density="compact"
            hide-details
            aria-describedby="sale-filter-rental-deals-hint"
            data-testid="sale-filter-rental-deals"
          />
          <p id="sale-filter-rental-deals-hint">{{ t('rentalDealsHint') }}</p>
        </fieldset>
        <VCheckbox
          v-if="!closed"
          v-model="draft.presale"
          :label="t('presale')"
          density="compact"
          hide-details
          data-testid="sale-filter-presale"
        />
        <VTextField
          v-model="draft.q"
          :label="t('keywords')"
          :placeholder="t('keywordsHint')"
          v-bind="field"
          clearable
        />
        <fieldset>
          <legend>{{ t('location') }}</legend>
          <VAutocomplete
            v-model="draft.department"
            :items="facetItems('departments')"
            :label="t('department')"
            v-bind="field"
            clearable
            @update:model-value="changeLocation('department')"
          />
          <VAutocomplete
            v-model="draft.locality"
            :items="facetItems('localities')"
            :label="t('locality')"
            v-bind="field"
            clearable
            @update:model-value="changeLocation('locality')"
          />
          <VAutocomplete
            v-model="draft.neighborhood"
            :items="facetItems('neighborhoods')"
            :label="t('neighborhood')"
            v-bind="field"
            clearable
          />
        </fieldset>
        <fieldset>
          <legend>{{ t('type') }}</legend>
          <VSelect
            v-model="draft.type"
            :items="[
              { title: t('all'), value: 'all' },
              ...['casa', 'apartamento'].map(value => ({ title: t(value), value })),
            ]"
            :label="t('type')"
            v-bind="field"
          />
          <VSelect
            v-model="draft.bedrooms"
            :items="bedroomItems"
            :label="t('bedrooms')"
            v-bind="field"
          />
        </fieldset>
        <fieldset>
          <legend>{{ t('price') }}</legend>
          <VSelect
            v-model="draft.currency"
            :items="['USD', 'UYU']"
            :label="t('currency')"
            v-bind="field"
          />
          <div class="sale-search__pair">
            <DecimalField
              v-model="draft.minPrice"
              thousands
              name="minPrice"
              :label="t('minPrice')"
              :error="invalidFields.includes('minPrice')"
              :aria-describedby="
                invalidFields.includes('minPrice') ? 'sale-filter-error' : undefined
              "
              v-bind="field"
            />
            <DecimalField
              v-model="draft.maxPrice"
              thousands
              name="maxPrice"
              :label="t('maxPrice')"
              :error="invalidFields.includes('maxPrice')"
              :aria-describedby="
                invalidFields.includes('maxPrice') ? 'sale-filter-error' : undefined
              "
              v-bind="field"
            />
          </div>
          <p>{{ t('priceHint') }}</p>
        </fieldset>
        <fieldset>
          <legend>{{ t('advertFacts') }}</legend>
          <DirectoryAdvertFactsFields
            v-model:dice="says"
            v-model:entrega="entry"
            :claims="SALE_ADVERT_CLAIMS"
            :counts="claimCounts"
          />
        </fieldset>
        <!--
          En el diálogo, «Características» es un panel de Vuetify (DESIGN.md, «Collapsibles»), como
          en alquileres y en oportunidades; en la columna del escritorio, los campos a la vista. Un
          solo juego de campos para los dos: cambia sólo lo que los envuelve.
        -->
        <component
          :is="mobile ? VExpansionPanels : 'div'"
          class="sale-search__advanced"
          v-bind="advancedPanelsProps"
        >
          <component :is="mobile ? VExpansionPanel : 'div'" v-bind="advancedPanelProps">
            <VExpansionPanelTitle v-if="mobile" data-testid="sale-advanced-toggle">
              {{ t('features') }}
            </VExpansionPanelTitle>
            <component
              :is="mobile ? VExpansionPanelText : 'div'"
              class="sale-search__advanced-fields"
            >
              <fieldset>
                <legend v-if="!mobile">{{ t('features') }}</legend>
                <VSelect
                  v-model="draft.bathrooms"
                  :items="bathroomItems"
                  :label="t('bathroomsMin')"
                  v-bind="field"
                />
                <VCheckbox
                  v-for="key in checks"
                  :key="key"
                  v-model="draft[key]"
                  :label="t(key)"
                  density="compact"
                  hide-details
                />
                <VSelect
                  v-model="draft.amenity"
                  :items="[
                    { title: t('any'), value: '' },
                    ...PROPERTY_SALES_AMENITIES.map(value => ({ title: t(value), value })),
                  ]"
                  :label="t('amenity')"
                  v-bind="field"
                />
              </fieldset>
              <fieldset>
                <legend>{{ t('area') }}</legend>
                <VSelect
                  v-model="draft.areaBasis"
                  :items="
                    ['built', 'total', 'land', 'reported'].map(value => ({
                      title: t(value),
                      value,
                    }))
                  "
                  :label="t('areaBasis')"
                  v-bind="field"
                />
                <div class="sale-search__pair">
                  <DecimalField
                    v-model="draft.minArea"
                    thousands
                    name="minArea"
                    :label="t('minArea')"
                    :error="invalidFields.includes('minArea')"
                    :aria-describedby="
                      invalidFields.includes('minArea') ? 'sale-filter-error' : undefined
                    "
                    v-bind="field"
                  />
                  <DecimalField
                    v-model="draft.maxArea"
                    thousands
                    name="maxArea"
                    :label="t('maxArea')"
                    :error="invalidFields.includes('maxArea')"
                    :aria-describedby="
                      invalidFields.includes('maxArea') ? 'sale-filter-error' : undefined
                    "
                    v-bind="field"
                  />
                </div>
                <p>{{ t('areaHint') }}</p>
              </fieldset>
              <fieldset>
                <legend>{{ t('source') }}</legend>
                <VCheckbox v-model="draft.owner" :label="t('owner')" hide-details color="primary" />
                <VSelect
                  v-model="draft.source"
                  :items="[
                    { title: t('all'), value: 'all' },
                    ...facets.sources.map(item => ({
                      title: propertySaleSourceName(item.value),
                      value: item.value,
                    })),
                  ]"
                  :label="t('source')"
                  v-bind="field"
                />
                <VAutocomplete
                  v-model="draft.seller"
                  :items="facetItems('sellers')"
                  :label="t('seller')"
                  v-bind="field"
                  clearable
                />
                <VSelect
                  v-if="!closed"
                  v-model="draft.recent"
                  :items="[
                    { title: t('all'), value: 'all' },
                    ...['1', '3', '7'].map(value => ({ title: t(`recent${value}`), value })),
                  ]"
                  :label="t('recent')"
                  v-bind="field"
                />
              </fieldset>
            </component>
          </component>
        </component>
      </div>
      <footer>
        <p v-if="invalid" id="sale-filter-error" role="alert" class="sale-search__error">
          {{ invalid === 'number' ? t('numberError') : `${t(invalid)}: ${t('rangeError')}` }}
        </p>
        <VBtn variant="text" @click="reset">{{ t('clear') }}</VBtn>
        <VBtn type="submit" color="primary" :loading="pending" data-testid="sale-filter-apply">
          {{ t('apply') }}
        </VBtn>
      </footer>
    </form>
  </component>
</template>
<script setup lang="ts">
import { VDialog, VExpansionPanel, VExpansionPanels, VExpansionPanelText } from 'vuetify/components'
import { VAutocomplete } from '~/pickers/VAutocomplete'
import { SALE_ADVERT_CLAIMS, advertEntryOf, type AdvertClaim } from '~/utils/advertFacts'
import {
  normalizePropertySalesQuery,
  PROPERTY_SALES_AMENITIES,
  propertySaleNumber,
  propertySalesWithPresale,
  propertySalesWithRentDeal,
  type PropertySalesQuery,
  type PropertySalesResponse,
} from '~/utils/propertySales'
import { propertySaleSourceName, propertySalesMessages } from '~/utils/propertySalesMessages'
const props = defineProps<{
  query: PropertySalesQuery
  facets: PropertySalesResponse['facets']
  pending: boolean
  mobile: boolean
  open: boolean
}>()
const emit = defineEmits<{
  'update:open': [value: boolean]
  search: [query: PropertySalesQuery]
  location: [query: PropertySalesQuery]
  closed: []
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: propertySalesMessages })
const field = { variant: 'outlined', density: 'comfortable', hideDetails: true } as const
const checks = ['parking', 'furnished', 'photos'] as const
const closed = useClosed()
const draft = ref(normalizePropertySalesQuery(props.query as unknown as Record<string, unknown>))
const heading = ref<HTMLElement | null>(null)
function focusHeading() {
  if (heading.value?.closest('form')?.contains(document.activeElement)) return
  heading.value?.focus({ preventScroll: true })
}
const invalid = ref<'number' | 'price' | 'area' | null>(null)
const amountFields = ['minPrice', 'maxPrice', 'minArea', 'maxArea'] as const
const invalidFields = ref<(typeof amountFields)[number][]>([])
const advancedOpen = ref(false)
// Sólo en el diálogo hay panel: en el escritorio los envoltorios son <div> sin propiedades.
// `eager` deja los campos en el DOM con el panel cerrado, como los dejaba el <details>.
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
const bedroomItems = computed(() => [
  { title: t('any'), value: '' },
  { title: t('studio'), value: 0 },
  ...Array.from({ length: 8 }, (_, i) => ({ title: i === 7 ? '8+' : String(i + 1), value: i + 1 })),
])
const bathroomItems = computed(() => [
  { title: t('any'), value: '' },
  ...Array.from({ length: 8 }, (_, i) => ({ title: `${i + 1}+`, value: i + 1 })),
])
const says = computed<string[]>({
  get: () => draft.value.dice,
  set: picked => (draft.value.dice = picked as AdvertClaim[]),
})
const entry = computed<string>({
  get: () => draft.value.entregaMax?.toString() ?? '',
  set: typed => (draft.value.entregaMax = advertEntryOf(typed)),
})
const claimCounts = computed(() =>
  (props.facets.claims ?? []).map(({ value, count }) => ({ slug: value, count }))
)
const facetItems = (key: keyof PropertySalesResponse['facets']) =>
  (props.facets[key] ?? []).map(item => ({
    title: `${item.value} (${propertySaleNumber(item.count, locale)})`,
    value: item.value,
  }))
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
        scrollable: true,
        'aria-labelledby': 'sale-filter-title',
        contentProps: { ...drawerProps.value.contentProps, id: 'sale-filter-dialog' },
      }
    : {}
)
function changeLocation(key: 'department' | 'locality') {
  if (key === 'department') {
    draft.value.locality = ''
    draft.value.zone = ''
  }
  draft.value.neighborhood = ''
  emit('location', normalizePropertySalesQuery(draft.value as unknown as Record<string, unknown>))
}
function reset() {
  closed?.clear()
  draft.value = normalizePropertySalesQuery({ view: props.query.view, keys: props.query.keys })
  invalid.value = null
  invalidFields.value = []
  emit('location', draft.value)
}
function submit(event?: Event) {
  const form = event?.currentTarget as HTMLFormElement | null
  // Validate the draft first: query normalization intentionally drops invalid values.
  invalidFields.value = amountFields.filter(key => {
    const value = draft.value[key]
    if (form?.querySelector<HTMLInputElement>(`input[name="${key}"]`)?.validity.badInput)
      return true
    return (
      value !== null &&
      String(value).trim() !== '' &&
      (!Number.isFinite(Number(value)) || Number(value) < 0)
    )
  })
  invalid.value = invalidFields.value.length ? 'number' : null
  if (invalid.value) return
  for (const [min, max, label] of [
    ['minPrice', 'maxPrice', 'price'],
    ['minArea', 'maxArea', 'area'],
  ] as const) {
    const from = draft.value[min],
      to = draft.value[max]
    if (
      from !== null &&
      to !== null &&
      String(from).trim() !== '' &&
      String(to).trim() !== '' &&
      Number(from) > Number(to)
    ) {
      invalid.value = label
      invalidFields.value = [min, max]
      break
    }
  }
  if (invalid.value) return
  // Each one changes the order with it, and turning one on turns the other off.
  const { rentDeal, presale, ...rest } = draft.value
  const { query } = props
  let normalized = normalizePropertySalesQuery({
    ...rest,
    rentDeal: query.rentDeal,
    presale: query.presale,
  })
  if (rentDeal !== query.rentDeal) normalized = propertySalesWithRentDeal(normalized, rentDeal)
  if (presale !== query.presale) normalized = propertySalesWithPresale(normalized, presale)
  emit('search', { ...normalized, page: 1 })
}
watch(
  () => props.query,
  query => {
    draft.value = normalizePropertySalesQuery(query as unknown as Record<string, unknown>)
    invalid.value = null
    invalidFields.value = []
  },
  { deep: true }
)
watch(
  () => props.open,
  open => {
    if (open) {
      draft.value = normalizePropertySalesQuery(props.query as unknown as Record<string, unknown>)
      const q = props.query
      advancedOpen.value = Boolean(
        q.bathrooms !== '' ||
        q.parking ||
        q.furnished ||
        q.photos ||
        q.amenity ||
        q.minArea !== null ||
        q.maxArea !== null ||
        q.source !== 'all' ||
        q.seller ||
        q.owner ||
        q.recent !== 'all'
      )
      invalid.value = null
      invalidFields.value = []
    }
  }
)
</script>
<style scoped>
.sale-search {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  overflow: hidden;
}
@layer vuetify-overrides.cu-reset {
  :where(.sale-search) :where(h2, p) {
    margin: 0;
  }
}
.sale-search header,
.sale-search footer {
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: none;
}

.sale-search__body {
  padding: 8px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.sale-search__body > .v-input {
  flex: 0 0 auto;
}
.sale-search__advanced-fields {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
/* En el diálogo los grupos van dentro del panel, que los envuelve en su propio `__wrapper`:
   la separación la pone cada grupo, menos el primero, que ya tiene el relleno del panel. */
.sale-search--mobile .sale-search__advanced-fields {
  display: block;
}
.sale-search--mobile .sale-search__advanced fieldset + fieldset {
  margin-top: 16px;
}
.sale-search fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.sale-search legend {
  font-weight: 700;
  font-size: var(--cu-font-list);
  margin-bottom: 12px;
}
.sale-search fieldset p {
  font-size: var(--cu-font-label);
  line-height: 1.55;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.sale-search__pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}
.sale-search footer {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  flex-wrap: wrap;
  padding-bottom: max(12px, env(safe-area-inset-bottom));
  background: rgb(var(--v-theme-surface));
}
.sale-search footer .v-btn {
  min-height: 44px;
  min-width: 0;
  height: auto;
  padding-block: 10px;
}
.sale-search footer :deep(.v-btn__content) {
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.3;
}
.sale-search__error {
  grid-column: 1 / -1;
  flex-basis: 100%;
  color: var(--cu-error-ink);
  font-size: var(--cu-font-list);
}
/* En la columna scrollean los campos y no el panel: «Limpiar filtros» y «Ver resultados» quedan
   siempre a la vista (28/12/2026: había que bajar 1.700 px de campos para llegar a ellos). `clip` y
   no `hidden`: recorta igual, pero deja que el pie se pegue a la ventana (abajo). */
.sale-search--sidebar {
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 100px);
  overflow: clip;
}
.sale-search--sidebar .sale-search__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}
/* Al cargar, la columna arranca debajo del encabezado y su final cae fuera de la ventana: el pie se
   pega al borde de abajo hasta que la columna entra entera. En una ventana baja taparía los campos. */
@media (min-height: 800px) {
  .sale-search--sidebar footer {
    position: sticky;
    bottom: 0;
    z-index: 1;
  }
  /* El campo que recibe el foco con el teclado no queda detrás del pie. */
  .sale-search--sidebar .sale-search__body :deep(input) {
    scroll-margin-block: 80px;
  }
}
.sale-search--mobile {
  height: 100%;
  border: 0;
  border-radius: 0;
  display: flex;
  flex-direction: column;
}
.sale-search--mobile .sale-search__body {
  overflow-y: auto;
  overscroll-behavior: contain;
  min-height: 0;
  flex: 1;
  gap: 16px;
  padding-top: 8px;
}
.sale-search--mobile header,
.sale-search--mobile footer {
  padding-block: 8px;
}
.sale-search--mobile footer {
  padding-bottom: max(8px, env(safe-area-inset-bottom));
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
}
.sale-search--mobile footer .v-btn {
  min-width: 0;
  padding-inline: 8px;
}
.sale-search--mobile footer :deep(.v-btn__content) {
  white-space: normal;
}
.sale-search--mobile footer .sale-search__error {
  grid-column: 1 / -1;
}
.sale-search :deep(.v-field__input) {
  font-size: var(--cu-font-list);
}
.sale-search :deep(.v-label) {
  font-size: var(--cu-font-meta);
}
.sale-search :deep(.v-selection-control) {
  min-height: 44px;
}
@media (max-width: 959px) {
  .sale-search :deep(.v-field__input) {
    font-size: 1rem;
  }
}
</style>

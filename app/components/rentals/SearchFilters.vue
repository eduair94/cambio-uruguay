<template>
  <component
    :is="mobile ? VDialog : 'div'"
    v-bind="dialogProps"
    @update:model-value="emit('update:open', $event)"
    @after-enter="focusDialogHeading"
    @after-leave="emit('closed')"
  >
    <form
      class="rental-search"
      :class="{ 'rental-search--dialog': mobile, 'rental-search--sidebar': !mobile }"
      :aria-label="t('search')"
      @invalid.capture="revealInvalidField"
      @submit.prevent="submit"
    >
      <header class="rental-search__header" :class="{ 'cu-dialog-tone': mobile }">
        <h2 id="rental-filters-title" ref="dialogHeading" tabindex="-1" class="cu-block-title">
          {{ t('mobileFilters') }}
        </h2>
        <VBtn
          v-if="mobile"
          icon="mdi-close"
          variant="text"
          :aria-label="t('closeFilters')"
          data-testid="rental-filters-cancel"
          @click="emit('update:open', false)"
        />
      </header>
      <div class="rental-search__scroll cu-scroll-stable">
        <ClosedScopeFilters :live="false" />
        <fieldset class="rental-search__primary">
          <legend>{{ t('whereSearch') }}</legend>
          <div class="rental-search__fields">
            <VSelect
              v-model="draft.department"
              :items="departments"
              :label="t('location')"
              v-bind="field"
              class="rental-search__wide"
              @update:model-value="clearNeighborhoods"
            />
            <VAutocomplete
              v-model="draft.neighborhoods"
              :items="neighborhoods"
              :custom-filter="rentalTextMatches"
              :label="t('neighborhoods')"
              multiple
              chips
              closable-chips
              clear-on-select
              clearable
              v-bind="field"
              class="rental-search__wide"
            />
            <!-- Con barrios elegidos sólo se ven ésos, así que excluir los demás no cambia nada:
                 alguien eligió Parque Batlle y después excluyó 70 barrios de a uno (Clarity,
                 22/12/2026). El campo vuelve si no hay ninguno elegido o si ya traía exclusiones. -->
            <p
              v-if="draft.neighborhoods.length"
              class="rental-search__wide text-body-2 text-medium-emphasis ma-0"
              data-testid="rental-only-chosen-neighborhoods"
            >
              {{ t('onlyChosenNeighborhoods') }}
            </p>
            <VAutocomplete
              v-if="!draft.neighborhoods.length || draft.excludeNeighborhoods.length"
              v-model="draft.excludeNeighborhoods"
              :items="excludeNeighborhoodItems"
              :custom-filter="rentalTextMatches"
              :label="t('excludeNeighborhoods')"
              multiple
              chips
              closable-chips
              clear-on-select
              clearable
              v-bind="field"
              class="rental-search__wide"
              data-testid="rental-filter-excludeNeighborhoods"
            />
            <ZonesPicker
              :model-value="directoryZones"
              :department="draft.department"
              directory
              class="rental-search__wide"
              @update:model-value="applyZones"
            />
          </div>
        </fieldset>
        <fieldset>
          <legend>{{ t('rentBudget') }}</legend>
          <div class="rental-search__fields rental-search__price-range">
            <VTextField
              v-model="draft.priceMin"
              :label="t(mobile ? 'priceMinCompact' : 'priceMin')"
              type="number"
              min="0"
              inputmode="numeric"
              clearable
              v-bind="numberField('priceMin')"
              data-testid="rental-filter-priceMin"
            />
            <VTextField
              v-model="draft.priceMax"
              :label="t(mobile ? 'priceMaxCompact' : 'priceMax')"
              type="number"
              min="0"
              inputmode="numeric"
              clearable
              v-bind="numberField('priceMax')"
              data-testid="rental-filter-priceMax"
            />
          </div>
          <p class="rental-search__hint">
            {{ t(mobile ? 'rentBudgetHintCompact' : 'rentBudgetHint') }}
          </p>
        </fieldset>
        <fieldset>
          <legend>{{ t('homeSearch') }}</legend>
          <div class="rental-search__fields">
            <VSelect
              v-model="draft.types"
              :items="typeItems"
              :label="t('type')"
              :placeholder="t('allTypes')"
              multiple
              chips
              closable-chips
              clearable
              v-bind="field"
              class="rental-search__wide"
              data-testid="rental-filter-type"
            />
            <!-- Dormitorios right under the type: on the phone it was the fourth field, below the
                 fold of the drawer, behind two exclusions few people use (2026-10-08). -->
            <VSelect
              v-model="draft.bedrooms"
              :items="bedroomItems"
              :label="t('bedrooms')"
              v-bind="field"
              data-testid="rental-filter-bedrooms"
            />
            <VSelect
              v-if="!closed"
              v-model="draft.sinceDays"
              :items="sinceDaysItems"
              :label="t('sinceDays')"
              v-bind="field"
              data-testid="rental-filter-sinceDays"
            />
            <VSelect
              v-model="draft.excludeTypes"
              :items="typeItems"
              :label="t('excludeTypes')"
              multiple
              chips
              closable-chips
              clearable
              v-bind="field"
              class="rental-search__wide"
              data-testid="rental-filter-excludeTypes"
            />
            <VSelect
              v-model="draft.sharedLiving"
              :items="sharedLivingItems"
              :label="t('sharedLiving')"
              v-bind="field"
              class="rental-search__wide"
              data-testid="rental-filter-sharedLiving"
            />
            <VSelect
              v-model="draft.term"
              :items="termItems"
              :label="t('term')"
              v-bind="field"
              data-testid="rental-filter-term"
            />
            <VSelect
              v-model="furnitureChoice"
              :items="furnitureItems"
              :label="t('furniture')"
              v-bind="field"
              data-testid="rental-filter-furniture"
            />
          </div>
          <VCheckbox
            v-if="draft.bedrooms !== null && draft.bedrooms > 0"
            v-model="draft.bedroomsExact"
            :label="t('exactBedrooms')"
            hide-details
            density="compact"
            color="primary"
          />
          <VCheckbox
            v-if="!closed"
            v-model="draft.priceDropped"
            :label="t('priceDropped')"
            hide-details
            density="compact"
            color="primary"
            data-testid="rental-filter-priceDropped"
          />
          <p v-if="draft.types.includes('vivienda')" class="rental-search__hint">
            {{ t('homesHint') }}
          </p>
          <p v-if="draft.sinceDays" class="rental-search__hint">{{ t('sinceDaysHint') }}</p>
          <p v-if="draft.excludeTypes.length" class="rental-search__hint">
            {{ t('excludeTypesHint') }}
          </p>
          <p v-if="draft.sharedLiving" class="rental-search__hint">{{ t('sharedLivingHint') }}</p>
          <p v-if="draft.term" class="rental-search__hint">{{ t('termHint') }}</p>
          <p v-if="furnitureChoice" class="rental-search__hint">{{ t('furnitureHint') }}</p>
        </fieldset>
        <!-- Los seis grupos plegables: un VExpansionPanels `multiple` (cada uno se abre aparte) y
             `eager` (los campos están en el DOM aunque el grupo esté cerrado: la validación nativa
             y `revealInvalidField` los encuentran). En el cajón del celular `eager` se prende
             recién después de pintarlo (`groupsEager`): construir los seis grupos cerrados dentro
             del toque costaba ~1,4 s antes del primer cuadro en un teléfono medio. -->
        <VExpansionPanels
          v-model="openGroups"
          multiple
          :eager="groupsEager"
          class="rental-search__groups"
        >
          <VExpansionPanel value="costs" data-filter-group="costs">
            <VExpansionPanelTitle data-testid="rental-costs-toggle">
              <span class="rental-search__title">
                {{ t('totalAndExpenses') }}
                <span v-if="costSummary" class="rental-search__selected">{{ costSummary }}</span>
              </span>
            </VExpansionPanelTitle>
            <VExpansionPanelText>
              <div class="rental-search__fields">
                <VTextField
                  v-model="draft.monthlyMax"
                  :label="t('monthlyMax')"
                  type="number"
                  min="0"
                  inputmode="numeric"
                  clearable
                  v-bind="numberField('monthlyMax')"
                  data-testid="rental-filter-monthlyMax"
                  class="rental-search__wide"
                />
                <VTextField
                  v-model="draft.expensesMax"
                  :label="t('expensesMax')"
                  type="number"
                  min="0"
                  inputmode="numeric"
                  clearable
                  v-bind="numberField('expensesMax')"
                  data-testid="rental-filter-expensesMax"
                  class="rental-search__wide"
                />
              </div>
              <p class="rental-search__hint">{{ t('monthlyHint') }}</p>
              <VCheckbox
                v-model="noExpenses"
                :label="t('noExpenses')"
                hide-details
                density="compact"
                color="primary"
              />
              <VCheckbox
                v-model="draft.withExpenses"
                :label="t('expensesKnown')"
                hide-details
                density="compact"
                color="primary"
              />
              <VCheckbox
                v-model="draft.hideStayPrices"
                :label="t('hideStayPrices')"
                hide-details
                density="compact"
                color="primary"
                data-testid="rental-filter-hideStayPrices"
              />
              <p v-if="draft.hideStayPrices" class="rental-search__hint">
                {{ t('hideStayPricesHint') }}
              </p>
            </VExpansionPanelText>
          </VExpansionPanel>
          <VExpansionPanel id="rental-advanced" value="advanced" data-filter-group="advanced">
            <VExpansionPanelTitle data-testid="rental-advanced-toggle">
              <span class="rental-search__title">
                {{ t('features') }}
                <span v-if="featureSummary" class="rental-search__selected">{{
                  featureSummary
                }}</span>
              </span>
            </VExpansionPanelTitle>
            <VExpansionPanelText>
              <div class="rental-search__fields">
                <VSelect
                  v-model="draft.bathrooms"
                  :items="bathroomItems"
                  :label="t('bathrooms')"
                  v-bind="field"
                  class="rental-search__wide"
                />
                <VTextField
                  v-model="draft.areaMin"
                  :label="t('areaMin')"
                  type="number"
                  min="0"
                  inputmode="numeric"
                  clearable
                  v-bind="numberField('areaMin')"
                  data-testid="rental-filter-areaMin"
                />
                <VTextField
                  v-model="draft.areaMax"
                  :label="t('areaMax')"
                  type="number"
                  min="0"
                  inputmode="numeric"
                  clearable
                  v-bind="numberField('areaMax')"
                  data-testid="rental-filter-areaMax"
                />
                <VTextField
                  v-model="draft.q"
                  :label="t('text')"
                  maxlength="80"
                  clearable
                  v-bind="field"
                  class="rental-search__wide"
                />
                <VTextField
                  v-model="excludeWordsText"
                  :label="t('excludeWords')"
                  maxlength="400"
                  clearable
                  v-bind="field"
                  class="rental-search__wide"
                  data-testid="rental-filter-excludeWords"
                />
              </div>
              <p class="rental-search__hint">{{ t('excludeWordsHint') }}</p>
              <div class="rental-search__checks">
                <VCheckbox
                  v-model="draft.pets"
                  :label="t('pets')"
                  hide-details
                  density="compact"
                  color="primary"
                />
                <VCheckbox
                  v-model="draft.parking"
                  :label="t('parking')"
                  hide-details
                  density="compact"
                  color="primary"
                />
              </div>
              <!-- Sólo el 7,9 % de los avisos declara mascotas (8/11/2026): marcarlo deja afuera al resto
               sin que la página lo dijera. La línea nombra el filtro: en la misma fila está también
               "Con garaje", y un "lo" suelto se leía como si fuera ése. -->
              <p class="rental-search__hint" data-testid="rental-filter-declared-hint">
                {{ t('petsDeclaredHint') }}
              </p>
              <VSelect
                v-model="draft.amenities"
                :items="amenityItems"
                :label="t('amenities')"
                v-bind="field"
                multiple
                chips
                closable-chips
                clearable
                class="mt-2"
                data-testid="rental-filter-amenities"
              />
              <p class="rental-search__hint">{{ t('amenitiesHint') }}</p>
              <!-- Lo que sólo está escrito en el texto del aviso (utils/advertFacts.ts). -->
              <DirectoryAdvertFactsFields
                v-model:dice="says"
                :claims="ADVERT_CLAIMS"
                class="mt-4"
              />
            </VExpansionPanelText>
          </VExpansionPanel>
          <VExpansionPanel value="conditions" data-filter-group="conditions">
            <VExpansionPanelTitle data-testid="rental-conditions-toggle">
              <span class="rental-search__title">
                {{ t('conditions') }}
                <span v-if="conditionSummary" class="rental-search__selected">{{
                  conditionSummary
                }}</span>
              </span>
            </VExpansionPanelTitle>
            <VExpansionPanelText>
              <VCheckbox
                v-model="draft.owner"
                :label="t('owner')"
                hide-details
                density="compact"
                color="primary"
              />
              <VSelect
                v-model="draft.guarantees"
                :items="guaranteeItems"
                :label="t('guarantee')"
                v-bind="field"
                multiple
                chips
                closable-chips
                clearable
              />
              <p class="rental-search__hint" data-testid="rental-filter-conditions-hint">
                {{ t('conditionsDeclaredHint') }} {{ t('guaranteeHint') }}
              </p>
            </VExpansionPanelText>
          </VExpansionPanel>
          <VExpansionPanel value="services" data-filter-group="services">
            <VExpansionPanelTitle data-testid="rental-services-toggle">
              <span class="rental-search__title">
                {{ t('neighborhoodServices') }}
                <span v-if="serviceSummary" class="rental-search__selected">{{
                  serviceSummary
                }}</span>
              </span>
            </VExpansionPanelTitle>
            <VExpansionPanelText>
              <p class="rental-search__hint rental-search__hint--lead">{{ t('servicesHint') }}</p>
              <ul
                class="rental-search__services cu-list-reset"
                data-testid="rental-filter-services"
              >
                <li
                  v-for="option in serviceOptions"
                  :key="option.attribute"
                  class="rental-search__service"
                  :class="{ 'rental-search__service--off': !serviceRange(option) }"
                  :data-testid="`rental-service-${option.attribute}`"
                >
                  <div class="rental-search__service-head">
                    <span
                      :id="`rental-service-${option.attribute}-name`"
                      class="rental-search__service-name"
                      >{{ t(`service-${option.attribute}`) }}</span
                    >
                    <span
                      class="rental-search__service-limit"
                      :data-testid="`rental-service-${option.attribute}-limit`"
                      >{{ serviceLimit(option) }}</span
                    >
                  </div>
                  <template v-if="serviceRange(option)">
                    <VSlider
                      :model-value="serviceValue(option)"
                      :min="serviceRange(option)!.min"
                      :max="serviceRange(option)!.max"
                      :step="1"
                      :ticks="serviceTicks(option)"
                      show-ticks="always"
                      tick-size="3"
                      track-size="3"
                      thumb-size="16"
                      hide-details
                      density="compact"
                      color="primary"
                      class="rental-search__service-slider"
                      :aria-labelledby="`rental-service-${option.attribute}-name`"
                      :data-testid="`rental-service-${option.attribute}-slider`"
                      @update:model-value="setServiceMax(option, $event)"
                    />
                    <p class="rental-search__service-note">
                      <span :data-testid="`rental-service-${option.attribute}-keeps`">{{
                        serviceKeeps(option)
                      }}</span>
                      <VBtn
                        v-if="option.low !== null"
                        variant="text"
                        color="primary"
                        size="small"
                        :data-testid="`rental-service-${option.attribute}-third`"
                        @click="setServiceMax(option, Math.floor(option.low))"
                      >
                        {{ t('serviceThird', { n: serviceNumber(Math.floor(option.low)) }) }}
                      </VBtn>
                    </p>
                    <p
                      v-if="serviceFootnote(option)"
                      class="rental-search__service-note rental-search__service-note--foot"
                      :data-testid="`rental-service-${option.attribute}-foot`"
                    >
                      {{ serviceFootnote(option) }}
                    </p>
                  </template>
                </li>
              </ul>
              <p v-if="servicesMounted && serviceFilters.error.value" class="rental-search__hint">
                {{ t('servicesUnavailable') }}
              </p>
              <NuxtLink
                :to="localePath('/barrios-alquileres-uruguay')"
                class="rental-search__link"
                >{{ t('servicesMap') }}</NuxtLink
              >
            </VExpansionPanelText>
          </VExpansionPanel>
          <VExpansionPanel value="source" data-filter-group="source">
            <VExpansionPanelTitle data-testid="rental-source-toggle">
              <span class="rental-search__title">
                {{ t('sourceAndAvailability') }}
                <span v-if="sourceSummary" class="rental-search__selected">{{
                  sourceSummary
                }}</span>
              </span>
            </VExpansionPanelTitle>
            <VExpansionPanelText>
              <PropertyAgencyFilter v-model="draft.agency" />
              <div class="rental-search__fields">
                <VSelect
                  v-model="draft.source"
                  :items="sourceItems"
                  :label="t('source')"
                  v-bind="field"
                  class="rental-search__wide"
                />
                <VSelect
                  v-if="!draft.source"
                  v-model="draft.excludeSources"
                  :items="excludeSourceItems"
                  :label="t('excludeSources')"
                  multiple
                  chips
                  closable-chips
                  clearable
                  v-bind="field"
                  class="rental-search__wide"
                  data-testid="rental-filter-excludeSources"
                />
                <VSelect
                  v-model="draft.currency"
                  :items="currencyItems"
                  :label="t('currency')"
                  v-bind="field"
                  class="rental-search__wide"
                />
                <VSelect
                  v-if="!closed"
                  v-model="draft.availability"
                  :items="availabilityItems"
                  :label="availabilityCopy.filter"
                  v-bind="field"
                  class="rental-search__wide"
                />
              </div>
              <p v-if="!draft.source && draft.excludeSources.length" class="rental-search__hint">
                {{ t('excludeSourcesHint') }}
              </p>
              <p v-if="!closed" class="rental-search__hint">{{ availabilityCopy.filterHint }}</p>
              <VCheckbox
                v-model="draft.multi"
                :label="t('multi')"
                hide-details
                density="compact"
                color="primary"
              />
            </VExpansionPanelText>
          </VExpansionPanel>
          <VExpansionPanel value="nearby" data-filter-group="nearby">
            <VExpansionPanelTitle data-testid="rental-nearby-toggle">
              <span class="rental-search__title">
                {{ t('nearby') }}
                <span v-if="nearbySummary" class="rental-search__selected">{{
                  nearbySummary
                }}</span>
              </span>
            </VExpansionPanelTitle>
            <VExpansionPanelText>
              <div class="rental-search__fields">
                <VSelect
                  v-model="institution"
                  :items="mutualistaItems"
                  :label="t('institution')"
                  clearable
                  v-bind="field"
                  class="rental-search__wide"
                  @update:model-value="draft.sedes = []"
                />
                <VSelect
                  v-model="draft.sedes"
                  :items="sedeItems"
                  :label="t('branches')"
                  v-bind="field"
                  :disabled="!institution"
                  multiple
                  chips
                  closable-chips
                  clearable
                  class="rental-search__wide"
                />
              </div>
              <VSlider
                v-model="draft.radioKm"
                :label="t('radius', { n: serviceNumber(draft.radioKm) })"
                :min="0.3"
                :max="5"
                :step="0.1"
                :disabled="!draft.sedes.length"
                hide-details
                class="mt-4"
              />
              <p class="rental-search__hint">{{ t('nearbyHint') }}</p>
            </VExpansionPanelText>
          </VExpansionPanel>
        </VExpansionPanels>
        <p class="rental-search__hint">{{ t('knownHint') }}</p>
      </div>
      <footer class="rental-search__footer">
        <p v-if="hasErrors" class="rental-search__error" role="alert">{{ t('fixFields') }}</p>
        <VBtn variant="text" data-testid="rental-filters-reset" @click="reset">{{
          t('clearDraft')
        }}</VBtn>
        <VBtn color="primary" type="submit" data-testid="rental-filters-apply" :loading="pending">{{
          t(mobile ? 'applyFilters' : 'search')
        }}</VBtn>
      </footer>
    </form>
  </component>
</template>

<script setup lang="ts">
import { rentalAvailabilityCopy } from '~/utils/rentalAvailabilityMessages'
import { VDialog, VSlider } from 'vuetify/components'
import { VAutocomplete } from '~/pickers/VAutocomplete'
import {
  ADVERT_CLAIM_LABELS,
  RENTAL_ADVERT_CLAIMS,
  type AdvertClaim,
  type AdvertFilterClaims,
} from '~/utils/advertFacts'
import { rentalMessages } from '~/utils/rentalMessages'
import {
  RENTAL_GUARANTEE_PUBLISHED,
  RENTAL_SINCE_DAYS,
  RENTAL_SOURCE_LABEL,
  normalizeRentalQuery,
  rentalTextMatches,
  type RentalFacetValue,
  type RentalQuery,
} from '~/utils/rentals'
import { MUTUALISTA_SEDES, mutualistasConSede } from '~/utils/mutualistaSedes'
import { RENTAL_AMENITIES } from '~/utils/rentalAmenities'
import ZonesPicker from './zones/Picker.vue'
import type {
  RentalServiceFilterOption,
  RentalZonePreferences,
  RentalZoneUtilitiesMeta,
} from '~/utils/rentalZoneTypes'
import {
  RENTAL_POWER_MIN_DAYS,
  RENTAL_POWER_PRELIMINARY_DAYS,
  RENTAL_SERVICE_FILTERS,
  URSEA_URBAN_DENSE_MINUTES_PER_MONTH,
} from '~/utils/rentalZoneServices'

const props = withDefaults(
  defineProps<{
    query: RentalQuery
    departments: RentalFacetValue[]
    neighborhoods: RentalFacetValue[]
    pending: boolean
    mobile?: boolean
    open?: boolean
  }>(),
  { mobile: false, open: false }
)
const emit = defineEmits<{
  search: [query: RentalQuery]
  clear: []
  department: [department: string]
  'update:open': [open: boolean]
  closed: []
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalMessages })
/** Los filtros propios de lo que ya no se ofrece, si la página es ésa (composables/useClosedMode.ts). */
const closed = useClosed()
const availabilityCopy = computed(() => rentalAvailabilityCopy(locale.value))
const availabilityItems = computed(() =>
  ['all', 'hide_multiple', 'hide_any'].map(value => ({
    value,
    title: availabilityCopy.value[value as 'all' | 'hide_multiple' | 'hide_any'],
  }))
)
const dialogHeading = ref<HTMLElement | null>(null)
// Sólo el cajón del celular es un popup: Atrás lo cierra como la cruz, sin aplicar el borrador.
useOverlayHistory(() => props.open, {
  close: () => emit('update:open', false),
  enabled: () => props.mobile,
})
// The six collapsible groups. On desktop a group starts open when the query already uses it; on
// mobile every group starts closed and its title shows what is active.
type FilterGroup = 'costs' | 'advanced' | 'conditions' | 'services' | 'source' | 'nearby'
const initialGroups: Record<FilterGroup, boolean> = {
  advanced: Boolean(
    props.query.q ||
    props.query.bathrooms !== null ||
    props.query.areaMin !== null ||
    props.query.areaMax !== null ||
    props.query.parking ||
    props.query.pets ||
    props.query.amenities.length ||
    props.query.dice?.length ||
    props.query.excludeWords?.length
  ),
  costs:
    props.query.monthlyMax !== null ||
    props.query.expensesMax !== null ||
    props.query.withExpenses ||
    Boolean(props.query.hideStayPrices),
  conditions: Boolean(props.query.guarantees.length || props.query.owner),
  source: Boolean(
    props.query.source ||
    props.query.excludeSources?.length ||
    props.query.agency ||
    props.query.currency ||
    props.query.availability !== 'all' ||
    props.query.multi
  ),
  nearby: Boolean(props.query.sedes.length),
  services: Boolean(props.query.servicios?.length),
}
const openGroups = ref<FilterGroup[]>(
  props.mobile
    ? []
    : (Object.keys(initialGroups) as FilterGroup[]).filter(group => initialGroups[group])
)
function openGroup(group: FilterGroup) {
  if (!openGroups.value.includes(group)) openGroups.value = [...openGroups.value, group]
}
const localePath = useLocalePath()
// Which neighbourhood-service filters exist right now; loaded on the client, never blocks the form.
const serviceFilters = useFetch<{
  options: RentalServiceFilterOption[]
  meta: RentalZoneUtilitiesMeta | null
}>('/api/rentals/service-filters', { key: 'rental-service-filters', server: false, lazy: true })
// SSR renders every option without its slider; the fetched state only applies after mount, or a
// response that lands before this subtree hydrates would add controls under Vue's feet.
const servicesMounted = ref(false)
onMounted(() => {
  servicesMounted.value = true
})
const serviceOptions = computed<RentalServiceFilterOption[]>(
  () =>
    (servicesMounted.value ? serviceFilters.data.value?.options : undefined) ??
    RENTAL_SERVICE_FILTERS.map(attribute => ({
      attribute,
      available: false,
      status: 'unavailable' as const,
      low: null,
      high: null,
      zones: 0,
      values: [],
    }))
)
const serviceNumber = (value: number) =>
  new Intl.NumberFormat(locale.value, { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value)
/**
 * Each attribute is a maximum the listing's official area must stay under, moved on a slider that
 * spans the real spread between areas; parked at the top it means "no limit" and leaves the URL. A
 * checkbox could only offer the best third, which is a bound someone else chose.
 */
// The edge caches /service-filters for minutes: right after a deploy the new page can still get a
// payload without `values`, and that must read as "no slider yet", never as a render error.
const serviceValues = (option: RentalServiceFilterOption): number[] =>
  Array.isArray(option.values) ? option.values : []
const serviceRange = (option: RentalServiceFilterOption) => {
  const values = serviceValues(option)
  return option.available && values.length
    ? { min: Math.floor(values[0]!), max: Math.ceil(values[values.length - 1]!) }
    : null
}
const serviceSelection = (option: RentalServiceFilterOption) =>
  draft.value.servicios?.find(selection => selection.attribute === option.attribute)
/** A bare selection (older link, MCP) sits at the best third's bound, which is what it means. */
const serviceMax = (option: RentalServiceFilterOption) => {
  const selection = serviceSelection(option)
  if (!selection) return null
  if (selection.max !== null) return selection.max
  return option.low !== null ? Math.floor(option.low) : null
}
const serviceValue = (option: RentalServiceFilterOption) => {
  const range = serviceRange(option)
  const max = serviceMax(option)
  if (!range) return 0
  return max === null ? range.max : Math.min(range.max, Math.max(range.min, max))
}
/** Tick marks at the tercile bounds, so the slider still shows where "the best third" ends. */
const serviceTicks = (option: RentalServiceFilterOption) =>
  [option.low, option.high]
    .filter((value): value is number => value !== null)
    .map(value => Math.round(value))
function setServiceMax(option: RentalServiceFilterOption, value: number) {
  const range = serviceRange(option)
  if (!range) return
  const rest = (draft.value.servicios ?? []).filter(
    selection => selection.attribute !== option.attribute
  )
  const bounded = Math.round(value)
  draft.value.servicios =
    bounded >= range.max
      ? rest
      : RENTAL_SERVICE_FILTERS.flatMap(attribute =>
          attribute === option.attribute
            ? [{ attribute, max: Math.max(range.min, bounded) }]
            : rest.filter(selection => selection.attribute === attribute)
        )
}
/** What the current bound reads as: the exact limit with its unit, or that there is none. */
function serviceLimit(option: RentalServiceFilterOption) {
  if (option.attribute === 'luz' && option.status === 'collecting' && powerCollecting.value)
    return t('serviceMeasuring', powerCollecting.value)
  if (!serviceRange(option)) return t('serviceNoData')
  const max = serviceMax(option)
  return max === null
    ? t('serviceUnlimited')
    : t(`serviceLimit-${option.attribute}`, { n: serviceNumber(max) })
}
/** How many areas the bound keeps, counted on the same values the server filters by. */
function serviceKeeps(option: RentalServiceFilterOption) {
  const range = serviceRange(option)
  const max = serviceMax(option)
  const values = serviceValues(option)
  if (!range) return ''
  if (max === null)
    return t('serviceRange', {
      min: serviceNumber(values[0]!),
      max: serviceNumber(values[values.length - 1]!),
      zones: values.length,
    })
  return t('serviceKeeps', {
    kept: values.filter(value => value <= max).length,
    zones: values.length,
  })
}
/**
 * Power is the one layer with a provisional stage (our own ledger, published from a few days with a
 * label) and the one with a public benchmark: URSEA's semester target for dense urban areas, so the
 * reader can tell whether "12 min a month" is a lot. Nobody publishes cuts per barrio (2026-09-21).
 */
function serviceFootnote(option: RentalServiceFilterOption) {
  if (option.attribute !== 'luz') return ''
  const power = servicesMounted.value ? serviceFilters.data.value?.meta?.power : undefined
  return [
    option.status === 'preliminary' && power
      ? t('serviceProvisional', {
          days: serviceNumber(Math.floor(power.observedDays)),
          min: RENTAL_POWER_MIN_DAYS,
        })
      : '',
    t('serviceLuzBenchmark', { n: URSEA_URBAN_DENSE_MINUTES_PER_MONTH }),
  ]
    .filter(Boolean)
    .join(' · ')
}
const powerCollecting = computed(() => {
  const power = servicesMounted.value ? serviceFilters.data.value?.meta?.power : undefined
  return power?.status === 'collecting' && power.observedFrom
    ? {
        date: new Intl.DateTimeFormat(dateLocale(locale.value), {
          dateStyle: 'long',
          timeZone: 'UTC',
        }).format(new Date(power.observedFrom)),
        days: serviceNumber(Math.floor(power.observedDays)),
        // The slider unlocks on the provisional threshold, so that is the wait worth announcing.
        min: RENTAL_POWER_PRELIMINARY_DAYS,
      }
    : null
})
// Pantalla completa que sube desde abajo en el teléfono, cajón de fin de línea en la tablet: la
// forma, la transición y el arreglo del teclado (ventana visual) son los mismos del panel de los
// directorios y viven en composables/useFilterDrawer.ts. Acá queda lo propio: ids, Atrás, scroll.
const { drawerProps } = useFilterDrawer(() => props.mobile && props.open)
const dialogProps = computed(() =>
  props.mobile
    ? {
        ...drawerProps.value,
        modelValue: props.open,
        // Vuetify's default 'block' writes scroll variables on <html>, which every element
        // inherits: two to three full-page style recalculations, ~0.6 s per open on a phone.
        // The background is locked with `overflow: hidden` on <body> instead (lockPageScroll),
        // which nothing inherits; the drawer's own list already contains its overscroll.
        // Sólo acá a propósito: se midió sobre el DOM de esta página (cientos de avisos, el mapa);
        // el panel de los directorios se queda con el `block` y el velo de Vuetify.
        scrollStrategy: 'none' as const,
        // Atrás lo cierra useOverlayHistory (arriba); el de Vuetify sólo ve las del router.
        closeOnBack: false,
        class: [drawerProps.value.class, 'rental-filters-drawer'],
        id: 'rental-mobile-filters-dialog',
        'data-testid': 'rental-mobile-filters-dialog',
        'aria-labelledby': 'rental-filters-title',
      }
    : {}
)
// Mobile drawer: the closed groups are built after the drawer has painted, then stay built.
// The sidebar shows them at once, so there they are always eager (Vuetify renders the server
// pass at the narrowest width, so `mobile` can turn false only after mounting).
const groupsEager = ref(!props.mobile)
watch(
  () => props.mobile,
  mobile => {
    if (!mobile) groupsEager.value = true
  }
)
function buildGroupsAfterPaint() {
  if (groupsEager.value) return
  requestAnimationFrame(() => setTimeout(() => (groupsEager.value = true)))
}
let lockedOverflow: string | null = null
function lockPageScroll(lock: boolean) {
  const body = document.body
  if (lock && lockedOverflow === null) {
    lockedOverflow = body.style.overflow
    body.style.overflow = 'hidden'
  } else if (!lock && lockedOverflow !== null) {
    body.style.overflow = lockedOverflow
    lockedOverflow = null
  }
}
function focusDialogHeading() {
  if (dialogHeading.value?.closest('form')?.contains(document.activeElement)) return
  dialogHeading.value?.focus({ preventScroll: true })
}
/** The form always holds the exclusions, even when a hand-built query left them out. */
type RentalDraft = RentalQuery &
  Required<
    Pick<
      RentalQuery,
      | 'excludeNeighborhoods'
      | 'excludeTypes'
      | 'excludeSources'
      | 'excludeWords'
      | 'sharedLiving'
      | 'hideStayPrices'
      | 'unfurnished'
      | 'term'
    >
  >
const copy = (query: RentalQuery): RentalDraft => ({
  ...query,
  types: [...query.types],
  neighborhoods: [...query.neighborhoods],
  excludeNeighborhoods: [...(query.excludeNeighborhoods ?? [])],
  excludeTypes: [...(query.excludeTypes ?? [])],
  excludeSources: [...(query.excludeSources ?? [])],
  excludeWords: [...(query.excludeWords ?? [])],
  sharedLiving: query.sharedLiving ?? '',
  hideStayPrices: Boolean(query.hideStayPrices),
  unfurnished: Boolean(query.unfurnished),
  term: query.term ?? '',
  sinceDays: query.sinceDays ?? null,
  priceDropped: query.priceDropped ?? false,
  guarantees: [...query.guarantees],
  amenities: [...query.amenities],
  dice: [...(query.dice ?? [])],
  sedes: [...query.sedes],
  servicios: (query.servicios ?? []).map(selection => ({ ...selection })),
})
const draft = ref(copy(props.query))
/** Un alquiler no se paga con una entrega: sólo lo que dice el aviso. */
const ADVERT_CLAIMS: AdvertFilterClaims = { pay: [], says: RENTAL_ADVERT_CLAIMS }
const says = computed<string[]>({
  get: () => draft.value.dice,
  set: picked => (draft.value.dice = picked as AdvertClaim[]),
})
const directoryZones = computed<RentalZonePreferences>(() => {
  const zones = (names: string[]) =>
    draft.value.department
      ? names.map(neighborhood => ({ department: draft.value.department, neighborhood }))
      : []
  return {
    mode: 'only',
    include: zones(draft.value.neighborhoods),
    exclude: zones(draft.value.excludeNeighborhoods),
  }
})
// Typed as text and read only on submit: splitting on every keystroke would eat the comma the
// person is typing. The query's own parser decides what counts as a word.
const excludeWordsText = ref(draft.value.excludeWords.join(', '))
const parseExcludeWords = (text: string | null) =>
  normalizeRentalQuery({ sinPalabras: text ?? '' }).excludeWords ?? []
watch(
  () => draft.value.excludeWords,
  words => {
    if (parseExcludeWords(excludeWordsText.value).join(',') !== words.join(','))
      excludeWordsText.value = words.join(', ')
  }
)
function applyZones(zones: RentalZonePreferences) {
  const first = zones.include[0] ?? zones.exclude[0]
  if (first) draft.value.department = first.department
  draft.value.neighborhoods = zones.include.map(zone => zone.neighborhood)
  draft.value.neighborhood = zones.include.length === 1 ? zones.include[0]!.neighborhood : ''
  draft.value.excludeNeighborhoods = zones.exclude.map(zone => zone.neighborhood)
}
const institution = ref(
  MUTUALISTA_SEDES.find(s => s.osmId === props.query.sedes[0])?.mutualista || ''
)
watch(
  () => props.open,
  open => {
    if (!import.meta.client) return
    lockPageScroll(open && props.mobile)
    if (!open) return
    if (props.mobile) buildGroupsAfterPaint()
    draft.value = copy(props.query)
    // Keep the user's open/closed groups. Active criteria remain visible in each group's title.
    institution.value =
      MUTUALISTA_SEDES.find(s => s.osmId === props.query.sedes[0])?.mutualista || ''
  }
)
onBeforeUnmount(() => {
  if (!import.meta.client) return
  lockPageScroll(false)
})
watch(
  () => props.query,
  query => {
    draft.value = copy(query)
    institution.value = MUTUALISTA_SEDES.find(s => s.osmId === query.sedes[0])?.mutualista || ''
  }
)
watch(
  () => draft.value.department,
  department => emit('department', department)
)
const field = { variant: 'outlined', density: 'comfortable', hideDetails: true } as const
const departments = computed(() => [
  { title: t('country'), value: '' },
  ...Array.from(
    new Set([...props.departments.map(f => f.value), draft.value.department].filter(Boolean))
  ).map(value => ({ title: value, value })),
])
const neighborhoods = computed(() =>
  Array.from(
    new Set([
      ...props.neighborhoods.map(f => f.value),
      ...draft.value.neighborhoods,
      ...draft.value.excludeNeighborhoods,
    ])
  ).map(value => ({ title: value, value }))
)
// A barrio already chosen to include is not offered to exclude (the query would drop it anyway).
const excludeNeighborhoodItems = computed(() =>
  neighborhoods.value.filter(item => !draft.value.neighborhoods.includes(item.value))
)
const termItems = computed(() => [
  { title: t('termAny'), value: '' },
  { title: t('termAnnual'), value: 'anual' },
  { title: t('termWinter'), value: 'invernal' },
])
const furnitureItems = computed(() => [
  { title: t('furnitureAny'), value: '' },
  { title: t('furnished'), value: 'con' },
  { title: t('unfurnished'), value: 'sin' },
])
/** Una sola elección sobre dos banderas de la consulta: `furnished=1` o `sinMuebles=1`. */
const furnitureChoice = computed<'' | 'con' | 'sin'>({
  get: () => (draft.value.furnished ? 'con' : draft.value.unfurnished ? 'sin' : ''),
  set: value => {
    draft.value.furnished = value === 'con'
    draft.value.unfurnished = value === 'sin'
  },
})
const sharedLivingItems = computed(() => [
  { title: t('sharedLivingShow'), value: '' },
  { title: t('sharedLivingHide'), value: 'ocultar' },
  { title: t('sharedLivingOnly'), value: 'solo' },
])
const excludeSourceItems = computed(() =>
  Object.entries(RENTAL_SOURCE_LABEL).map(([value, title]) => ({ title, value }))
)
const typeItems = computed(() => [
  { title: t('homes'), value: 'vivienda' },
  { title: t('offices'), value: 'oficina' },
  { title: t('commercials'), value: 'local' },
  { title: t('garages'), value: 'garaje' },
  ...Object.entries({
    apartamento: 'apartment',
    casa: 'house',
    habitacion: 'room',
    terreno: 'land',
    otro: 'other',
  }).map(([value, label]) => ({ title: t(label), value })),
])
const bedroomItems = computed(() => [
  { title: t('any'), value: null },
  { title: t('studio'), value: 0 },
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(value => ({
    title: draft.value.bedroomsExact ? String(value) : t('atLeast', { n: value }),
    value,
  })),
])
const sinceDaysItems = computed(() => [
  { title: t('sinceAny'), value: null },
  ...RENTAL_SINCE_DAYS.map(value => ({
    title: value === 1 ? t('sinceYesterday') : t('sinceLastDays', { n: value }),
    value,
  })),
])
const bathroomItems = computed(() => [
  { title: t('any'), value: null },
  ...[1, 2, 3].map(value => ({ title: t('atLeast', { n: value }), value })),
])
const currencyItems = computed(() => [
  { title: t('any'), value: '' },
  { title: t('uyu'), value: 'UYU' },
  { title: t('usd'), value: 'USD' },
])
const sourceItems = computed(() => [
  { title: t('allSources'), value: '' },
  ...Object.entries(RENTAL_SOURCE_LABEL).map(([value, title]) => ({ title, value })),
])
const guaranteeItems = computed(() =>
  RENTAL_GUARANTEE_PUBLISHED.map(value => ({ title: t(value), value }))
)
const amenityItems = computed(() =>
  RENTAL_AMENITIES.map(value => ({ title: t(`amenity-${value}`), value }))
)
const mutualistaItems = mutualistasConSede()
const sedeItems = computed(() =>
  MUTUALISTA_SEDES.filter(s => s.mutualista === institution.value).map(s => ({
    title: `${s.nombre}${s.direccion ? ` · ${s.direccion}` : ''}`,
    value: s.osmId,
  }))
)
const noExpenses = computed({
  get: () => String(draft.value.expensesMax) === '0',
  set: value => {
    draft.value.expensesMax = value ? 0 : null
  },
})
const numericKeys = [
  'priceMin',
  'priceMax',
  'monthlyMax',
  'expensesMax',
  'areaMin',
  'areaMax',
] as const
type NumericKey = (typeof numericKeys)[number]
const present = (value: unknown) => value !== null && value !== undefined && value !== ''
const errors = computed(() => {
  const result: Partial<Record<NumericKey, string>> = {}
  for (const key of numericKeys) {
    const value = draft.value[key]
    if (
      present(value) &&
      (!/^\d+(?:\.\d+)?$/.test(String(value)) ||
        !Number.isFinite(Number(value)) ||
        Number(value) > Number.MAX_SAFE_INTEGER)
    )
      result[key] = t('invalidNumber')
    if (
      present(value) &&
      ['priceMax', 'monthlyMax', 'areaMax'].includes(key) &&
      Number(value) === 0
    )
      result[key] = t('positiveMaximum')
  }
  for (const [min, max] of [
    ['priceMin', 'priceMax'],
    ['areaMin', 'areaMax'],
  ] as const) {
    if (
      present(draft.value[min]) &&
      present(draft.value[max]) &&
      Number(draft.value[min]) > Number(draft.value[max])
    )
      result[max] = t('invalidRange')
  }
  return result
})
const hasErrors = computed(() => Object.keys(errors.value).length > 0)
const numberField = (key: NumericKey) => ({
  ...field,
  step: 'any',
  hideDetails: 'auto' as const,
  errorMessages: errors.value[key] || [],
})
const summary = (values: (string | false)[]) => values.filter(Boolean).join(' · ')
// Con separador de miles en el título del grupo («Total máximo: 25.000», no «25000»).
const amountSummary = (key: NumericKey) => {
  const value = draft.value[key]
  if (!present(value)) return false
  const amount = Number(value)
  return `${t(key)}: ${Number.isFinite(amount) ? serviceNumber(amount) : value}`
}
const costSummary = computed(() =>
  summary([
    amountSummary('monthlyMax'),
    noExpenses.value ? t('noExpenses') : amountSummary('expensesMax'),
    draft.value.withExpenses && t('expensesKnown'),
    Boolean(draft.value.hideStayPrices) && t('hideStayPrices'),
  ])
)
const excludedWords = computed(() => parseExcludeWords(excludeWordsText.value))
const featureSummary = computed(() =>
  summary([
    draft.value.pets && t('pets'),
    draft.value.parking && t('parking'),
    ...draft.value.amenities.map(value => t(`amenity-${value}`)),
    ...draft.value.dice.map(claim => ADVERT_CLAIM_LABELS[claim]),
    excludedWords.value.length > 0 && t('without', { items: excludedWords.value.join(', ') }),
    present(draft.value.bathrooms) &&
      `${t('bathrooms')}: ${t('atLeast', { n: draft.value.bathrooms })}`,
    amountSummary('areaMin'),
    amountSummary('areaMax'),
    draft.value.q && `${t('text')}: ${draft.value.q}`,
  ])
)
const conditionSummary = computed(() =>
  summary([draft.value.owner && t('owner'), ...draft.value.guarantees.map(value => t(value))])
)
const sourceSummary = computed(() =>
  summary([
    draft.value.agency && t('selectedAgency'),
    draft.value.source && RENTAL_SOURCE_LABEL[draft.value.source],
    !draft.value.source &&
      draft.value.excludeSources.length > 0 &&
      t('without', {
        items: draft.value.excludeSources.map(source => RENTAL_SOURCE_LABEL[source]).join(', '),
      }),
    draft.value.currency,
    draft.value.availability !== 'all' && availabilityCopy.value[draft.value.availability],
    draft.value.multi && t('multi'),
  ])
)
const serviceSummary = computed(() =>
  summary(
    (draft.value.servicios ?? []).map(({ attribute, max }) =>
      max === null
        ? t('serviceThirdChip', { item: t(`serviceChip-${attribute}`) })
        : t(`serviceMax-${attribute}`, { n: serviceNumber(max) })
    )
  )
)
const nearbySummary = computed(() =>
  draft.value.sedes.length
    ? `${t('branches')}: ${draft.value.sedes.length} · ${t('radius', { n: draft.value.radioKm })}`
    : ''
)
let invalidPending: HTMLInputElement | null = null
function revealInvalidField(event: Event) {
  // Native number validation runs before submit and fires `invalid` on every bad field, in order.
  // A closed panel hides its fields (display: none) and the browser cannot focus them: open the
  // first bad field's group and focus it once Vue has rendered the panel open.
  if (invalidPending) return
  const input = event.target as HTMLInputElement
  invalidPending = input
  const group = input.closest<HTMLElement>('[data-filter-group]')?.dataset.filterGroup
  if (group) openGroup(group as FilterGroup)
  nextTick(() => {
    invalidPending?.focus()
    invalidPending = null
  })
}
async function submit() {
  if (hasErrors.value) {
    const first = numericKeys.find(key => errors.value[key])
    // A collapsed invalid field must become reachable before moving focus to it.
    if (first === 'monthlyMax' || first === 'expensesMax') openGroup('costs')
    if (first === 'areaMin' || first === 'areaMax') openGroup('advanced')
    await nextTick()
    document
      .querySelector<HTMLInputElement>(`[data-testid="rental-filter-${first}"] input`)
      ?.focus()
    return
  }
  draft.value.excludeWords = excludedWords.value
  // Show what will be applied: a one-letter word or an eleventh one is dropped, not kept silently.
  excludeWordsText.value = excludedWords.value.join(', ')
  emit('search', copy(draft.value))
}
function reset() {
  closed?.clear()
  draft.value = copy(normalizeRentalQuery())
  excludeWordsText.value = ''
  institution.value = ''
  openGroups.value = []
  if (!props.mobile) emit('clear')
}
function clearNeighborhoods() {
  draft.value.neighborhoods = []
  draft.value.neighborhood = ''
  draft.value.excludeNeighborhoods = []
}
</script>

<style scoped>
.rental-search__wide {
  grid-column: 1 / -1;
}
.rental-search .rental-search__primary {
  margin-top: 0;
  border-top: 0;
}
.rental-search__groups {
  margin-top: 16px;
}
.rental-search__title {
  display: block;
  min-width: 0;
}
.rental-search__selected {
  display: block;
  margin-top: 4px;
  font-size: var(--cu-font-list);
  font-weight: 400;
  line-height: 1.5;
  overflow-wrap: anywhere;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.rental-search {
  display: flex;
  flex-direction: column;
  min-height: 0;
  max-width: 100%;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
}
.rental-search--sidebar {
  max-height: calc(100dvh - 160px);
}
.rental-search__link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: rgb(var(--v-theme-link));
  font-size: 0.875rem;
}
.rental-search__hint {
  margin: 12px 0 0;
  color: rgba(var(--v-theme-on-surface), 0.78);
  font-size: 0.8rem;
  line-height: 1.5;
}
.rental-search__hint--lead {
  margin: 0 0 8px;
}
.rental-search__services {
  display: grid;
  gap: 4px;
}
.rental-search__service {
  display: grid;
  gap: 0;
  padding-block: 8px 4px;
  line-height: 1.35;
}
.rental-search__service--off {
  padding-block: 8px;
}
.rental-search__service-head {
  display: grid;
  gap: 1px;
}
.rental-search__service-name {
  font-size: 0.875rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
}
.rental-search__service--off .rental-search__service-name {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rental-search__service-limit {
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-search__service-slider {
  /* The label lives in the head above; the control only needs its 44 px touch band. */
  margin-inline: 4px;
}
.rental-search__service-slider :deep(.v-slider-track__tick) {
  background: rgba(var(--v-theme-on-surface), 0.42);
}
/* The marks show where the terciles end; their numbers would sit on top of the note below. */
.rental-search__service-slider :deep(.v-slider-track__tick-label) {
  display: none;
}
.rental-search__service-note {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
  font-size: 0.75rem;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-search__service-note--foot {
  margin-top: 2px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rental-search__checks {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 24px;
}
/* Más aire arriba del título de cada grupo (32) que abajo (20): estaba al revés (20 y 32) y el
   título parecía cerrar el grupo anterior en vez de abrir el suyo. Abajo suma el margen de 12 del
   legend y el relleno de 8. */
fieldset {
  border: 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding: 8px 0;
  margin: 24px 0 0;
  min-width: 0;
}
legend {
  margin-bottom: 12px;
  padding-right: 12px;
  font-weight: 700;
}
.rental-search__fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.rental-search--dialog {
  height: 100%;
  border: 0;
  border-radius: 0;
}
.rental-search--dialog .rental-search__scroll {
  padding: 16px;
}
/* El mismo orden en el cajón, más apretado: 24 arriba del título, 16 abajo. */
.rental-search--dialog fieldset {
  padding-top: 4px;
  margin-top: 16px;
}
.rental-search--dialog .rental-search__footer {
  padding-top: 8px;
  padding-bottom: max(8px, env(safe-area-inset-bottom));
}
.rental-search--dialog .rental-search__footer > .v-btn {
  min-height: 44px;
}
.rental-search__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: 0 0 auto;
  padding: max(8px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) 8px
    max(16px, env(safe-area-inset-left));
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-search__header h2 {
  margin: 0;
}
.rental-search--sidebar .rental-search__header {
  padding: 16px;
}
.rental-search__scroll {
  flex: 1 1 auto;
  min-height: 0;
  padding: 20px max(16px, env(safe-area-inset-right)) 24px max(16px, env(safe-area-inset-left));
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior-y: contain;
  scroll-padding-block: 16px;
}
.rental-search--sidebar .rental-search__fields {
  grid-template-columns: minmax(0, 1fr);
}
.rental-search--sidebar .rental-search__checks {
  flex-direction: column;
  align-items: stretch;
  gap: 0;
}
.rental-search :deep(input) {
  font-size: var(--cu-font-body);
}
.rental-search :deep(.v-selection-control) {
  min-height: 44px;
}
/* El cuadrado del ícono arranca 5 px adentro de su caja: -4 lo alinea con el borde de los campos. */
.rental-search :deep(.v-checkbox) {
  margin-inline-start: -4px;
}
/* El cuadrado queda a 16 del campo de arriba, como un campo del otro. */
.rental-search__fields + .v-checkbox {
  margin-top: 4px;
}
.rental-search :deep(.v-autocomplete .v-field input) {
  /* Keep the search row stable when a tap moves focus to the next filter. */
  min-width: 64px;
}
.rental-search :deep(.v-autocomplete--chips .v-autocomplete__selection) {
  /* Let each row contain its 44px chip instead of Vuetify's fixed 24px box. */
  height: auto;
}
.rental-search :deep(.v-chip) {
  min-height: 44px;
}
.rental-search :deep(.v-chip__close) {
  flex: 0 0 44px;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  max-width: 44px;
  max-height: 44px;
}
.rental-search :deep(.v-selection-control .v-label) {
  white-space: normal;
  overflow-wrap: anywhere;
}
.rental-search__footer {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  padding: 12px max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
}
.rental-search__footer > .v-btn {
  min-height: 48px;
}
.rental-search--sidebar .rental-search__footer {
  /* 16 a los costados, como los campos: con 12 el botón se pasaba 4 px del borde de la columna. */
  padding: 12px 16px;
}
/* Con 16 a los costados «Buscar alquileres» necesita 174 px y en la columna de 304 le quedan 173:
   partía en dos renglones por menos de un píxel. 12 de relleno propio le deja 8 de margen. */
.rental-search--sidebar .rental-search__footer > .v-btn:last-child {
  padding-inline: 12px;
}
.rental-search__error {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.4;
  color: var(--cu-error-ink);
}
@media (max-width: 599px) {
  .rental-search__fields {
    grid-template-columns: 1fr;
  }
  .rental-search--dialog .rental-search__price-range {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
}
@media (max-width: 360px) {
  .rental-search--dialog :deep(.v-field-label:not(.v-field-label--floating)) {
    font-size: var(--cu-font-list);
  }
}
</style>

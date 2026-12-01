<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RENTAL_SOURCE_LABEL, totalMonthlyUyu, type RentalCurrency } from '~/utils/rentals'
import type { RentalSavedFavorite, RentalSavedOffer, RentalSavedState } from '~/utils/rentalSaved'
import { rentalSavedMessages } from '~/utils/rentalSavedMessages'
import { rentalPropertyPath } from '~/utils/rentalPresentation'
import {
  rentalSavedChange,
  rentalSavedChangeKeys,
  type RentalSavedChange,
  type RentalSavedCurrent,
} from '~/utils/rentalSavedChanges'
import RentalAlertButton from './RentalAlertButton.vue'

const props = defineProps<{ state: RentalSavedState; usdUyu: number }>()
const emit = defineEmits<{
  openSearch: [params: Record<string, string>]
  removeSearch: [id: string]
  removeFavorite: [key: string]
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalSavedMessages })
const selected = ref<string[]>([])
const showAll = ref(false)
let initialized = false

watch(
  () => props.state.favorites.map(favorite => favorite.key),
  keys => {
    selected.value = selected.value.filter(key => keys.includes(key))
    if (!initialized && keys.length) {
      selected.value = keys.slice(0, 4)
      initialized = true
    }
  },
  { immediate: true }
)

// Today's adverts of the saved properties, so each one can say what changed since it was saved.
// Only in the browser (the list itself lives there), and a failed read just shows no line.
const current = ref<Map<string, RentalSavedCurrent> | null>(null)
const savedKeys = computed(() => rentalSavedChangeKeys(props.state.favorites.map(f => f.key)))
async function loadCurrent() {
  if (!savedKeys.value.length) return
  try {
    const { items } = await $fetch<{ items: RentalSavedCurrent[] }>('/api/rentals/guardadas', {
      query: { keys: savedKeys.value.join(',') },
      retry: 0,
      timeout: 15_000,
    })
    current.value = new Map(items.map(item => [item.key, item]))
  } catch {
    current.value = null
  }
}
onMounted(loadCurrent)
watch(() => savedKeys.value.join(','), loadCurrent)

function change(favorite: RentalSavedFavorite): RentalSavedChange | null {
  return current.value ? rentalSavedChange(favorite, current.value.get(favorite.key)) : null
}
function changeLine(favorite: RentalSavedFavorite): string {
  const result = change(favorite)
  if (!result) return ''
  if (result.status === 'gone') return t('changeGone')
  if (result.status !== 'down' && result.status !== 'up') return ''
  return t(result.status === 'down' ? 'changeDown' : 'changeUp', {
    amount: money(Math.abs(result.to - result.from), result.currency),
    from: money(result.from, result.currency),
    to: money(result.to, result.currency),
  })
}

const shownFavorites = computed(() =>
  showAll.value ? props.state.favorites : props.state.favorites.slice(0, 6)
)
const compared = computed(() =>
  selected.value
    .map(key => props.state.favorites.find(favorite => favorite.key === key))
    .filter((favorite): favorite is RentalSavedFavorite => Boolean(favorite))
)
const numberLocale = computed(() =>
  locale.value.startsWith('en') ? 'en-US' : locale.value.startsWith('pt') ? 'pt-BR' : 'es-UY'
)

function choose(key: string, checked: unknown) {
  if (!checked) selected.value = selected.value.filter(value => value !== key)
  else if (!selected.value.includes(key) && selected.value.length < 4)
    selected.value = [...selected.value, key]
}

function money(amount: number | null, currency: RentalCurrency = 'UYU'): string {
  if (amount === null) return t('unknown')
  const formatted = new Intl.NumberFormat(numberLocale.value, {
    maximumFractionDigits: 0,
  }).format(amount)
  return `${currency === 'USD' ? 'U$S' : '$'} ${formatted}`
}

function savedDate(value: string): string {
  return new Intl.DateTimeFormat(numberLocale.value, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value))
}

/** Keep the compared rent, fees and total attached to the same saved advertisement. */
function comparedOffer(favorite: RentalSavedFavorite): RentalSavedOffer {
  const withTotal = favorite.offers.filter(
    offer => totalMonthlyUyu(offer, favorite.usdUyu) !== null
  )
  const candidates = withTotal.length ? withTotal : favorite.offers
  return candidates.reduce((best, offer) => {
    const score = totalMonthlyUyu(offer, favorite.usdUyu) ?? offer.priceUyu
    const bestScore = totalMonthlyUyu(best, favorite.usdUyu) ?? best.priceUyu
    return score < bestScore ? offer : best
  })
}

function expenseLabel(favorite: RentalSavedFavorite): string {
  const offer = comparedOffer(favorite)
  if (offer.commonExpenses === 0) return t('zeroExpenses')
  if (offer.commonExpenses === null || !offer.commonExpensesCurrency) return t('unknown')
  return money(offer.commonExpenses, offer.commonExpensesCurrency)
}

const comparisonRows = computed(() => [
  {
    label: t('location'),
    value: (favorite: RentalSavedFavorite) =>
      [favorite.neighborhood, favorite.department].filter(Boolean).join(', ') || t('unknown'),
  },
  {
    label: t('rent'),
    value: (favorite: RentalSavedFavorite) => {
      const offer = comparedOffer(favorite)
      return money(offer.price, offer.currency)
    },
  },
  { label: t('expenses'), value: expenseLabel },
  {
    label: t('monthly'),
    value: (favorite: RentalSavedFavorite) => money(favorite.monthlyTotalUyu),
    highlight: true,
  },
  {
    label: t('bedrooms'),
    value: (favorite: RentalSavedFavorite) =>
      favorite.bedrooms === 0 ? t('studio') : (favorite.bedrooms ?? t('unknown')),
  },
  {
    label: t('bathrooms'),
    value: (favorite: RentalSavedFavorite) => favorite.bathrooms ?? t('unknown'),
  },
  {
    label: t('area'),
    value: (favorite: RentalSavedFavorite) =>
      favorite.area === null ? t('unknown') : `${favorite.area} m²`,
  },
  {
    label: t('garages'),
    value: (favorite: RentalSavedFavorite) => favorite.parkingSpaces ?? t('unknown'),
  },
  {
    label: t('furnished'),
    value: (favorite: RentalSavedFavorite) =>
      favorite.furnished === true
        ? t('confirmed')
        : favorite.furnished === false
          ? t('unfurnished')
          : t('unknown'),
  },
  {
    label: t('term'),
    value: (favorite: RentalSavedFavorite) =>
      favorite.terms?.includes('invernal')
        ? favorite.terms.includes('anual')
          ? `${t('termAnnual')} · ${t('winter')}`
          : t('termWinter')
        : favorite.terms?.includes('anual')
          ? t('termAnnual')
          : t('unknown'),
  },
  {
    label: t('pets'),
    value: (favorite: RentalSavedFavorite) =>
      favorite.petsAllowed ? t('confirmed') : t('unknown'),
  },
  {
    label: t('guarantees'),
    value: (favorite: RentalSavedFavorite) =>
      favorite.guarantees.map(guarantee => t(`guarantee_${guarantee}`)).join(', ') || t('unknown'),
  },
  { label: t('saved'), value: (favorite: RentalSavedFavorite) => savedDate(favorite.savedAt) },
])
</script>

<template>
  <div class="rental-saved-panel">
    <p class="saved-local-note">{{ t('local') }}</p>

    <section class="saved-section" aria-labelledby="rental-saved-searches">
      <h3 id="rental-saved-searches">{{ t('searches') }}</h3>
      <p v-if="!state.searches.length" class="saved-empty">{{ t('searchEmpty') }}</p>
      <ul v-else class="saved-searches">
        <li v-for="search in state.searches" :key="search.id" class="saved-search">
          <v-btn
            variant="outlined"
            color="primary"
            class="saved-search-open"
            prepend-icon="mdi-magnify"
            :aria-label="t('openSearch', { name: search.label })"
            @click="emit('openSearch', search.params)"
          >
            {{ search.label }}
          </v-btn>
          <RentalAlertButton kind="rental-search" :filters="search.params" compact notify />
          <v-btn
            variant="text"
            icon="mdi-close"
            size="small"
            :aria-label="t('removeSearch', { name: search.label })"
            @click="emit('removeSearch', search.id)"
          />
        </li>
      </ul>
    </section>

    <section class="saved-section" aria-labelledby="rental-saved-favorites">
      <h3 id="rental-saved-favorites">{{ t('favorites') }} ({{ state.favorites.length }})</h3>
      <p v-if="!state.favorites.length" class="saved-empty">{{ t('favoritesEmpty') }}</p>
      <template v-else>
        <div class="saved-choose-note">
          <p>{{ t('choose') }}</p>
          <span aria-live="polite">{{ t('selected', { count: selected.length }) }}</span>
        </div>
        <ul class="saved-favorites">
          <li v-for="favorite in shownFavorites" :key="favorite.key" class="saved-favorite">
            <v-checkbox
              :model-value="selected.includes(favorite.key)"
              :disabled="selected.length >= 4 && !selected.includes(favorite.key)"
              :label="favorite.title"
              :aria-label="t('compareProperty', { name: favorite.title })"
              hide-details
              density="compact"
              color="primary"
              @update:model-value="choose(favorite.key, $event)"
            />
            <v-btn
              variant="text"
              icon="mdi-close"
              size="small"
              :aria-label="t('removeFavorite', { name: favorite.title })"
              @click="emit('removeFavorite', favorite.key)"
            />
            <p
              v-if="changeLine(favorite)"
              class="saved-favorite__change"
              :class="`saved-favorite__change--${change(favorite)?.status}`"
              data-testid="rental-saved-change"
            >
              {{ changeLine(favorite) }}
            </p>
          </li>
        </ul>
        <v-btn
          v-if="state.favorites.length > 6"
          variant="text"
          color="primary"
          :aria-expanded="showAll"
          @click="showAll = !showAll"
        >
          {{ showAll ? t('fewer') : t('more', { count: state.favorites.length }) }}
        </v-btn>
        <p v-if="!compared.length" class="saved-empty">{{ t('compareEmpty') }}</p>
        <template v-else>
          <p class="saved-snapshot-note">{{ t('snapshot') }}</p>
          <!-- Por debajo de 960 px, una tarjeta por propiedad. La tabla pone cada vivienda en una
               columna de 190 px: con tres guardadas medía 726 px en una pantalla de 333 y había que
               deslizarla de costado, que en el teléfono no se hace nunca (app/AGENTS.md). Los datos
               son los mismos de la tabla, fila por fila. -->
          <div class="saved-compare-cards d-md-none" role="group" :aria-label="t('compare')">
            <article v-for="favorite in compared" :key="favorite.key" class="saved-compare-card">
              <p class="saved-compare-card__title">
                <NuxtLink :to="rentalPropertyPath(favorite.key)">{{ favorite.title }}</NuxtLink>
              </p>
              <dl>
                <div
                  v-for="row in comparisonRows"
                  :key="row.label"
                  :class="{ 'saved-total-row': row.highlight }"
                >
                  <dt>{{ row.label }}</dt>
                  <dd>{{ row.value(favorite) }}</dd>
                </div>
                <div>
                  <dt>{{ t('source') }}</dt>
                  <dd>
                    <a
                      :href="comparedOffer(favorite).url"
                      target="_blank"
                      rel="noopener noreferrer"
                      >{{ RENTAL_SOURCE_LABEL[comparedOffer(favorite).source] }}</a
                    >
                  </dd>
                </div>
                <div>
                  <dt>{{ t('allOffers') }}</dt>
                  <dd>
                    <ul class="saved-offer-links">
                      <li v-for="offer in favorite.offers" :key="offer.url">
                        <a :href="offer.url" target="_blank" rel="noopener noreferrer">
                          {{ RENTAL_SOURCE_LABEL[offer.source] }} ·
                          {{ money(offer.price, offer.currency) }}
                        </a>
                      </li>
                    </ul>
                  </dd>
                </div>
              </dl>
            </article>
          </div>
          <p class="saved-scroll-hint d-none d-md-block">{{ t('scroll') }}</p>
          <div
            class="saved-table-scroll d-none d-md-block"
            tabindex="0"
            role="region"
            :aria-label="t('compare')"
          >
            <table class="saved-compare-table">
              <caption class="sr-only">
                {{
                  t('compare')
                }}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{{ t('property') }}</th>
                  <th v-for="favorite in compared" :key="favorite.key" scope="col">
                    <NuxtLink :to="rentalPropertyPath(favorite.key)">{{ favorite.title }}</NuxtLink>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in comparisonRows"
                  :key="row.label"
                  :class="{ 'saved-total-row': row.highlight }"
                >
                  <th scope="row">{{ row.label }}</th>
                  <td v-for="favorite in compared" :key="favorite.key">
                    {{ row.value(favorite) }}
                  </td>
                </tr>
                <tr>
                  <th scope="row">{{ t('source') }}</th>
                  <td v-for="favorite in compared" :key="favorite.key">
                    <a
                      :href="comparedOffer(favorite).url"
                      target="_blank"
                      rel="noopener noreferrer"
                      >{{ RENTAL_SOURCE_LABEL[comparedOffer(favorite).source] }}</a
                    >
                  </td>
                </tr>
                <tr>
                  <th scope="row">{{ t('allOffers') }}</th>
                  <td v-for="favorite in compared" :key="favorite.key">
                    <ul class="saved-offer-links">
                      <li v-for="offer in favorite.offers" :key="offer.url">
                        <a :href="offer.url" target="_blank" rel="noopener noreferrer">
                          {{ RENTAL_SOURCE_LABEL[offer.source] }} ·
                          {{ money(offer.price, offer.currency) }}
                        </a>
                      </li>
                    </ul>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="saved-total-note">{{ t('totalNote') }}</p>
        </template>
      </template>
    </section>
  </div>
</template>

<style scoped>
.rental-saved-panel {
  min-width: 0;
}
.saved-local-note,
.saved-empty,
.saved-snapshot-note,
.saved-total-note {
  margin: 0;
  max-width: 75ch;
  font-size: 0.875rem;
  line-height: 1.6;
}
.saved-section {
  margin-top: 24px;
}
.saved-section h3 {
  margin: 0 0 12px;
  font-size: 1.125rem;
  line-height: 1.4;
}
.saved-searches,
.saved-favorites,
.saved-offer-links {
  margin: 0;
  padding: 0;
  list-style: none;
}
.saved-searches {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
}
.saved-search {
  display: flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
}
.saved-search-open {
  max-width: calc(100% - 92px);
  min-height: 44px;
  height: auto;
  padding-block: 8px;
}
.saved-search-open :deep(.v-btn__content) {
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: left;
}
.saved-choose-note {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 16px;
  margin-bottom: 8px;
  font-size: 0.875rem;
}
.saved-choose-note p {
  margin: 0;
}
.saved-favorite {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 44px;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.saved-favorite__change {
  grid-column: 1 / -1;
  margin: -4px 0 8px 40px;
  font-size: 0.8125rem;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.saved-favorite__change--down {
  color: rgb(var(--v-theme-success));
  font-weight: 600;
}
.saved-favorite :deep(.v-label) {
  padding-block: 8px;
  font-size: 0.875rem;
  overflow-wrap: anywhere;
  opacity: 1;
}
.saved-snapshot-note {
  margin-top: 20px;
}
.saved-scroll-hint {
  margin: 8px 0;
  font-size: 0.8rem;
}
.saved-table-scroll {
  margin-top: 12px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
}
.saved-table-scroll:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 3px;
}
.saved-compare-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
  line-height: 1.5;
}
.saved-compare-table th,
.saved-compare-table td {
  min-width: 190px;
  max-width: 280px;
  padding: 12px 16px;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  overflow-wrap: anywhere;
}
.saved-compare-table th:first-child {
  min-width: 156px;
  width: 156px;
}
.saved-compare-table thead th {
  background: rgba(var(--v-theme-on-surface), 0.05);
  font-weight: 700;
}
.saved-compare-table tbody th {
  font-weight: 500;
}
.saved-compare-table tbody tr:last-child :is(th, td) {
  border-bottom: 0;
}
.saved-total-row {
  background: rgba(var(--v-theme-primary), 0.08);
  font-variant-numeric: tabular-nums;
}
.saved-total-row :is(th, td) {
  font-weight: 700;
}
.saved-offer-links li + li {
  margin-top: 8px;
}
.saved-compare-table a,
.saved-compare-card a {
  color: rgb(var(--v-theme-link));
  text-underline-offset: 3px;
}
.saved-compare-cards {
  display: grid;
  gap: 12px;
  margin-top: 12px;
}
.saved-compare-card {
  min-width: 0;
  padding: 12px 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  font-size: 0.875rem;
  line-height: 1.5;
}
.saved-compare-card__title {
  margin: 0 0 8px;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.saved-compare-card dl,
.saved-compare-card dd {
  margin: 0;
}
/* El rótulo a la izquierda y el valor a la derecha mientras entren en un renglón; un valor largo
   baja debajo de su rótulo y se lee desde la izquierda. */
.saved-compare-card dl > div {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 16px;
  margin-inline: -16px;
  padding: 8px 16px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.saved-compare-card dt {
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.saved-compare-card dd {
  min-width: 0;
  overflow-wrap: anywhere;
}
.saved-compare-card .saved-total-row dt {
  color: inherit;
}
.saved-compare-card .saved-total-row :is(dt, dd) {
  font-weight: 700;
}
.saved-total-note {
  margin-top: 12px;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
@media (min-width: 1000px) {
  .saved-scroll-hint {
    display: none;
  }
}
</style>

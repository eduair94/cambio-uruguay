<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { RENTAL_SOURCE_LABEL, totalMonthlyUyu, type RentalCurrency } from '~/utils/rentals'
import type { RentalSavedFavorite, RentalSavedOffer, RentalSavedState } from '~/utils/rentalSaved'
import { rentalSavedMessages } from '~/utils/rentalSavedMessages'
import { rentalMoney, rentalNumber, rentalPropertyPath } from '~/utils/rentalPresentation'
import {
  rentalSavedChange,
  rentalSavedChangeKeys,
  type RentalSavedChange,
  type RentalSavedCurrent,
} from '~/utils/rentalSavedChanges'
import {
  bestCompareIndexes,
  compareCellText,
  isEmptyCompareRow,
  type CompareCell,
  type CompareRow,
} from '~/utils/compareTable'
import RentalAlertButton from './RentalAlertButton.vue'

const props = defineProps<{ state: RentalSavedState; usdUyu: number }>()
const emit = defineEmits<{
  openSearch: [params: Record<string, string>]
  removeSearch: [id: string]
  removeFavorite: [key: string]
  restore: [state: RentalSavedState]
}>()
const open = defineModel<boolean>('open', { default: false })
const tab = defineModel<'favorites' | 'searches'>('tab', { default: 'favorites' })
/** Las propiedades que entran lado a lado. */
const COMPARE_LIMIT = 4
const { smAndDown } = useDisplay()
const headingId = useId()
const heading = ref<{ focus: (options?: FocusOptions) => void } | null>(null)
const picking = ref(false)
const comparing = ref(false)
// Atrás sale primero de «comparar» (como la flecha del encabezado) y después cierra el panel.
useOverlayHistory(open)
useOverlayHistory(comparing, {
  enabled: open,
  // Con el panel entero cerrándose, la comparación sigue dibujada hasta el final de la salida
  // (`reset`): volver a la lista en plena animación le cambiaría el título y el ancho.
  close: () => {
    if (open.value) comparing.value = false
  },
})
const { t, locale } = useI18n({ useScope: 'local', messages: rentalSavedMessages })
const selected = ref<string[]>([])

watch(
  () => props.state.favorites.map(favorite => favorite.key),
  keys => {
    selected.value = selected.value.filter(key => keys.includes(key))
  }
)

// Today's adverts of the saved properties, so each one can say what changed since it was saved.
// Read when the panel opens, and a failed read just shows no line.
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
watch(
  () => (open.value ? savedKeys.value.join(',') : ''),
  keys => {
    if (keys) void loadCurrent()
  },
  { immediate: true }
)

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
  else if (!selected.value.includes(key) && selected.value.length < COMPARE_LIMIT)
    selected.value = [...selected.value, key]
  // Una sola propiedad no se compara con nada: se vuelve a la lista para elegir otra.
  if (selected.value.length < 2) comparing.value = false
}
function stopPicking() {
  picking.value = false
  selected.value = []
}
function reset() {
  comparing.value = false
  stopPicking()
}

/* Sacar no pregunta: se hace y se puede deshacer durante seis segundos. */
const undo = useUndo()
function offerUndo(text: string) {
  const before = props.state
  undo.offer({ text, undo: () => emit('restore', before) })
}
function removeFavorite(key: string) {
  offerUndo(t('favoriteRemoved'))
  emit('removeFavorite', key)
}
function removeSearch(id: string) {
  offerUndo(t('searchRemoved'))
  emit('removeSearch', id)
}
function openSearch(params: Record<string, string>) {
  open.value = false
  emit('openSearch', params)
}

const place = (favorite: RentalSavedFavorite) =>
  [favorite.neighborhood, favorite.department].filter(Boolean).join(', ')
/** «2 dorm. · 149 m² · Paysandú»: lo que distingue una propiedad de otra en un renglón. */
function factsLine(favorite: RentalSavedFavorite): string {
  return [
    favorite.bedrooms === null
      ? ''
      : favorite.bedrooms === 0
        ? t('studio')
        : t('bedroomsShort', { n: favorite.bedrooms }),
    favorite.area === null ? '' : areaLabel(favorite.area),
    favorite.neighborhood || favorite.department,
  ]
    .filter(Boolean)
    .join(' · ')
}

// El mismo formato que las tarjetas de la búsqueda (utils/rentalPresentation.ts).
function money(amount: number | null, currency: RentalCurrency = 'UYU'): string {
  return amount === null ? t('unknown') : rentalMoney(amount, currency, locale.value)
}
function areaLabel(area: number): string {
  return `${rentalNumber(area, locale.value)}\u00A0m²`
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

function expenseLabel(favorite: RentalSavedFavorite): string | null {
  const offer = comparedOffer(favorite)
  if (offer.commonExpenses === 0) return t('zeroExpenses')
  if (offer.commonExpenses === null || !offer.commonExpensesCurrency) return null
  return money(offer.commonExpenses, offer.commonExpensesCurrency)
}

interface RowDefinition {
  key: string
  cell: (favorite: RentalSavedFavorite) => CompareCell
  /** Sólo donde menos es mejor sin discusión: lo que se paga. */
  lowest?: (favorite: RentalSavedFavorite) => number | null
}
const ROWS: readonly RowDefinition[] = [
  {
    key: 'monthly',
    cell: favorite => (favorite.monthlyTotalUyu === null ? null : money(favorite.monthlyTotalUyu)),
    lowest: favorite => favorite.monthlyTotalUyu,
  },
  {
    key: 'rent',
    cell: favorite => {
      const offer = comparedOffer(favorite)
      return money(offer.price, offer.currency)
    },
    lowest: favorite => comparedOffer(favorite).priceUyu,
  },
  { key: 'expenses', cell: expenseLabel },
  { key: 'location', cell: favorite => place(favorite) || null },
  {
    key: 'bedrooms',
    cell: favorite =>
      favorite.bedrooms === 0 ? t('studio') : (favorite.bedrooms?.toString() ?? null),
  },
  { key: 'bathrooms', cell: favorite => favorite.bathrooms?.toString() ?? null },
  { key: 'area', cell: favorite => (favorite.area === null ? null : areaLabel(favorite.area)) },
  { key: 'garages', cell: favorite => favorite.parkingSpaces?.toString() ?? null },
  {
    key: 'furnished',
    cell: favorite =>
      favorite.furnished === null ? null : t(favorite.furnished ? 'confirmed' : 'unfurnished'),
  },
  {
    key: 'term',
    cell: favorite => {
      const winter = favorite.terms?.includes('invernal')
      const annual = favorite.terms?.includes('anual')
      if (winter) return annual ? `${t('termAnnual')} · ${t('winter')}` : t('termWinter')
      return annual ? t('termAnnual') : null
    },
  },
  { key: 'pets', cell: favorite => (favorite.petsAllowed ? t('confirmed') : null) },
  {
    key: 'guarantees',
    cell: favorite =>
      favorite.guarantees.map(guarantee => t(`guarantee_${guarantee}`)).join(', ') || null,
  },
  { key: 'saved', cell: favorite => savedDate(favorite.savedAt) },
  {
    key: 'source',
    cell: favorite => {
      const offer = comparedOffer(favorite)
      return { value: RENTAL_SOURCE_LABEL[offer.source], href: offer.url }
    },
  },
]
const rows = computed<CompareRow[]>(() =>
  ROWS.map(row => ({
    key: row.key,
    label: t(row.key),
    cells: compared.value.map(row.cell),
    best: row.lowest ? bestCompareIndexes(compared.value.map(row.lowest), 'min') : [],
    bestLabel: t('lowest'),
  }))
)
const shownRows = computed(() => rows.value.filter(row => !isEmptyCompareRow(row)))
/** Lo que ningún aviso informa se nombra una vez, en lugar de ocupar una fila de «Sin dato». */
const silent = computed(() =>
  rows.value.filter(isEmptyCompareRow).map(row => row.label.toLowerCase())
)
const columns = computed(() =>
  compared.value.map(favorite => ({
    key: favorite.key,
    name: favorite.title,
    detail: compareCellText(ROWS[1]!.cell(favorite)) ?? undefined,
    image: favorite.image,
    to: rentalPropertyPath(favorite.key),
  }))
)
</script>
<template>
  <!--
    «Guardados» de /alquileres-uruguay: un panel aparte con dos pestañas, propiedades y búsquedas. En
    el teléfono ocupa la pantalla; en escritorio entra por la derecha y los resultados siguen a la
    vista. Hasta el 2026-12-03 se abría ARRIBA de los resultados con las búsquedas, las propiedades,
    las casillas y la comparación juntas: con tres guardadas, 2.556 px antes del primer aviso.
  -->
  <VDialog
    v-model="open"
    :fullscreen="smAndDown"
    :close-on-back="false"
    :transition="smAndDown ? 'dialog-bottom-transition' : 'cu-side-panel-transition'"
    class="saved-dialog"
    :class="{ 'saved-dialog--side': !smAndDown, 'saved-dialog--wide': comparing }"
    :aria-labelledby="headingId"
    @after-enter="heading?.focus({ preventScroll: true })"
    @after-leave="reset"
  >
    <VCard id="rental-saved" variant="elevated" class="saved-card">
      <DialogHeader
        ref="heading"
        :title="t(comparing ? 'compareCta' : 'title')"
        :title-id="headingId"
        :back-label="comparing ? t('back') : ''"
        :close-label="t('close')"
        @back="comparing = false"
        @close="open = false"
      />
      <VTabs
        v-if="!comparing"
        v-model="tab"
        grow
        slider-color="link"
        class="saved-tabs cu-dialog-tone"
      >
        <VTab value="favorites">{{ t('tabFavorites', { n: state.favorites.length }) }}</VTab>
        <VTab value="searches">{{ t('tabSearches', { n: state.searches.length }) }}</VTab>
      </VTabs>

      <div v-if="comparing" class="saved-body">
        <CompareTable
          photos
          :label="t('compare')"
          :corner-label="t('property')"
          :columns="columns"
          :rows="shownRows"
          :unknown="t('unknown')"
          :remove-text="t('remove')"
          :remove-label="name => t('removeFromCompare', { name })"
          class="saved-compare-table"
          @remove="choose($event, false)"
        />
        <p v-if="silent.length" class="saved-note">
          {{ t('nobodySays', { list: silent.join(', ') }) }}
        </p>
        <p class="saved-note">{{ t('snapshot') }}</p>
        <p class="saved-note">{{ t('totalNote') }}</p>
      </div>

      <div v-else-if="tab === 'favorites'" class="saved-body">
        <p v-if="!state.favorites.length" class="saved-empty">{{ t('favoritesEmpty') }}</p>
        <template v-else>
          <div class="saved-bar">
            <span class="saved-note" aria-live="polite">{{
              picking ? t('selected', { count: selected.length }) : t('local')
            }}</span>
            <VBtn
              v-if="state.favorites.length > 1"
              variant="text"
              color="link"
              class="saved-bar__action"
              @click="picking ? stopPicking() : (picking = true)"
              >{{ t(picking ? 'cancel' : 'compareCta') }}</VBtn
            >
          </div>
          <ul class="saved-favorites" :class="{ 'saved-favorites--picking': picking }">
            <li v-for="favorite in state.favorites" :key="favorite.key" class="saved-favorite">
              <VCheckbox
                v-if="picking"
                hide-details
                density="comfortable"
                :model-value="selected.includes(favorite.key)"
                :disabled="selected.length >= COMPARE_LIMIT && !selected.includes(favorite.key)"
                :aria-label="t('compareProperty', { name: favorite.title })"
                color="primary"
                @update:model-value="choose(favorite.key, $event)"
              />
              <NuxtLink :to="rentalPropertyPath(favorite.key)" class="saved-favorite__link">
                <img
                  v-if="favorite.image"
                  :src="favorite.image"
                  alt=""
                  width="96"
                  height="80"
                  loading="lazy"
                  referrerpolicy="no-referrer"
                />
                <span v-else class="saved-favorite__photo">
                  <VIcon icon="mdi-home-outline" aria-hidden="true" />
                </span>
                <span class="saved-favorite__text">
                  <strong>{{ money(favorite.price, favorite.currency) }}</strong>
                  <span>{{ factsLine(favorite) }}</span>
                  <span class="saved-favorite__title">{{ favorite.title }}</span>
                  <span
                    v-if="changeLine(favorite)"
                    class="saved-favorite__change"
                    :class="`saved-favorite__change--${change(favorite)?.status}`"
                    data-testid="rental-saved-change"
                    >{{ changeLine(favorite) }}</span
                  >
                </span>
              </NuxtLink>
              <VBtn
                v-if="!picking"
                variant="text"
                icon="mdi-heart"
                color="link"
                class="saved-favorite__remove"
                :aria-label="t('removeFavorite', { name: favorite.title })"
                :title="t('remove')"
                @click="removeFavorite(favorite.key)"
              />
            </li>
          </ul>
        </template>
      </div>

      <div v-else class="saved-body">
        <p v-if="!state.searches.length" class="saved-empty">{{ t('searchEmpty') }}</p>
        <ul v-else class="saved-searches">
          <li v-for="search in state.searches" :key="search.id" class="saved-search">
            <VBtn
              variant="text"
              prepend-icon="mdi-magnify"
              class="saved-search-open"
              :aria-label="t('openSearch', { name: search.label })"
              @click="openSearch(search.params)"
            >
              <span class="saved-search__text">
                <span class="saved-search__label">{{ search.label }}</span>
                <span class="saved-note">{{
                  t('savedOn', { date: savedDate(search.savedAt) })
                }}</span>
              </span>
            </VBtn>
            <RentalAlertButton kind="rental-search" :filters="search.params" compact notify />
            <RemoveBtn
              class="saved-search__remove"
              :label="t('removeSearch', { name: search.label })"
              @click="removeSearch(search.id)"
            />
          </li>
        </ul>
      </div>

      <footer v-if="picking && !comparing && tab === 'favorites'" class="saved-footer">
        <VBtn color="primary" block :disabled="compared.length < 2" @click="comparing = true">{{
          compared.length < 2 ? t('chooseTwo') : t('compareCount', { n: compared.length })
        }}</VBtn>
      </footer>
    </VCard>

    <UndoSnackbar :undo="undo" testid="rental-saved-undo" />
  </VDialog>
</template>

<style scoped>
.saved-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.saved-tabs {
  flex: none;
}
.saved-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 16px 20px 24px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.saved-note,
.saved-empty {
  margin: 0;
  max-width: 65ch;
  font-size: 0.875rem;
  line-height: 1.5;
}
.saved-note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.saved-body > .saved-note {
  margin-top: 12px;
}
.saved-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 44px;
  margin-bottom: 8px;
}
/* El texto del botón termina en el borde del contenido; el área de toque sale al margen. */
.saved-bar__action {
  flex: none;
  min-height: 44px;
  margin-inline-end: -16px;
}
.saved-favorites,
.saved-searches {
  margin: 0;
  padding: 0;
  list-style: none;
}
.saved-favorite,
.saved-search {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  border-top: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.saved-favorite:last-child,
.saved-search:last-child {
  border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.saved-favorite :deep(.v-checkbox) {
  flex: none;
  margin-inline-start: -8px;
}
.saved-favorite__link {
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 16px;
  align-items: center;
  min-width: 0;
  padding: 12px 0;
  color: inherit;
  text-decoration: none;
}
.saved-favorite__link img,
.saved-favorite__photo {
  display: grid;
  place-items: center;
  width: 96px;
  height: 80px;
  object-fit: cover;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.saved-favorite__text {
  display: grid;
  min-width: 0;
  font-size: 0.875rem;
  line-height: 1.5;
}
.saved-favorite__text strong {
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums;
}
.saved-favorite__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.saved-favorite__change {
  font-weight: 600;
}
.saved-favorite__change--down {
  color: rgb(var(--v-theme-success));
}
.saved-favorite__remove,
.saved-search__remove {
  flex: none;
  margin-inline-end: -12px;
}
.saved-search-open {
  flex: 1 1 auto;
  justify-content: flex-start;
  min-width: 0;
  height: auto;
  min-height: 64px;
  padding: 8px 0;
  text-align: start;
  text-transform: none;
  letter-spacing: normal;
}
.saved-search-open :deep(.v-btn__content) {
  flex: 1 1 auto;
  justify-content: flex-start;
  min-width: 0;
  white-space: normal;
}
.saved-search__text {
  display: grid;
  min-width: 0;
}
.saved-search__label {
  font-weight: 600;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
/* La barra del sitio no está acá: el encabezado se pega al borde del panel. */
.saved-body > .saved-compare-table {
  --cmp-top: 0px;

  margin-top: 0;
}
.saved-footer {
  flex: none;
  padding: 12px 20px max(16px, env(safe-area-inset-bottom));
  border-top: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.saved-footer .v-btn {
  min-height: 48px;
}
</style>

<style>
/* Escritorio: un panel a la derecha, del alto de la ventana. La comparación necesita más ancho. */
.saved-dialog--side > .v-overlay__content {
  top: 0;
  right: 0;
  left: auto;
  width: 480px;
  max-width: calc(100vw - 48px);
  height: 100dvh;
  max-height: 100dvh;
  margin: 0;
}
.saved-dialog--side.saved-dialog--wide > .v-overlay__content {
  width: 960px;
}
.saved-dialog--side > .v-overlay__content > .v-card {
  height: 100%;
  border-radius: 0;
}
.cu-side-panel-transition-enter-active,
.cu-side-panel-transition-leave-active {
  transition: transform 220ms cubic-bezier(0.16, 1, 0.3, 1) !important;
}
.cu-side-panel-transition-enter-from,
.cu-side-panel-transition-leave-to {
  transform: translateX(100%);
}
@media (prefers-reduced-motion: reduce) {
  .saved-dialog--side > .v-overlay__content {
    transition: none !important;
  }
}
</style>

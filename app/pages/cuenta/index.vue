<template>
  <VContainer class="cuenta-page py-6">
    <h1 class="text-h4 mb-6">{{ $t('account.title') }}</h1>
    <RentalAlertResume />

    <VTabs v-model="tab" :grow="smAndDown" class="cuenta-tabs mb-6">
      <VTab value="saved">{{ $t('auth.saved') }}</VTab>
      <VTab value="favorites">{{ $t('auth.favorites') }}</VTab>
      <VTab value="alerts">{{ $t('alerts.tab') }}</VTab>
      <VTab value="api">API</VTab>
    </VTabs>

    <VTabsWindow v-model="tab">
      <!-- Saved results with drift -->
      <VTabsWindowItem value="saved">
        <p v-if="!saved.length" class="mb-0">{{ $t('account.savedEmpty') }}</p>
        <div v-else class="record-grid">
          <RecordCard v-for="item in saved" :key="item._id" :title="item.title" title-tag="h2">
            <template #control>
              <RemoveBtn
                :label="`${$t('account.remove')}: ${item.title}`"
                @click="removeSaved(item)"
              />
            </template>
            <template #status>
              {{ $t('account.savedAt') }} {{ formatDate(item.createdAt) }}
            </template>
            <div v-if="item.snapshot?.rates?.length" role="table" class="saved-rates">
              <div role="row">
                <span role="columnheader">{{ t('rate') }}</span>
                <span role="columnheader">{{ $t('account.then') }}</span>
                <span role="columnheader">{{ $t('account.now') }}</span>
                <span role="columnheader">{{ t('change') }}</span>
              </div>
              <div v-for="d in driftForItem(item.snapshot.rates)" :key="d.rate.label" role="row">
                <span role="rowheader">{{ d.rate.currency }} · {{ d.rate.label }}</span>
                <span role="cell">{{ rate(d.rate.value) }}</span>
                <span role="cell">{{ d.value == null ? t('none') : rate(d.value) }}</span>
                <span role="cell" :class="{ 'text-success': (d.pct ?? 0) > 0 }">{{
                  d.pct == null ? t('none') : percent(d.pct)
                }}</span>
              </div>
            </div>
          </RecordCard>
        </div>
      </VTabsWindowItem>

      <!-- Favorites -->
      <VTabsWindowItem value="favorites">
        <p v-if="!favoriteIds.length" class="mb-0">{{ $t('account.favoritesEmpty') }}</p>
        <RowList v-else stack>
          <RowItem v-for="id in favoriteIds" :key="id" icon="mdi-star" class="cuenta-favorite">
            {{ favoriteName(id) }}
            <template #subtitle>{{ t(favoriteType(id)) }}</template>
            <template #append>
              <RemoveBtn
                :label="`${$t('account.remove')}: ${favoriteName(id)}`"
                @click="removeFavorite(id)"
              />
            </template>
          </RowItem>
        </RowList>
      </VTabsWindowItem>

      <!-- Rate alerts -->
      <VTabsWindowItem value="alerts">
        <RentalAlertPanel />
        <AccountAlertsPanel />
      </VTabsWindowItem>
      <VTabsWindowItem value="api">
        <AccountApiKeysPanel />
        <AccountCompetitorMonitorPanel />
        <AccountApiClientsAdminPanel />
      </VTabsWindowItem>
    </VTabsWindow>
    <RentalAlertDialogHost />
    <UndoSnackbar :undo="undo" testid="account-undo" />
  </VContainer>
</template>

<script setup lang="ts">
import RentalAlertPanel from '~/components/rentals/RentalAlertPanel.vue'
import RentalAlertResume from '~/components/rentals/RentalAlertResume.vue'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import { useDisplay } from 'vuetify'
import { currencyDisplayName, type CurrencyCode, type CurrencyLang } from '~/utils/currencyPages'

definePageMeta({ middleware: 'auth' })

// Private account area — behind auth, never a search landing page.
useSeoMeta({ robots: 'noindex, nofollow' })

const { authFetch } = useAuthFetch()
const { driftForItem } = useSavedDrift()
const favorites = useFavoritesState()
const undo = useUndo()
const { smAndDown } = useDisplay()
const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      rate: 'Pizarra',
      change: 'Cambio',
      none: 'Sin dato',
      currency: 'Moneda',
      casa: 'Casa de cambio',
      pair: 'Par de monedas',
      savedRemoved: 'Resultado eliminado',
      favoriteRemoved: 'Favorito quitado',
      failed: 'No pudimos eliminarlo: sigue en tu cuenta.',
    },
    en: {
      rate: 'Rate',
      change: 'Change',
      none: 'No data',
      currency: 'Currency',
      casa: 'Exchange house',
      pair: 'Currency pair',
      savedRemoved: 'Result deleted',
      favoriteRemoved: 'Favorite removed',
      failed: 'We could not delete it: it is still in your account.',
    },
    pt: {
      rate: 'Cotação',
      change: 'Variação',
      none: 'Sem dado',
      currency: 'Moeda',
      casa: 'Casa de câmbio',
      pair: 'Par de moedas',
      savedRemoved: 'Resultado excluído',
      favoriteRemoved: 'Favorito removido',
      failed: 'Não conseguimos excluir: continua na sua conta.',
    },
  },
})

const route = useRoute()
const tab = ref(
  ['saved', 'favorites', 'alerts', 'api'].includes(String(route.query.tab))
    ? String(route.query.tab)
    : 'saved'
)
watch(
  () => route.query.tab,
  value => {
    if (['saved', 'favorites', 'alerts', 'api'].includes(String(value))) tab.value = String(value)
  }
)
const saved = ref<any[]>([])

const favoriteIds = computed(() => Array.from(favorites))

function formatDate(d: string) {
  return new Intl.DateTimeFormat(dateLocale(locale.value), {
    dateStyle: 'medium',
    timeZone: siteTimeZone(d),
  }).format(new Date(d))
}

const rate = (value: number) =>
  new Intl.NumberFormat(dateLocale(locale.value), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
const percent = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${rate(Math.abs(value))}%`

/** The name each favourite was saved with: the shared set only knows `type:key`. */
const favoriteLabels = ref<Record<string, string>>({})
const favoriteType = (id: string) => id.slice(0, id.indexOf(':'))
const favoriteKey = (id: string) => id.slice(id.indexOf(':') + 1)
function favoriteName(id: string): string {
  const key = favoriteKey(id)
  if (favoriteLabels.value[id]) return favoriteLabels.value[id]
  return favoriteType(id) === 'currency' && /^(?:USD|EUR|BRL|ARS)$/.test(key)
    ? currencyDisplayName(key as CurrencyCode, locale.value as CurrencyLang)
    : key
}

async function load() {
  // Already read by the session plugin most of the times, and then this does nothing.
  void hydrateFavorites(authFetch)
  const [items, named] = await Promise.all([
    authFetch<any[]>('/api/me/saved').catch(() => []),
    authFetch<{ type: string; key: string; label?: string }[]>('/api/me/favorites').catch(() => []),
  ])
  saved.value = items
  favoriteLabels.value = Object.fromEntries(named.map(f => [`${f.type}:${f.key}`, f.label ?? '']))
}

function removeSaved(item: any) {
  const index = saved.value.indexOf(item)
  saved.value.splice(index, 1)
  undo.offer({
    text: t('savedRemoved'),
    undo: () => saved.value.splice(index, 0, item),
    commit: () => authFetch(`/api/me/saved/${item._id}`, { method: 'DELETE' }),
    failed: t('failed'),
  })
}

function removeFavorite(id: string) {
  const before = [...favorites]
  favorites.delete(id)
  undo.offer({
    text: t('favoriteRemoved'),
    // Cleared and refilled: a Set keeps insertion order, so this is how the row goes back to its place.
    undo: () => {
      const now = new Set(favorites)
      favorites.clear()
      for (const favorite of before)
        if (favorite === id || now.has(favorite)) favorites.add(favorite)
    },
    commit: () =>
      authFetch(`/api/me/favorites/${encodeURIComponent(favoriteKey(id))}`, {
        method: 'DELETE',
        query: { type: favoriteType(id) },
      }),
    failed: t('failed'),
  })
}

onMounted(load)
</script>

<style scoped>
/* The four tabs fit in a phone: with the factory padding «API» stayed off screen. */
@media (max-width: 599.98px) {
  .cuenta-tabs :deep(.v-tab) {
    min-width: 0;
    padding-inline: 4px;
  }
}
.cuenta-favorite :deep(.v-list-item__prepend > .v-icon) {
  color: rgb(var(--v-theme-secondary));
  opacity: 1;
}
/* Four short figures that fit at 320px: a grid, because a table this wide would have to stack. */
.saved-rates {
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(3, auto);
  column-gap: 12px;
  font-size: 0.875rem;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
}
.saved-rates [role='row'] {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  padding-block: 8px;
}
.saved-rates [role='row'] + [role='row'] {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.saved-rates [role='row'] > :not(:first-child) {
  text-align: end;
}
.saved-rates [role='row']:first-child {
  padding-top: 0;
  font-size: 0.75rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>

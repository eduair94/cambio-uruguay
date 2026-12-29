<template>
  <section class="rental-alert-panel" :aria-labelledby="headingId">
    <header class="rental-alert-panel__head">
      <h2 :id="headingId" class="cu-block-title">{{ t('alertTitle') }}</h2>
      <!-- Las búsquedas y los avisos que se siguen tienen cada uno su tope: un solo contador
           sumaba los dos contra el de las búsquedas. -->
      <div v-if="listed" class="rental-alert-panel__counts">
        <span>{{ t('countOf', { n: searches.length, total: alerts.limit.value }) }}</span>
        <span v-if="watches.length">{{
          t('watchCountOf', { n: watches.length, total: rentalAlertLimit('listing-watch') })
        }}</span>
        <span v-if="leads.length">{{ t('leadCount', { n: leads.length }, leads.length) }}</span>
      </div>
    </header>
    <p class="rental-alert-panel__hint">{{ t('frequencyHint') }}</p>
    <VProgressLinear
      v-if="alerts.pending.value"
      indeterminate
      color="primary"
      :aria-label="t('loading')"
      class="my-4"
    />
    <VAlert v-if="error" type="error" role="alert" class="mt-4">{{ t(error) }}</VAlert>
    <VAlert
      v-if="!auth.user || alerts.capabilities.value?.accountEligible === false"
      type="info"
      class="mt-4"
    >
      {{ t(auth.user ? 'accountRequired' : 'loginTitle')
      }}<VBtn variant="text" @click="auth.openDialog()">{{ t('login') }}</VBtn>
    </VAlert>
    <VAlert v-else-if="alerts.loadError.value" type="warning" class="mt-4">
      <p>{{ t('loadError') }}</p>
      <VBtn variant="text" @click="alerts.refresh()">{{ t('retry') }}</VBtn>
    </VAlert>
    <p v-else-if="listed && !alerts.items.value.length" class="mt-4 mb-0">{{ t('empty') }}</p>

    <div v-if="!alerts.loadError.value && alerts.items.value.length" class="record-grid mt-4">
      <RecordCard
        v-for="item in alerts.items.value"
        :key="item.id"
        :icon="KIND_ICON[item.kind]"
        :title="nameOf(item)"
        :aria-busy="busy === item.id"
      >
        <template v-if="!item.filtersOutdated" #control>
          <StateSwitch
            :id="`rental-alert-toggle-${item.id}`"
            :model-value="item.active"
            :label="t('switchLabel', { name: nameOf(item) })"
            :disabled="!!busy"
            :change="() => toggle(item)"
          />
        </template>
        <template #status>
          <template v-if="item.filtersOutdated"
            ><strong>{{ t('outdated') }}</strong
            >: {{ t('notNotifying') }}</template
          >
          <template v-else-if="item.active"
            ><strong>{{ t('active') }}</strong
            >, {{ howOf(item) }}</template
          >
          <template v-else
            ><strong>{{ t('paused') }}</strong
            >: {{ t('notNotifying') }}</template
          >
        </template>

        <VAlert
          v-if="item.filtersOutdated"
          type="warning"
          density="compact"
          class="rental-alert-panel__outdated"
          >{{ t('filtersOutdated') }}</VAlert
        >
        <RentalAlertSummary
          v-else
          :kind="item.kind"
          :filters="item.filters"
          :extra="item.priceDrops ? t('priceDropsOn') : ''"
          :limit="3"
        />
        <p class="rental-alert-panel__last">
          {{
            item.lastNotifiedAt
              ? t('lastNotified', { date: date(item.lastNotifiedAt) })
              : t('notNotified')
          }}
        </p>

        <template #foot>
          <VBtn :to="item.searchUrl" variant="text" color="link" prepend-icon="mdi-magnify">{{
            t('openSearch')
          }}</VBtn>
          <VBtn
            v-if="!item.filtersOutdated"
            :id="`rental-alert-edit-${item.id}`"
            variant="text"
            color="link"
            prepend-icon="mdi-pencil-outline"
            @click="alerts.edit(item)"
            >{{ t('edit') }}</VBtn
          >
          <VBtn
            variant="text"
            color="danger-ink"
            prepend-icon="mdi-trash-can-outline"
            :aria-label="`${t('removeAlert')}: ${nameOf(item)}`"
            :disabled="!!busy"
            @click="askRemove(item)"
            >{{ t('removeShort') }}</VBtn
          >
        </template>
      </RecordCard>
    </div>

    <h3 class="rental-alert-panel__create">
      {{ t(alerts.items.value.length ? 'createAnother' : 'createFirst') }}
    </h3>
    <p class="rental-alert-panel__hint">{{ t('createHint') }}</p>
    <RowList class="mt-4">
      <RowItem
        v-for="directory in DIRECTORIES"
        :key="directory.label"
        :to="localePath(directory.to)"
        :icon="directory.icon"
        >{{ t(directory.label) }}</RowItem
      >
    </RowList>

    <ConfirmRemoveDialog
      v-model="confirming"
      :title="t('removeQuestion')"
      :text="removing ? `«${nameOf(removing)}». ${t('removeHint')}` : t('removeHint')"
      :action="t('removeAlert')"
      :loading="!!busy"
      @confirm="remove"
    />
  </section>
</template>
<script setup lang="ts">
import { CAR_PARTS_PATH } from '~/utils/carPartsDirectory'
import { listingAlertPath } from '~/utils/listingAlerts'
import { RENTAL_ALERT_KIND_TITLE, rentalAlertMessages } from '~/utils/rentalAlertMessages'
import RentalAlertSummary from './RentalAlertSummary.vue'
import { rentalAlertErrorCode } from '~/composables/useRentalAlerts'
import {
  RENTAL_ALERT_OWN_LIMIT,
  rentalAlertLimit,
  type RentalAlertKind,
  type RentalAlertSubscription,
} from '~/utils/rentalAlerts'

const KIND_ICON: Record<RentalAlertKind, string> = {
  'rental-search': 'mdi-home-outline',
  'rental-opportunity': 'mdi-tag-outline',
  'car-search': 'mdi-car',
  'moto-search': 'mdi-motorbike',
  'sale-search': 'mdi-home-city-outline',
  'part-search': 'mdi-car-wrench',
  'computer-search': 'mdi-laptop',
  'pcpart-search': 'mdi-expansion-card',
  'home-search': 'mdi-sofa-outline',
  'mobility-search': 'mdi-scooter-electric',
  'mower-search': 'mdi-mower',
  'solar-search': 'mdi-solar-panel',
  'container-search': 'mdi-truck-cargo-container',
  'tech-search': 'mdi-controller',
  'listing-watch': 'mdi-bell-ring-outline',
  'lead-search': 'mdi-card-account-phone-outline',
}
/** Where each kind of alert is created. */
const DIRECTORIES = [
  { label: 'findRentals', to: '/alquileres-uruguay', icon: KIND_ICON['rental-search'] },
  { label: 'findCars', to: '/autos-usados-uruguay', icon: KIND_ICON['car-search'] },
  { label: 'findSales', to: '/venta-viviendas-uruguay', icon: KIND_ICON['sale-search'] },
  { label: 'findMotos', to: '/motos-usadas-uruguay', icon: KIND_ICON['moto-search'] },
  { label: 'findParts', to: CAR_PARTS_PATH, icon: KIND_ICON['part-search'] },
  {
    label: 'findComputer',
    to: listingAlertPath('computer-search'),
    icon: KIND_ICON['computer-search'],
  },
  { label: 'findPcpart', to: listingAlertPath('pcpart-search'), icon: KIND_ICON['pcpart-search'] },
  { label: 'findHome', to: listingAlertPath('home-search'), icon: KIND_ICON['home-search'] },
  {
    label: 'findMobility',
    to: listingAlertPath('mobility-search'),
    icon: KIND_ICON['mobility-search'],
  },
  {
    label: 'findBikes',
    to: listingAlertPath('mobility-search', { categoria: 'bicicleta-electrica' }),
    icon: 'mdi-bicycle-electric',
  },
  { label: 'findMower', to: listingAlertPath('mower-search'), icon: KIND_ICON['mower-search'] },
  { label: 'findSolar', to: listingAlertPath('solar-search'), icon: KIND_ICON['solar-search'] },
  {
    label: 'findContainer',
    to: listingAlertPath('container-search'),
    icon: KIND_ICON['container-search'],
  },
  { label: 'findTech', to: listingAlertPath('tech-search'), icon: KIND_ICON['tech-search'] },
  {
    label: 'findOpportunities',
    to: '/oportunidades-inmobiliarias-uruguay?operation=rent',
    icon: KIND_ICON['rental-opportunity'],
  },
]

const alerts = useRentalAlerts()
const auth = useAuthStore()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalAlertMessages })
const localePath = useLocalePath()
const headingId = useId()
const busy = ref('')
const error = ref('')
const confirming = ref(false)
const removing = ref<RentalAlertSubscription | null>(null)

const listed = computed(
  () => !alerts.pending.value && !alerts.loadError.value && Boolean(auth.user)
)
const searches = computed(() =>
  alerts.items.value.filter(item => !RENTAL_ALERT_OWN_LIMIT.includes(item.kind))
)
const watches = computed(() => alerts.items.value.filter(item => item.kind === 'listing-watch'))
const leads = computed(() => alerts.items.value.filter(item => item.kind === 'lead-search'))
const nameOf = (item: RentalAlertSubscription) => item.name || t(RENTAL_ALERT_KIND_TITLE[item.kind])
/** «por correo y notificación, hasta una vez por hora»; un aviso seguido, «cuando se venda…». */
const howOf = (item: RentalAlertSubscription) => {
  const channels = [item.channels.email ? t('byEmail') : '', item.channels.push ? t('byPush') : '']
    .filter(Boolean)
    .join(t('joiner'))
  return item.kind === 'listing-watch'
    ? t('activeByWatch', { channels })
    : t('activeBy', { channels, period: t(item.frequency === 'daily' ? 'day' : 'hour') })
}
const date = (value: string) =>
  new Intl.DateTimeFormat(dateLocale(locale.value), {
    hourCycle: 'h23',
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Montevideo',
  }).format(new Date(value))
function showError(cause: unknown) {
  const code = rentalAlertErrorCode(cause)
  error.value =
    code === 'email_unverified'
      ? 'emailUnverified'
      : code === 'push_not_registered'
        ? 'pushError'
        : code === 'auth_required'
          ? 'loginTitle'
          : 'saveError'
}
async function toggle(item: RentalAlertSubscription) {
  if (!item.active && !item.channels.email && !item.channels.push) {
    await alerts.edit(item, true)
    return
  }
  busy.value = item.id
  error.value = ''
  try {
    await alerts.setActive(item, !item.active)
  } catch (cause) {
    showError(cause)
  } finally {
    busy.value = ''
  }
}
function askRemove(item: RentalAlertSubscription) {
  removing.value = item
  confirming.value = true
}
async function remove() {
  if (!removing.value || busy.value) return
  busy.value = removing.value.id
  error.value = ''
  try {
    await alerts.remove(removing.value)
  } catch (cause) {
    showError(cause)
  } finally {
    confirming.value = false
    busy.value = ''
  }
}
onMounted(() => {
  if (auth.user) void alerts.refresh()
})
watch(
  () => auth.user?.uid,
  uid => {
    if (uid) void alerts.refresh()
  }
)
</script>
<style scoped>
.rental-alert-panel__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.rental-alert-panel__create {
  margin: 0;
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.4;
}
.rental-alert-panel__head h2 {
  margin: 0;
}
.rental-alert-panel__create {
  margin-top: 32px;
}
.rental-alert-panel__head span,
.rental-alert-panel__hint,
.rental-alert-panel__last {
  font-size: 0.875rem;
  line-height: 20px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rental-alert-panel__head span {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
/* Dos contadores caben en un renglón o pasan al siguiente, sin cortar uno por la mitad. */
.rental-alert-panel__counts {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0 12px;
}
.rental-alert-panel__hint {
  margin: 4px 0 0;
}
.rental-alert-panel__outdated {
  font-size: 0.875rem;
  line-height: 20px;
}
.rental-alert-panel__outdated :deep(.v-alert__prepend) {
  margin-inline-end: 8px;
  font-size: 20px; /* glyph */
}
.rental-alert-panel__last {
  margin: 0;
  font-size: var(--cu-font-meta);
}
</style>

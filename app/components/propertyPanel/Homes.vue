<!--
  Homes of the panel, one per row: what each asks, what similar ones ask, how far apart they are, how
  long it has been on offer and how long similar ones take to leave. The example, the followed homes
  and the lists of a zone are this same table.
-->
<template>
  <DataTableTools
    :headers="headers"
    :items="homes"
    :tools="false"
    :label="label"
    noun="propiedades"
    class="panel-homes"
  >
    <template #[`item.title`]="{ item }">
      <div class="panel-homes__home">
        <span class="panel-homes__photo">
          <DirectoryCardImage :src="item.photo" alt="" icon="mdi-home-outline" />
        </span>
        <span>
          <NuxtLink
            class="cu-link font-weight-bold"
            :to="localePath(propertyPanelReportPath(item.id))"
            >{{ item.title }}</NuxtLink
          >
          <span class="panel-homes__meta">
            <span translate="no">{{ panelPlace(item) }}</span>
            <template v-if="panelSize(item)"> · {{ panelSize(item) }}</template>
          </span>
          <span v-if="item.agency" class="panel-homes__meta">
            <span translate="no">{{ item.agency.name }}</span>
            <template v-if="item.agency.deduced">
              · <span>Reconocida por el mismo aviso en otro portal</span></template
            >
          </span>
        </span>
      </div>
    </template>
    <template #[`item.price`]="{ item }">
      <strong>{{ panelPrice(item.price) }}</strong>
      <span v-if="item.currencyInferred" class="panel-homes__meta text-warning"
        >El portal dice pesos. Hay que corregir la moneda.</span
      >
      <span v-if="item.lastPct && Math.abs(item.lastPct) >= 0.5" class="panel-homes__meta">
        <span>{{ item.lastPct < 0 ? 'Bajó' : 'Subió' }}</span>
        {{ formatNumber(Math.abs(item.lastPct), 0) }} %
        <template v-if="item.changedOn">({{ shortDay(item.changedOn) }})</template>
      </span>
    </template>
    <template #[`item.estimate`]="{ item }">
      <template v-if="item.estimate">
        {{ money(item, item.estimate.usd) }}
        <span class="panel-homes__meta"
          >{{ money(item, item.estimate.lowUsd) }} – {{ money(item, item.estimate.highUsd) }}</span
        >
      </template>
      <span v-else class="text-medium-emphasis">Sin parecidas</span>
    </template>
    <template #[`item.gap`]="{ item }">
      <VChip
        v-if="item.estimate"
        size="small"
        variant="tonal"
        :color="STATE_COLOR[priceStateOf(item.estimate.gapPct)]"
      >
        <span class="me-1">{{ signedPct(item.estimate.gapPct) }}</span>
        <span>{{ SHORT_STATE[priceStateOf(item.estimate.gapPct)] }}</span>
      </VChip>
      <span v-else>—</span>
    </template>
    <template #[`item.days`]="{ item }">
      <template v-if="item.days !== null">
        <strong :class="{ 'text-warning': item.late }">{{ panelWeeks(item.days) }}</strong>
        <span v-if="item.zoneDays !== null" class="panel-homes__meta">
          <span>En la zona:</span> {{ panelWeeks(item.zoneDays) }}
        </span>
      </template>
      <span v-else>—</span>
    </template>
    <template #[`item.time`]="{ item }">{{ panelWeeksRange(item.time) ?? '—' }}</template>
    <template #[`item.actions`]="{ item }">
      <span class="panel-homes__actions">
        <VBtn
          v-if="item.url"
          :href="item.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          icon="mdi-open-in-new"
          variant="text"
          size="small"
          aria-label="Abrir el aviso"
          title="Abrir el aviso"
        />
        <VBtn
          v-if="item.own"
          icon="mdi-close"
          variant="text"
          size="small"
          aria-label="Dejar de seguir"
          title="Dejar de seguir"
          @click="emit('remove', item)"
        />
      </span>
    </template>
  </DataTableTools>
</template>

<script setup lang="ts">
import { closedDay } from '~/utils/closedListings'
import { formatNumber } from '~/utils/format'
import { propertyEstimateMoney, signedPct } from '~/utils/propertyEstimate'
import {
  panelPlace,
  panelPrice,
  panelSize,
  panelWeeks,
  panelWeeksRange,
  priceStateOf,
  propertyPanelReportPath,
  type PanelHome,
} from '~/utils/propertyPanel'
import type { DataTableToolsHeader } from '~/utils/tableTools'

const props = defineProps<{ homes: readonly PanelHome[]; usdUyu: number | null; label: string }>()
const emit = defineEmits<{ remove: [home: PanelHome] }>()
const localePath = useLocalePath()
const { locale } = useI18n()

const STATE_COLOR = {
  above: 'warning',
  price: 'success',
  below: 'link',
  unlike: undefined,
} as const
const SHORT_STATE = {
  above: 'Más cara',
  price: 'En precio',
  below: 'Más barata',
  unlike: 'Muy distinta',
} as const

const headers = computed<DataTableToolsHeader<PanelHome>[]>(() => {
  const all: (DataTableToolsHeader<PanelHome> | false)[] = [
    { key: 'title', title: 'Propiedad', sortable: false, stack: 'title', minWidth: 240 },
    { key: 'price', title: 'Pide', sortable: false, stack: 'fact' },
    { key: 'estimate', title: 'Piden las parecidas', sortable: false, stack: 'fact' },
    { key: 'gap', title: 'Diferencia', sortable: false, stack: 'fact' },
    { key: 'days', title: 'Semanas publicada', align: 'start', sortable: false, stack: 'fact' },
    // Sales have no record of how long they take.
    props.homes.some(home => home.time) && {
      key: 'time',
      title: 'Semanas hasta irse',
      sortable: false,
      stack: 'fact',
    },
    { key: 'actions', title: '', sortable: false, stack: 'prose' },
  ]
  return all.filter(header => header !== false)
})
const money = (home: PanelHome, usd: number): string =>
  props.usdUyu === null
    ? '—'
    : propertyEstimateMoney(usd, home.operation, home.price.currency, props.usdUyu)
const shortDay = (day: string): string => closedDay(`${day}T12:00:00Z`, locale.value)
</script>

<style scoped>
.panel-homes__home {
  display: flex;
  align-items: center;
  gap: 12px;
}
.panel-homes__photo {
  flex: none;
  display: grid;
  place-items: center;
  width: 72px;
  height: 56px;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.panel-homes__meta {
  display: block;
  font-size: 0.8rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.panel-homes__actions {
  display: inline-flex;
}
</style>

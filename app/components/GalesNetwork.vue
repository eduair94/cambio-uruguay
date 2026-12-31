<!--
  Arriba de la tabla de sucursales de Cambio Gales: a cuánto está su dólar hoy y qué locales abren el
  domingo y de noche. El horario sale de la misma lista que las fichas (`branchCorrections.ts`).
-->
<template>
  <section data-testid="gales-network">
    <StatRow v-if="stats.length" :stats="stats" class="mb-4" />

    <template v-if="weekend.sunday.length">
      <h2 class="cu-section-title mb-3">Locales de Gales que abren los domingos y de noche</h2>
      <RowList class="mb-3">
        <RowItem
          v-for="local in weekend.sunday"
          :key="local.slug"
          :to="localePath(`/sucursal/${local.slug}`)"
          icon="mdi-weather-night"
        >
          <span translate="no">{{ local.address }}</span>
          <template #subtitle>{{ local.hours }}</template>
        </RowItem>
      </RowList>
      <p class="text-body-2 mb-2">
        Los sábados abren además <strong>{{ weekend.saturdayOnly }}</strong> locales, con horario
        más corto. En la tabla está el de cada uno.
      </p>
    </template>

    <p v-if="summer" class="text-body-2 mb-2">
      <strong>Horario de verano en Punta del Este:</strong> lunes a viernes de 10 a 21 y sábados de
      10 a 17. Gales no dice desde ni hasta qué día: confirmalo por WhatsApp.
    </p>

    <p class="text-caption text-medium-emphasis mb-0">
      Horarios y WhatsApp:
      <a class="cu-link" v-bind="SOURCE_LINK">sucursales de Cambio Gales</a>, leídas el
      <span>{{ readOn }}</span
      >.
    </p>
  </section>
</template>

<script setup lang="ts">
import { GALES_BRANCHES_URL, GALES_READ } from '~/utils/branchCorrections'
import type { BranchPage } from '~/utils/branches'
import { galesWeekend } from '~/utils/galesNetwork'

const props = defineProps<{
  branches: BranchPage[]
  usd: { buy: number; sell: number } | null
}>()

const SOURCE_LINK = { href: GALES_BRANCHES_URL, target: '_blank', rel: 'noopener noreferrer' }

const { locale } = useI18n()
const localePath = useLocalePath()

const money = (value: number) =>
  `$ ${value.toLocaleString(dateLocale(locale.value), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const stats = computed(() =>
  props.usd
    ? [
        { label: 'Te venden el dólar a', value: money(props.usd.sell), note: 'pizarra de hoy' },
        { label: 'Te compran el dólar a', value: money(props.usd.buy), note: 'pizarra de hoy' },
      ]
    : []
)
const weekend = computed(() => galesWeekend(props.branches))
/** El local de Gorlero es el único con horario de verano en el sitio de la casa. */
const summer = computed(() => props.branches.some(branch => branch.id === '2566-3'))
const readOn = computed(() =>
  new Date(`${GALES_READ}T00:00:00Z`).toLocaleDateString(dateLocale(locale.value), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
)
</script>

<!--
  Lo que el padrón del BCU no dice de cada sucursal del BROU: si tiene caja, si abre todos los días y
  dónde hay un cajero. Sale de la página de sucursales del propio banco (`utils/brouNetwork.ts`).
-->
<template>
  <section v-if="data" data-testid="brou-network">
    <h2 class="cu-section-title mb-3">
      {{
        deptLabel
          ? `Cajas y horarios del BROU en ${deptLabel}`
          : 'Sucursales del BROU que no abren todos los días'
      }}
    </h2>
    <p class="text-body-2 cu-prose mb-2">
      El banco publica <strong>{{ data.totals.branches }}</strong> locales y les marca caja a
      <strong>{{ data.totals.cash }}</strong
      >. En los demás conviene llamar al 1996 antes de ir a depositar o retirar en ventanilla.
    </p>
    <p v-if="!deptLabel" class="text-body-2 cu-prose mb-3">
      Estas abren sólo algunos días o no atienden al público. Las demás abren de lunes a viernes. En
      la página de cada departamento están todas, con sus cajeros.
    </p>
    <DataTableTools
      :headers="branchHeaders"
      :items="data.branches"
      :tools="data.branches.length > 7"
      label="las sucursales del BROU"
      noun="sucursales"
      class="mb-4"
    >
      <template #item.cash="{ item }">{{ cashText(item) }}</template>
    </DataTableTools>

    <SourceDiscrepancyAlert v-if="discrepancy" :discrepancy="discrepancy" class="mb-4" />

    <template v-if="data.atms.length">
      <h2 class="cu-section-title mt-6 mb-3">Cajeros automáticos del BROU en {{ deptLabel }}</h2>
      <p class="text-body-2 cu-prose mb-3">
        Son <strong>{{ data.totals.atms }}</strong
        >, y <strong>{{ data.totals.allDay }}</strong> funcionan las 24 horas. «Horario bancario» es
        como lo publica el banco: abre y cierra con la sucursal.
      </p>
      <DataTableTools
        :headers="atmHeaders"
        :items="data.atms"
        :tools="data.atms.length > 7"
        label="los cajeros del BROU"
        noun="cajeros"
        noun-gender="m"
      />
    </template>

    <p class="text-caption text-medium-emphasis mt-3 mb-0">
      Fuente:
      <a class="cu-link" v-bind="SOURCE_LINK">sucursales y servicios del BROU</a>, leída el
      <span>{{ readOn }}</span
      >. No contamos las oficinas de inversiones.
    </p>
  </section>
</template>

<script setup lang="ts">
import type { DataTableToolsHeader } from '~/utils/tableTools'
import {
  BROU_NETWORK_SOURCE,
  type BrouAtm,
  type BrouBranch,
  type BrouNetworkView,
} from '~/utils/brouNetwork'
import type { SourceDiscrepancy } from '~/utils/sourceDiscrepancy'

const props = defineProps<{
  /** Departamento de la ruta; sin él, el resumen del país. */
  dept?: string
  deptLabel?: string
  /** Las sucursales de la página donde el banco y el BCU dan otro horario. */
  discrepancy?: SourceDiscrepancy | null
}>()

const SOURCE_LINK = { href: BROU_NETWORK_SOURCE, target: '_blank', rel: 'noopener noreferrer' }

const { locale } = useI18n()
// Sin `await`: el servidor la espera igual y la página no suma otro límite de Suspense.
const { data } = useFetch<BrouNetworkView>('/api/brou-network', {
  key: `brou-network-${props.dept || 'pais'}`,
  query: props.dept ? { dept: props.dept } : {},
})

const cashText = (row: BrouBranch) => (row.cash ? 'Sí' : 'No la indica')
const branchHeaders: DataTableToolsHeader<BrouBranch>[] = [
  { title: 'Sucursal', key: 'name', cellProps: { class: 'cu-cell-title' } },
  { title: 'Dirección', key: 'address' },
  { title: 'Horario', key: 'hours' },
  { title: 'Caja', key: 'cash', text: cashText },
]
const atmHeaders: DataTableToolsHeader<BrouAtm>[] = [
  { title: 'Dónde', key: 'place', cellProps: { class: 'cu-cell-title' } },
  { title: 'Zona', key: 'area' },
  { title: 'Dirección', key: 'address' },
  { title: 'Horario', key: 'hours' },
]

const readOn = computed(() =>
  data.value
    ? new Date(`${data.value.readOn}T00:00:00Z`).toLocaleDateString(dateLocale(locale.value), {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : ''
)
</script>

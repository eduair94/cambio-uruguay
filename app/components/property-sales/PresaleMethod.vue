<!--
  What goes under the list of /apartamentos-en-pozo-uruguay: whether the wait comes with a discount, zone by
  zone, how each one is compared, what stays without a figure and what to check before signing. The rule
  is classes/propertyyield/presale.ts; docs/app/PROPERTY_YIELD.md says how each limit was chosen.
-->
<template>
  <div class="cu-gap-above">
    <PageSection v-if="summary" id="descuento" title="¿La espera viene con descuento?">
      <template #intro>
        Comparamos {{ number(summary.homes) }} avisos en pozo con lo que piden hoy los terminados
        parecidos.
      </template>
      <StatRow :stats="stats" />
      <DataTableTools
        v-if="summary.zones.length"
        :headers="headers"
        :items="summary.zones"
        :initial-sort="[{ key: 'homes', order: 'desc' }]"
        noun="barrios"
        noun-gender="m"
        label="lo que piden los apartamentos en pozo por barrio"
      />
      <p>
        Una diferencia de menos de 15 % entra en el error de la estimación: leela como parecida.
      </p>
    </PageSection>

    <PageSection id="antes-de-firmar" title="Antes de firmar">
      <BulletList :items="PRESALE_CHECKS" />
      <p>
        No es asesoramiento legal ni de inversión. Llevá el contrato a tu escribano antes de señar.
      </p>
    </PageSection>

    <PageSection id="como-se-compara" title="Cómo comparamos cada uno">
      <BulletList :items="PRESALE_STEPS" />
    </PageSection>

    <PageSection
      id="sin-comparar"
      title="Los que quedan sin comparar"
      intro="Aparecen en la lista, sin una cifra al lado."
    >
      <BulletList :items="PRESALE_LEFT_OUT" />
    </PageSection>

    <!-- :ad="false": the directory above already carries its unit in the grid. -->
    <FaqSection
      :items="PRESALE_FAQ"
      heading="Preguntas frecuentes"
      heading-id="preguntas"
      :ad="false"
    />

    <PageNextSteps :links="PRESALE_NEXT" class="cu-gap-above" />
    <PageSources :sources="PRESALE_SOURCES" :verified-at="PRESALE_VERIFIED" class="cu-gap-above" />
  </div>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import type { PublicPresaleSummary } from '~/utils/presale'
import {
  PRESALE_CHECKS,
  PRESALE_FAQ,
  PRESALE_LEFT_OUT,
  PRESALE_NEXT,
  PRESALE_SOURCES,
  PRESALE_STEPS,
  PRESALE_VERIFIED,
} from '~/utils/presaleFaq'
import { signedPct } from '~/utils/propertyEstimate'
import type { PublicYieldSnapshot } from '~/utils/propertyRentability'
import { rentPercent } from '~/utils/propertySaleRentText'
import { propertySaleMoney } from '~/utils/propertySales'
import type { DataTableToolsHeader } from '~/utils/tableTools'

// Until the job has compared any, the section is not drawn.
const { data: summary } = await useFetch('/api/property-sales/rentabilidad', {
  key: 'property-presale-summary',
  transform: (snapshot: PublicYieldSnapshot | null) => snapshot?.presale ?? null,
})

const number = (value: number) => formatNumber(value, 0)
const pct = (value: number | null) => (value === null ? '–' : rentPercent(value, 'es'))
const usd = (value: number | null) =>
  value === null ? '–' : propertySaleMoney(Math.round(value), 'USD', 'es')
const stats = computed(() => {
  const value = summary.value
  if (!value) return []
  return [
    {
      label: 'Contra uno terminado',
      value: signedPct(value.gapPct),
      note: 'la mitad pide más que eso y la mitad pide menos',
    },
    {
      label: 'Alquilado deja, neto al año',
      value: pct(value.netPct),
      note: 'una vez terminado, con los alquileres de hoy',
    },
    ...(value.priceErrorPct === null
      ? []
      : [
          {
            label: 'Error típico de la estimación',
            value: pct(value.priceErrorPct),
            note: 'probada con terminados, sin mirar su precio',
          },
        ]),
  ]
})

type Row = PublicPresaleSummary['zones'][number]
const headers: DataTableToolsHeader<Row>[] = [
  {
    title: 'Barrio',
    key: 'neighborhood',
    text: ({ neighborhood, department }) =>
      department === 'Montevideo' ? neighborhood : `${neighborhood}, ${department}`,
  },
  {
    title: 'Contra uno terminado',
    key: 'gapPct',
    align: 'end',
    stack: 'lead',
    text: ({ gapPct }) => signedPct(gapPct),
    sortValue: ({ gapPct }) => gapPct,
  },
  {
    title: 'Por m², con gastos',
    key: 'm2Usd',
    align: 'end',
    text: ({ m2Usd }) => usd(m2Usd),
    sortValue: ({ m2Usd }) => m2Usd,
  },
  {
    title: 'Neto al año',
    key: 'netPct',
    align: 'end',
    text: ({ netPct }) => pct(netPct),
    sortValue: ({ netPct }) => netPct,
  },
  {
    title: 'Avisos comparados',
    key: 'homes',
    align: 'end',
    text: ({ homes }) => number(homes),
    sortValue: ({ homes }) => homes,
  },
]
</script>

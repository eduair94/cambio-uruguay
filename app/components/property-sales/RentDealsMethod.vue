<!--
  What goes under the list of /oportunidades-compra-para-alquilar-uruguay: how a home gets in, how far the
  estimated rent falls from the real one, what is left out however much it seems to leave, and what the
  percentage does not include. The rule is classes/propertyyield/deals.ts; docs/app/PROPERTY_YIELD.md says
  how each limit was measured.
-->
<template>
  <div class="cu-gap-above">
    <PageSection id="como-se-elige" title="Por qué una vivienda aparece acá">
      <BulletList :items="RENT_DEALS_STEPS" />
      <p class="cu-measure cu-links">
        Los gastos son supuestos nuestros, salvo el IRPF. En la ficha de cada vivienda los cambiás
        por los tuyos.
      </p>
    </PageSection>

    <PageSection v-if="accuracy" id="cuanto-le-erramos" title="Cuánto le erramos al alquiler">
      <template #intro>
        Probamos el método con {{ number(accuracy.n) }} alquileres publicados, sin mirar su precio.
      </template>
      <StatRow :stats="stats" />
      <DataTableTools
        v-if="accuracy.rows.length"
        :headers="headers"
        :items="accuracy.rows"
        :tools="false"
        noun="lugares"
        noun-gender="m"
        label="el error por lugar y tipo de vivienda"
      />
      <p v-if="accuracy.rented" class="cu-measure">
        También lo comparamos con lo que pagan los inquilinos de {{ number(accuracy.rented.n) }}
        viviendas en venta que lo dicen en su aviso.
        <template v-if="accuracy.rented.biasPct > 1">
          Ahí estimamos {{ pct(accuracy.rented.biasPct) }} de más: lo que se pide hoy suele ser más
          que lo que paga un contrato ya firmado.
        </template>
      </p>
    </PageSection>

    <PageSection
      id="descartadas"
      title="Lo que queda afuera aunque parezca rendir"
      intro="Un porcentaje muy alto suele querer decir que el aviso no cuenta todo o que la vivienda tiene un problema."
    >
      <BulletList :items="RENT_DEALS_DISCARDED" />
    </PageSection>

    <PageSection id="falta-restar" title="Lo que el porcentaje no incluye">
      <p class="cu-measure cu-links">
        La
        <NuxtLink :to="localePath('/contribucion-inmobiliaria-uruguay')"
          >contribución inmobiliaria</NuxtLink
        >
        y el
        <NuxtLink :to="localePath('/impuesto-de-primaria-uruguay')">impuesto de Primaria</NuxtLink>
        se calculan sobre el valor catastral, que los avisos no publican. Pedí el número de padrón y
        restalos: bajan lo que te queda.
      </p>
      <p class="cu-measure">
        Tampoco suponemos que la vivienda o el alquiler vayan a subir. Eso no se sabe hoy.
      </p>
    </PageSection>

    <!-- :ad="false": the directory above already carries its unit in the grid. -->
    <FaqSection
      :items="RENT_DEALS_FAQ"
      heading="Preguntas frecuentes"
      heading-id="preguntas"
      expanded
      :ad="false"
    />

    <div class="rent-deals-method__end">
      <PageNextSteps :links="RENT_DEALS_NEXT" />
      <PageSources :sources="RENT_DEALS_SOURCES" :verified-at="RENT_DEALS_VERIFIED" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PublicYieldSnapshot, YieldAccuracy } from '~/utils/propertyRentability'
import { rentPercent } from '~/utils/propertySaleRentText'
import {
  RENT_DEALS_DISCARDED,
  RENT_DEALS_FAQ,
  RENT_DEALS_NEXT,
  RENT_DEALS_SOURCES,
  RENT_DEALS_STEPS,
  RENT_DEALS_VERIFIED,
} from '~/utils/rentDealsFaq'
import type { DataTableToolsHeader } from '~/utils/tableTools'

const localePath = useLocalePath()
// Without the job's measurement the section is not drawn: nothing here repeats an old figure.
const { data: accuracy } = await useFetch('/api/property-sales/rentabilidad', {
  key: 'property-yield-accuracy',
  transform: (snapshot: PublicYieldSnapshot | null) => snapshot?.accuracy ?? null,
})

const number = (value: number) => value.toLocaleString('es-UY')
const pct = (value: number) => rentPercent(value, 'es')
const stats = computed(() => {
  const value = accuracy.value
  if (!value) return []
  return [
    {
      label: 'Error típico',
      value: pct(value.medianErrorPct),
      note: 'la mitad de las veces fue ese o menos',
    },
    {
      label: 'Estimaciones a menos de 20 %',
      value: pct(value.within20Pct),
      note: 'del alquiler que pedía el aviso',
    },
    ...(value.rangeHoldsPct === null
      ? []
      : [
          {
            label: 'Alquileres dentro del rango',
            value: pct(value.rangeHoldsPct),
            note: 'el que muestra cada ficha',
          },
        ]),
  ]
})

type Row = YieldAccuracy['rows'][number]
const KIND = { casa: 'Casas', apartamento: 'Apartamentos' } as const
const headers: DataTableToolsHeader<Row>[] = [
  {
    title: 'Lugar',
    key: 'place',
    text: ({ place }) => (place === 'resto' ? 'Resto del país' : place),
  },
  { title: 'Tipo', key: 'propertyType', text: ({ propertyType }) => KIND[propertyType] },
  {
    title: 'Error típico',
    key: 'medianErrorPct',
    align: 'end',
    stack: 'lead',
    text: ({ medianErrorPct }) => pct(medianErrorPct),
    sortValue: ({ medianErrorPct }) => medianErrorPct,
  },
  {
    title: 'A menos de 20 %',
    key: 'within20Pct',
    align: 'end',
    text: ({ within20Pct }) => pct(within20Pct),
    sortValue: ({ within20Pct }) => within20Pct,
  },
  {
    title: 'Alquileres probados',
    key: 'n',
    align: 'end',
    text: ({ n }) => number(n),
    sortValue: ({ n }) => n,
  },
]
</script>

<style scoped>
.rent-deals-method__end {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-6);
  margin-top: var(--cu-space-6);
}
</style>

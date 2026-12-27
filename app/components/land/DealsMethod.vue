<!--
  What goes under the list of /oportunidades-terrenos-uruguay: the three reasons with their rule and
  their limit, what is left out however cheap, and why there is no expected rise. The limits come from
  LAND_POLICY (classes/terrenos/verdict.ts); docs/app/TERRENOS.md says how each one was measured.
-->
<template>
  <div class="cu-gap-above">
    <PageSection
      id="motivos"
      title="Por qué un terreno aparece acá"
      intro="Tiene que cumplir uno de los dos primeros motivos. No los sumamos en un puntaje: cada aviso dice cuáles cumple."
    >
      <div class="land-method__reasons">
        <SurfaceCard v-for="{ reason, rule, limit } in LAND_REASON_RULES" :key="reason" stretch>
          <h3 class="cu-block-title land-method__reason">
            <VIcon :icon="LAND_REASON_TEXT[reason].icon" size="22" aria-hidden="true" />
            <span>{{ LAND_REASON_TEXT[reason].text }}</span>
          </h3>
          <p>{{ rule }}</p>
          <p class="text-body-2 text-medium-emphasis">{{ limit }}</p>
        </SurfaceCard>
      </div>
      <p class="cu-measure cu-links">
        Pedimos una diferencia de 20 % porque el método se equivoca: probado con lotes que ya tenían
        precio, la mitad de las veces la diferencia fue de 19 % o menos. En chacras fue de 27 %, y
        ahí pedimos 30 %.
        <NuxtLink :to="localePath(`${LAND_PATH}#como-comparamos`)"
          >Con qué comparamos cada terreno</NuxtLink
        >.
      </p>
    </PageSection>

    <PageSection
      id="descartados"
      title="Lo que queda afuera aunque sea barato"
      intro="Estos siguen en el directorio, con su advertencia, pero no los mostramos como oportunidad."
    >
      <ul class="cu-list cu-prose">
        <li v-for="item in LAND_DISCARDED" :key="item">{{ item }}</li>
      </ul>
    </PageSection>

    <PageSection id="suba" title="Por qué no decimos cuánto va a subir">
      <p class="cu-measure">
        Porque no lo sabemos. Que una zona haya sumado viviendas cuenta lo que ya pasó, y ese cambio
        puede estar en el precio que hoy se pide. Tampoco tenemos los precios a los que se vendieron
        los terrenos: sólo los que piden los avisos.
      </p>
      <p class="cu-measure">
        Un terreno, mientras tanto, cuesta plata: la contribución, el mantenimiento y los gastos
        comunes si está en un barrio privado. Sumalos antes de comprar para esperar.
      </p>
    </PageSection>

    <PageSection id="ventas-de-campo" title="A cuánto se vendió la hectárea de campo">
      <template #intro>
        Son ventas registradas de 10 hectáreas o más, en dólares por hectárea, por departamento. No
        sirven para un lote ni para una chacra chica, que piden mucho más por hectárea.
      </template>
      <StatRow
        :stats="[
          {
            label: 'Promedio del país en 2025',
            value: landUsd(LAND_FIELD_SALES.usdHa),
            note: 'por hectárea',
          },
          {
            label: 'Ventas registradas',
            value: landNumber(LAND_FIELD_SALES.operations),
            note: 'de 10 hectáreas o más',
          },
        ]"
      />
      <DataTableTools
        :headers="fieldHeaders"
        :items="LAND_FIELD_SALES.departments"
        :tools="false"
        :initial-sort="[{ key: 'usdHa', order: 'desc' }]"
        noun="departamentos"
        noun-gender="m"
        label="las ventas de campo por departamento"
      >
        <template #item.department="{ item }">
          <span class="font-weight-medium" translate="no">{{ item.department }}</span>
        </template>
      </DataTableTools>
      <p class="cu-measure text-body-2 text-medium-emphasis cu-links">
        Con pocas ventas, una sola grande mueve el promedio. La publicación no trae cifra de
        Montevideo.
        <a :href="LAND_FIELD_SALES.url" target="_blank" rel="noopener">Informe de DIEA (PDF)</a>.
      </p>
    </PageSection>

    <!-- :ad="false": the directory above already carries its unit in the grid. -->
    <FaqSection
      :items="LAND_DEALS_FAQ"
      heading="Preguntas frecuentes"
      heading-id="preguntas"
      expanded
      :ad="false"
    />

    <div class="land-method__end">
      <PageNextSteps :links="LAND_DEALS_NEXT" />
      <PageSources :sources="LAND_DEALS_SOURCES" :verified-at="LAND_VERIFIED" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { LAND_PATH } from '~/utils/land'
import {
  LAND_DEALS_FAQ,
  LAND_DEALS_NEXT,
  LAND_DEALS_SOURCES,
  LAND_DISCARDED,
  LAND_FIELD_SALES,
  LAND_REASON_RULES,
  LAND_VERIFIED,
} from '~/utils/landFaq'
import { LAND_REASON_TEXT, landNumber, landUsd } from '~/utils/landText'
import type { DataTableToolsHeader } from '~/utils/tableTools'

const localePath = useLocalePath()
type FieldSales = (typeof LAND_FIELD_SALES.departments)[number]
const fieldHeaders: DataTableToolsHeader<FieldSales>[] = [
  { title: 'Departamento', key: 'department' },
  {
    title: 'Por hectárea',
    key: 'usdHa',
    align: 'end',
    nowrap: true,
    stack: 'lead',
    text: ({ usdHa }) => landUsd(usdHa),
    sortValue: ({ usdHa }) => usdHa,
  },
  {
    title: 'Ventas',
    key: 'operations',
    align: 'end',
    text: ({ operations }) => landNumber(operations),
    sortValue: ({ operations }) => operations,
  },
]
</script>

<style scoped>
.land-method__reasons {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: var(--cu-space-4);
}
.land-method__reason {
  display: flex;
  align-items: flex-start;
  gap: var(--cu-space-2);
  margin-bottom: var(--cu-space-3);
}
.land-method__end {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-6);
  margin-top: var(--cu-space-6);
}
</style>

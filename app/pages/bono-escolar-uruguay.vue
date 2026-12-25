<template>
  <ContentPage :page="SCHOOL_BONUS_PAGE">
    <template #lead>
      En 2027 el bono suma a las escuelas y jardines públicos del quintil 4, además de los que ya
      cobraron. <strong>No hay que anotarse</strong>: se consulta con la cédula del niño. La ANEP
      todavía no anunció el monto ni el día. En 2026 fueron
      <strong>{{ LAST_AMOUNT }} por escolar</strong> y se pagaron desde el 3 de marzo.
    </template>
    <template #after>
      <KeyNote icon="mdi-school-outline" label="Lo que decide es la escuela, no tu sueldo">
        La ANEP ordena sus centros en cinco grupos, del más vulnerable al menos: son los quintiles.
        Si la escuela entra, cobran todos sus alumnos, tengan o no asignación familiar.
      </KeyNote>
    </template>

    <PageSection id="me-toca" title="¿Me toca en 2027?" intro="Buscá a qué centro va tu hijo.">
      <FactTable :headers="CASE_HEADERS" :items="CASE_ROWS" />
      <template #note>
        Es el plan que publicó la ANEP. La beca del liceo y de UTU está explicada en
        <NuxtLink :to="localePath('/becas-para-estudiar-uruguay')">becas para estudiar</NuxtLink>.
      </template>
    </PageSection>

    <PageSection id="consultar" title="Cómo consultar si te corresponde">
      <StepList :steps="CHECK_STEPS" />
      <template #note>
        El buscador:
        <a :href="SEARCH_URL" target="_blank" rel="noopener">bono.anep.edu.uy</a>.
      </template>
    </PageSection>

    <PageSection
      id="cuando-se-paga"
      title="Cuándo y dónde se cobra"
      intro="En 2026 hubo dos formas de pago, según si el niño cobraba asignación."
    >
      <ul>
        <li>
          <strong>Con asignación familiar:</strong> el bono llega junto con la asignación, en el
          mismo lugar.
        </li>
        <li>
          <strong>Sin asignación:</strong> se retira con la cédula del niño en Abitab, Anda,
          Redpagos o los supermercados El Dorado.
        </li>
      </ul>
      <p>
        Para 2027 falta el anuncio. Lo que ya tiene fecha es el inicio de clases en Inicial y
        Primaria, el <strong>1.º de marzo</strong>, y el cobro de las asignaciones de ese mes:
      </p>
      <FactTable :headers="MARCH_HEADERS" :items="MARCH_ROWS" />
      <template #note>
        Son las fechas de la asignación en marzo de 2027. Que el bono salga esos días es lo que pasó
        en 2026, no algo confirmado. Cómo saber tu día:
        <NuxtLink :to="localePath('/fecha-de-cobro-bps-uruguay')">fecha de cobro del BPS</NuxtLink>.
      </template>
    </PageSection>

    <PageSection id="ano-por-ano" title="Cómo fue creciendo, año por año">
      <FactTable :headers="EDITION_HEADERS" :items="EDITION_ROWS" />
      <template #note>
        El primer día es el de quienes cobran asignación; en 2025 el resto empezó a cobrar el lunes
        siguiente.
      </template>
    </PageSection>

    <PageSection id="estafas" title="Cuidado con los mensajes que piden anotarse">
      <p>
        El bono no tiene formulario, así que un enlace para inscribirse no es de la ANEP ni del BPS.
        Las formas más comunes de engaño están en
        <NuxtLink :to="localePath('/estafas-uruguay')">estafas en Uruguay</NuxtLink>.
      </p>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  CASE_ROWS,
  CHECK_STEPS,
  EDITION_ROWS,
  LAST_AMOUNT,
  MARCH_ROWS,
  SCHOOL_BONUS_PAGE,
  SEARCH_URL,
} from '~/utils/schoolBonus'

const localePath = useLocalePath()

const CASE_HEADERS = [
  { key: 'situation', title: 'Tu caso', prose: true },
  { key: 'answer', title: '¿Cobra en 2027?', prose: true },
]
const MARCH_HEADERS = [
  { key: 'how', title: 'Cómo cobrás la asignación', prose: true },
  { key: 'when', title: 'Marzo de 2027' },
]
const EDITION_HEADERS = [
  { key: 'year', title: 'Año' },
  { key: 'schools', title: 'Escuelas' },
  { key: 'pupils', title: 'Escolares' },
  { key: 'amount', title: 'Por escolar' },
  { key: 'firstDay', title: 'Primer día' },
]
</script>

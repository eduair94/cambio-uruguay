<template>
  <ContentPage :page="RENT_CREDIT_PAGE">
    <template #lead>
      Si alquilás tu vivienda permanente podés imputar el
      <strong>{{ RENT_CREDIT_PERCENT }} %</strong> del alquiler al pago de tu IRPF. Las dos cosas
      que más se malinterpretan: <strong>no es una devolución del alquiler</strong> —es un descuento
      del impuesto, y lo que sobra se pierde— y el requisito que más gente deja afuera, el plazo de
      un año, <strong>no está en la ley</strong>: lo pone una resolución de la DGI.
    </template>

    <PageSection id="calcular" :title="`El ${RENT_CREDIT_PERCENT} %, y qué significa`" free>
      <template #intro>
        La ley te deja imputar «hasta el monto equivalente al {{ RENT_CREDIT_PERCENT }} % (ocho por
        ciento) del precio del arrendamiento». Es un techo: se descuenta hasta donde llegue el
        impuesto del año y el excedente no se traslada ni se cobra.
      </template>
      <RentTaxCreditCalculator />
    </PageSection>

    <PageSection
      id="requisitos"
      title="Los requisitos, y qué norma pide cada uno"
      intro="La distinción importa cuando hay que discutirlo: la ley pide una sola cosa, el decreto agrega el contrato escrito y el resto es reglamentación de la DGI."
    >
      <SurfaceCard v-for="item in RENT_CREDIT_REQUIREMENTS" :key="item.id">
        <div class="d-flex flex-wrap align-center ga-2 mb-2">
          <h3 class="text-subtitle-1 font-weight-bold mb-0">{{ item.label }}</h3>
          <VChip :color="BASIS_COLOR[item.basis]" size="small" variant="tonal">
            {{ RENT_CREDIT_BASIS_LABEL[item.basis] }}
          </VChip>
        </div>
        <p>{{ item.detail }}</p>
        <p class="text-body-2">
          <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.cite }}</a>
        </p>
      </SurfaceCard>
    </PageSection>

    <PageSection
      id="no-lo-bloquea"
      title="Lo que no lo bloquea"
      intro="Tres situaciones muy comunes del mercado uruguayo que la gente cree descalificantes y no lo son."
    >
      <KeyNote
        v-for="item in RENT_CREDIT_NOT_REQUIRED"
        :key="item.id"
        tone="success"
        icon="mdi-check-circle-outline"
        :title="item.label"
      >
        <template #block>
          <p>{{ item.detail }}</p>
          <p class="text-body-2">
            <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.cite }}</a>
          </p>
        </template>
      </KeyNote>
    </PageSection>

    <PageSection id="limites" title="Hasta dónde llega, y qué pasa con lo que sobra">
      <SurfaceCard v-for="item in RENT_CREDIT_LIMITS" :key="item.id">
        <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ item.label }}</h3>
        <p>{{ item.detail }}</p>
        <p class="text-body-2">
          <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.cite }}</a>
        </p>
      </SurfaceCard>
    </PageSection>

    <!-- The old percentage still circulates as if it applied: both are shown with their norm. -->
    <PageSection
      id="el-porcentaje-viejo"
      :title="`El ${RENT_CREDIT_PREVIOUS_PERCENT} % que todavía circula`"
      :intro="`El crédito nació en el ${RENT_CREDIT_PREVIOUS_PERCENT} % y la Ley 20.124 lo subió. Si encontrás el ${RENT_CREDIT_PREVIOUS_PERCENT} % en una guía, está desactualizada.`"
    >
      <SurfaceCard v-for="step in RENT_CREDIT_RATE_HISTORY" :key="step.id" :accent="step.current">
        <div class="d-flex flex-wrap align-center ga-2 mb-2">
          <h3 class="text-subtitle-1 font-weight-bold mb-0">{{ step.percent }} %</h3>
          <VChip v-if="step.current" color="primary" size="small" variant="tonal">Vigente</VChip>
        </div>
        <p>{{ step.since }}</p>
        <p class="text-body-2">
          <a :href="step.url" target="_blank" rel="noopener noreferrer">{{ step.cite }}</a>
        </p>
      </SurfaceCard>
    </PageSection>

    <PageSection id="como-se-reclama" title="Cómo se reclama">
      <p>
        En la declaración jurada de IRPF, formularios 1102 o 1103, declarando el alquiler pagado y
        los datos del arrendador y del inmueble. Si además cobrás jubilación o pensión gravada, el
        crédito se imputa primero al IRPF y el excedente al IASS.
      </p>
      <p>
        La ficha oficial que se leyó para esta página es la del ejercicio
        {{ RENT_CREDIT_PUBLISHED_EXERCISE }}, publicada el
        {{ formatIsoDay(RENT_CREDIT_DGI_SHEET_DATE) }}. El calendario y los montos de cada campaña
        los publica la DGI cuando los publica: <strong>acá no se adelantan fechas</strong>.
      </p>
      <p>
        <NuxtLink :to="localePath('/declaracion-de-irpf-uruguay')">
          Ver quién está obligado a declarar IRPF y con qué formulario
        </NuxtLink>
      </p>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import {
  RENT_CREDIT_BASIS_LABEL,
  RENT_CREDIT_DGI_SHEET_DATE,
  RENT_CREDIT_LIMITS,
  RENT_CREDIT_NOT_REQUIRED,
  RENT_CREDIT_PAGE,
  RENT_CREDIT_PERCENT,
  RENT_CREDIT_PREVIOUS_PERCENT,
  RENT_CREDIT_PUBLISHED_EXERCISE,
  RENT_CREDIT_RATE_HISTORY,
  RENT_CREDIT_REQUIREMENTS,
  type RentCreditBasis,
} from '~/utils/rentTaxCredit'

const localePath = useLocalePath()

// The colour tells the law from the regulation at a glance, which is what the page is about.
// What the DGI adds on its own stays neutral.
const BASIS_COLOR: Partial<Record<RentCreditBasis, string>> = { ley: 'primary', decreto: 'info' }
</script>

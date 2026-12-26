<template>
  <ContentPage :page="HEALTH_CARD_PAGE">
    <template #lead>
      El carné de salud se busca como un precio, y la respuesta es que en tu prestador no tiene
      precio: el Decreto 274/017 obliga a las mutualistas, los seguros integrales y ASSE a expedirlo
      <strong>sin costo para el usuario</strong>. Lo que casi nadie sabe es que ese derecho viene
      con una condición —haber pasado por el médico general en los últimos
      {{ HEALTH_CARD_CONSULTATION_WINDOW_MONTHS }} meses— y que no cumplirla es la razón por la que
      tanta gente termina pagándolo en un consultorio privado.
    </template>
    <template #after>
      <KeyNote icon="mdi-cash-off" label="El orden que te ahorra la plata">
        Pedí primero la consulta con el médico general de tu prestador y recién después el carné.
        Hecho en ese orden cumplís la condición del MSP y no pagás nada. Hecho al revés, el
        prestador puede cobrarte la tasa moderadora más el aporte a la Caja de Profesionales
        Universitarios.
      </KeyNote>
    </template>

    <OwnVideoHook page="/carne-de-salud-uruguay" class="mb-6" />

    <RelatedInline class="cu-gap-below" />

    <PageSection
      id="cuanto-sale"
      title="Cuánto sale, según dónde lo hagas"
      intro="Hay tres situaciones distintas y sólo una de ellas tiene un precio publicado de forma oficial. El de los consultorios privados no lo publica nadie, así que acá no aparece inventado."
    >
      <StatRow :stats="prices" />
      <VAlert type="info" variant="tonal" density="comfortable">
        La cifra de <strong>{{ asseCostUr }} UR</strong> la publica el trámite de ASSE en gub.uy.
        Está expresada en Unidades Reajustables y no en pesos porque el INE la actualiza todos los
        meses; acá se convierte con
        <NuxtLink :to="localePath('/indicadores/unidad-reajustable')"
          >el valor de la UR del día</NuxtLink
        >.
      </VAlert>
    </PageSection>

    <PageSection
      id="reglas"
      title="Las cinco reglas que deciden si pagás"
      intro="Cada una lleva la transcripción textual de la norma que la dice. Si en tu prestador te responden otra cosa, esta es la letra que podés mostrar."
    >
      <VRow>
        <VCol v-for="rule in HEALTH_CARD_RULES" :key="rule.headline" cols="12" md="6">
          <NormCard
            :headline="rule.headline"
            :detail="rule.detail"
            :quote="rule.quote"
            :article="rule.article"
            :url="HEALTH_CARD_SOURCES[rule.sourceIndex]?.url"
          />
        </VCol>
      </VRow>
    </PageSection>

    <PageSection
      id="cuanto-dura"
      title="Cuánto dura"
      intro="Son dos documentos distintos con dos plazos distintos, y confundirlos es lo que hace que alguien se quede sin carné vigente en medio de una contratación."
    >
      <FactTable :headers="VALIDITY_HEADERS" :items="VALIDITY" />
    </PageSection>

    <PageSection
      id="requisitos"
      title="Qué llevar: los requisitos de ASSE"
      intro="Es la única lista publicada de forma oficial y completa. Cada mutualista puede pedir lo suyo, así que confirmá con la tuya antes de ir; el grueso coincide."
    >
      <VRow density="compact">
        <VCol v-for="req in HEALTH_CARD_REQUIREMENTS" :key="req.item" cols="12" sm="6">
          <SurfaceCard padding="compact" stretch>
            <div class="d-flex align-start">
              <VIcon
                icon="mdi-check-circle-outline"
                size="small"
                color="primary"
                class="mr-3 mt-1"
              />
              <div>
                <p class="font-weight-medium mb-1">{{ req.item }}</p>
                <p v-if="req.note" class="text-body-2 text-medium-emphasis">{{ req.note }}</p>
              </div>
            </div>
          </SurfaceCard>
        </VCol>
      </VRow>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type { ExchangeRate } from '~/types/api'
import { currentIndicatorValue, indicatorFromSlug } from '~/utils/indicators'
import {
  HEALTH_CARD_ASSE_COST_UR,
  HEALTH_CARD_CONSULTATION_WINDOW_MONTHS,
  HEALTH_CARD_MAX_VALIDITY_MONTHS,
  HEALTH_CARD_PAGE,
  HEALTH_CARD_PROVISIONAL_VALIDITY_MONTHS,
  HEALTH_CARD_REQUIREMENTS,
  HEALTH_CARD_RULES,
  HEALTH_CARD_SOURCES,
  healthCardCostInPesos,
} from '~/utils/healthCard'

const localePath = useLocalePath()
const { getProcessedExchangeData } = useApiService()

const asseCostUr = HEALTH_CARD_ASSE_COST_UR.toLocaleString('es-UY', { minimumFractionDigits: 1 })

// El valor de la UR se lee en SSR de la misma API que alimenta /indicadores. Si
// la API no contesta, `currentIndicatorValue` cae al valor de referencia del
// catálogo, y si ni eso sirve la tarjeta muestra sólo «0,4 UR».
const { data: urValue } = await useAsyncData('carne-salud-ur', async () => {
  const indicator = indicatorFromSlug('unidad-reajustable')
  if (!indicator) return null
  const result = await getProcessedExchangeData('')
  const rows = (result?.exchangeData ?? []) as ExchangeRate[]
  return currentIndicatorValue(rows, indicator)
})

const prices = computed(() => {
  const pesos = healthCardCostInPesos(urValue.value)
  return [
    {
      label: 'En tu prestador integral',
      value: '$ 0',
      note: 'Tu mutualista, tu seguro o ASSE si sos usuario. Sin costo, cumpliendo la condición de la consulta previa.',
    },
    {
      label: 'En ASSE, sin ser usuario de ASSE',
      value: `${asseCostUr} UR`,
      note:
        pesos === null
          ? 'El importe en pesos depende del valor vigente de la Unidad Reajustable.'
          : `Son unos $ ${pesos.toLocaleString('es-UY', { maximumFractionDigits: 0 })} con la UR de hoy. El importe en pesos cambia cada mes, cuando se actualiza la unidad.`,
    },
    {
      label: 'En un consultorio privado',
      value: 'Sin dato',
      note: 'No hay precio regulado ni publicado oficialmente. Cada consultorio cobra lo suyo y por eso esta página no publica ninguna cifra.',
    },
  ]
})

const VALIDITY_HEADERS = [
  { key: 'document', title: 'Documento' },
  { key: 'lasts', title: 'Vigencia' },
  { key: 'note', title: 'Letra chica', prose: true },
]
const VALIDITY = [
  {
    document: 'Constancia de Control en Salud',
    lasts: `${HEALTH_CARD_MAX_VALIDITY_MONTHS} meses como máximo`,
    note: 'Es un techo, no un plazo garantizado: puede durar menos según la edad y las patologías existentes. Vale la fecha impresa en tu constancia.',
  },
  {
    document: 'Constancia provisoria',
    lasts: `${HEALTH_CARD_PROVISIONAL_VALIDITY_MONTHS} meses`,
    note: 'Si la emite una institución que no es tu prestador, no te puede dar provisorias consecutivas para estirar el trámite.',
  },
]
</script>

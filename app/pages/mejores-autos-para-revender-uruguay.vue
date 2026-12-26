<template>
  <ContentPage :page="CAR_RESALE_PAGE" share>
    <template #lead>
      Depende de qué busques. Para perder menos, uno que conserve el precio. Para venderlo rápido,
      uno que se vaya pronto de los avisos: muchas veces no es el mismo. Para ganar plata con un
      auto traído de afuera, lo que decide es <strong>cuánto pagás allá</strong> contra lo que se
      pide acá.
      <template v-if="data">
        Los que más conservan hoy:
        <template v-for="(model, index) in data.data.models.slice(0, 3)" :key="model.marketSlug"
          >{{ index ? ', ' : ''
          }}<b class="notranslate" translate="no">{{ resaleModelName(model) }}</b></template
        >. Lo medimos sobre <b>{{ data.data.adverts.toLocaleString('es-UY') }}</b> avisos, y se
        actualiza solo cada hora.
      </template>
    </template>
    <template v-if="stats.length" #after><StatRow :stats="stats" /></template>

    <LoadError v-if="!data" class="cu-gap-below" @retry="refresh()" />
    <template v-else>
      <PageSection
        id="conservan-el-precio"
        title="Los modelos que mejor conservan el precio"
        intro="Comparamos lo que se pide hoy por cada modelo con lo que se pide por el mismo modelo tres años más viejo."
      >
        <KeyNote
          v-if="both.length"
          icon="mdi-check-all"
          title="Conservan más que el resto y además se van rápido"
        >
          <template #block>
            <p class="d-flex flex-wrap ga-3">
              <NuxtLink
                v-for="model in both"
                :key="model.marketSlug"
                :to="localePath(carMarketPath(model.marketSlug))"
                class="cu-link notranslate"
                translate="no"
                >{{ resaleModelName(model) }}</NuxtLink
              >
            </p>
          </template>
        </KeyNote>
        <div class="page-free"><CarResaleModelsTable :models="data.data.models" /></div>
        <template #note>
          Son precios pedidos, no de venta. «Se van en 4 semanas» es la parte de los avisos que se
          bajan antes de vencer: no sabemos si se vendieron. Actualizado el
          <b>{{ formatCarDate(data.generatedAt) }}</b
          >.
        </template>
      </PageSection>

      <PageSection
        id="deportivos"
        title="Deportivos, descapotables y 4x4: cuántos hay y cuánto piden"
        intro="Los que más se nombran para traer y revender. Hay pocos avisos: el precio lo pone quien vende, y encontrar comprador puede llevar tiempo."
      >
        <template v-for="group in groups" :key="group.title">
          <h3 class="cu-block-title">{{ group.title }}</h3>
          <CarResaleFamiliesTable :families="group.families" />
        </template>
        <template #note>
          «La mayoría pide» es la mitad central de los avisos, sin el cuarto más barato ni el más
          caro. Con menos de cinco avisos no damos un precio. El enlace abre la búsqueda más
          parecida: puede traer autos de más o de menos.
        </template>
      </PageSection>

      <PageSection
        id="hasta-cuanto-pagar"
        title="Hasta cuánto pagar un auto afuera"
        intro="No medimos los precios de otros países. Esta cuenta va al revés: parte de lo que se pide acá y te dice el máximo para que cierre."
        free
      >
        <CarResaleCalculator :data="data.data" />
      </PageSection>
    </template>

    <PageSection
      id="regimen-de-retornados"
      title="Traer un auto si volvés a vivir a Uruguay"
      intro="El régimen de retornados deja entrar un auto sin impuestos, una sola vez en la vida."
    >
      <StepList :steps="RETURNEE_STEPS" />
      <SourceDiscrepancyAlert :discrepancy="RETURNEE_BAN_DISCREPANCY" />
      <KeyNote icon="mdi-alert-outline" tone="warning" title="Es para quien vuelve a vivir acá">
        El decreto pide presentarte cada año, durante cuatro años, con tu registro migratorio. Si no
        cumplís, perdés el beneficio y pasan el caso a la Aduana y a la DGI. No aclara qué pasa si
        ya vendiste el auto: preguntalo en retorno@mrree.gub.uy.
      </KeyNote>
    </PageSection>

    <PageSection id="clasicos" title="Los clásicos de 50 años o más no sirven para revender">
      <p>
        Entran sin impuestos por otra ley, pero no se pueden vender durante cinco años. Después hace
        falta permiso del Ministerio de Economía y pagar los impuestos que no pagaste al entrar.
      </p>
    </PageSection>

    <PageSection id="que-no-dice" title="Lo que estos datos no dicen">
      <ul>
        <li>
          <strong>No es un pronóstico.</strong> Compara autos de distinta edad con los precios de
          hoy. Si baja todo el mercado, bajan todos.
        </li>
        <li>
          <strong>Los baratos tienen un piso.</strong> Un auto de pocos miles de dólares ya no baja
          mucho, y eso explica parte de su lugar en la lista.
        </li>
        <li>
          <strong>Falta tu auto.</strong> Los kilómetros, el estado, los papeles y si hay repuestos
          acá también cambian el precio.
        </li>
      </ul>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  CAR_RESALE_PAGE,
  RETURNEE_BAN_DISCREPANCY,
  RETURNEE_STEPS,
  resaleModelName,
} from '~/utils/carResale'
import { carReportPercent } from '~/utils/carsReport'
import { carMarketPath, formatCarDate } from '~/utils/cars'

const localePath = useLocalePath()
const { data, refresh } = await useFetch('/api/cars/resale')

const both = computed(() => data.value?.data.models.filter(model => model.both) ?? [])

const GROUPS = [
  { id: 'deportivo', title: 'Deportivos' },
  { id: 'descapotable', title: 'Descapotables' },
  { id: '4x4', title: '4x4' },
] as const
const groups = computed(() =>
  GROUPS.map(({ id, title }) => ({
    title,
    families: (data.value?.data.families ?? [])
      .filter(family => family.group === id)
      .sort((a, b) => b.adverts - a.adverts),
  })).filter(group => group.families.length)
)

const stats = computed(() => {
  const resale = data.value?.data
  if (!resale) return []
  const best = resale.models[0]!
  const worst = resale.models.at(-1)!
  return [
    {
      label: 'El que más conserva a 3 años',
      value: carReportPercent(best.keep3),
      note: resaleModelName(best),
    },
    {
      label: 'El modelo del medio',
      value: carReportPercent(resale.typicalKeep3),
      note: `de ${resale.models.length} medidos`,
    },
    {
      label: 'El que más pierde a 3 años',
      value: carReportPercent(worst.keep3),
      note: resaleModelName(worst),
    },
  ]
})
</script>

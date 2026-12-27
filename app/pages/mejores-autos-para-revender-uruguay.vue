<template>
  <ContentPage :page="CAR_RESALE_PAGE" share>
    <template #lead>
      Hay autos que casi no pierden valor y autos que se venden rápido: no siempre son los mismos.
      <template v-if="data">
        Los que más lo conservan hoy: <b translate="no">{{ leaders }}</b
        >. Elegí abajo qué te importa y cuánto querés gastar. Si pensás traer uno de afuera,
        <a href="#hasta-cuanto-pagar" class="cu-link">calculá hasta cuánto pagarlo</a>.
      </template>
    </template>

    <LoadError v-if="!data" class="cu-gap-below" @retry="refresh()" />
    <template v-else>
      <PageSection
        id="conservan-el-precio"
        title="Los modelos que mejor conservan el precio"
        intro="«Conserva» compara lo que se pide hoy por el modelo con lo que se pide por el mismo modelo tres años más viejo."
        free
      >
        <CarResalePicker :data="data.data" />
        <template #note>
          Son precios pedidos, no de venta, de
          <b>{{ data.data.adverts.toLocaleString('es-UY') }}</b>
          avisos.
          <template v-if="data.data.typicalKeep3 !== null">
            El modelo del medio conserva el <b>{{ carReportPercent(data.data.typicalKeep3) }}</b
            >.
          </template>
          «Venta rápida» es que muchos de sus avisos se bajan antes de vencer: no sabemos si se
          vendieron. En la tabla es la columna «Se van en 4 semanas». Se actualiza solo cada hora;
          la última fue el
          <b>{{ formatCarDate(data.generatedAt) }}</b
          >.
        </template>
      </PageSection>

      <PageSection
        id="deportivos"
        title="Deportivos, descapotables y 4x4: cuántos hay y cuánto piden"
        intro="Los que más se nombran para traer y revender. Hay pocos avisos: el precio lo pone quien vende, y encontrar comprador puede llevar tiempo."
        free
      >
        <CarResaleFamilies :families="data.data.families" />
        <template #note>
          El precio es lo que pide la mitad central de los avisos, sin el cuarto más barato ni el
          más caro. Con menos de cinco avisos no lo decimos. Cada tarjeta abre la búsqueda más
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
      <BulletList>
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
      </BulletList>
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
import { formatCarDate } from '~/utils/cars'

const { data, refresh } = await useFetch('/api/cars/resale')
const leaders = computed(() => data.value?.data.models.slice(0, 3).map(resaleModelName).join(', '))
</script>

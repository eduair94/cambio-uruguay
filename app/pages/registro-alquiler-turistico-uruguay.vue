<template>
  <ContentPage :page="TOURIST_RENTAL_REGISTRY_PAGE">
    <template #lead>
      Lo decide un servicio, no el verano ni la plataforma: si cobrás por estadías de hasta
      {{ SEASONAL_MAX_DAYS }} días y además das ropa de cama, limpieza durante la estadía o
      recepción, tenés que inscribirte en el Ministerio de Turismo. Si sólo limpiás antes y después
      y entregás la llave, no. Quien ya alquilaba tiene hasta el
      <strong>{{ formatIsoDay(SEASONAL_TRANSITION_ENDS_AT) }}</strong
      >.
    </template>

    <PageSection id="te-toca" title="¿Te toca registrarte?" free>
      <template #intro>
        Marcá lo que das. Arranca con lo mínimo: limpiar antes y después y entregar la llave.
      </template>
      <TouristRentalRegistryChecker />
    </PageSection>

    <PageSection id="fechas" title="Desde cuándo rige y hasta cuándo hay plazo">
      <template #intro>
        El Decreto {{ SEASONAL_DECREE_NUMBER }} se firmó el
        {{ formatIsoDay(SEASONAL_DECREE_SIGNED_AT) }}, pero empezó a regir cuando salió en el Diario
        Oficial. Desde ahí se cuentan los {{ SEASONAL_TRANSITION_DAYS }} días corridos.
      </template>
      <StatRow :stats="dates" />
      <template #note>
        El último día es una cuenta nuestra: el decreto dice «180 (ciento ochenta) días corridos» y
        no escribe la fecha. No lo dejes para esa semana.
      </template>
    </PageSection>

    <PageSection
      id="tramite"
      title="Cómo te inscribís y qué viene después"
      intro="Leído artículo por artículo, en el orden en que te va a tocar."
    >
      <StepList :steps="REGISTRY_STEPS" />
      <template #note>
        El Registro atiende en Rambla 25 de Agosto de 1825 y Yacaré, Montevideo, de 9:30 a 15:30, y
        en el 1885, internos 121 a 123, 132, 145, 173 y 174 (<a
          href="https://www.gub.uy/tramites/inscripcion-prestador-turistico-alojamientos"
          target="_blank"
          rel="noopener noreferrer"
          >ficha del trámite</a
        >).
      </template>
    </PageSection>

    <PageSection id="multa" title="Qué pasa si no lo hacés">
      <p>
        Si te toca, alojar sin estar inscripto está prohibido (art. 13); a quien ya alquilaba no se
        lo sanciona por eso hasta que venza el plazo. Las sanciones son las de la ley de turismo:
        advertencia, amonestación y una multa de hasta
        <strong>{{ SEASONAL_MAX_FINE_TEXT }}</strong
        ><template v-if="finePesos">, unos $ {{ finePesos }} al valor de hoy</template>, que puede
        llegar al doble si reincidís. Tienen que ser proporcionales y graduales, y la clausura
        definitiva o la prohibición de operar las decide un juez. El Ministerio sí puede ordenar una
        clausura preventiva, que tiene que comunicarle al juez dentro de las 72 horas (Ley 19.253,
        art. 37).
      </p>
      <p>
        El valor de la unidad cambia todos los días:
        <NuxtLink :to="localePath('/herramientas/conversor-unidad-indexada')">
          pasala a pesos en el conversor de UI</NuxtLink
        >.
      </p>
    </PageSection>

    <PageSection
      id="lo-que-se-dijo"
      title="Lo que circula y lo que dice el texto"
      intro="Comparamos lo que se publicó sobre el decreto con sus 17 artículos."
    >
      <FactTable :headers="CLAIM_HEADERS" :items="REGISTRY_CLAIMS" />
      <template #note>
        El anuncio sobre las plataformas es del
        <a :href="MINTUR_DRAFT_URL" target="_blank" rel="noopener noreferrer">
          Ministerio de Turismo, noviembre de 2025</a
        >. Que el texto final no las obliga a verificar lo señaló también el presidente de la Cámara
        de Turismo en
        <a :href="BUSQUEDA_URL" target="_blank" rel="noopener noreferrer">Búsqueda</a>.
      </template>
    </PageSection>

    <PageSection
      id="derechos"
      title="Lo que ganás al inscribirte"
      intro="El art. 2 de la Ley 20.352 dice que la inscripción te hace aplicables dos normas pensadas para los hoteles."
    >
      <VRow>
        <VCol v-for="right in REGISTRY_RIGHTS" :key="right.headline" cols="12" md="6">
          <NormCard v-bind="right" />
        </VCol>
      </VRow>
      <template #note>
        Hay también una carga: el mismo artículo te aplica las reglas del Código Civil sobre las
        cosas que el huésped lleva al alojamiento (arts. 2277 a 2284). Y si querés mostrar tu casa
        fuera de las plataformas, nosotros hacemos
        <NuxtLink :to="localePath('/web-para-tu-casa-uruguay')"
          >webs para casas de temporada</NuxtLink
        >.
      </template>
    </PageSection>

    <HolidayHomeSiteOffer audience="owners" placement="registro-turistico" />

    <PageSection id="huesped" title="Si sos quien alquila para vacacionar">
      <p>
        Pedí el número de registro, pero no descartes un aviso porque no lo tenga: hasta el
        {{ formatIsoDay(SEASONAL_TRANSITION_ENDS_AT) }} quien ya alquilaba puede estar sin él, y una
        casa que se entrega sin servicios no lo necesita. Un número en el aviso tampoco prueba solo
        que la casa exista: antes de transferir, mirá
        <NuxtLink :to="localePath('/guias/alquiler-temporario-uruguay')">
          los cuidados de un alquiler temporario</NuxtLink
        >.
      </p>
      <p>
        Te van a pedir el documento y tu consentimiento para informar tus datos al Ministerio del
        Interior: es una obligación del anfitrión. Y las reglas del contrato (el tope de
        {{ SEASONAL_MAX_DAYS }} días, el desalojo, pactar en dólares) están en
        <NuxtLink :to="localePath('/alquiler-de-temporada-uruguay')">alquiler de temporada</NuxtLink
        >.
      </p>
    </PageSection>

    <PageSection id="impuestos" title="Los impuestos van por otro lado">
      <p>
        Inscribirte en Turismo no cambia lo que pagás, y no inscribirte no te esconde de la DGI:
        desde el 1.º de julio de 2026 las plataformas le informan cada alquiler de un inmueble en
        Uruguay (<a
          href="https://www.impo.com.uy/bases/resoluciones-dgi/1518-2026"
          target="_blank"
          rel="noopener noreferrer"
          >Resolución 1518/026</a
        >). El segundo semestre de 2026 se lo entregan en febrero de 2027.
      </p>
      <p>
        Cuánto se paga y con qué boleto está en la
        <NuxtLink :to="localePath('/guias/irpf-de-alquileres-uruguay')">
          guía de IRPF de alquileres</NuxtLink
        >. Si das servicios de tipo hotelero el tratamiento puede ser otro: confirmalo con la DGI o
        un contador.
      </p>
    </PageSection>

    <PageSection
      id="sin-definir"
      title="Lo que todavía no está claro"
      :intro="`Al ${formatIsoDay(TOURIST_RENTAL_REGISTRY_VERIFIED_AT)}. Ante la duda, preguntá en el Registro antes de publicar.`"
    >
      <BulletList>
        <li v-for="item in REGISTRY_OPEN_QUESTIONS" :key="item.label">
          <ProseText class="mb-0" :label="`${item.label}.`" :text="item.text" />
        </li>
      </BulletList>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import type { ExchangeRate } from '~/types/api'
import { formatIsoDay, formatNumber } from '~/utils/format'
import { indicatorFromSlug, liveIndicatorReading } from '~/utils/indicators'
import {
  SEASONAL_DECREE_IN_FORCE_AT,
  SEASONAL_DECREE_NUMBER,
  SEASONAL_DECREE_SIGNED_AT,
  SEASONAL_MAX_DAYS,
  SEASONAL_MAX_FINE_TEXT,
  SEASONAL_MAX_FINE_UI,
  SEASONAL_REGISTRATION_YEARS,
  SEASONAL_TRANSITION_DAYS,
  SEASONAL_TRANSITION_ENDS_AT,
} from '~/utils/seasonalRental'
import {
  BUSQUEDA_URL,
  MINTUR_DRAFT_URL,
  REGISTRY_CLAIMS,
  REGISTRY_OPEN_QUESTIONS,
  REGISTRY_RIGHTS,
  REGISTRY_STEPS,
  TOURIST_RENTAL_REGISTRY_PAGE,
  TOURIST_RENTAL_REGISTRY_VERIFIED_AT,
} from '~/utils/touristRentalRegistry'

const localePath = useLocalePath()
const { getProcessedExchangeData } = useApiService()

const CLAIM_HEADERS = [
  { key: 'claim', title: 'Se dice', prose: true },
  { key: 'text', title: 'El decreto', prose: true },
  { key: 'article', title: 'Artículo' },
]

const dates = [
  {
    label: 'Rige desde',
    value: formatIsoDay(SEASONAL_DECREE_IN_FORCE_AT),
    note: 'Diario Oficial N.º 32.068',
  },
  {
    label: 'Si ya alquilabas, hasta',
    value: formatIsoDay(SEASONAL_TRANSITION_ENDS_AT),
    note: `${SEASONAL_TRANSITION_DAYS} días corridos, sin sanción por falta de registro`,
  },
  {
    label: 'La inscripción vale',
    value: `${SEASONAL_REGISTRATION_YEARS} años`,
    note: 'y se renueva antes de que venza',
  },
]

// The fine is set in UI. Its value in pesos shows only with today's reading, never a stored one.
const { data: uiValue } = await useAsyncData('registro-turistico-ui', async () => {
  const result = await getProcessedExchangeData('')
  const rows = (result?.exchangeData ?? []) as ExchangeRate[]
  return liveIndicatorReading(rows, indicatorFromSlug('unidad-indexada')!)?.value ?? null
})
const finePesos = computed(() =>
  uiValue.value
    ? formatNumber(Math.round((uiValue.value * SEASONAL_MAX_FINE_UI) / 1000) * 1000, 0)
    : null
)
</script>

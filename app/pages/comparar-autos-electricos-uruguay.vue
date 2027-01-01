<template>
  <ContentPage :page="ELECTRIC_CAR_COMPARE_PAGE" share>
    <template #lead>
      <template v-if="pricesHold">
        El <strong>ORA 5</strong> es el más barato y el <strong>Aion V</strong> el que llega más
        lejos. El <strong>Yuan Plus</strong> sale más y no te lleva más lejos: pagás los años de BYD
        en Uruguay y la app.
      </template>
      <template v-else>
        El <strong>Aion V</strong> es el que llega más lejos. Los precios se movieron: mirá abajo
        cuánto sale hoy cada uno.
      </template>
      Elegí abajo qué te importa y mirá cuál gana.
    </template>

    <PageSection
      id="comparar"
      title="¿Cuál es para vos?"
      intro="Cambiá los autos, la versión y lo que te importa: la respuesta, las barras y la tabla cambian con vos."
      free
    >
      <ElectricCarComparePicker
        :columns="columns"
        :priorities="priorities"
        @update:picks="value => (picks = value)"
        @update:priorities="value => (priorities = parseEvPriorities(value))"
      />
      <template #note>
        <template v-if="readAt">
          Precios: el del medio de los avisos 0 km del
          <span class="text-no-wrap">{{ formatCarDate(readAt) }}</span
          >. Sin avisos de una versión, va el precio del importador del
          <span class="text-no-wrap">{{ verifiedOn }}</span
          >.
        </template>
        <template v-else>
          Precios de los importadores, del
          <span class="text-no-wrap">{{ verifiedOn }}</span
          >.
        </template>
        En enero de 2027
        <NuxtLink :to="localePath('/impuesto-autos-electricos-uruguay')"
          >cambia el impuesto a los eléctricos</NuxtLink
        >: pedí el precio final por escrito.
      </template>
    </PageSection>

    <PageSection id="diferencias" title="Las diferencias, de un vistazo" free>
      <ElectricCarCompareBars :columns="columns" />
      <template #note>
        «≈» en la autonomía es una estimación: se probó otra versión del mismo auto, con otra
        batería. La patente siempre es estimada, sobre el precio de arriba.
      </template>
    </PageSection>

    <PageSection id="a-favor-y-en-contra" title="A favor y en contra de cada uno" free>
      <ElectricCarCompareVerdicts :columns="columns" />
    </PageSection>

    <PageSection id="tabla" title="Todos los datos, lado a lado" free>
      <CollapsibleSection title="Ver la tabla completa" icon="mdi-table">
        <VSwitch
          v-model="onlyDifferent"
          label="Sólo lo que cambia"
          color="primary"
          density="compact"
          hide-details
        />
        <CompareTable
          :columns="tableColumns"
          :rows="tableRows"
          icon="mdi-car-electric"
          label="Comparación de autos eléctricos 0 km"
          :removable="columns.length > 2"
          @remove="removeModel"
        />
      </CollapsibleSection>
      <template v-if="sheets.changed.length || sheets.same" #note>
        <template v-if="sheets.changed.length">
          El importador cambió la página del <b>{{ changedNames }}</b> y todavía no revisamos qué.
          Confirmá la versión y el equipamiento con el vendedor.
        </template>
        <template v-else>
          Entre el <span class="text-no-wrap">{{ formatCarDate(sheets.same?.from) }}</span> y el
          <span class="text-no-wrap">{{ formatCarDate(sheets.same?.to) }}</span
          >, los cuatro importadores no cambiaron en su página lo que dicen de estos autos, sin
          contar el precio.
        </template>
      </template>
    </PageSection>

    <PageSection id="byd-vale-la-pena" title="¿Vale la pena pagar más por el BYD?">
      <template v-if="pricesHold">
        <p>
          Por autonomía, no. Contra el ORA 5 High, el Yuan Plus Luxury es más caro, paga más patente
          y llega casi a la misma distancia:
        </p>
        <StatRow :stats="bydStats" />
      </template>
      <p v-else>
        Por autonomía, no: el ORA 5 High llega casi a la misma distancia. Cuánto sale hoy cada uno
        está arriba, en la comparación.
      </p>
      <p>
        <strong>Sí, si valorás la marca.</strong> BYD es la que más vende, hace años que está acá y
        tiene app. Eso suele ayudar con los repuestos y la reventa, aunque nadie publica cuánto
        demora cada service.
      </p>
      <p>
        <template v-if="salesStory.lead"
          ><strong>{{ salesStory.lead }}</strong
          >{{ ' ' }}</template
        >Autos vendidos en <b class="text-no-wrap">{{ formatEvMonth(sales.month) }}</b
        >, según ACAU:
      </p>
      <StatRow :stats="salesStory.stats" />
      <KeyNote icon="mdi-shield-alert-outline" tone="warning" title="Ojo con las versiones baratas">
        La Yuan Plus GL, la ORA 5 Middle y las EX5 Urban y Pro no frenan solas ante un choque ni
        avisan del punto ciego. El Aion V lo trae en todas.
      </KeyNote>
    </PageSection>

    <PageSection
      id="desbloquear-pantalla"
      title="«Desbloquear» la pantalla del BYD: qué es y si hace falta"
    >
      <p>
        <strong>Para usar Waze, no hace falta.</strong> Conectás el celular con Android Auto o
        CarPlay y lo ves en la pantalla del auto.
      </p>
      <p>
        De fábrica, el BYD no te deja instalar cualquier aplicación en la pantalla.
        <strong>Desbloquear es sacar ese límite</strong> para poner apps en el auto mismo, sin
        depender del celular: mapas propios, videos o cámaras que graban con el auto estacionado.
      </p>
      <p>
        Se hace con guías y programas que no son de BYD. No encontramos qué dice BYD Uruguay sobre
        la garantía: preguntalo por escrito antes.
      </p>
    </PageSection>

    <PageSection id="app" title="¿Cambia algo tener la app?">
      <p>
        Es comodidad, no una razón para gastar miles de dólares más. Sirve para ver la carga desde
        cualquier lado, prender el aire antes de subir y trabar las puertas. Pedile al vendedor que
        te muestre qué funciona en Uruguay.
      </p>
    </PageSection>

    <PageSection
      id="autonomia-real"
      title="La autonomía de la publicidad no es la de la ruta"
      intro="Autoblog Uruguay probó los cuatro. En ruta hacen entre 20 y 35 % menos que lo declarado."
    >
      <FactTable :headers="RANGE_HEADERS" :items="EV_RANGE_ROWS" />
      <template #note>
        No compares el número de un folleto con el de otro: unos usan el ciclo NEDC, más optimista,
        y otros el WLTP. Lo declarado de esta tabla es NEDC en los cuatro. El Yuan Plus se probó en
        2022, con la misma batería que tiene hoy.
      </template>
    </PageSection>

    <PageSection
      id="service-y-duenos"
      title="Service y repuestos: lo que cuentan los dueños"
      intro="Son opiniones de r/AutosUy, pocas y no medidas. Tomalas como preguntas para hacer."
    >
      <BulletList>
        <li>
          <strong>Yuan Plus:</strong> la mayoría ve a BYD como el de mejor respaldo, y hay repuestos
          de otras marcas.
        </li>
        <li>
          <strong>Aion V:</strong> hay quejas por la demora en conseguir fecha de service y otros
          que dicen que pasa con todos los importadores.
        </li>
        <li>
          <strong>ORA 5:</strong> un dueño cuenta de 320 a 340 km a 110 km/h y más de 400 en la
          ciudad, parecido a la prueba. Lo que más se le critica es no tener app.
        </li>
        <li>
          <strong>EX5:</strong> es el que más recomiendan como alternativa. Algunos encuentran
          blanda la suspensión.
        </li>
      </BulletList>
    </PageSection>

    <PageSection id="yuan-plus-nuevo" title="¿Conviene esperar al Yuan Plus nuevo?">
      <p>
        En marzo de 2026 BYD presentó en Europa uno renovado, con más batería y carga mucho más
        rápida. Al <span class="text-no-wrap">{{ bydReadOn }}</span
        >, BYD Uruguay no lo anunciaba en su página. Si comprás el actual, usalo para negociar:
        cuando llegue el nuevo, el tuyo va a valer menos.
      </p>
      <p v-if="bydChanged">
        <strong>Después de esa fecha, BYD cambió la página del Yuan Plus.</strong>
        <a v-bind="BYD_PAGE">Mirala antes de decidir</a>.
      </p>
    </PageSection>

    <PageSection id="antes-de-senar" title="Antes de señar">
      <StepList :steps="EV_BUYING_STEPS" />
      <VBtn
        color="primary"
        variant="tonal"
        prepend-icon="mdi-clipboard-check-outline"
        :to="localePath(evChecklistLocation('0km'))"
      >
        Abrir la lista para marcar
      </VBtn>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { formatCarDate, formatCarUsd } from '~/utils/cars'
import { carNewCarsLocation } from '~/utils/carNewPrice'
import { formatCarUyu } from '~/utils/carOwnership'
import { isSameCompareRow } from '~/utils/compareTable'
import { evChecklistLocation } from '~/utils/electricCarChecklistLink'
import {
  ELECTRIC_CAR_COMPARE_PAGE,
  ELECTRIC_CAR_COMPARE_VERIFIED_AT,
  EV_BUYING_STEPS,
  EV_DEFAULT_PICKS,
  EV_DEFAULT_PRIORITIES,
  EV_RANGE_ROWS,
  EV_SALES,
  evByd,
  evColumn,
  evModel,
  evPicksParam,
  evPricesHold,
  evSalesStory,
  evSheets,
  evTableColumns,
  evTableRows,
  formatEvMonth,
  parseEvPicks,
  parseEvPriorities,
  type EvPick,
} from '~/utils/electricCarCompare'

const RANGE_HEADERS = [
  { key: 'car', title: 'Auto' },
  { key: 'declared', title: 'Declarada' },
  { key: 'road', title: 'Medida en ruta' },
  { key: 'less', title: 'Diferencia' },
  { key: 'city', title: 'Medida en ciudad' },
]

const BYD_PAGE = {
  href: 'https://byd.com.uy/autos/byd-yuan-plus/',
  target: '_blank',
  rel: 'noopener',
}

/** At noon: midnight UTC is still the day before in Montevideo. */
const verifiedOn = formatCarDate(`${ELECTRIC_CAR_COMPARE_VERIFIED_AT}T12:00:00Z`)

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()

/** Without an answer the page stands: every version has the importer's price. */
const { data: offers } = await useFetch('/api/cars/electricos-0km', { timeout: 2500, retry: 0 })
const readAt = computed(() =>
  Object.keys(offers.value?.models ?? {}).length ? (offers.value?.readAt ?? null) : null
)

const pricesHold = computed(() => evPricesHold(offers.value ?? null))
const sales = computed(() => offers.value?.sales ?? EV_SALES)
const salesStory = computed(() => evSalesStory(sales.value))
const sheets = computed(() => evSheets(offers.value?.sheets ?? {}))
const changedNames = computed(() => sheets.value.changed.map(model => model.name).join(', '))
const bydChanged = computed(() => sheets.value.changed.some(model => model.brandSlug === 'byd'))
/** The day a person looked for the new one: a job cannot tell an announcement from other news. */
const bydReadOn = formatCarDate(`${evModel('byd-yuan-plus')!.verifiedAt}T12:00:00Z`)

const picks = ref<EvPick[]>(parseEvPicks(route.query.modelos))
const priorities = ref<string[]>(parseEvPriorities(route.query.importa))
const columns = computed(() => picks.value.map(pick => evColumn(pick, offers.value ?? null)))

// The choice travels in the address, to share it; the usual one keeps the page's own address.
const chosen = computed(() => {
  const query: Record<string, string> = {}
  const models = evPicksParam(picks.value)
  const matters = priorities.value.join(',')
  if (models !== evPicksParam(EV_DEFAULT_PICKS)) query.modelos = models
  if (matters !== EV_DEFAULT_PRIORITIES.join(',')) query.importa = matters
  return query
})
watch(chosen, own => {
  const { modelos: _models, importa: _matters, ...others } = route.query
  return router.replace({ query: { ...others, ...own }, hash: route.hash })
})
// «Atrás», or a link to another comparison: the address decides.
watch(
  () => [route.query.modelos, route.query.importa],
  ([modelos, importa]) => {
    if ((modelos ?? '') !== (chosen.value.modelos ?? '')) picks.value = parseEvPicks(modelos)
    if ((importa ?? '') !== (chosen.value.importa ?? ''))
      priorities.value = parseEvPriorities(importa)
  }
)

const onlyDifferent = ref(true)
const tableColumns = computed(() =>
  evTableColumns(columns.value, model =>
    localePath(carNewCarsLocation({ brandSlug: model.brandSlug, marketSlug: model.slug }))
  )
)
const tableRows = computed(() =>
  evTableRows(columns.value, sales.value).filter(
    row => !onlyDifferent.value || !isSameCompareRow(row)
  )
)
function removeModel(slug: string) {
  if (picks.value.length > 2) picks.value = picks.value.filter(pick => pick.slug !== slug)
}

const bydStats = computed(() => {
  const byd = evByd(offers.value ?? null)
  return [
    { label: 'Más caro', value: formatCarUsd(byd.price) },
    { label: 'Más patente por año', value: `≈ ${formatCarUyu(byd.patente)}` },
    { label: 'Más autonomía en ruta', value: `${byd.road} km` },
  ]
})
</script>

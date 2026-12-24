<template>
  <VContainer class="cobro-page py-6 cu-prose">
    <VBreadcrumbs
      class="px-0 pb-2"
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Fecha de cobro del BPS', disabled: true },
      ]"
    />

    <div class="text-overline text-medium-emphasis mb-2">BPS · Prestaciones</div>
    <h1 class="cu-page-title mb-3">Fecha de cobro del BPS: cuándo y dónde cobrás</h1>

    <p class="text-body-1 mb-3" style="max-width: 68ch">
      El BPS no tiene un día único para todos: la fecha depende de la prestación y de dónde cobres.
      Acá están las fechas del mes, las cuatro formas de averiguar la tuya con la cédula y las
      reglas que no cambian de un mes al otro.
    </p>

    <div class="mb-6">
      <OwnVideoLink page="/fecha-de-cobro-bps-uruguay" />
    </div>

    <!-- El calendario del mes, y el del mes que viene apenas está cargado -->
    <section class="mb-6" data-testid="bps-calendario">
      <template v-if="calendars.length">
        <div v-for="(month, index) in calendars" :key="month.month" :class="{ 'mt-6': index > 0 }">
          <h2 class="cu-block-title mb-2">Cuándo paga el BPS en {{ month.label }}</h2>
          <p class="text-body-2 text-medium-emphasis mb-3" style="max-width: 68ch">
            Lo de pasivos y activos es el pago que corresponde a {{ month.paysFor }}. Donde hay dos
            fechas, la segunda es el último día en que queda habilitado el cobro.
          </p>
          <VTable class="cu-mobile-cards mb-3">
            <thead>
              <tr>
                <th scope="col">Cómo cobrás</th>
                <th scope="col">Para quién</th>
                <th scope="col">Cuándo</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in month.rows" :key="row.id">
                <td data-label="" class="font-weight-medium">{{ row.how }}</td>
                <td data-label="Para quién" class="cu-cell-prose">{{ row.who }}</td>
                <td data-label="Cuándo" class="font-weight-bold text-no-wrap">
                  {{ bpsPaymentRange(row) }}
                </td>
              </tr>
            </tbody>
          </VTable>
          <p
            v-if="!month.rows.some(row => row.id === 'construccion')"
            class="text-body-2 text-medium-emphasis mb-2"
            style="max-width: 68ch"
          >
            Construcción y trabajo a domicilio tienen calendario propio, que el BPS publica cerca de
            cada mes en su
            <a
              href="https://www.bps.gub.uy/22437/calendario-de-cobros.html"
              target="_blank"
              rel="noopener noreferrer"
              class="cu-link"
              >calendario de cobros</a
            >.
          </p>
          <p class="text-body-2 text-medium-emphasis mb-2" style="max-width: 68ch">
            El BPS llama «empresas contratistas» a la red de cobranza. Fuente oficial, en PDF:
          </p>
          <ul class="sources">
            <li v-for="src in month.sources" :key="src.url">
              <a :href="src.url" target="_blank" rel="noopener noreferrer" class="cu-link">
                {{ src.label }}
              </a>
            </li>
          </ul>
        </div>
      </template>
      <template v-else>
        <h2 class="cu-block-title mb-2">Las fechas de este mes</h2>
        <p class="text-body-2 text-medium-emphasis mb-0" style="max-width: 68ch">
          Todavía no cargamos acá el calendario de este mes: está en el
          <a
            href="https://www.bps.gub.uy/22437/calendario-de-cobros.html"
            target="_blank"
            rel="noopener noreferrer"
            class="cu-link"
            >calendario de cobros del BPS</a
          >. Como referencia, en 2026 el pago por banco cayó entre el 2 y el 4 de cada mes, salvo el
          de abril, que se adelantó al 30 de marzo.
        </p>
      </template>
    </section>

    <!-- El año entero, de la resolución del Directorio: lo que se busca para planificar -->
    <section v-if="year.length > 1" class="mb-6" data-testid="bps-calendario-anual">
      <h2 class="cu-block-title mb-2">Las fechas de cobro del BPS en {{ YEAR }}</h2>
      <p class="text-body-2 text-medium-emphasis mb-3" style="max-width: 68ch">
        El Directorio del BPS aprobó el 24 de noviembre de 2026 las fechas de pago de pasivos y
        activos de todo {{ YEAR }} (R.D. 40-56/2026). Por banco o dinero electrónico se cobra el día
        indicado; en persona, dentro del período.
      </p>
      <div class="table-wrap mb-2">
        <VTable density="comfortable" class="cu-mobile-cards">
          <thead>
            <tr>
              <th scope="col">Mes de cobro</th>
              <th scope="col">Banco</th>
              <th scope="col">Red de cobranza</th>
              <th scope="col">Oficinas centrales</th>
              <th scope="col">Giras del interior</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="month in year" :key="month.month">
              <td data-label="" class="font-weight-medium text-capitalize">
                {{ month.label.replace(` de ${YEAR}`, '') }}
              </td>
              <td v-for="id in YEAR_COLUMNS" :key="id" :data-label="YEAR_LABELS[id]">
                {{ rangeOf(month, id) }}
              </td>
            </tr>
          </tbody>
        </VTable>
      </div>
    </section>

    <p class="text-body-1 mb-6" style="max-width: 68ch">
      Desde febrero de 2027 todas las asignaciones familiares se pagan todos los meses, y empieza la
      <NuxtLink :to="localePath('/uruguay-abraza-asignacion-unificada')"
        >asignación unificada Uruguay Abraza</NuxtLink
      >
      para los embarazos y los nacidos desde 2025.
    </p>

    <!-- El SMS, que es la vía más rápida -->
    <h2 class="cu-block-title mb-2">Averiguá tu fecha por SMS</h2>
    <p class="text-body-2 text-medium-emphasis mb-3" style="max-width: 68ch">
      Es la vía que no necesita ni computadora ni datos. Escribí tu cédula y te armamos el texto
      exacto que hay que mandar al <strong>1997</strong>.
    </p>
    <VRow class="mb-6">
      <VCol cols="12" md="5">
        <VCard variant="flat" class="cu-surface pa-5 h-100">
          <VTextField
            v-model="cedula"
            label="Tu cédula"
            placeholder="1.234.567-8"
            density="comfortable"
            variant="outlined"
            hide-details
          />
          <p class="text-caption text-medium-emphasis mt-2 mb-0">
            Podés escribirla con puntos y guion, como está impresa. No se envía a ningún lado: el
            mensaje se arma en tu navegador.
          </p>
        </VCard>
      </VCol>
      <VCol cols="12" md="7">
        <VCard variant="flat" class="cu-surface pa-5 h-100">
          <div class="text-overline mb-2">Mandá este mensaje al 1997</div>
          <p class="text-h5 font-weight-bold mb-2">
            <template v-if="smsText">{{ smsText }}</template>
            <template v-else>Escribí tu número de cédula.</template>
          </p>
          <!-- El texto armado no servía de nada en el celular: había que copiarlo y abrir los
               mensajes a mano (Clarity, 24/11/2026: toques sobre «SMS al 1997»). -->
          <VBtn
            v-if="smsText"
            color="primary"
            variant="flat"
            prepend-icon="mdi-message-text-outline"
            class="mb-3"
            @click="openSms"
          >
            Abrir el mensaje
          </VBtn>
          <p class="mb-0 text-medium-emphasis text-body-2">
            El BPS contesta con tu fecha y tu lugar de cobro. El mismo dato está en el servicio en
            línea «Consultar fecha y lugar de cobro de mis prestaciones».
          </p>
        </VCard>
      </VCol>
    </VRow>

    <!-- Las cuatro vías -->
    <h2 class="cu-block-title mb-4">Las cuatro vías para consultar</h2>
    <div class="table-wrap mb-6">
      <VTable density="comfortable" class="cu-mobile-cards">
        <thead>
          <tr>
            <th scope="col">Vía</th>
            <th scope="col">Cómo</th>
            <th scope="col">Cuándo</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="channel in BPS_CONSULT_CHANNELS" :key="channel.id">
            <td data-label="" class="font-weight-medium">
              <a
                v-if="channel.href"
                :href="channel.href"
                class="cu-link"
                v-bind="
                  channel.href.startsWith('http')
                    ? { target: '_blank', rel: 'noopener noreferrer' }
                    : {}
                "
                >{{ channel.name }}</a
              >
              <template v-else>{{ channel.name }}</template>
            </td>
            <td data-label="Cómo">{{ channel.how }}</td>
            <td data-label="Cuándo">{{ channel.availability }}</td>
          </tr>
        </tbody>
      </VTable>
    </div>

    <!-- El mecanismo -->
    <h2 class="cu-block-title mb-4">Tres reglas que no cambian</h2>
    <VRow class="mb-6">
      <VCol v-for="rule in RULES" :key="rule.title" cols="12" md="4">
        <VCard variant="flat" class="cu-surface pa-4 h-100">
          <div class="text-subtitle-1 font-weight-bold mb-1">{{ rule.title }}</div>
          <p class="text-body-2 text-medium-emphasis mb-0">{{ rule.detail }}</p>
        </VCard>
      </VCol>
    </VRow>

    <!-- Dónde -->
    <h2 class="cu-block-title mb-4">Dónde se cobra</h2>
    <div class="table-wrap mb-4">
      <VTable density="comfortable" class="cu-mobile-cards">
        <tbody>
          <tr>
            <td data-label="">Banco o dinero electrónico</td>
            <td data-label="Dónde" class="font-weight-medium">
              Directo en la cuenta: {{ BPS_ELECTRONIC_INSTRUMENTS.join(', ') }}
            </td>
          </tr>
          <tr>
            <td data-label="">Presencial en Montevideo</td>
            <td data-label="Dónde" class="font-weight-medium">
              Edificio Sede del BPS y red descentralizada: {{ BPS_NETWORKS_MONTEVIDEO.join(', ') }}
            </td>
          </tr>
          <tr>
            <td data-label="">Presencial en el interior</td>
            <td data-label="Dónde" class="font-weight-medium">
              Red descentralizada de tu localidad: {{ BPS_NETWORKS_INTERIOR.join(', ') }}
            </td>
          </tr>
        </tbody>
      </VTable>
    </div>
    <p class="text-body-2 text-medium-emphasis mb-4" style="max-width: 68ch">
      Los pagos a domicilio en Montevideo y las giras de pago en el interior siguen como siempre.
    </p>
    <VAlert type="info" variant="tonal" density="comfortable" class="mb-6">
      <ul class="plain-list mb-0">
        <li v-for="doc in BPS_REQUIRED_DOCUMENTS" :key="doc">{{ doc }}</li>
      </ul>
    </VAlert>

    <!-- `:emit-schema="false"`: el FAQPage de esta página va en su propio `@graph`, abajo.
         Sin esto el componente emite un SEGUNDO nodo FAQPage con las mismas preguntas. -->
    <FaqSection :items="faq" heading="Preguntas frecuentes" :emit-schema="false" expanded />

    <h2 class="cu-block-title mt-8 mb-2">De dónde sale esto</h2>
    <p class="text-body-2 text-medium-emphasis mb-2" style="max-width: 68ch">
      Todo lo de arriba está contrastado contra el propio BPS. Última lectura: {{ verifiedAt }}.
      Cada mes se muestra hasta que termina.
    </p>
    <ul class="sources mb-6">
      <li v-for="src in BPS_COBRO_SOURCES" :key="src.url">
        <a :href="src.url" target="_blank" rel="noopener" class="cu-link">{{ src.label }}</a>
      </li>
    </ul>

    <h2 class="cu-block-title mb-4">Seguir leyendo</h2>
    <div class="d-flex flex-wrap ga-3 mb-4">
      <NuxtLink :to="localePath('/suplemento-solidario-bps')" class="cu-link">
        Suplemento solidario del BPS
      </NuxtLink>
      <NuxtLink :to="localePath('/pension-a-la-vejez-uruguay')" class="cu-link">
        Pensión a la vejez
      </NuxtLink>
      <NuxtLink :to="localePath('/cuando-me-puedo-jubilar-uruguay')" class="cu-link">
        Cuándo me puedo jubilar
      </NuxtLink>
      <NuxtLink :to="localePath('/elecciones-bps-2026')" class="cu-link">
        Elecciones del BPS 2026
      </NuxtLink>
      <NuxtLink
        :to="localePath('/guias/cobrar-jubilacion-uruguaya-desde-el-exterior')"
        class="cu-link"
      >
        Cobrar la jubilación desde el exterior
      </NuxtLink>
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { BpsMonthCalendar } from '~/utils/bpsPaymentDates'
import type { FaqItem } from '~/utils/faqAnswers'
import {
  BPS_COBRO_FAQ,
  BPS_COBRO_SOURCES,
  BPS_COBRO_VERIFIED_AT,
  BPS_CONSULT_CHANNELS,
  BPS_ELECTRONIC_INSTRUMENTS,
  BPS_NETWORKS_INTERIOR,
  BPS_NETWORKS_MONTEVIDEO,
  BPS_REQUIRED_DOCUMENTS,
  bpsCalendarFor,
  bpsNextCalendarFor,
  bpsPaymentRange,
  bpsYearCalendars,
  cobroSmsHref,
  cobroSmsText,
} from '~/utils/bpsPaymentDates'

const localePath = useLocalePath()

// El instante viaja en el payload: servidor y navegador eligen el mismo mes al hidratar.
const now = useState('bps-cobro-now', () => Date.now())
const calendars = computed(() =>
  [bpsCalendarFor(new Date(now.value)), bpsNextCalendarFor(new Date(now.value))].filter(
    (month): month is BpsMonthCalendar => month !== null
  )
)

const YEAR = 2027
const year = computed(() => bpsYearCalendars(new Date(now.value), YEAR))
const YEAR_COLUMNS = ['banco', 'red', 'sede', 'giras'] as const
const YEAR_LABELS: Record<(typeof YEAR_COLUMNS)[number], string> = {
  banco: 'Banco',
  red: 'Red de cobranza',
  sede: 'Oficinas centrales',
  giras: 'Giras del interior',
}
/** «5 de enero» o «Del 5 al 20 de enero»; una raya si el mes no trae esa forma de cobro. */
function rangeOf(month: BpsMonthCalendar, id: string): string {
  const row = month.rows.find(r => r.id === id)
  return row ? bpsPaymentRange(row) : '—'
}

const cedula = ref('')
const smsText = computed(() => cobroSmsText(cedula.value))
/** Opens the phone's messages with the text ready; the cédula never lands in an attribute. */
function openSms() {
  window.location.href = cobroSmsHref(cedula.value)
}

/** El mecanismo, que es lo único de esta página que sigue siendo cierto el mes que viene. */
const RULES = [
  {
    title: 'Se paga vencido',
    detail:
      'El pago que se cobra en un mes corresponde al mes anterior: en el calendario del BPS, lo que se cobra en diciembre de 2026 es lo de noviembre de 2026.',
  },
  {
    title: 'Activos y pasivos van por separado',
    detail:
      'Son dos calendarios distintos por mes, uno para las prestaciones de activos y otro para las de pasivos. Mirá el que te corresponde.',
  },
  {
    title: 'Por banco no esperás tu fecha',
    detail:
      'Quien cobra por banco o por dinero electrónico lo recibe en la cuenta el primer día del calendario del mes. El calendario por fecha rige para el cobro presencial.',
  },
]

const faq = BPS_COBRO_FAQ as FaqItem[]

const verifiedAt = new Date(`${BPS_COBRO_VERIFIED_AT}T00:00:00Z`).toLocaleDateString('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const canonicalUrl = 'https://cambio-uruguay.com/fecha-de-cobro-bps-uruguay'
const title = 'Fecha de cobro del BPS: cuándo y dónde'
const description =
  'Mandá COBRO y tu cédula al 1997 y el BPS te dice tu fecha. Por banco o Midinero, DeAnda, Prex y OCA Blue cobrás el primer día; presencial, por calendario.'

defineOgImageComponent('Cambio', {
  title: 'Fecha de cobro del BPS',
  subtitle: 'SMS al 1997 con COBRO y tu cédula',
  tag: 'BPS',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  meta: [
    {
      name: 'keywords',
      content:
        'fecha de cobro bps, bps cobro, cuando cobro bps, bps fecha y lugar de cobro, calendario de cobros bps, donde cobro bps, sms 1997 bps, pago de prestaciones bps',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Fecha de cobro del BPS',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'Article',
            headline: title,
            description,
            inLanguage: 'es-UY',
            dateModified: BPS_COBRO_VERIFIED_AT,
            mainEntityOfPage: canonicalUrl,
            citation: BPS_COBRO_SOURCES.map(source => ({
              '@type': 'WebPage',
              name: source.label,
              url: source.url,
            })),
          },
          {
            '@type': 'FAQPage',
            mainEntity: BPS_COBRO_FAQ.map(item => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: { '@type': 'Answer', text: item.answer },
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.table-wrap {
  overflow-x: auto;
}
.sources {
  padding-left: 1.1rem;
  font-size: var(--cu-font-list);
}
.sources li {
  margin-bottom: 4px;
}
.plain-list {
  padding-left: 1.1rem;
  margin: 0;
}
.plain-list li {
  margin-bottom: 6px;
}
</style>

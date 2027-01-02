<template>
  <VContainer class="health-page py-8 py-md-12">
    <header class="mb-4">
      <ShareButtons corner />
      <VChip color="primary" variant="flat" size="small" class="mb-4">SALUD Y PLATA</VChip>
      <h1 class="cu-page-title mb-4">
        Cambiar de mutualista: cuándo te toca y la devolución de FONASA
      </h1>
      <ProseText class="cu-lead cu-ink-soft mb-0">
        <p>
          Para pasarte a otra mutualista no se puede cambiar cuando uno quiere: hay un mes fijo por
          año según el <strong>último dígito de tu cédula</strong>, y hay que llevar
          <strong>{{ MIN_PERMANENCE_MONTHS }} meses</strong> en el prestador actual.
        </p>
        <p>
          Pero si a donde vas es <strong>ASSE o un seguro integral</strong>, ese calendario no te
          aplica: ese cambio se hace en cualquier momento.
        </p>
        <p>
          Acá está el calendario de BPS, las cinco salidas que te dejan cambiar fuera de fecha y la
          devolución de FONASA que mucha gente aporta y no cobra.
        </p>
      </ProseText>
    </header>

    <ContentTaskLinks
      class="mb-8"
      :label="t('mutualistaCosts.navLabel')"
      :items="[{ label: t('mutualistaCosts.costsLink'), to: '/tickets-mutualistas-uruguay' }]"
      placement="mutualista_change_costs"
    />

    <!-- Checker -->
    <section id="cuando-me-toca" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">¿Cuándo te toca?</h2>
      <p class="text-medium-emphasis mb-5">
        El último dígito de tu cédula es el que va después del guión (el verificador).
      </p>

      <VRow>
        <VCol cols="12" md="5">
          <VCard variant="flat" class="cu-panel pa-5">
            <VSelect
              v-model.number="digit"
              :items="digitItems"
              label="Último dígito de tu cédula"
              density="comfortable"
              variant="outlined"
              class="mb-4"
            />
            <VTextField
              v-model.number="permanence"
              type="number"
              label="Meses que llevás en tu mutualista actual"
              min="0"
              max="600"
              suffix="meses"
              density="comfortable"
              variant="outlined"
              hide-details
            />
          </VCard>
        </VCol>
        <VCol cols="12" md="7">
          <VCard
            variant="flat"
            class="cu-panel verdict-card pa-5 h-100 d-flex flex-column justify-center"
            :class="{ 'is-ok': answer.canChange }"
          >
            <div class="text-overline mb-2">Tu situación</div>
            <p class="text-h6 font-weight-bold mb-3">{{ answer.verdict }}</p>
            <p class="mb-0 text-medium-emphasis">{{ CHANGE_EFFECTIVE_RULE }}</p>
          </VCard>
        </VCol>
      </VRow>

      <VAlert type="success" variant="tonal" density="comfortable" class="mt-5">
        <ProseText class="mb-2" label="Antes de anotar tu mes:" :text="ASSE_ANYTIME_RULE" />
        <p class="mb-0">{{ POST_CHANGE_LOCK_RULE }}</p>
      </VAlert>

      <VCard variant="flat" class="cu-panel results-card pa-0 mt-5">
        <div class="px-4 pt-4 pb-3 text-overline">Calendario completo</div>
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th>Mes</th>
              <th>Dígito de cédula</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in calendar" :key="row.month" :class="{ 'is-you': row.digit === digit }">
              <td data-label="Mes" class="text-capitalize">{{ row.monthName }}</td>
              <td data-label="Dígito">
                <VChip
                  size="small"
                  variant="tonal"
                  :color="row.digit === digit ? 'primary' : undefined"
                >
                  {{ row.digit }}
                </VChip>
              </td>
            </tr>
          </tbody>
        </VTable>
        <div class="pa-4 pt-2 text-caption text-medium-emphasis">
          En enero y febrero no hay movilidad regulada.
        </div>
      </VCard>
    </section>

    <!-- Requirements -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Qué te va a pedir BPS</h2>
      <VRow>
        <VCol v-for="r in MOBILITY_REQUIREMENTS" :key="r.label" class="pair-col" cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ r.label }}</h3>
            <ProseText class="mb-0 text-medium-emphasis" :text="r.detail" />
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Exceptions -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Las cinco salidas fuera de fecha</h2>
      <p class="text-medium-emphasis mb-5">
        Si estás en alguna de estas, no tenés que esperar a tu mes.
      </p>
      <VRow>
        <VCol v-for="e in MOBILITY_EXCEPTIONS" :key="e.title" class="pair-col" cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <div class="d-flex align-start mb-2">
              <VIcon :icon="e.icon" color="primary" class="mr-3 mt-1" />
              <div>
                <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ e.title }}</h3>
                <VChip size="x-small" variant="tonal" color="info">{{ e.when }}</VChip>
              </div>
            </div>
            <ProseText class="mb-0 text-medium-emphasis" :text="e.detail" />
          </VCard>
        </VCol>
      </VRow>
      <p class="mt-5 mb-0">
        ¿Te dieron fecha para dentro de meses?
        <NuxtLink :to="localePath('/tiempos-de-espera-mutualista-uruguay')"
          >Mirá si tu mutualista se pasó del plazo</NuxtLink
        >
        y copiá el reclamo.
      </p>
    </section>

    <!-- Refund -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">La devolución de FONASA</h2>
      <p class="mb-5">
        Aportás al FONASA un porcentaje de tu ingreso, pero la cobertura que comprás tiene un costo
        tope anual. <strong>Si aportaste por encima de ese tope, la diferencia vuelve.</strong> Es
        plata propia, no un beneficio.
      </p>
      <VRow class="mb-4">
        <VCol v-for="f in REFUND_FACTS" :key="f.title" class="pair-col" cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <div class="d-flex align-start">
              <VIcon :icon="f.icon" color="primary" class="mr-3 mt-1" />
              <div>
                <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ f.title }}</h3>
                <ProseText class="mb-0 text-medium-emphasis" :text="f.detail" />
              </div>
            </div>
          </VCard>
        </VCol>
      </VRow>
      <VCard variant="flat" class="cu-panel pa-5 mb-4">
        <h3 class="text-subtitle-1 font-weight-bold mb-2">Cómo sale el tope</h3>
        <p class="mb-3">
          El <strong>Costo Promedio Equivalente</strong> es lo que el sistema considera que cuesta
          en promedio cubrir a una persona. El tope anual de tu aporte se arma así:
        </p>
        <p class="formula mb-3">
          {{ formatUYU(CPE_MENSUAL) }} × personas que cubrís × 12 meses + 25 % =
          <strong>{{ formatUYU(topeAnualAporte(1)) }}</strong> para una persona sola, por los
          aportes de 2027
        </p>
        <p class="mb-0 text-medium-emphasis">
          Todo lo que aportaste por encima de eso es lo que se devuelve.
        </p>
      </VCard>

      <VAlert type="warning" variant="tonal" density="comfortable" class="mb-4">
        <p class="mb-2">
          <strong>Ojo, esto cambió:</strong> a fines de 2025 se modificó por decreto la forma de
          calcular el CPE, que pasó de {{ formatUYU(CPE_MENSUAL_ANTERIOR) }} a
          {{ formatUYU(CPE_MENSUAL_ENERO_2026) }} en enero de 2026. Los ajustes de cuotas lo
          llevaron a {{ formatUYU(CPE_MENSUAL_JULIO_2026) }} en julio de 2026 y a
          {{ formatUYU(CPE_MENSUAL) }} en enero de 2027. Como el tope se calcula sobre el CPE, el
          tope sube y hay que haber aportado bastante más para que sobre algo. La estimación oficial
          es que se pasaría de unas {{ formatInt(REFUND_REACH_BEFORE) }} personas alcanzadas a unas
          {{ formatInt(REFUND_REACH_AFTER) }}.
        </p>
        <BulletList class="mb-0">
          <li v-for="t in REFUND_TIMELINE" :key="t.contributionYear">
            <strong>Aportes {{ t.contributionYear }}</strong> (se cobran en {{ t.paidIn }}): régimen
            {{ t.regime }}. {{ t.note }}
          </li>
        </BulletList>
      </VAlert>

      <VAlert type="info" variant="tonal" density="comfortable">
        <p class="mb-1">
          <strong>Último ejercicio publicado por BPS ({{ LAST_PUBLISHED_REFUND.year }}):</strong>
          quedaron comprendidos los trabajadores con ingresos promedio mensuales nominales
          superiores a {{ formatUYU(LAST_PUBLISHED_REFUND.workerThreshold) }} y los jubilados o
          pensionistas por encima de {{ formatUYU(LAST_PUBLISHED_REFUND.retireeThreshold) }}. Se
          puso a disposición desde el {{ refundDate }}.
        </p>
        <p class="mb-0">
          Los umbrales cambian todos los años: no te guíes por el número del año pasado. Consultá
          «¿Estoy comprendido?» en bps.gub.uy o llamá al 0800 2016.
        </p>
      </VAlert>
    </section>

    <!-- Cuando se corta el trabajo -->
    <section id="si-se-cae-el-amparo" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Si se te cae el amparo: renuncia, despido, fin del paro</h2>
      <p class="text-medium-emphasis mb-5">
        Mientras cobrás el seguro de paro seguís cubierto y el aporte sale del propio subsidio. El
        problema empieza el día después: para el generante no hay período de continuidad publicado.
      </p>
      <VRow>
        <VCol v-for="f in COVERAGE_FALLBACKS" :key="f.title" cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <div class="d-flex align-start">
              <VIcon :icon="f.icon" color="primary" class="mr-3 mt-1" />
              <div>
                <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ f.title }}</h3>
                <ProseText class="mb-0 text-medium-emphasis" :text="f.detail" />
              </div>
            </div>
          </VCard>
        </VCol>
      </VRow>

      <VAlert type="warning" variant="tonal" density="comfortable" class="mt-4">
        <p class="mb-2">
          <strong>Ojo con lo que aparece primero en Google:</strong> la extensión de
          {{ EXTENSION_TRES_MESES_2020.months }} meses del FONASA para despedidos
          <strong>no es un derecho vigente</strong>. Es de {{ EXTENSION_TRES_MESES_2020.year }},
          alcanzaba únicamente a {{ EXTENSION_TRES_MESES_2020.window }} y la financió el
          {{ EXTENSION_TRES_MESES_2020.funding }}.
        </p>
        <p class="mb-0">
          Lo que sí rige es la continuidad de los menores de 18 años y de los mayores con
          discapacidad: {{ MINOR_CONTINUITY_MONTHS }} meses contados desde el mes siguiente al del
          cese (Ley 18.731 art. 30), que BPS computa exigiendo
          {{ MINOR_CONTINUITY_MIN_CONTRIB_MONTHS }} meses de aportes dentro de los
          {{ MINOR_CONTINUITY_WINDOW_MONTHS }} anteriores al cese o al fin del subsidio.
        </p>
      </VAlert>
    </section>

    <!-- Urgencia y emergencia -->
    <section id="urgencia-y-emergencia" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Urgencia y emergencia en un prestador que no es el tuyo</h2>
      <p class="text-medium-emphasis mb-5">
        No son la misma regla, y la diferencia decide adónde tenés que ir. Ley 19.535 arts. 145 a
        148 y su Decreto reglamentario 211/018.
      </p>
      <VRow>
        <VCol v-for="r in URGENCY_RULES" :key="r.title" cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <div class="d-flex align-start">
              <VIcon :icon="r.icon" color="primary" class="mr-3 mt-1" />
              <div>
                <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ r.title }}</h3>
                <ProseText class="mb-0 text-medium-emphasis" :text="r.detail" />
              </div>
            </div>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Obligatoriedad -->
    <section id="es-obligatorio" class="cu-gap-below">
      <h2 class="cu-section-title mb-4">¿Es obligatorio el FONASA?</h2>
      <VAlert type="info" variant="tonal" density="comfortable" class="mb-5">
        <p class="mb-2">{{ FONASA_MANDATORY_RULE }}</p>
        <p class="mb-0">{{ FONASA_RATE_RULE }}</p>
      </VAlert>
      <p class="text-medium-emphasis mb-4">
        Esto es entre lo que podés elegir sin salir del Seguro Nacional de Salud:
      </p>
      <VRow>
        <VCol v-for="p in SNIS_PROVIDER_KINDS" :key="p.label" cols="12" md="4">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <VIcon :icon="p.icon" color="primary" class="mb-2" />
            <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ p.label }}</h3>
            <ProseText class="mb-0 text-medium-emphasis" :text="p.detail" />
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <!-- FAQ -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Preguntas frecuentes</h2>
      <FaqPanels :items="HEALTH_FAQ" />
    </section>

    <!-- Sources -->
    <PageSources :sources="HEALTH_SOURCES">
      Movilidad regulada y devolución de FONASA, contrastadas el {{ verifiedAt }}. El bloque de cese
      laboral, urgencias y obligatoriedad se contrastó el {{ coverageVerifiedAt }}. Esta página es
      informativa: lo que resuelve BPS o la JUNASA es lo que vale.
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatUYU } from '~/utils/format'
import {
  ASSE_ANYTIME_RULE,
  CHANGE_EFFECTIVE_RULE,
  COVERAGE_FALLBACKS,
  POST_CHANGE_LOCK_RULE,
  CPE_MENSUAL,
  CPE_MENSUAL_ANTERIOR,
  CPE_MENSUAL_ENERO_2026,
  CPE_MENSUAL_JULIO_2026,
  DIGIT_MONTH,
  EXTENSION_TRES_MESES_2020,
  FONASA_MANDATORY_RULE,
  FONASA_RATE_RULE,
  HEALTH_COVERAGE_VERIFIED_AT,
  MINOR_CONTINUITY_MIN_CONTRIB_MONTHS,
  MINOR_CONTINUITY_MONTHS,
  MINOR_CONTINUITY_WINDOW_MONTHS,
  REFUND_REACH_AFTER,
  REFUND_REACH_BEFORE,
  REFUND_TIMELINE,
  SNIS_PROVIDER_KINDS,
  URGENCY_RULES,
  topeAnualAporte,
  HEALTH_FAQ,
  HEALTH_SOURCES,
  HEALTH_VERIFIED_AT,
  LAST_PUBLISHED_REFUND,
  MIN_PERMANENCE_MONTHS,
  MOBILITY_EXCEPTIONS,
  MOBILITY_REQUIREMENTS,
  MONTH_NAMES,
  REFUND_FACTS,
  checkMobility,
} from '~/utils/healthProvider'

import { mutualistaCostMessages } from '~/utils/mutualistaCostMessages'

const localePath = useLocalePath()

const { t, mergeLocaleMessage } = useI18n()
for (const [lang, messages] of Object.entries(mutualistaCostMessages)) {
  mergeLocaleMessage(lang, { mutualistaCosts: messages })
}

const formatInt = (n: number) => n.toLocaleString('es-UY')

const digit = ref(3)
const permanence = ref(24)

const answer = computed(() =>
  checkMobility({
    cedulaDigit: digit.value,
    permanenceMonths: Number.isFinite(permanence.value) ? permanence.value : 0,
  })
)

const digitItems = Object.keys(DIGIT_MONTH)
  .map(Number)
  .sort((a, b) => a - b)

/** El calendario ordenado por mes, que es como lo lee la gente. */
const calendar = Object.entries(DIGIT_MONTH)
  .map(([d, m]) => ({ digit: Number(d), month: m, monthName: MONTH_NAMES[m - 1] }))
  .sort((a, b) => a.month - b.month)

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
const verifiedAt = fmtDate(HEALTH_VERIFIED_AT)
const coverageVerifiedAt = fmtDate(HEALTH_COVERAGE_VERIFIED_AT)
const refundDate = fmtDate(LAST_PUBLISHED_REFUND.availableFrom)

const canonicalUrl = 'https://cambio-uruguay.com/cambiar-de-mutualista-uruguay'
const title = 'Cambiar de mutualista: el mes de tu cédula'
// El texto largo de antes (450 caracteres) nunca se mostraba entero: Google corta cerca de 155, y
// la consulta que trae visitas es "cuándo me puedo cambiar de mutualista". La respuesta va primero.
// Segundo recorte (179 → 144): entraba la respuesta del calendario pero no la excepción, que es la
// otra mitad de la consulta y la que el lector no espera. Lo que salió — «Calendario BPS y las
// salidas fuera de fecha» — nombraba el formato; ASSE en cualquier momento es el dato.
const description =
  'Te cambiás de mutualista en el mes que le toca al último dígito de tu cédula, con 23 meses de permanencia; a ASSE, en cualquier momento del año.'

defineOgImageComponent('Cambio', {
  title: 'Cambiar de mutualista',
  subtitle: 'Calendario por dígito de cédula + devolución FONASA',
  tag: 'SALUD Y PLATA',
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
        'cambiar de mutualista uruguay, corralito mutual, movilidad regulada bps, cambio de prestador de salud, calendario digito cedula mutualista, 23 meses permanencia mutualista, cambiar a asse en cualquier momento, pasarse a asse sin esperar, decreto 344/020 articulo 17, cambio a seguro integral, devolucion fonasa, estoy comprendido fonasa, junasa cambio de prestador, decreto 359/007 tiempos de espera',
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
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Cambiar de mutualista',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: HEALTH_FAQ.map(f => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
/* Cinco tarjetas de a dos: la última ocupa la fila en vez de quedar sola con media vacía. */
.pair-col:last-child:nth-child(odd) {
  flex-basis: 100%;
}

.verdict-card.is-ok {
  border-color: rgba(var(--v-theme-success), 0.55);
}

.results-card :deep(tr.is-you) {
  background: rgba(var(--v-theme-primary), 0.09);
}

.formula {
  font-size: var(--cu-font-lead);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.5;
}
</style>

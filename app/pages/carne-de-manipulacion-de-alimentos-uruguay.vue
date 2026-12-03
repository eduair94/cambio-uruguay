<template>
  <VContainer class="manipulacion-page py-8 py-md-12">
    <header class="mb-10">
      <VChip color="primary" variant="flat" size="small" class="mb-4">SALUD Y TRABAJO</VChip>
      <h1 class="text-h4 text-md-h3 font-weight-bold mb-4">
        Carné de manipulación de alimentos: cuánto sale y cuánto dura en cada departamento
      </h1>
      <p class="lead mb-6">
        No hay un precio nacional porque no hay un carné nacional. Lo emite cada intendencia, y por
        eso el mismo documento <strong>no se cobra en Montevideo</strong> y sale
        <strong>$ 962 en Salto</strong>, y vale <strong>5 años</strong> en Montevideo y
        <strong>3</strong> en Canelones. Acá están las {{ departments.length }} fuentes oficiales
        que encontramos, una por departamento, con lo que cada una declara y con lo que no.
      </p>

      <VCard class="warn-card pa-5 pa-md-6" variant="flat">
        <div class="d-flex align-start">
          <VIcon icon="mdi-card-account-details-outline" color="primary" class="mr-3 mt-1" />
          <div>
            <div class="text-overline mb-2">Lo que más se confunde</div>
            <p class="callout-text mb-0">
              El carné de manipulación y el
              <NuxtLink :to="localePath('/carne-de-salud-uruguay')">carné de salud</NuxtLink>
              son documentos distintos y hacen falta los dos. El de salud lo exige una norma
              nacional a todo el personal de cualquier empresa alimentaria; el de manipulación
              acredita capacitación en inocuidad y lo da tu intendencia. Lavalleja, de hecho, pide
              el de salud vigente para dejarte empezar el otro, y San José una fotocopia para
              inscribirte.
            </p>
          </div>
        </div>
      </VCard>
    </header>

    <!-- La tabla: el dato de cabeza -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">
        Lo que cobra y lo que dura cada intendencia que lo publica
      </h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Ordenadas por lo que sale, de menos a más. Los importes en Unidades Reajustables van al
        final porque no se pueden comparar con los de pesos sin inventar una conversión: ninguna de
        esas fichas dice a qué valor de UR se cobran, y la de Canelones aclara que usa una «U.R.
        Municipal» que se ajusta cada seis meses.
      </p>

      <VCard variant="flat" class="table-card pa-0">
        <!-- Cinco columnas con texto: tampoco entran en un teléfono acostado, así que la tabla se
             apila sola hasta 960 px. -->
        <DataTableTools
          :headers="departmentHeaders"
          noun="departamentos"
          noun-gender="m"
          :items="departments"
        >
          <template #item.department="{ item: row }">
            {{ row.department }}
            <span class="d-block text-caption text-medium-emphasis">
              {{ row.documentName }}
            </span>
          </template>
          <template #item.validityYears="{ item: row }">
            {{ validityLabel(row.validityYears) }}
          </template>
          <template #item.channel="{ item: row }">{{ channelLabel(row.channel) }}</template>
          <template #item.note="{ item: row }">
            {{ row.note }}
            <span class="d-block mt-2">
              <a :href="sourceFor(row.sourceIndex).url" target="_blank" rel="noopener noreferrer">{{
                sourceLabel(row.sourceKind).link
              }}</a>
              <template v-if="row.updatedAt">
                — {{ sourceLabel(row.sourceKind).dated }} {{ shortDate(row.updatedAt) }}
              </template>
              <template v-else> — sin fecha de actualización publicada </template>
            </span>
          </template>
        </DataTableTools>
      </VCard>

      <VAlert type="info" variant="tonal" density="comfortable" class="table-alert">
        <strong>{{ withoutValidity.length }} de las {{ departments.length }}</strong> fuentes —{{
          withoutValidity.join(', ')
        }}— no publican la vigencia del carné. Acá no se les pone «3 años» por parecido con las
        vecinas: vale la fecha impresa en el tuyo.
      </VAlert>
    </section>

    <!-- Los departamentos sin fuente en la tabla -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">
        Los otros {{ withoutSheet.length }} departamentos: preguntá en la intendencia
      </h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Para estos {{ withoutSheet.length }} esta página no tiene una fuente oficial con el importe
        y el plazo: no encontramos su ficha en el catálogo de trámites de gub.uy al
        {{ checkedDisplay }}. Eso no quiere decir que el carné sea gratis ni que no haga falta, ni
        que la intendencia no publique nada: San José y Salto, que tampoco encontramos en gub.uy, sí
        publican el importe en su propio sitio, y a otra puede pasarle lo mismo.
      </p>
      <div class="d-flex flex-wrap ga-2">
        <VChip v-for="name in withoutSheet" :key="name" variant="outlined" size="small">
          {{ name }}
        </VChip>
      </div>
    </section>

    <!-- Lo que sí es nacional -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">Lo que sí dice la norma nacional</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        El Reglamento Bromatológico Nacional (Decreto 315/994) regula al personal que manipula
        alimentos y nunca nombra un «carné de manipulación»: se leyó su texto consolidado capítulo
        por capítulo el {{ checkedDisplay }}. Lo que sí exige es esto, con la transcripción textual
        de cada apartado.
      </p>

      <VRow>
        <VCol v-for="rule in nationalRules" :key="rule.headline" cols="12" md="4">
          <VCard variant="flat" class="rule-card pa-5 pa-md-6 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ rule.headline }}</h3>
            <p class="rule-detail mb-4">{{ rule.detail }}</p>
            <blockquote class="rule-quote">{{ rule.quote }}</blockquote>
            <p class="rule-source text-body-2 text-medium-emphasis mb-0">
              <a
                :href="sourceFor(rule.sourceIndex).url"
                target="_blank"
                rel="noopener noreferrer"
                >{{ rule.article }}</a
              >
            </p>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Montevideo, el caso que más gente busca -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">Montevideo: gratis, en línea y por cinco años</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Junto con Rivera, es de los que no cobran nada, y de las fuentes de esta tabla es la única
        donde el trámite entero —inscripción, curso y examen— se resuelve sin pasar por una caja ni
        por un mostrador. Vale la pena el detalle de los plazos: entre que te inscribís y que tenés
        el certificado pasan dos esperas de unos 15 días hábiles, con el curso en el medio.
      </p>

      <VRow density="compact">
        <VCol v-for="step in MVD_STEPS" :key="step.title" cols="12" md="4">
          <VCard variant="flat" class="step-card pa-5 h-100">
            <div class="step-figure">{{ step.when }}</div>
            <p class="step-title font-weight-medium mb-1">{{ step.title }}</p>
            <p class="step-detail text-body-2 text-medium-emphasis mb-0">{{ step.detail }}</p>
          </VCard>
        </VCol>
      </VRow>

      <VAlert type="info" variant="tonal" density="comfortable" class="table-alert">
        El certificado se emite en cinco categorías —operario, decisor, transportista, delivery y
        libre de gluten— y hay que elegir la del puesto. Aparte, las empresas alimentarias deben
        acreditar la capacitación de su personal cada 2 años ante el Servicio de Regulación
        Alimentaria, salvo almacenes, quioscos, salones, bares, pubs y toda empresa con menos de 5
        personas empleadas, exonerados de presentar el plan por la Resolución 4506/21.
      </VAlert>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />

    <!-- Preguntas -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-4">Preguntas frecuentes</h2>
      <VExpansionPanels variant="accordion" class="faq-panels">
        <VExpansionPanel v-for="faq in faqs" :key="faq.q" :title="faq.q">
          <template #text>
            <p class="faq-answer mb-0">{{ faq.a }}</p>
          </template>
        </VExpansionPanel>
      </VExpansionPanels>
    </section>

    <!-- Relacionadas -->
    <section class="mb-12">
      <h2 class="text-h6 font-weight-bold mb-3">Seguí por acá</h2>
      <div class="d-flex flex-wrap ga-2">
        <VBtn
          v-for="link in related"
          :key="link.to"
          :to="localePath(link.to)"
          variant="tonal"
          size="small"
        >
          {{ link.label }}
        </VBtn>
      </div>
    </section>

    <!-- Fuentes -->
    <section>
      <h2 class="text-h6 font-weight-bold mb-3">Fuentes</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Cada fuente oficial se leyó el {{ checkedDisplay }}. Esta página es informativa: quien
        resuelve tu trámite es la intendencia de tu departamento.
      </p>
      <ul class="sources-list">
        <li v-for="s in sources" :key="s.url">
          <a :href="s.url" target="_blank" rel="noopener noreferrer">{{ s.label }}</a>
          <span class="text-medium-emphasis"> — {{ s.publisher }}</span>
        </li>
      </ul>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import {
  FOOD_HANDLER_CHECKED_AT,
  FOOD_HANDLER_DEPARTMENTS,
  FOOD_HANDLER_FAQS,
  FOOD_HANDLER_NATIONAL_RULES,
  FOOD_HANDLER_RELATED,
  FOOD_HANDLER_SOURCES,
  FOOD_HANDLER_WITHOUT_SHEET,
  foodHandlerChannelLabel,
  foodHandlerSourceLabel,
  foodHandlerValidityLabel,
  foodHandlerWithoutValidity,
  type FoodHandlerDepartment,
} from '~/utils/foodHandlerCard'
import type { DataTableToolsHeader } from '~/utils/tableTools'

const localePath = useLocalePath()

const departments = FOOD_HANDLER_DEPARTMENTS
const withoutSheet = FOOD_HANDLER_WITHOUT_SHEET
const nationalRules = FOOD_HANDLER_NATIONAL_RULES
const faqs = FOOD_HANDLER_FAQS
const related = FOOD_HANDLER_RELATED
const sources = FOOD_HANDLER_SOURCES

const withoutValidity = foodHandlerWithoutValidity()
const channelLabel = foodHandlerChannelLabel
const validityLabel = foodHandlerValidityLabel
const sourceLabel = foodHandlerSourceLabel

const sourceFor = (index: number) => FOOD_HANDLER_SOURCES[index] ?? FOOD_HANDLER_SOURCES[0]!

/**
 * Los tres tramos del trámite de Montevideo, con el plazo que publica la ficha.
 * Van acá y no en el catálogo porque son prosa de esta sección, no un dato que
 * otra página pueda reutilizar.
 */
const MVD_STEPS = [
  {
    when: 'Día 0',
    title: 'Formulario de inscripción',
    detail: 'En línea. Hay que poder entrar al correo que se declara: por ahí llega todo lo demás.',
  },
  {
    when: '~15 días hábiles',
    title: 'Llega el acceso al curso',
    detail:
      'El curso es 100 % virtual y autogestionado, desde el celular o la computadora, y queda abierto 3 meses desde la inscripción.',
  },
  {
    when: '+~15 días hábiles',
    title: 'Se emite el certificado',
    detail:
      'Después de aprobar la evaluación final. El estado se consulta con el número de documento, y vale 5 años.',
  },
] as const

const dateFormat = (iso: string) =>
  new Date(iso).toLocaleDateString('es-UY', {
    timeZone: siteTimeZone(iso),
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-UY', {
    timeZone: siteTimeZone(iso),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

const departmentHeaders: DataTableToolsHeader<FoodHandlerDepartment>[] = [
  {
    title: 'Departamento',
    key: 'department',
    cellProps: { class: 'font-weight-medium' },
    text: row => `${row.department} ${row.documentName}`,
  },
  {
    title: 'Cuánto sale',
    key: 'cost',
    cellProps: ({ item }) => ({ class: item.costKind === 'sin-costo' ? 'is-free' : '' }),
    sortValue: row => row.costPesos,
  },
  {
    title: 'Cuánto dura',
    key: 'validityYears',
    text: row => validityLabel(row.validityYears),
    sortValue: row => row.validityYears,
  },
  { title: 'Cómo se hace', key: 'channel', text: row => channelLabel(row.channel) },
  {
    title: 'La letra chica',
    key: 'note',
    sortable: false,
    cellProps: { class: 'cu-cell-prose text-medium-emphasis' },
    text: row =>
      `${row.note} ${sourceLabel(row.sourceKind).link}${
        row.updatedAt
          ? ` — ${sourceLabel(row.sourceKind).dated} ${shortDate(row.updatedAt)}`
          : ' — sin fecha de actualización publicada'
      }`,
  },
]

const checkedDisplay = computed(() => dateFormat(FOOD_HANDLER_CHECKED_AT))

const canonicalUrl = 'https://cambio-uruguay.com/carne-de-manipulacion-de-alimentos-uruguay'
// La consulta de cabeza pide un precio y la respuesta honesta es que no hay uno. El título NO
// lleva un rango «de $ X a $ Y»: el que calcula `foodHandlerPesoRange()` es sólo el de las fuentes
// que cobran en pesos —Canelones cobra 1 UR el urgente y nueve departamentos no están—, así que
// presentado como el del país sería falso. La descripción sí lleva las puntas, nombrando el
// departamento de cada una. 40 caracteres: con la marca que agrega app.vue quedan 57.
const title = 'Carné de manipulación: precio y vigencia'
const description =
  'Lo cobra cada intendencia: gratis en Montevideo y Rivera, $ 850 en Paysandú, $ 962 en Salto. Dura 3 o 5 años. Diez fuentes oficiales, con su fecha.'

defineOgImageComponent('Cambio', { title, subtitle: description, tag: 'SALUD' })

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'FAQPage',
            mainEntity: FOOD_HANDLER_FAQS.map(faq => ({
              '@type': 'Question',
              name: faq.q,
              acceptedAnswer: { '@type': 'Answer', text: faq.a },
            })),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              { '@type': 'ListItem', position: 2, name: title, item: canonicalUrl },
            ],
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
/*
 * El reset de Vuetify 4 no anula el `margin-block: 1em` de la UA en `<p>`, y
 * estos párrafos vienen DESPUÉS de un hermano (el h1, el h2, el h3), así que
 * la regla `:first-child` de critical.css no los alcanza y ese 1em pisaría
 * cualquier separación menor que se declare arriba. Ver DESIGN.md → «The Text
 * Block Owns Its Top Margin Rule».
 */
.lead,
.section-intro,
.callout-text,
.rule-detail,
.step-detail,
.faq-answer {
  margin-top: 0;
  line-height: 1.75;
  color: rgba(var(--v-theme-on-surface), 0.86);
}

.lead {
  max-width: 74ch;
  font-size: 1.05rem;
}

.section-intro {
  max-width: 72ch;
}

.warn-card {
  background: rgba(var(--v-theme-primary), 0.07);
  border: 1px solid rgba(var(--v-theme-primary), 0.24);
  border-radius: 12px;
}

.table-card,
.rule-card,
.step-card {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}

.table-card {
  overflow: hidden;
}

:deep(.is-free) {
  font-weight: 600;
  color: var(--cu-primary-ink);
}

.table-alert {
  margin-top: 20px;
}

.step-figure {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--cu-primary-ink);
  margin-bottom: 6px;
}

.step-title {
  margin-top: 0;
}

.rule-quote {
  margin: 0 0 12px;
  padding-left: 14px;
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  font-style: italic;
  line-height: 1.7;
  color: rgba(var(--v-theme-on-surface), 0.78);
}

.rule-source {
  margin-top: 0;
}

.sources-list {
  margin-top: 0;
  padding-left: 20px;
  line-height: 1.9;
}

.cu-cell-prose {
  max-width: 44ch;
  white-space: normal;
}
</style>

<template>
  <VContainer class="alcohol-page py-8 py-md-12">
    <header class="mb-10">
      <VChip color="primary" variant="flat" size="small" class="mb-4">TRÁNSITO</VChip>
      <h1 class="text-h4 text-md-h3 font-weight-bold mb-4">
        Multa por manejar con alcohol en Uruguay
      </h1>
      <p class="lead mb-6">
        El límite es <strong>0,0 gramos por litro</strong> para todos los conductores. Si la
        espirometría da positivo te retienen la libreta en el control, pagás una multa de
        <strong>UR&nbsp;{{ fineUr }}</strong> igual en todo el país y quedás sin manejar entre 6 y
        12 meses la primera vez, según cuánto marcó. Y la libreta no vuelve hasta que la multa esté
        pagada entera.
      </p>

      <VCard class="warn-card pa-5 pa-md-6">
        <div class="d-flex align-start">
          <VIcon icon="mdi-glass-mug-variant-off" color="primary" class="mr-3 mt-1" />
          <div>
            <div class="text-overline mb-2">El número que buscabas</div>
            <p class="callout-text mb-0">
              <template v-if="finePesosDisplay">
                UR&nbsp;{{ fineUr }} son unos <strong>$&nbsp;{{ finePesosDisplay }}</strong> con la
                Unidad Reajustable de hoy. Esa multa no tiene descuento por pagar rápido ni rebaja
                departamental, y aunque la financies la libreta sigue suspendida hasta la última
                cuota.
              </template>
              <template v-else>
                UR&nbsp;{{ fineUr }}, sin descuento por pagar rápido ni rebaja departamental, y
                aunque la financies la libreta sigue suspendida hasta la última cuota.
              </template>
            </p>
          </div>
        </div>
      </VCard>
    </header>

    <!-- La tabla -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">Cuántos meses sin libreta, según lo que marcó</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        La ley dice «entre seis meses y un año» la primera vez; el Decreto 303/023 lo gradúa por
        concentración. Negarse al examen cae en el tramo más alto.
      </p>

      <VCard class="table-card pa-0">
        <VTable class="cu-mobile-cards">
          <thead>
            <tr>
              <th>Resultado</th>
              <th>Primera vez</th>
              <th>Reincidencia</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="band in bands" :key="band.id">
              <td data-label="Resultado" class="font-weight-medium">{{ band.label }}</td>
              <td data-label="Primera vez">{{ band.firstMonths }} meses</td>
              <td data-label="Reincidencia">{{ band.repeatMonths }} meses</td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
      <p class="table-note text-body-2 text-medium-emphasis mb-0">
        En la segunda reincidencia la tabla fija {{ secondRepeatMonths }} meses, y con otra más la
        ley permite cancelar la libreta. Todos los plazos se estiran hasta que la multa esté pagada.
      </p>
      <p class="rule-source source-after text-body-2 text-medium-emphasis mb-0">
        <a :href="sourceFor(2).url" target="_blank" rel="noopener noreferrer">
          Decreto 303/023, artículo 4
        </a>
      </p>
    </section>

    <!-- Reglas -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">Las seis reglas que conviene saber antes</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Cada una lleva la frase textual de la norma que la dice.
      </p>

      <VRow>
        <VCol v-for="rule in rules" :key="rule.id" cols="12" md="6">
          <VCard class="rule-card pa-5 pa-md-6 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ rule.headline }}</h3>
            <p class="rule-detail mb-4">{{ rule.detail }}</p>
            <blockquote class="rule-quote">«{{ rule.quote }}»</blockquote>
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

    <!-- Contraprueba -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">
        Si no estás de acuerdo: el análisis de sangre, en {{ bloodWindowHours }} horas
      </h2>
      <p class="section-intro text-medium-emphasis mb-5">
        El Decreto 285/016 te da derecho a confirmar o corregir la espirometría con un examen de
        alcoholemia. El plazo es corto y no se recupera.
      </p>
      <StepList :steps="bloodSteps.map(step => step.text)" />
      <p class="rule-source source-after text-body-2 text-medium-emphasis mb-0">
        <a :href="sourceFor(5).url" target="_blank" rel="noopener noreferrer">
          Decreto 285/016, artículos 2 a 5
        </a>
      </p>
    </section>

    <AdSlot placement="in-article" class="mb-6" />

    <!-- Preguntas -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-4">Preguntas frecuentes</h2>
      <VExpansionPanels class="faq-panels">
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
      <RowList>
        <RowItem v-for="link in related" :key="link.to" :to="localePath(link.to)">{{
          link.label
        }}</RowItem>
      </RowList>
    </section>

    <!-- Fuentes -->
    <section>
      <h2 class="text-h6 font-weight-bold mb-3">Fuentes</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Leídas el {{ verifiedDisplay }}. Esta página es informativa: la multa y la suspensión las
        resuelve la autoridad que hizo el control.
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

import type { ExchangeRate } from '~/types/api'
import {
  BLOOD_TEST_STEPS,
  BLOOD_TEST_WINDOW_HOURS,
  DRUNK_DRIVING_FAQS,
  DRUNK_DRIVING_FINE_UR,
  DRUNK_DRIVING_RELATED,
  DRUNK_DRIVING_RULES,
  DRUNK_DRIVING_SECOND_REPEAT_MONTHS,
  DRUNK_DRIVING_SOURCES,
  DRUNK_DRIVING_VERIFIED_AT,
  SUSPENSION_BANDS,
  finePesos,
} from '~/utils/drunkDriving'
import { currentIndicatorValue, indicatorFromSlug } from '~/utils/indicators'

const localePath = useLocalePath()
const { getProcessedExchangeData } = useApiService()

const bands = SUSPENSION_BANDS
const rules = DRUNK_DRIVING_RULES
const bloodSteps = BLOOD_TEST_STEPS
const faqs = DRUNK_DRIVING_FAQS
const related = DRUNK_DRIVING_RELATED
const sources = DRUNK_DRIVING_SOURCES
const fineUr = DRUNK_DRIVING_FINE_UR
const secondRepeatMonths = DRUNK_DRIVING_SECOND_REPEAT_MONTHS
const bloodWindowHours = BLOOD_TEST_WINDOW_HOURS

const sourceFor = (index: number) => DRUNK_DRIVING_SOURCES[index] ?? DRUNK_DRIVING_SOURCES[0]!

// La UR del día, de la misma API que /indicadores; sin ella la página muestra sólo las UR.
const { data: urValue } = await useAsyncData('alcohol-volante-ur', async () => {
  const indicator = indicatorFromSlug('unidad-reajustable')
  if (!indicator) return null
  const result = await getProcessedExchangeData('')
  const rows = (result?.exchangeData ?? []) as ExchangeRate[]
  return currentIndicatorValue(rows, indicator)
})

const finePesosDisplay = computed(() => {
  const pesos = finePesos(DRUNK_DRIVING_FINE_UR, urValue.value)
  return pesos === null ? null : pesos.toLocaleString('es-UY', { maximumFractionDigits: 0 })
})

const verifiedDisplay = new Date(DRUNK_DRIVING_VERIFIED_AT).toLocaleDateString('es-UY', {
  timeZone: siteTimeZone(DRUNK_DRIVING_VERIFIED_AT),
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

const canonicalUrl = 'https://cambio-uruguay.com/multa-por-alcohol-al-volante-uruguay'
const title = 'Manejar con alcohol: 15 UR y sin libreta'
const description =
  'Límite 0,0 g/l para todos. Multa de 15 UR y de 6 a 12 meses sin libreta la primera vez, según lo que marque. La libreta no vuelve hasta pagar la multa.'

defineOgImageComponent('Cambio', { title, subtitle: description, tag: 'TRÁNSITO' })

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
            mainEntity: DRUNK_DRIVING_FAQS.map(faq => ({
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
/* Los <p> que siguen a un título no llevan el margen de la UA (DESIGN.md, «The Text Block Owns
   Its Top Margin Rule»). */
.lead,
.section-intro,
.callout-text,
.rule-detail,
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

.rule-card,
.table-card {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}

.rule-source {
  margin-top: 0;
}

.table-note {
  max-width: 72ch;
  margin-top: 1rem;
  line-height: 1.75;
}

.rule-source.source-after {
  margin-top: 0.5rem;
}

.rule-quote {
  margin: 0 0 0.85rem;
  padding-left: 0.9rem;
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  font-style: italic;
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.74);
}

.sources-list {
  margin-top: 0;
  padding-left: 1.15rem;
  line-height: 1.7;
}

.sources-list li {
  margin-top: 0.35rem;
}

.sources-list a,
.rule-source a,
.table-note a {
  color: var(--cu-primary-ink);
}
</style>

<!--
  One stopped project: why it stopped (or that nobody said), what was published about it and whether
  the idea is worth taking up. Data of /api/incubadoras/ideas/<slug>; the rules, in utils/ideaPage.ts.
-->
<template>
  <ContentPage v-if="idea" :page="meta" share>
    <PageSection id="por-que-se-detuvo" :title="stopTitle">
      <KeyNote
        :icon="reading.icon"
        :tone="reading.tone"
        :label="reading.label"
        :title="reading.title"
      >
        <template #block>
          <p v-if="reading.text">{{ reading.text }}</p>
          <IncubatedIdeasQuote v-if="reading.fact" :fact="reading.fact" :researched-at="readOn" />
        </template>
      </KeyNote>
      <h3 class="cu-block-title">Lo que se puede comprobar</h3>
      <IncubatedIdeasSignals :idea="idea" />
    </PageSection>

    <PageSection id="que-era" title="Qué era y cómo nació">
      <p v-if="idea.dossier">{{ idea.dossier.story }}</p>
      <FactsGrid :facts="record" />
      <div class="cu-actions">
        <VBtn
          v-for="link in links"
          :key="link.url"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          color="primary"
          variant="tonal"
          append-icon="mdi-open-in-new"
        >
          {{ link.label }}
        </VBtn>
      </div>
    </PageSection>

    <PageSection
      v-if="idea.dossier?.facts.length"
      id="lo-publicado"
      title="Lo que se publicó sobre el proyecto"
      intro="En orden de fecha. Debajo de cada dato está la frase textual y la página donde la leímos."
    >
      <StepList>
        <StepListItem
          v-for="(fact, index) in idea.dossier.facts"
          :key="`${fact.url}-${index}`"
          :n="index + 1"
          :title="factDate(fact, readOn)"
          title-tag="h3"
        >
          <p class="mb-2">{{ fact.text }}</p>
          <IncubatedIdeasQuote :fact="fact" :researched-at="readOn" />
        </StepListItem>
      </StepList>
    </PageSection>

    <PageSection
      id="retomarla"
      title="¿Conviene retomar la idea hoy?"
      :intro="IDEA_PATH[idea.path].meaning"
    >
      <div class="d-flex align-center ga-3">
        <IncubatedIdeasPathChip :id="idea.path" />
        <IncubatedIdeasScore :score="idea.score" />
      </div>
      <IncubatedIdeasEvaluation :idea="idea" />
      <IncubatedIdeasCopy :idea="idea" />
      <template #note>
        Lo escribió una IA el {{ formatIsoDay(idea.evaluatedAt) }} a partir de la ficha pública. Lo
        difícil de la idea es una lectura nuestra y no el motivo por el que paró el proyecto.
      </template>
    </PageSection>

    <PageSection
      id="corregir"
      title="¿Es tu proyecto y algo está mal?"
      intro="Contanos qué pasó o qué hay que corregir, con un enlace si lo tenés. Si preferís que no aparezca, también."
    >
      <SurfaceCard>
        <FeedbackForm
          embedded
          lock-kind
          initial-kind="suggestion"
          anchor-id="corregir-proyecto"
          :prompt="CORRECTION_PROMPT"
        />
      </SurfaceCard>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { sourceHost } from '~/utils/actualidad'
import { formatIsoDay } from '~/utils/format'
import { IDEA_PATH, IDEA_SOURCE } from '~/utils/ideaEvaluation'
import { factDate, ideaPageMeta, ideaPath, stopReading, type IdeaPage } from '~/utils/ideaPage'

const route = useRoute()
const localePath = useLocalePath()
const rawSlug = String(route.params.slug ?? '')
const slug = rawSlug.toLowerCase()

// One address per project, whatever the capitals of the link.
if (rawSlug !== slug) await navigateTo(localePath(ideaPath(slug)), { redirectCode: 301 })

const CORRECTION_PROMPT = {
  label: '¿Qué hay que corregir?',
  placeholder: 'Ej.: el proyecto sigue activo, o cerró por otro motivo',
}

const { data: idea, error } = await useFetch<IdeaPage>(
  `/api/incubadoras/ideas/${encodeURIComponent(slug)}`,
  { key: `idea-${slug}` }
)
if (!idea.value) {
  const missing = error.value?.statusCode === 404
  throw createError({
    statusCode: missing ? 404 : 503,
    statusMessage: missing ? 'No existe ese proyecto' : 'No pudimos cargar el proyecto',
    fatal: true,
  })
}

const meta = computed(() => ideaPageMeta(idea.value!))
const readOn = computed(() => meta.value.verifiedAt)
const reading = computed(() => stopReading(idea.value!))
const stopTitle = computed(() =>
  reading.value.kind === 'active' ? '¿Se detuvo de verdad?' : 'Por qué se detuvo'
)
const record = computed(() => [
  { label: 'De dónde sale', value: IDEA_SOURCE[idea.value!.source].label },
  ...idea.value!.record,
])
const links = computed(() => {
  const { url, website, accounts, site } = idea.value!
  return [
    { label: 'Ficha oficial', url },
    ...(website && site?.status === 'up' ? [{ label: 'Su sitio', url: website }] : []),
    ...accounts.map(account => ({ label: sourceHost(account), url: account })),
  ]
})
</script>

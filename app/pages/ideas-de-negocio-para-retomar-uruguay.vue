<template>
  <ContentPage :page="INCUBATED_IDEAS_PAGE" share>
    <template #lead>
      Leímos los proyectos que el centro de emprendimientos de la ORT tiene como suspendidos y los
      que renunciaron al apoyo que les había dado ANII. A cada idea le hicimos la misma pregunta:
      <strong>¿podría retomarla hoy una persona, con poca plata y una IA avanzada?</strong>
    </template>
    <template v-if="stats.length" #after><StatRow :stats="stats" /></template>

    <LoadError v-if="!data.ideas.length" class="cu-gap-below" @retry="refresh()" />

    <template v-else>
      <PageSection
        id="para-probar-ahora"
        title="Las de mejor puntaje para probar ahora"
        intro="Se arman con una computadora, no piden permisos y tienen a quién cobrarle. Lo que falta es confirmarlo: la evaluación trae una prueba barata para hacerlo."
        free
      >
        <ul class="ideas-picks cu-list-reset">
          <li v-for="idea in data.picks" :key="idea.key">
            <IncubatedIdeasPick :idea="idea" @open="show(idea)" />
          </li>
        </ul>
      </PageSection>

      <PageSection
        id="todas"
        title="Todas las ideas, según lo que piden"
        intro="Tocá un grupo para ver sólo esas, o filtrá por rubro. La evaluación completa se abre sin salir de la página."
        free
      >
        <IncubatedIdeasDirectory :ideas="data.ideas" @open="show" />
        <template v-if="data.outOfScope" #note>
          Otras {{ data.outOfScope }} se leyeron y no se publican: son de cannabis o de apuestas,
          dos rubros que este sitio no cubre.
        </template>
      </PageSection>
    </template>

    <PageSection
      id="como-se-puntua"
      title="Cómo se puntúa"
      intro="Cinco notas de 0 a 3, donde 3 es siempre lo mejor para quien arranca hoy, y un peso fijo para cada una. El puntaje va de 0 a 100."
    >
      <FactTable
        :headers="RUBRIC_HEADERS"
        :items="IDEA_DIMENSIONS"
        caption="Los criterios y su peso"
      >
        <template #item.weight="{ value }">{{ value }} %</template>
      </FactTable>
      <p>
        Las notas las pone una IA a partir de la ficha pública; la cuenta es siempre la misma. Una
        idea que necesita mucha plata o una habilitación difícil va a «Pide plata o permisos» aunque
        sume bien en lo demás.
      </p>
    </PageSection>

    <PageSection
      id="antes-de-retomar"
      title="Antes de retomar una idea ajena"
      intro="La ley protege lo que otros hicieron con la idea, y no la idea. Igual conviene hacerlo en este orden."
    >
      <StepList :steps="RESUME_STEPS" title-tag="h3" />
    </PageSection>

    <div class="cu-callout pa-4 pa-md-5 cu-gap-below">
      <h2 class="cu-block-title mb-1">¿Ya elegiste una?</h2>
      <p class="mb-3">
        Una incubadora te da mentores y te abre la puerta de los fondos que no se devuelven. Seis
        reciben proyectos hoy, y a varias podés entrar con la idea sola.
      </p>
      <VBtn
        color="primary"
        variant="flat"
        class="cu-cta-btn"
        :to="localePath('/incubadoras-de-empresas-uruguay')"
      >
        Ver las incubadoras y los fondos
      </VBtn>
    </div>

    <IncubatedIdeasDialog v-model:open="dialogOpen" :idea="opened" :loaded="data.picks" />
  </ContentPage>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import { IDEAS_EMPTY, IDEA_DIMENSIONS, type IdeaRow } from '~/utils/ideaEvaluation'
import { INCUBATED_IDEAS_PAGE, RESUME_STEPS } from '~/utils/incubatedIdeas'

const RUBRIC_HEADERS = [
  { key: 'label', title: 'Criterio' },
  { key: 'weight', title: 'Peso', align: 'end' as const },
  { key: 'worst', title: 'Cuándo saca 0', prose: true },
  { key: 'best', title: 'Cuándo saca 3', prose: true },
]

const localePath = useLocalePath()
const { data, refresh } = await useFetch('/api/incubadoras/ideas', { default: () => IDEAS_EMPTY })

const stats = computed(() => {
  const { ideas, counts, checkedAt } = data.value
  if (!ideas.length) return []
  const cie = counts['cie-ort']
  return [
    {
      label: 'Ideas evaluadas',
      value: String(ideas.length),
      note: checkedAt ? `leídas el ${formatIsoDay(checkedAt)}` : undefined,
    },
    {
      label: 'Para probar ahora',
      value: String(ideas.filter(idea => idea.path === 'probar').length),
      note: 'con poca plata y sin permisos',
    },
    ...(cie?.finished
      ? [
          {
            label: 'Suspendidos en el CIE',
            value: String(cie.stopped),
            note: `contra ${cie.finished} que se graduaron`,
          },
        ]
      : []),
  ]
})

const opened = ref<IdeaRow | null>(null)
const dialogOpen = ref(false)
function show(idea: IdeaRow) {
  opened.value = idea
  dialogOpen.value = true
}
</script>

<style scoped>
.ideas-picks {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: var(--cu-space-4);
}
</style>

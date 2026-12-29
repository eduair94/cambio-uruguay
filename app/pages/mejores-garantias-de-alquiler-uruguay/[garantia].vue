<template>
  <ContentPage v-if="page" :page="page.meta">
    <template #after>
      <StatRow :stats="stats" />
    </template>

    <PageSection id="cuanto-cuesta" title="Cuánto cuesta y cuánto sueldo pide" free>
      <RentGuaranteesCost :item="page.guarantee" />
    </PageSection>

    <PageSection id="a-favor-y-en-contra" title="A favor y en contra" free>
      <div class="guarantee-pair">
        <SurfaceCard stretch>
          <h3 class="text-subtitle-1 font-weight-bold mb-2">A favor</h3>
          <BulletList :items="page.copy.pros" />
        </SurfaceCard>
        <SurfaceCard stretch>
          <h3 class="text-subtitle-1 font-weight-bold mb-2">En contra</h3>
          <BulletList :items="page.copy.cons" />
        </SurfaceCard>
      </div>
      <p class="mt-4 mb-0">
        <strong>Para quién:</strong> <span>{{ page.copy.bestFor }}</span>
      </p>
    </PageSection>

    <PageSection id="requisitos" title="Qué te piden">
      <FactTable
        :headers="[
          { key: 'who', title: 'Si sos' },
          { key: 'what', title: 'Te piden', prose: true },
        ]"
        :items="page.copy.requirements"
        caption="Requisitos según tu trabajo"
      />
    </PageSection>

    <PageSection
      id="que-cubre"
      title="Qué le cubre al dueño"
      intro="Sirve para convencerlo. Lo que la garantía pague por vos, después te lo reclama."
    >
      <BulletList :items="page.copy.covers" />
    </PageSection>

    <PageSection id="como-irte" title="Cómo irte sin que te sigan cobrando">
      <StepList :steps="page.copy.leaving" />
    </PageSection>

    <PageSection id="que-dice-la-gente" title="Qué cuenta la gente">
      <StatRow v-if="opinionStats.length" :stats="opinionStats" />
      <p v-if="!page.opinions">
        No encontramos opiniones de inquilinos en Reddit sobre esta garantía.
      </p>
      <BulletList v-if="page.copy.says.length">
        <li v-for="item in page.copy.says" :key="item.thread + item.date">
          <span>{{ item.text }}</span>
          {{ ' ' }}
          <a :href="item.thread" target="_blank" rel="noopener noreferrer nofollow">{{
            monthLabel(item.date)
          }}</a>
        </li>
      </BulletList>
    </PageSection>

    <PageSection id="puntaje" title="De dónde sale el puntaje" free>
      <RentGuaranteesBars :rows="scoreRows" :max="100" />
    </PageSection>

    <PageSection id="otras" title="Otras para comparar" free>
      <RankingTierBoard :items="siblings" aria-label="Otras garantías parecidas" hide-empty />
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { entityIdForSlug, rentGuaranteePagePath } from '~/utils/entityPageSlugs'
import { figure, guaranteePage, percent, pesos } from '~/utils/rentGuaranteeRanking'
import {
  DEFAULT_RENT,
  GUARANTEE_RUBRIC,
  RENT_GUARANTEES,
  incomeNeeded,
  incomeWithoutShare,
  yearlyCost,
} from '~/utils/rentGuarantees'

definePageMeta({
  validate: route =>
    Boolean(entityIdForSlug('garantias-de-alquiler', String(route.params.garantia ?? ''))),
})

const localePath = useLocalePath()
const route = useRoute()
const page = computed(() => guaranteePage(String(route.params.garantia ?? '')))
if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: 'Garantía no encontrada' })
}

const stats = computed(() => {
  const item = page.value?.guarantee
  if (!item) return []
  const cost = yearlyCost(item, DEFAULT_RENT)
  const needed = incomeNeeded(item, DEFAULT_RENT)
  const broker = item.price.basis === 'corredores'
  return [
    {
      label: 'Puntaje',
      value: `${item.score} de 100`,
      note: `Tier ${item.tier}, puesto ${item.rank} de ${RENT_GUARANTEES.length}`,
    },
    {
      label: 'Precio por año',
      value: cost === null ? 'Sin dato' : `${broker ? '≈ ' : ''}${pesos(cost)}`,
      note:
        item.price.upfront ??
        `Para un alquiler de ${pesos(DEFAULT_RENT)}${broker ? ', según corredores' : ''}`,
    },
    {
      label: 'Sueldo que pide',
      value: needed === null ? incomeWithoutShare(item) : pesos(needed),
      note:
        needed === null
          ? 'Preguntalo antes de tramitar'
          : item.income.base === 'nominal'
            ? 'Nominal'
            : 'Líquido',
    },
    {
      label: 'Avisos que la nombran',
      value: percent(item.adShare),
      note: 'De los que dicen qué garantía toman',
    },
  ]
})

/** What people say in figures: Reddit without the owners, and the office's stars in Google. */
const opinionStats = computed(() => {
  if (!page.value) return []
  const { reddit, google } = page.value.guarantee
  const note =
    page.value.opinions === 1
      ? 'Una sola opinión en Reddit'
      : `De ${page.value.opinions} opiniones en Reddit, sin los dueños`
  return [
    ...(page.value.opinions
      ? [
          { label: 'A favor', value: String(reddit.positive), note },
          { label: 'En contra', value: String(reddit.negative), note },
        ]
      : []),
    ...(google
      ? [
          {
            label: 'En Google',
            value: `${figure(google.rating)} de 5`,
            note: `${figure(google.count)} opiniones por todos sus servicios`,
          },
        ]
      : []),
  ]
})

const scoreRows = computed(() =>
  GUARANTEE_RUBRIC.map(row => ({
    label: row.label,
    note: row.what,
    value: page.value?.guarantee.scores[row.id] ?? 0,
    text: String(page.value?.guarantee.scores[row.id] ?? 0),
  }))
)
const siblings = computed(() =>
  (page.value?.siblings ?? []).map(item => ({
    id: item.id,
    name: item.name,
    score: item.score,
    href: localePath(rentGuaranteePagePath(item.id)!),
  }))
)

const monthLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('es-UY', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
</script>

<style scoped>
.guarantee-pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: var(--cu-space-4);
}
</style>

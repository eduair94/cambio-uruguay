<template>
  <CarsFigureBlock
    title="Opiniones de sus dueños"
    icon="mdi-account-star-outline"
    data-testid="car-reviews"
  >
    <template v-if="report" #end>
      <VChip size="small" color="primary" variant="tonal">
        {{ peopleCount }} {{ peopleCount === 1 ? 'persona' : 'personas' }}
      </VChip>
    </template>

    <div
      v-if="score"
      class="car-reviews__score"
      role="img"
      :aria-label="`${carReviewScoreText(score)} de 5`"
      data-testid="car-reviews-score"
    >
      <strong class="car-reviews__figure cu-num">{{ carReviewScoreText(score) }}</strong>
      <StarGlyphs :value="score" size="20" active-color="warning" />
    </div>
    <p v-else class="car-reviews__text" data-testid="car-reviews-none">
      Todavía son pocas las opiniones para ponerle un puntaje.
    </p>

    <template v-if="report">
      <p v-if="score" class="car-reviews__text">
        {{ happyCount }} de {{ peopleCount }} están conformes con el modelo.
      </p>
      <dl v-if="sides.length" class="car-reviews__sides">
        <div v-for="side in sides" :key="side.key" :data-testid="`car-reviews-${side.key}`">
          <dt>{{ side.label }}</dt>
          <dd>
            <VChip
              v-for="row in side.rows"
              :key="row.theme"
              size="small"
              variant="tonal"
              :prepend-icon="side.icon"
            >
              <span>{{ CAR_REVIEW_THEME_LABELS[row.theme] }}</span
              >&nbsp;<b class="cu-num">{{ row.people }}</b>
            </VChip>
          </dd>
        </div>
      </dl>
      <CollapsibleSection v-if="report.threads.length" title="De dónde salen">
        <p v-if="countries" class="car-reviews__text">
          <span>Foros de</span>&nbsp;<span>{{ countries }}</span>
        </p>
        <ul class="car-reviews__threads cu-list-reset">
          <li v-for="thread in report.threads" :key="thread.url">
            <a :href="thread.url" target="_blank" rel="noopener nofollow" class="cu-link">{{
              thread.title
            }}</a>
            <span class="car-reviews__sub notranslate">r/{{ thread.sub }}</span>
          </li>
        </ul>
      </CollapsibleSection>
    </template>

    <div v-if="votable">
      <VBtn
        variant="tonal"
        color="primary"
        prepend-icon="mdi-star-plus-outline"
        data-testid="car-reviews-vote"
        @click="vote"
        >¿Lo tenés? Calificalo</VBtn
      >
      <LazyCarsOwnerReviewDialog v-if="opened" v-model:open="open" :slug="slug" :name="name" />
    </div>

    <p class="car-reviews__note">
      Del modelo en general, de todos los años. Una IA leyó comentarios públicos de Reddit y se
      suman los votos de este sitio. Quien tuvo un problema suele escribir más que quien no.
    </p>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import {
  CAR_REVIEW_THEME_LABELS,
  carReviewCountriesText,
  carReviewHappy,
  carReviewScoreText,
  carReviewsApiPath,
} from '~/utils/carReviews'
import type { PublicCarReviewGrade, PublicCarReviewReport } from '~/utils/carsPublic'

/**
 * Lo que opinan de un modelo quienes lo tienen o lo tuvieron (classes/carreviews): puntaje, qué elogian,
 * qué critican, de qué hilos sale y el botón para calificarlo. El aviso trae sólo el puntaje; el detalle
 * se pide aparte, en el navegador salvo que la página lo quiera en su HTML (`ssr`).
 */
const props = withDefaults(
  defineProps<{
    slug: string
    /** «Peugeot 208». */
    name: string
    /** El puntaje que ya trae el aviso: se pinta sin esperar el detalle. */
    grade?: PublicCarReviewGrade | null
    votable?: boolean
    ssr?: boolean
  }>(),
  { grade: null, votable: true, ssr: false }
)

const open = ref(false)
const opened = ref(false)
async function vote() {
  opened.value = true
  await nextTick()
  open.value = true
}
// Una función: en la ficha, «anterior/siguiente» reusa el componente con otro auto.
const { data } = useLazyFetch<{ report: PublicCarReviewReport | null }>(
  () => carReviewsApiPath(props.slug),
  { server: props.ssr, key: () => `car-reviews-${props.slug}` }
)
const report = computed(() => data.value?.report ?? null)
const score = computed(() => (report.value ?? props.grade)?.score ?? null)
const peopleCount = computed(() => report.value?.people ?? 0)
const happyCount = computed(() => carReviewHappy(report.value?.histogram ?? []))
const countries = computed(() => carReviewCountriesText(report.value?.countries ?? {}))

const TOP_THEMES = 5
const sides = computed(() =>
  [
    { key: 'likes', label: 'Lo que más elogian', icon: 'mdi-thumb-up-outline' },
    { key: 'dislikes', label: 'Lo que más critican', icon: 'mdi-thumb-down-outline' },
  ]
    .map(side => ({
      ...side,
      rows: (report.value?.[side.key as 'likes' | 'dislikes'] ?? []).slice(0, TOP_THEMES),
    }))
    .filter(side => side.rows.length)
)
</script>

<style scoped>
.car-reviews__score {
  display: flex;
  align-items: center;
  gap: 8px;
}
.car-reviews__figure {
  font-size: var(--cu-font-title);
  line-height: 1.2;
}
.car-reviews__text,
.car-reviews__note {
  margin: 0;
}
.car-reviews__sides {
  display: grid;
  gap: 12px;
  margin: 0;
}
.car-reviews__sides dt,
.car-reviews__sub {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
.car-reviews__sides dd {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 6px 0 0;
}
.car-reviews__threads {
  display: grid;
  margin-block-start: 8px;
  gap: 8px;
}
.car-reviews__sub {
  margin-inline-start: 6px;
}
.car-reviews__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-label);
}
</style>

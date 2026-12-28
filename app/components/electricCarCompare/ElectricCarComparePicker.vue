<!--
  What is compared and what matters: the models (two or three), the version of each, and the reader's
  priorities. The answer comes right under them and names what each one wins, never a score: with two
  priorities that pull apart, the honest answer is a tie, and it says so.
-->
<template>
  <div class="ev-picker cu-compare-keys">
    <div>
      <p :id="modelsId" class="ev-picker__question">Elegí dos o tres autos</p>
      <VChipGroup
        :model-value="picks.map(pick => pick.slug)"
        multiple
        column
        class="ev-picker__chips"
        role="group"
        :aria-labelledby="modelsId"
        data-testid="ev-models"
        @update:model-value="setModels"
      >
        <VChip
          v-for="model in EV_MODELS"
          :key="model.slug"
          :value="model.slug"
          role="button"
          :aria-pressed="isPicked(model.slug)"
          :variant="isPicked(model.slug) ? 'flat' : 'tonal'"
          :color="isPicked(model.slug) ? 'primary' : undefined"
          :disabled="isPicked(model.slug) ? picks.length <= 2 : picks.length >= EV_COMPARE_MAX"
          translate="no"
          >{{ model.brand }} {{ model.name }}</VChip
        >
      </VChipGroup>
      <p v-if="picks.length >= EV_COMPARE_MAX" class="ev-picker__hint">Sacá uno para sumar otro.</p>
    </div>

    <ul class="ev-picker__cars cu-list-reset">
      <li v-for="(column, index) in columns" :key="column.model.slug" class="cu-surface ev-car">
        <div class="ev-car__photo">
          <DirectoryCardImage
            :src="column.photo"
            :alt="column.photo ? `${column.model.brand} ${column.model.name}` : ''"
            icon="mdi-car-electric"
            eager
          />
        </div>
        <div class="ev-car__body">
          <h3 class="ev-car__name" translate="no">
            <CarsCompareKeyMark :index="index" :size="14" />{{ column.model.brand }}
            {{ column.model.name }}
          </h3>
          <strong class="ev-car__price">{{ formatCarUsd(column.priceUsd) }}</strong>
          <VBtnToggle
            :model-value="column.version.id"
            mandatory
            color="primary"
            density="compact"
            variant="outlined"
            divided
            class="ev-car__versions"
            role="group"
            :aria-label="`Versión del ${column.model.name}`"
            @update:model-value="version => setVersion(index, String(version))"
          >
            <VBtn
              v-for="version in column.model.versions"
              :key="version.id"
              :value="version.id"
              :aria-pressed="version.id === column.version.id"
              size="small"
              class="text-none"
              translate="no"
              >{{ version.name }}</VBtn
            >
          </VBtnToggle>
        </div>
      </li>
    </ul>

    <div>
      <p :id="prioritiesId" class="ev-picker__question">¿Qué te importa más?</p>
      <VChipGroup
        :model-value="priorities"
        multiple
        column
        mandatory
        class="ev-picker__chips"
        role="group"
        :aria-labelledby="prioritiesId"
        data-testid="ev-priorities"
        @update:model-value="value => emit('update:priorities', value as string[])"
      >
        <VChip
          v-for="priority in EV_PRIORITIES"
          :key="priority.id"
          :value="priority.id"
          role="button"
          :aria-pressed="priorities.includes(priority.id)"
          :variant="priorities.includes(priority.id) ? 'flat' : 'tonal'"
          :color="priorities.includes(priority.id) ? 'primary' : undefined"
          >{{ priority.label }}</VChip
        >
      </VChipGroup>
    </div>

    <KeyNote
      icon="mdi-car-search-outline"
      label="Para lo que elegiste"
      aria-live="polite"
      data-testid="ev-answer"
    >
      <template #block>
        <p v-if="!answer.winners.length" class="mb-0">
          En eso están iguales. Marcá otra cosa que te importe.
        </p>
        <template v-else>
          <p v-if="answer.tie === 'split'" class="mb-0">
            Depende de cuál de tus prioridades pese más: ninguno gana en todas.
          </p>
          <p v-else-if="answer.tie === 'same'" class="mb-0">
            Hay empate: ganan en lo mismo. Marcá otra cosa que te importe para separarlos.
          </p>
          <ul class="ev-picker__winners cu-list-reset">
            <li v-for="winner in answer.winners" :key="winner.index">
              <CarsCompareKeyMark :index="winner.index" :size="14" />
              <span>
                <strong translate="no">{{ columns[winner.index]?.name }}</strong>
                gana en:
                <b v-for="win in winner.wins" :key="win" class="ev-picker__item">{{ win }}</b>
              </span>
            </li>
          </ul>
          <p v-if="answer.even.length" class="ev-picker__hint">
            No los separa:
            <b v-for="item in answer.even" :key="item" class="ev-picker__item">{{ item }}</b>
          </p>
        </template>
      </template>
    </KeyNote>
  </div>
</template>

<script setup lang="ts">
import { formatCarUsd } from '~/utils/cars'
import {
  EV_COMPARE_MAX,
  EV_MODELS,
  EV_PRIORITIES,
  evAnswer,
  evModel,
  type EvColumn,
  type EvPick,
} from '~/utils/electricCarCompare'

const props = defineProps<{ columns: EvColumn[]; priorities: string[] }>()
const emit = defineEmits<{
  'update:picks': [picks: EvPick[]]
  'update:priorities': [ids: string[]]
}>()

const modelsId = useId()
const prioritiesId = useId()

const picks = computed<EvPick[]>(() =>
  props.columns.map(({ model, version }) => ({ slug: model.slug, version: version.id }))
)
const isPicked = (slug: string) => picks.value.some(pick => pick.slug === slug)
const answer = computed(() => evAnswer(props.columns, props.priorities))

/** The ones that stay keep their place and their version; a new one goes last. */
function setModels(value: unknown) {
  const slugs = value as string[]
  const kept = picks.value.filter(pick => slugs.includes(pick.slug))
  const added = slugs
    .filter(slug => !isPicked(slug))
    .map(slug => ({ slug, version: evModel(slug)!.defaultVersion }))
  const next = [...kept, ...added].slice(0, EV_COMPARE_MAX)
  if (next.length > 1) emit('update:picks', next)
}
function setVersion(index: number, version: string) {
  emit(
    'update:picks',
    picks.value.map((pick, position) => (position === index ? { ...pick, version } : pick))
  )
}
</script>

<style scoped>
.ev-picker {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-5);
}
.ev-picker__question {
  margin: 0 0 var(--cu-space-2);
  font-weight: 700;
}
/* The group brings its own 8px above and below: the grid owns the space between blocks. */
.ev-picker__chips {
  margin-block: calc(-1 * var(--cu-space-1));
  padding-block: 0;
}
.ev-picker__hint {
  margin: var(--cu-space-2) 0 0;
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-list);
}
.ev-picker__cars {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
/* On a phone the photo goes beside the text: three stacked photos took two screens. */
.ev-car {
  display: grid;
  grid-template-columns: 108px minmax(0, 1fr);
  overflow: hidden;
}
.ev-car__photo {
  position: relative;
  min-height: 100%;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.ev-car__photo :deep(img) {
  position: absolute;
  inset: 0;
}
.ev-car__body {
  display: flex;
  flex-direction: column;
  gap: var(--cu-space-1);
  align-items: flex-start;
  min-width: 0;
  padding: var(--cu-space-3);
}
.ev-car__name {
  display: flex;
  gap: var(--cu-space-2);
  align-items: center;
  margin: 0;
  font-size: var(--cu-font-body);
  line-height: 1.3;
}
.ev-car__price {
  font-size: var(--cu-font-title);
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
}
.ev-car__versions {
  max-width: 100%;
  margin-top: var(--cu-space-1);
}
/* Three versions in one row beside the photo of a 360px phone. */
.ev-car__versions :deep(.v-btn) {
  min-width: 0;
  padding-inline: var(--cu-space-2);
}
.ev-picker__winners {
  display: grid;
  gap: var(--cu-space-2);
  margin-top: var(--cu-space-2);
}
.ev-picker__item:not(:last-child)::after {
  content: ', ';
}
.ev-picker__winners > li {
  display: flex;
  gap: var(--cu-space-2);
  align-items: baseline;
}
@media (min-width: 600px) {
  .ev-picker__cars {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
    gap: var(--cu-space-4);
  }
  .ev-car {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr;
  }
  .ev-car__photo {
    aspect-ratio: 4 / 3;
    min-height: 0;
  }
}
</style>

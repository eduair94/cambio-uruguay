<!--
  One survey question (utils/surveyAnswers.ts), drawn the same way on every survey page: the rental
  survey (/opinion-alquileres) and the detailed review (/opinion-detallada). A fieldset whose legend
  is the question, and the Vuetify control its kind calls for: radios (or a drop-down for a long list
  that only locates the answer), checkboxes (with a cap), a numbered scale with its two ends named,
  or a text box with a counter. Whatever goes in the default
  slot is drawn under the control (an extra field that belongs to the same question).
-->
<template>
  <fieldset class="survey-question">
    <legend class="survey-question__legend">
      {{ question.title }}
      <span v-if="question.hint" class="survey-question__hint">{{ question.hint }}</span>
    </legend>

    <VSelect
      v-if="question.kind === 'single' && question.display === 'select'"
      :model-value="modelValue ?? null"
      :items="question.options"
      item-title="label"
      item-value="value"
      :label="question.label"
      density="default"
      clearable
      hide-details
      @update:model-value="value => update(value ?? undefined)"
    />

    <VRadioGroup
      v-else-if="question.kind === 'single'"
      :model-value="modelValue"
      :name="question.id"
      :aria-label="question.title"
      color="primary"
      hide-details
      @update:model-value="update"
    >
      <VRadio
        v-for="option in question.options"
        :key="option.value"
        :value="option.value"
        :label="option.label"
      />
    </VRadioGroup>

    <div v-else-if="question.kind === 'multi'" class="survey-question__options">
      <VCheckbox
        v-for="option in question.options"
        :key="option.value"
        :model-value="picked"
        :value="option.value"
        :label="option.label"
        :disabled="atMax && !picked.includes(option.value)"
        density="compact"
        multiple
        color="primary"
        hide-details
        @update:model-value="update"
      />
    </div>

    <div v-else-if="question.kind === 'scale'" class="survey-question__scale">
      <VRadioGroup
        :model-value="modelValue"
        :name="question.id"
        :aria-label="question.title"
        color="primary"
        inline
        hide-details
        @update:model-value="update"
      >
        <VRadio
          v-for="value in scaleValues"
          :key="value"
          :value="value"
          :label="String(value)"
          :aria-label="scaleEndName(value)"
        />
      </VRadioGroup>
      <!-- Hidden from screen readers: the end radios say it in their own names. -->
      <div class="survey-question__scale-ends" aria-hidden="true">
        <span>{{ question.minLabel }}</span
        ><span>{{ question.maxLabel }}</span>
      </div>
    </div>

    <VTextField
      v-else-if="question.singleLine"
      :model-value="typeof modelValue === 'string' ? modelValue : ''"
      density="default"
      :label="question.label"
      :maxlength="question.maxLength"
      :inputmode="question.inputMode"
      hide-details="auto"
      @update:model-value="update"
    />

    <VTextarea
      v-else
      :model-value="typeof modelValue === 'string' ? modelValue : ''"
      density="default"
      :label="question.label"
      :counter="question.maxLength"
      :maxlength="question.maxLength"
      rows="3"
      auto-grow
      hide-details="auto"
      @update:model-value="update"
    />

    <slot />
  </fieldset>
</template>

<script setup lang="ts">
import type { SurveyAnswer, SurveyQuestion } from '~/utils/surveyAnswers'

const props = defineProps<{
  question: SurveyQuestion
  modelValue?: SurveyAnswer
}>()
const emit = defineEmits<{ 'update:modelValue': [value: SurveyAnswer | undefined] }>()

const update = (value: unknown) => emit('update:modelValue', value as SurveyAnswer | undefined)

const picked = computed<string[]>(() =>
  Array.isArray(props.modelValue) ? (props.modelValue as string[]) : []
)
const atMax = computed(
  () =>
    props.question.kind === 'multi' &&
    !!props.question.max &&
    picked.value.length >= props.question.max
)
/** "1, Muy difícil" / "5, Muy fácil": the ends carry their meaning; the middle stays a number. */
const scaleEndName = (value: number): string | undefined => {
  const question = props.question
  if (question.kind !== 'scale') return undefined
  if (value === question.min) return `${value}, ${question.minLabel}`
  if (value === question.max) return `${value}, ${question.maxLabel}`
  return undefined
}
const scaleValues = computed(() =>
  props.question.kind === 'scale'
    ? Array.from(
        { length: props.question.max - props.question.min + 1 },
        (_, index) => (props.question as { min: number }).min + index
      )
    : []
)
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  .survey-question,
  .survey-question :is(p, legend) {
    margin: 0;
  }
}
.survey-question {
  min-width: 0;
  padding: 0;
  border: 0;
}
.survey-question__legend {
  /* A legend ignores its fieldset's gap: its distance to the options is its own margin. */
  margin-bottom: 8px !important;
  padding: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}
.survey-question__hint {
  display: block;
  margin-top: 4px;
  font-size: 0.875rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.survey-question__options {
  display: grid;
  gap: 4px;
}
/* The two named ends sit under the first and the last number, not at the edges of the card. */
.survey-question__scale {
  width: fit-content;
  max-width: 100%;
}
/* Each number belongs to the circle before it: close to its own, away from the next one. */
.survey-question__scale :deep(.v-selection-control-group) {
  column-gap: 8px;
}
.survey-question__scale :deep(.v-label) {
  margin-inline-start: -4px;
}
.survey-question__scale-ends {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>

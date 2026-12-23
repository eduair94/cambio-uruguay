<!-- «Tu plan»: four questions and the steps in order. It opens with a plan already made. -->
<template>
  <div class="job-plan">
    <SurfaceCard>
      <div class="job-plan__questions">
        <fieldset v-for="question in questions" :key="question.id" class="job-plan__question">
          <legend>{{ question.title }}</legend>
          <VChipGroup v-model="answers[question.id]" mandatory column selected-class="text-primary">
            <VChip v-for="option in question.options" :key="option.id" :value="option.id" filter>
              {{ option.label }}
            </VChip>
          </VChipGroup>
        </fieldset>
        <fieldset class="job-plan__question job-plan__question--wide">
          <legend>Marcá lo que te toque, si algo te toca</legend>
          <VChipGroup v-model="answers.facts" multiple column selected-class="text-primary">
            <VChip v-for="fact in PLAN_FACTS" :key="fact.id" :value="fact.id" filter>
              {{ fact.label }}
            </VChip>
          </VChipGroup>
        </fieldset>
      </div>
    </SurfaceCard>

    <div class="job-plan__groups" aria-live="polite">
      <section v-for="group in plan" :key="group.id" :aria-labelledby="`plan-${group.id}`">
        <h3 :id="`plan-${group.id}`" class="cu-block-title job-plan__moment">{{ group.title }}</h3>
        <StepList>
          <StepListItem
            v-for="(step, index) in group.steps"
            :key="step.id"
            :n="index + 1"
            :title="step.title"
            title-tag="h4"
          >
            {{ step.text }}
            <NuxtLink :to="step.to.startsWith('#') ? step.to : localePath(step.to)">{{
              step.action
            }}</NuxtLink
            >.
          </StepListItem>
        </StepList>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  DEFAULT_ANSWERS,
  PLAN_AGES,
  PLAN_FACTS,
  PLAN_WHEN,
  PLAN_ZONES,
  buildPlan,
  type PlanAnswers,
} from '~/utils/jobPlan'

const localePath = useLocalePath()
const answers = reactive<PlanAnswers>({ ...DEFAULT_ANSWERS, facts: [] })
const plan = computed(() => buildPlan(answers))

const questions = [
  { id: 'when', title: '¿Para cuándo necesitás la plata?', options: PLAN_WHEN },
  { id: 'zone', title: '¿Dónde vivís?', options: PLAN_ZONES },
  { id: 'age', title: '¿Qué edad tenés?', options: PLAN_AGES },
] as const
</script>

<style scoped>
.job-plan {
  display: grid;
  gap: var(--cu-space-5);
}
.job-plan__questions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: var(--cu-space-4);
}
.job-plan__question {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.job-plan__question--wide {
  grid-column: 1 / -1;
}
.job-plan__question legend {
  padding: 0;
  font-weight: 600;
}
.job-plan__groups {
  display: grid;
  gap: var(--cu-space-5);
}
.job-plan__moment {
  margin-bottom: var(--cu-space-3);
}
</style>

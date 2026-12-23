<!-- The five answers of an evaluation and its notes: the same in the popup and in the project's page. -->
<template>
  <div class="idea-evaluation">
    <section v-for="block in blocks" :key="block.title">
      <h3 class="idea-evaluation__title">
        <VIcon :icon="block.icon" size="20" color="primary" aria-hidden="true" />
        {{ block.title }}
      </h3>
      <p>{{ block.text }}</p>
    </section>
    <section>
      <h3 class="idea-evaluation__title">
        <VIcon icon="mdi-tune-variant" size="20" color="primary" aria-hidden="true" />
        Las notas
      </h3>
      <IncubatedIdeasNotes :scores="idea.scores" />
    </section>
  </div>
</template>

<script setup lang="ts">
import type { IdeaDetail } from '~/utils/ideaEvaluation'

const props = defineProps<{ idea: IdeaDetail }>()

const blocks = computed(() => [
  { title: 'Quién lo pagaría', icon: 'mdi-account-cash-outline', text: props.idea.payer },
  { title: 'Qué cambió', icon: 'mdi-robot-outline', text: props.idea.whyNow },
  { title: 'La primera versión', icon: 'mdi-hammer-wrench', text: props.idea.firstVersion },
  {
    title: 'Lo que la IA no resuelve',
    icon: 'mdi-alert-circle-outline',
    text: props.idea.hardPart,
  },
  {
    title: 'La prueba, antes de construir',
    icon: 'mdi-flask-outline',
    text: props.idea.cheapTest,
  },
])
</script>

<style scoped>
.idea-evaluation {
  display: grid;
  gap: var(--cu-space-5);
  max-width: var(--cu-measure);
}
.idea-evaluation p {
  margin: 0;
  line-height: 1.55;
}
.idea-evaluation__title {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
  margin: 0 0 var(--cu-space-1);
  font-size: var(--cu-font-body);
  font-weight: 700;
}
</style>

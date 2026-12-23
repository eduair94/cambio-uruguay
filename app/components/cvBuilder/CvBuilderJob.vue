<!-- One experience: what it was and, as chips, the tasks people usually forget to write down. -->
<template>
  <SurfaceCard padding="compact">
    <div class="cv-job__top">
      <h4 class="cv-job__title">{{ kind.label }}</h4>
      <RemoveBtn :label="`Sacar ${job.title || kind.label}`" @click="emit('remove')" />
    </div>
    <div class="cv-job__fields">
      <VTextField v-model="job.title" label="Qué hacías" variant="outlined" hide-details />
      <VTextField
        v-model="job.place"
        label="Dónde"
        placeholder="Almacén El Sol, Unión"
        variant="outlined"
        persistent-placeholder
        hide-details
      />
      <VTextField
        v-model="job.when"
        label="Desde y hasta"
        placeholder="marzo 2024 a hoy"
        variant="outlined"
        persistent-placeholder
        hide-details
      />
    </div>
    <p class="cv-job__hint">Tocá sólo lo que hiciste de verdad:</p>
    <div class="cv-job__chips">
      <VChip
        v-for="task in kind.tasks"
        :key="task"
        :variant="hasTask(job, task) ? 'flat' : 'tonal'"
        :color="hasTask(job, task) ? 'primary' : undefined"
        :prepend-icon="hasTask(job, task) ? 'mdi-check' : 'mdi-plus'"
        :aria-pressed="hasTask(job, task)"
        @click="job.tasks = toggleTask(job, task)"
      >
        {{ task }}
      </VChip>
    </div>
    <VTextarea
      v-model="job.tasks"
      label="Tareas, una por renglón"
      variant="outlined"
      rows="3"
      auto-grow
      hide-details
    />
  </SurfaceCard>
</template>

<script setup lang="ts">
import { EXPERIENCE_KINDS, hasTask, toggleTask, type CvJob } from '~/utils/cvBuilder'

const job = defineModel<CvJob>({ required: true })
const emit = defineEmits<{ remove: [] }>()
const kind = computed(
  () => EXPERIENCE_KINDS.find(item => item.id === job.value.kind) ?? EXPERIENCE_KINDS[0]!
)
</script>

<style scoped>
.cv-job__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.cv-job__title {
  margin: 0;
  font-size: var(--cu-font-body);
  font-weight: 700;
}
.cv-job__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: var(--cu-space-3);
}
.cv-job__hint {
  margin: var(--cu-space-4) 0 var(--cu-space-2);
}
.cv-job__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2);
  margin-bottom: var(--cu-space-4);
}
/* A task is a sentence: on a phone it takes two lines instead of leaving the screen. */
.cv-job__chips .v-chip {
  height: auto;
  min-height: 32px;
  padding-block: 6px;
  white-space: normal;
}
</style>

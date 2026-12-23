<!-- A message to send as it is: to someone the reader knows, a neighbour or an employer. -->
<template>
  <SurfaceCard data-clarity-mask="true">
    <div class="job-message">
      <VChipGroup v-model="kind" mandatory column selected-class="text-primary">
        <VChip v-for="item in MESSAGE_KINDS" :key="item.id" :value="item.id" filter>
          {{ item.label }}
        </VChip>
      </VChipGroup>
      <div class="job-message__fields">
        <VTextField
          v-model="fields.job"
          label="De qué"
          placeholder="limpieza, caja, depósito"
          v-bind="field"
        />
        <VTextField
          v-model="fields.place"
          label="Barrio o ciudad"
          placeholder="La Teja"
          v-bind="field"
        />
        <VTextField
          v-model="fields.hours"
          label="Cuándo podés"
          placeholder="todos los días, de mañana"
          v-bind="field"
        />
      </div>
      <blockquote class="job-message__text">{{ text }}</blockquote>
      <div class="cu-actions">
        <SendMessage
          :text="text"
          :actions="JOB_MESSAGE_ACTIONS"
          trigger-label="Mandarlo"
          trigger-variant="flat"
          dialog-title="Mandar el mensaje"
          size="default"
        />
      </div>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import {
  JOB_MESSAGE_ACTIONS,
  MESSAGE_KINDS,
  jobMessage,
  type MessageKind,
} from '~/utils/jobSearchPage'

const field = {
  variant: 'outlined',
  density: 'comfortable',
  hideDetails: true,
  persistentPlaceholder: true,
} as const

const kind = ref<MessageKind>('conocidos')
const fields = reactive({ job: '', place: '', hours: '' })
const text = computed(() => jobMessage(kind.value, fields))
</script>

<style scoped>
.job-message {
  display: grid;
  gap: var(--cu-space-4);
}
.job-message__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: var(--cu-space-3);
}
.job-message__text {
  margin: 0;
  max-width: var(--cu-measure, 70ch);
  line-height: 1.6;
  overflow-wrap: anywhere;
}
</style>

<!-- An open call in the list: what it is, when it closes and what it asks, to decide whether to open it. -->
<template>
  <SurfaceCard stretch padding="compact">
    <div class="call-card__top">
      <VChip
        size="small"
        variant="tonal"
        :color="soon ? 'warning' : 'primary'"
        prepend-icon="mdi-calendar-clock"
      >
        {{ upcoming ? `Abre el ${opens}` : closingText(call.closesOn, today) }}
      </VChip>
      <span v-if="call.positions" class="call-card__meta">
        {{ call.positions }} {{ call.positions === 1 ? 'puesto' : 'puestos' }}
      </span>
    </div>
    <h3 class="call-card__title">{{ call.title }}</h3>
    <p class="call-card__meta">
      {{ call.employer
      }}<template v-if="call.departments.length"
        >&nbsp;· {{ call.departments.join(', ') }}</template
      >
    </p>
    <p v-if="call.summary" class="call-card__summary">{{ call.summary }}</p>
    <ul class="call-card__asks cu-list-reset">
      <li v-for="item in asks" :key="item.text">
        <VIcon :icon="item.icon" size="18" aria-hidden="true" />
        <span>{{ item.text }}</span>
      </li>
    </ul>
    <template #footer>
      <VBtn
        variant="tonal"
        color="primary"
        block
        :aria-label="`Ver qué pide: ${call.title}`"
        @click="emit('open')"
      >
        Ver qué pide y cómo anotarse
      </VBtn>
    </template>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import {
  ageText,
  closingText,
  daysBetween,
  payText,
  studiesText,
  type CallRow,
} from '~/utils/publicCalls'

const props = defineProps<{ call: CallRow; today: string }>()
const emit = defineEmits<{ open: [] }>()

const upcoming = computed(() => props.call.opensOn > props.today)
const opens = computed(() => formatIsoDay(props.call.opensOn).replace(/ de \d{4}$/, ''))
const soon = computed(() => !upcoming.value && daysBetween(props.today, props.call.closesOn) <= 3)

const asks = computed(() => {
  const { call } = props
  const age = ageText(call)
  return [
    { icon: 'mdi-school-outline', text: studiesText(call) },
    call.experience === true && { icon: 'mdi-briefcase-outline', text: 'Pide experiencia' },
    call.licence && { icon: 'mdi-card-account-details-outline', text: 'Pide libreta de conducir' },
    call.student && { icon: 'mdi-book-open-variant', text: 'Para quien está estudiando' },
    age && { icon: 'mdi-account-outline', text: age },
    call.draw && { icon: 'mdi-dice-multiple-outline', text: 'Hay sorteo' },
    call.pay && { icon: 'mdi-cash', text: payText(call.pay) },
  ].filter(item => typeof item === 'object')
})
</script>

<style scoped>
.call-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--cu-space-2);
}
.call-card__title {
  margin-block: var(--cu-space-3) 0;
  font-size: var(--cu-font-body);
  font-weight: 700;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.call-card__meta {
  margin-block: var(--cu-space-1) 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
.call-card__summary {
  margin-block: var(--cu-space-2) 0;
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.call-card__asks {
  display: grid;
  gap: var(--cu-space-1);
  margin-block: var(--cu-space-3);
  font-size: var(--cu-font-list);
}
.call-card__asks li {
  display: flex;
  align-items: flex-start;
  gap: var(--cu-space-2);
}
</style>

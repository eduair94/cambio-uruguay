<!-- «¿Es confiable?»: mark what happened with an offer and read what it means. Nothing is stored. -->
<template>
  <div class="offer-check">
    <SurfaceCard>
      <ul class="offer-check__signs cu-list-reset">
        <li v-for="sign in OFFER_SIGNS" :key="sign.id">
          <VCheckbox
            v-model="marked"
            :value="sign.id"
            :label="sign.label"
            color="primary"
            density="comfortable"
            hide-details
          />
          <p v-if="marked.includes(sign.id)" class="offer-check__why">{{ sign.why }}</p>
        </li>
      </ul>
    </SurfaceCard>
    <div aria-live="polite">
      <KeyNote
        v-if="touched"
        :icon="ICONS[verdict.tone]"
        :title="verdict.title"
        :tone="verdict.tone"
      >
        {{ verdict.text }}
      </KeyNote>
    </div>
  </div>
</template>

<script setup lang="ts">
import { OFFER_SIGNS, offerVerdict } from '~/utils/jobSearchPage'

const ICONS = {
  success: 'mdi-check-circle-outline',
  warning: 'mdi-help-circle-outline',
  error: 'mdi-alert-octagon-outline',
} as const

const marked = ref<string[]>([])
const touched = ref(false)
watch(marked, () => (touched.value = true))
const verdict = computed(() => offerVerdict(marked.value))
</script>

<style scoped>
.offer-check {
  display: grid;
  gap: var(--cu-space-4);
}
.offer-check__signs {
  display: grid;
  gap: var(--cu-space-1);
}
.offer-check__why {
  margin: 0 0 var(--cu-space-2) 40px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
</style>

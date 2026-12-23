<!-- First cell of a table of Antel plans: the name, linked to its page in the store, and what it
     brings besides gigabytes. -->
<template>
  <span class="plan-name">
    <a :href="plan.url" target="_blank" rel="noopener noreferrer" class="cu-link">{{
      plan.name
    }}</a>
    <span v-if="detail" class="text-caption text-medium-emphasis">{{ detail }}</span>
  </span>
</template>

<script setup lang="ts">
const props = defineProps<{
  plan: { name: string; url: string; extras?: string; alsoOpen?: boolean }
}>()

const detail = computed(() =>
  [props.plan.extras, props.plan.alsoOpen && 'con o sin límite'].filter(Boolean).join(' · ')
)
</script>

<style scoped>
.plan-name {
  display: grid;
  justify-items: start;
}
</style>

<!--
  A filtered list of the job pages: quick chips, filters, how many are left, the cards and «Ver más».
  /llamados-publicos-uruguay and /donde-dejar-el-curriculum-uruguay bring their filters and their card.
-->
<template>
  <div>
    <div v-if="$slots.quick" class="job-list__quick"><slot name="quick" /></div>
    <div class="job-list__filters"><slot name="filters" /></div>

    <p :id="RESULTS_ID" class="job-list__count" aria-live="polite">
      <strong>{{ items.length }}</strong> {{ items.length === 1 ? one : many }}
    </p>

    <template v-if="items.length">
      <ul class="job-list__grid cu-list-reset">
        <li v-for="item in items.slice(0, shown)" :key="item.id">
          <slot name="item" :item="item" />
        </li>
      </ul>
      <div v-if="items.length > shown" class="cu-actions justify-center mt-6">
        <VBtn color="primary" variant="tonal" @click="shown += PAGE_SIZE">
          Ver más ({{ items.length - shown }})
        </VBtn>
      </div>
    </template>
    <EmptyResults v-else :title="emptyTitle" clearable @clear="emit('clear')">
      <slot name="empty" />
    </EmptyResults>
  </div>
</template>

<script setup lang="ts" generic="Item extends { id: string }">
const PAGE_SIZE = 12
const RESULTS_ID = 'resultados'

const props = defineProps<{
  items: readonly Item[]
  /** Changes with every filter: the list goes back to its first page. */
  searchKey: string
  /** «llamado abierto» / «llamados abiertos». */
  one: string
  many: string
  emptyTitle: string
}>()
const emit = defineEmits<{ clear: [] }>()

const shown = ref(PAGE_SIZE)
watch(
  () => props.searchKey,
  () => (shown.value = PAGE_SIZE)
)
useScrollToResults(() => props.searchKey, RESULTS_ID)
</script>

<style scoped>
.job-list__quick {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2);
  margin-bottom: var(--cu-space-4);
}
.job-list__filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  align-items: start;
  gap: var(--cu-space-3);
}
.job-list__count {
  margin: var(--cu-space-4) 0 var(--cu-space-3);
  scroll-margin-top: var(--cu-anchor-offset);
}
.job-list__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: var(--cu-space-4);
}
</style>

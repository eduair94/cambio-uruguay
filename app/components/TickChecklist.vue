<!--
  A list to take along: one panel per moment, ticked with a thumb and kept in this browser. «Copiar
  lo que falta» is the same list as a message, for whoever goes with you.

    <TickChecklist
      :groups="RENTAL_CHECKLIST"
      :storage-key="RENTAL_CHECKLIST_STORAGE"
      open="visita"
      copy-heading="Me falta revisar antes de firmar el alquiler:"
      :path="RENTAL_CONTRACT_PATH"
    />

  When the page shows a part of the list (new or used), `all` is the whole one: what the reader ticked
  in the other part stays stored.
-->
<template>
  <div class="tick-list">
    <div class="tick-list__bar">
      <div class="tick-list__progress">
        <VProgressLinear
          :model-value="total ? (done / total) * 100 : 0"
          color="primary"
          height="8"
          rounded
          aria-hidden="true"
        />
        <p aria-live="polite">{{ progress }}</p>
      </div>
      <VBtn
        color="primary"
        variant="tonal"
        :prepend-icon="copied ? 'mdi-check' : 'mdi-content-copy'"
        :disabled="!pendingText"
        @click="copy"
      >
        {{ copied ? 'Copiada' : 'Copiar lo que falta' }}
      </VBtn>
    </div>

    <VExpansionPanels v-model="opened" multiple>
      <VExpansionPanel v-for="group in rows" :key="group.id" :value="group.id" eager>
        <VExpansionPanelTitle>
          <VIcon :icon="group.icon" size="20" aria-hidden="true" />
          <span class="tick-list__name">{{ group.title }}</span>
          <span class="tick-list__count">{{ group.done }} de {{ group.items.length }}</span>
        </VExpansionPanelTitle>
        <VExpansionPanelText>
          <ul class="tick-list__items cu-list-reset">
            <li v-for="item in group.items" :key="item.id">
              <!-- Vuetify emits on mount: toggle only when the value differs from what is saved. -->
              <VCheckbox
                :model-value="isChecked(item.id)"
                :disabled="!list.ready.value"
                color="primary"
                hide-details
                @update:model-value="
                  value => Boolean(value) !== isChecked(item.id) && list.toggle(item.id)
                "
              >
                <template #label>
                  <span class="tick-list__label">
                    <strong>{{ item.title }}</strong>
                    <span class="tick-list__text">{{ item.text }}</span>
                  </span>
                </template>
              </VCheckbox>
              <!-- Outside the label: inside it, a tap on the link would also tick the box. -->
              <p v-if="item.link" class="tick-list__link">
                <NuxtLink v-if="item.link.to.startsWith('/')" :to="localePath(item.link.to)">{{
                  item.link.label
                }}</NuxtLink>
                <a v-else :href="item.link.to" target="_blank" rel="noopener">{{
                  item.link.label
                }}</a>
              </p>
            </li>
          </ul>
        </VExpansionPanelText>
      </VExpansionPanel>
    </VExpansionPanels>

    <!-- Under the list: above it, the first tick would push down what the reader is ticking. -->
    <div v-if="done">
      <VBtn variant="text" class="cu-btn-flush" @click="clearShown">Desmarcar todo</VBtn>
    </div>
    <p v-if="list.storageFailed.value" class="text-body-2 text-medium-emphasis">
      Este navegador no deja guardar datos (¿modo privado?): las marcas se pierden al cerrar.
    </p>
  </div>
</template>

<script setup lang="ts">
import {
  checklistIds,
  pendingChecklistText,
  sanitizeChecklist,
  type ChecklistGroup,
} from '~/utils/checklist'

const props = defineProps<{
  /** What is on screen. */
  groups: readonly ChecklistGroup[]
  /** Every item that may be stored, when `groups` is a part of them. */
  all?: readonly ChecklistGroup[]
  storageKey: string
  /** The group that starts open: the rest opens with a tap. */
  open: string
  /** First line of the message «Copiar lo que falta» copies, and the page it links to. */
  copyHeading: string
  path: string
}>()

const localePath = useLocalePath()
const list = useStoredChecklist(props.storageKey, raw =>
  sanitizeChecklist(props.all ?? props.groups, raw)
)
const opened = ref<string[]>([props.open])
const copied = ref(false)

const isChecked = (id: string) => list.checked.value.includes(id)
const rows = computed(() =>
  props.groups.map(group => ({
    ...group,
    done: group.items.filter(item => isChecked(item.id)).length,
  }))
)
const total = computed(() => checklistIds(props.groups).length)
const done = computed(() => rows.value.reduce((sum, group) => sum + group.done, 0))
const progress = computed(() =>
  done.value ? `${done.value} de ${total.value} revisadas` : `${total.value} cosas para revisar`
)
const pendingText = computed(() =>
  pendingChecklistText(props.groups, list.checked.value, {
    heading: props.copyHeading,
    path: props.path,
  })
)
watch(pendingText, () => (copied.value = false))

/** Only what is on screen: the other part of the list keeps its ticks. */
const clearShown = () => list.clear(checklistIds(props.groups))

async function copy() {
  try {
    await navigator.clipboard.writeText(pendingText.value)
    copied.value = true
  } catch {
    // Without clipboard permission the list stays on screen, ready to select.
  }
}
</script>

<style scoped>
.tick-list {
  display: grid;
  gap: var(--cu-space-4);
}
.tick-list__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--cu-space-3) var(--cu-space-4);
}
.tick-list__progress {
  flex: 1 1 220px;
  display: grid;
  gap: var(--cu-space-2);
}
.tick-list__progress p {
  margin: 0;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.tick-list__name {
  flex: 1 1 auto;
  min-width: 0;
}
.tick-list__count {
  flex: 0 0 auto;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-variant-numeric: tabular-nums;
  font-weight: 400;
}
/* Two distances: 4px inside an item, 16px between items. The panel title sets its own gap (12px). */
.tick-list__items {
  display: grid;
  gap: var(--cu-space-4) var(--cu-space-5);
}
/* Two per row on a desktop: with one, half of the screen was empty. */
@media (min-width: 960px) {
  .tick-list__items {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
/* Vuetify draws the 24px box inside a 40px touch circle. The 8px around it go outside the column,
   so the box is under the icon of the panel, its text under the title, and both on the first line. */
.tick-list__items li {
  margin-inline-start: calc(-1 * var(--cu-space-2));
}
.tick-list__items :deep(.v-selection-control) {
  align-items: flex-start;
  min-height: 0;
}
/* One line of text tall (1.5rem), so the box stays on the first line with larger text too. */
.tick-list__items :deep(.v-selection-control__wrapper) {
  margin-block: calc((1.5rem - 40px) / 2);
}
.tick-list__label {
  display: block;
  line-height: 1.5;
}
.tick-list__text {
  display: block;
  margin-top: var(--cu-space-1);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
/* Under the text of its item: past the 40px touch circle. */
.tick-list__link {
  margin: var(--cu-space-1) 0 0;
  padding-inline-start: 40px;
}
</style>

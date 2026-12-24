<!--
  The list to take to the visit: five moments, one panel each, ticked with a thumb and kept in this
  browser. «Copiar lo que falta» is the same list as a message, for whoever signs with you.
-->
<template>
  <div class="rent-check">
    <div class="rent-check__bar">
      <div class="rent-check__progress">
        <VProgressLinear
          :model-value="(done / RENTAL_CHECKLIST_TOTAL) * 100"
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

    <VExpansionPanels v-model="open" multiple>
      <VExpansionPanel v-for="group in groups" :key="group.id" :value="group.id" eager>
        <VExpansionPanelTitle>
          <VIcon :icon="group.icon" size="20" class="mr-3" aria-hidden="true" />
          <span class="rent-check__name">{{ group.title }}</span>
          <span class="rent-check__count">{{ group.done }} de {{ group.items.length }}</span>
        </VExpansionPanelTitle>
        <VExpansionPanelText>
          <ul class="rent-check__items cu-list-reset">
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
                  <span class="rent-check__label">
                    <strong>{{ item.title }}</strong>
                    <span class="rent-check__text">{{ item.text }}</span>
                  </span>
                </template>
              </VCheckbox>
            </li>
          </ul>
        </VExpansionPanelText>
      </VExpansionPanel>
    </VExpansionPanels>

    <!-- Under the list: above it, the first tick would push down what the reader is ticking. -->
    <div v-if="done">
      <VBtn variant="text" @click="list.clear()">Desmarcar todo</VBtn>
    </div>
    <p v-if="list.storageFailed.value" class="text-body-2 text-medium-emphasis">
      Este navegador no deja guardar datos (¿modo privado?): las marcas se pierden al cerrar.
    </p>
  </div>
</template>

<script setup lang="ts">
import {
  RENTAL_CHECKLIST,
  RENTAL_CHECKLIST_STORAGE,
  RENTAL_CHECKLIST_TOTAL,
  pendingChecklistText,
  sanitizeRentalChecklist,
} from '~/utils/rentalContract'

const list = useStoredChecklist(RENTAL_CHECKLIST_STORAGE, sanitizeRentalChecklist)
/** The visit is what the reader has in front: the rest opens with a tap. */
const open = ref<string[]>(['visita'])
const copied = ref(false)

const isChecked = (id: string) => list.checked.value.includes(id)
const groups = computed(() =>
  RENTAL_CHECKLIST.map(group => ({
    ...group,
    done: group.items.filter(item => isChecked(item.id)).length,
  }))
)
const done = computed(() => list.checked.value.length)
const progress = computed(() =>
  done.value
    ? `${done.value} de ${RENTAL_CHECKLIST_TOTAL} revisadas`
    : `${RENTAL_CHECKLIST_TOTAL} cosas para revisar`
)
const pendingText = computed(() => pendingChecklistText(list.checked.value))
watch(pendingText, () => (copied.value = false))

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
.rent-check {
  display: grid;
  gap: var(--cu-space-4);
}
.rent-check__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--cu-space-2) var(--cu-space-4);
}
.rent-check__progress {
  flex: 1 1 220px;
  display: grid;
  gap: var(--cu-space-2);
}
.rent-check__progress p {
  margin: 0;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.rent-check__name {
  flex: 1 1 auto;
  min-width: 0;
}
.rent-check__count {
  flex: 0 0 auto;
  margin-inline: var(--cu-space-2);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-variant-numeric: tabular-nums;
  font-weight: 400;
}
.rent-check__items {
  display: grid;
  gap: var(--cu-space-3);
}
/* The box sits beside the first line, not in the middle of a three-line item. */
.rent-check__items :deep(.v-selection-control) {
  align-items: flex-start;
}
.rent-check__label {
  display: block;
  padding-block: 8px;
  line-height: 1.5;
}
.rent-check__text {
  display: block;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>

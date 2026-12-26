<!--
  Los requisitos de una entidad: los primeros a la vista y el resto a un toque. «+3 más» era un texto
  suelto, así que la lista entera no se podía leer en ningún lado y la gente lo tocaba igual
  (grabación del 25/12/2026).
-->
<template>
  <div class="lender-reqs">
    <ul :id="listId" class="lender-reqs__list cu-list-reset">
      <li v-for="req in open ? requirements : requirements.slice(0, visible)" :key="req">
        {{ req }}
      </li>
    </ul>
    <VBtn
      v-if="hidden > 0"
      variant="text"
      color="link"
      size="small"
      class="lender-reqs__toggle"
      :append-icon="open ? 'mdi-chevron-up' : 'mdi-chevron-down'"
      :aria-expanded="open"
      :aria-controls="listId"
      @click="open = !open"
    >
      <template v-if="open">Ver menos requisitos</template>
      <template v-else-if="hidden === 1">Ver un requisito más</template>
      <template v-else>Ver {{ hidden }} requisitos más</template>
    </VBtn>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ requirements: string[]; visible: number }>()

const listId = useId()
const open = ref(false)
const hidden = computed(() => props.requirements.length - props.visible)
</script>

<style scoped>
.lender-reqs__list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.lender-reqs__list li {
  padding: 1px 6px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.05);
  color: rgba(var(--v-theme-on-surface), 0.78);
  font-size: var(--cu-font-meta);
  line-height: 1.4;
}
/* La caja de un desplegable (DESIGN.md, Buttons → Box): a lo ancho, siempre a la vista y con la
   flecha al final, así tocarla no le cambia ni el lugar ni el ancho. Sin la prop
   `block`, que pone `display: flex` y deja la flecha pegada al texto. */
.lender-reqs > .lender-reqs__toggle {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  justify-content: stretch;
  width: 100%;
  height: auto;
  min-height: 44px;
  margin-top: 8px;
  border: 1px solid var(--cu-panel-stroke);
  background: var(--cu-panel-fill);
}
.lender-reqs__toggle :deep(.v-btn__content) {
  justify-content: start;
  text-align: start;
  white-space: normal;
}
</style>

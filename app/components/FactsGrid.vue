<!--
  La grilla de datos «rótulo / valor» en dos columnas con un solo borde (The Quick View: «the facts
  grid is the only box»). La usan la vista rápida de los directorios (directory/QuickView.vue) y el
  popup de WhatsApp de las mesas de contactos (LeadWhatsappDialog.vue).

  Uso: <FactsGrid :facts="[{ label: 'Año', value: '2019' }]" />
  Con un número impar de datos el último ocupa el renglón entero.
  `#action="{ fact }"`: un control chico en el borde superior derecho de esa celda (cambiar la unidad).
-->
<template>
  <dl v-if="facts.length" class="facts-grid">
    <div v-for="fact in facts" :key="fact.label" class="facts-grid__fact">
      <dt>{{ fact.label }}</dt>
      <dd>
        {{ fact.value }}
        <span v-if="$slots.action" class="facts-grid__action">
          <slot name="action" :fact="fact" />
        </span>
      </dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
defineProps<{ facts: ReadonlyArray<{ label: string; value: string }> }>()
</script>

<style scoped>
/* In the reset layer, so a caller's mb-3 wins. */
@layer vuetify-overrides.cu-reset {
  .facts-grid {
    margin: 0;
  }
}
.facts-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  overflow: hidden;
}
.facts-grid__fact {
  position: relative;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  min-width: 0;
}
.facts-grid__fact:nth-child(odd) {
  border-right: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.facts-grid__fact:nth-last-child(1),
.facts-grid__fact:nth-last-child(2):nth-child(odd) {
  border-bottom: 0;
}
/* Con un número impar de datos el último ocupa el renglón entero: sin celda vacía al lado. */
.facts-grid__fact:last-child:nth-child(odd) {
  grid-column: 1 / -1;
  border-right: 0;
}
/* 24 px de alto desde los 2 px: termina donde empieza el renglón del valor. */
.facts-grid__action {
  position: absolute;
  top: 2px;
  right: 4px;
}
.facts-grid__fact dt {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.facts-grid__fact dd {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
</style>

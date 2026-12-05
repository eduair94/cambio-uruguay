<!-- «Guardados (n)» en el encabezado de un catálogo: abre la lista de lo guardado desde la vista
     rápida (docs/app/MODO_REPASO.md). Sin guardados no se muestra. -->
<template>
  <VBtn
    v-if="count"
    variant="outlined"
    size="small"
    prepend-icon="mdi-heart-outline"
    data-testid="saved-open"
    >{{ t('saved', { n: count }) }}</VBtn
  >
</template>

<script setup lang="ts">
defineProps<{ count: number }>()
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: { saved: 'Guardados ({n})' },
    en: { saved: 'Saved ({n})' },
    pt: { saved: 'Salvos ({n})' },
  },
})
</script>

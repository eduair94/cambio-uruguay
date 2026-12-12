<!--
  El aviso, en la página de UNA casa, de que su pizarra no se mueve hace días.

  `StaleRateChip` marca la fila donde se compara; esto es la otra mitad: quien entra a la página de
  la casa (desde Google, desde el mapa) ve sus precios sin ninguna otra casa al lado y no tiene cómo
  notar que el mercado se movió y ella no. Mismo texto que el tooltip del chip —dice lo único que
  medimos, hace cuánto no cambia, y pide confirmar—, nunca "precio incorrecto": una casa chica puede
  tener de verdad el mismo precio. La propia web de la casa publica esos números (Baluma y Obelisco,
  120+ días quietas el 11/12/2026), así que el aviso no culpa a la lectura.
-->
<template>
  <VAlert
    v-if="entry"
    type="warning"
    variant="tonal"
    density="compact"
    icon="mdi-snowflake"
    data-testid="stale-rate-notice"
  >
    {{ text }}
  </VAlert>
</template>

<script setup lang="ts">
import type { FrozenEntry } from '~/server/api/frozen-quotes.get'

const props = defineProps<{ entry: FrozenEntry | null }>()
const { t } = useI18n()

const text = computed(() =>
  props.entry
    ? t(props.entry.capped ? 'staleRate.tooltipAtLeast' : 'staleRate.tooltip', {
        days: props.entry.days,
      })
    : ''
)
</script>

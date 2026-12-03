<!--
  A framed list of rows (`RowItem`): links to other pages, or records that fit in one line.

  It replaces the stacked buttons of different widths that closed ~70 guides: each row is the whole
  width and 48px tall. On a wide column the rows sit side by side and the last line is always full.
  `stack` keeps one per line at any width, for rows that carry their own controls.

    <RowList>
      <RowItem :to="localePath('/indicadores')">Valor de la BPC y la UI</RowItem>
    </RowList>
-->
<template>
  <VCard tag="ul" variant="outlined" class="cu-rows" :class="{ 'cu-rows--stack': stack }">
    <slot />
  </VCard>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ stack?: boolean }>(), { stack: false })
</script>

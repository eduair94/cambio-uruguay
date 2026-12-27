<!--
  A bulleted list of text: reasons, conditions, what to look at. DESIGN.md, «Bulleted lists».

    <BulletList :items="['Cédula vigente', 'Un [recibo](/recibo-de-sueldo-uruguay) reciente']" />
    <BulletList class="mb-4">
      <li v-for="reason in reasons" :key="reason">{{ reason }}</li>
    </BulletList>

  It sits on VSheet, like RowList. Vuetify's own VList is a menu: it puts a tab stop and arrow-key
  handling on every list, and five boxes around each line, which text that nobody clicks must not have.
  Steps in order are a StepList; links in a row, a RowList; a layout of cards, `.cu-list-reset`.
-->
<template>
  <VSheet tag="ul" color="transparent" class="cu-bullets">
    <slot>
      <li v-for="(item, index) in items" :key="index"><RichText :text="item" /></li>
    </slot>
  </VSheet>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    /** The lines as data, with **bold** and [links](/path). Without it, the slot carries the <li>. */
    items?: readonly string[]
  }>(),
  { items: () => [] }
)
</script>

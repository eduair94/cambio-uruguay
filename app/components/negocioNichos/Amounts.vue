<!-- Una cuenta: qué, y cuánto al lado, también en el teléfono. El renglón `total` va en negrita. -->
<template>
  <VTable class="amounts">
    <caption class="d-sr-only">
      {{
        caption
      }}
    </caption>
    <tbody>
      <tr v-for="row in rows" :key="row.what">
        <th scope="row" :class="{ 'font-weight-bold': row.total }">{{ row.what }}</th>
        <td class="cu-num text-no-wrap" :class="{ 'font-weight-bold': row.total }">
          {{ row.amount }}
        </td>
      </tr>
    </tbody>
  </VTable>
</template>

<script setup lang="ts">
defineProps<{ rows: readonly { what: string; amount: string; total?: true }[]; caption: string }>()
</script>

<style scoped>
.amounts :deep(th) {
  font-weight: 400;
  white-space: normal;
}
</style>

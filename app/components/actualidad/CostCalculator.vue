<!--
  «¿Cuánto más vas a pagar?»: the reader marks what they have, or types what they pay today, and reads
  the difference per month and per year. The prices come with the article; nothing is sent anywhere.
-->
<template>
  <SurfaceCard class="cost-calculator">
    <div class="cost-calculator__rows">
      <template v-for="row in rows" :key="row.id">
        <DecimalField
          v-if="'pct' in row"
          v-model="choice[row.id]"
          thousands
          :label="`${row.label} (pesos por mes)`"
          :hint="`Sube ${percent(row.pct)} %`"
          persistent-hint
          prefix="$"
          variant="outlined"
          density="comfortable"
        />
        <VCheckbox
          v-else
          :model-value="!!choice[row.id]"
          color="primary"
          density="comfortable"
          hide-details
          @update:model-value="choice[row.id] = $event ? 1 : 0"
        >
          <template #label>
            <span>
              {{ row.label }}:
              <span class="cu-num">{{ pesos(row.before) }} → {{ pesos(row.after) }}</span>
            </span>
          </template>
        </VCheckbox>
      </template>
    </div>
    <div class="cost-calculator__result" aria-live="polite">
      <StatTile label="Más por mes" :value="signed(change.month)" />
      <StatTile label="Más por año" :value="signed(change.year)" note="doce meses iguales" />
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { costChange, type CostChoice } from '~/utils/actualidad'
import type { CostRow } from '~/utils/contentBlocks'
import { formatNumber } from '~/utils/format'

const props = defineProps<{ rows: readonly CostRow[] }>()

// It opens with an example worked out, not with two zeros: the first price marked, or the sample bill.
const choice = reactive<Record<string, number | null>>(
  Object.fromEntries(
    props.rows.map((row, index) => [row.id, 'pct' in row ? row.example : index === 0 ? 1 : 0])
  )
)
const change = computed(() => costChange(props.rows, choice as CostChoice))

// As many decimals as the article gave: 5,04 % is not «5,0 %».
const percent = (value: number) => value.toLocaleString('es-UY', { maximumFractionDigits: 2 })
const pesos = (value: number) => `$ ${formatNumber(value, 0)}`
const signed = (value: number) => (value < 0 ? `− ${pesos(-value)}` : pesos(value))
</script>

<style scoped>
.cost-calculator__rows {
  display: grid;
  /* An amount of a few digits does not need the width of the page. */
  grid-template-columns: minmax(0, 28rem);
  /* A checkbox label of two lines (phone) is taller than its row and the floating label of the field
     sits on the border: less than this and they touch. */
  gap: var(--cu-space-4);
}
.cost-calculator__result {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-4) var(--cu-space-6);
  margin-top: var(--cu-space-4);
  padding-top: var(--cu-space-4);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>

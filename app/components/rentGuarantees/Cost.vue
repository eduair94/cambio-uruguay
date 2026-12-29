<!-- What one guarantee costs and asks for the reader's rent. The ranking does it for the thirteen. -->
<template>
  <SurfaceCard>
    <DecimalField
      v-model="rent"
      thousands
      label="Alquiler por mes"
      placeholder="25.000"
      prefix="$"
      variant="outlined"
      density="comfortable"
      hide-details
      class="guarantee-cost__field"
    />
    <dl class="guarantee-cost__grid">
      <div>
        <dt>Pagás por año</dt>
        <dd v-if="cost !== null">
          <span v-if="item.price.basis !== 'oficial'" aria-hidden="true">≈&nbsp;</span
          >{{ pesos(cost) }}
        </dd>
        <dd v-else>No lo publica</dd>
      </div>
      <div v-if="cost !== null">
        <dt>Repartido en 12 meses</dt>
        <dd>{{ pesos(cost / 12) }}</dd>
      </div>
      <div>
        <dt>Sueldo que pide</dt>
        <dd v-if="needed !== null">
          {{ pesos(needed) }}
          <span class="guarantee-cost__unit">{{
            item.income.base === 'nominal' ? 'nominal' : 'líquido'
          }}</span>
        </dd>
        <dd v-else>{{ incomeWithoutShare(item) }}</dd>
      </div>
    </dl>
    <BulletList :items="[item.price.note, item.income.note, `${item.payment.note}.`]" />
  </SurfaceCard>
</template>

<script setup lang="ts">
import { pesos } from '~/utils/rentGuaranteeRanking'
import {
  DEFAULT_RENT,
  incomeNeeded,
  incomeWithoutShare,
  yearlyCost,
  type RentGuarantee,
} from '~/utils/rentGuarantees'

const props = defineProps<{ item: RentGuarantee }>()

const rent = ref<number | null>(DEFAULT_RENT)
const activeRent = computed(() => (rent.value && rent.value > 0 ? rent.value : DEFAULT_RENT))
const cost = computed(() => yearlyCost(props.item, activeRent.value))
const needed = computed(() => incomeNeeded(props.item, activeRent.value))
</script>

<style scoped>
.guarantee-cost__field {
  max-width: 320px;
}
.guarantee-cost__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: var(--cu-space-4);
  margin: var(--cu-space-5) 0;
}
.guarantee-cost__grid dt {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
.guarantee-cost__grid dd {
  margin: 0;
  font-size: var(--cu-font-stat);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
}
.guarantee-cost__unit {
  font-size: var(--cu-font-meta);
  font-weight: 400;
}
</style>

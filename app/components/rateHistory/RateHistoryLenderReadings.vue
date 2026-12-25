<!-- Every different figure of each lender, with the days it was read and the page that says it. -->
<template>
  <VExpansionPanels multiple>
    <VExpansionPanel v-for="lender in lenders" :key="lender.id" eager>
      <VExpansionPanelTitle>
        <span class="lender">
          <span class="notranslate font-weight-medium">{{ lender.name }}</span>
          <span class="cu-ink-soft">
            {{ rateRange(lender.steps.at(-1)!.teaPct, lender.steps.at(-1)!.teaMaxPct) }}
          </span>
        </span>
      </VExpansionPanelTitle>
      <VExpansionPanelText>
        <FactTable :headers="HEADERS" :items="lender.steps.toReversed()">
          <template #item.teaPct="{ item }">
            <strong>{{ rateRange(item.teaPct, item.teaMaxPct) }}</strong>
          </template>
          <template #item.date="{ value }">{{ formatIsoDay(value, locale) }}</template>
          <template #item.until="{ value }">{{ formatIsoDay(value, locale) }}</template>
          <template #item.source="{ value }">
            <a :href="value" target="_blank" rel="noopener noreferrer" class="cu-link">
              {{ value.startsWith(ARCHIVE) ? 'Copia guardada' : 'Página de la entidad' }}
            </a>
          </template>
        </FactTable>
      </VExpansionPanelText>
    </VExpansionPanel>
  </VExpansionPanels>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import { rateRange } from '~/utils/loans'
import { ARCHIVE, type LenderHistory } from '~/utils/rateHistory'

defineProps<{ lenders: LenderHistory[] }>()
const { locale } = useI18n()

const HEADERS = [
  { key: 'teaPct', title: 'Tasa anual' },
  { key: 'date', title: 'Primera fecha' },
  { key: 'until', title: 'Última fecha' },
  { key: 'source', title: 'Dónde' },
]
</script>

<style scoped>
.lender {
  display: flex;
  flex-wrap: wrap;
  gap: 2px var(--cu-space-4);
}
</style>

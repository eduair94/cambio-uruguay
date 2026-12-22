<template>
  <DollarMomentumSkeleton>
    <template v-if="!pending" #default>
      <div class="d-flex align-center ga-4 flex-wrap">
        <div class="text-start">
          <div class="text-caption text-grey">
            {{ $t('dolarHoy.buy') }} / {{ $t('dolarHoy.sell') }}
          </div>
          <div ref="rateEl" class="dm-rate text-h6 font-weight-bold">
            {{ buy ? formatUYU(buy) : '-' }} / {{ sell ? formatUYU(sell) : '-' }}
          </div>
        </div>

        <VChip
          v-if="momentum.latest !== null"
          :color="chip.color"
          variant="tonal"
          size="small"
          :prepend-icon="chip.icon"
        >
          {{ chip.label }}
        </VChip>

        <div class="spark-wrap flex-grow-1">
          <Sparkline
            v-if="momentum.sparkline.length > 1"
            :values="momentum.sparkline"
            :up="momentum.direction !== 'down'"
          />
          <span v-else class="text-caption text-grey">{{ $t('dolarHoy.noTrend') }}</span>
        </div>
      </div>
    </template>
  </DollarMomentumSkeleton>
</template>

<script setup lang="ts">
import { formatUYU } from '~/utils/format'
import { momentumChip } from '~/utils/rateStats'

// The card shell (the Hoy row with its link) and the loading bars live in DollarMomentumSkeleton,
// which the home also renders as the <ClientOnly> fallback: while the trend is pending this
// component renders exactly that, and once loaded it fills the same shell with its row.
const { t, locale } = useI18n()
const { momentum, pending } = useDollarTrend()
const { bestBuy, bestSell } = useExchangeRates()

const buy = computed(() => bestBuy('USD'))
const sell = computed(() => bestSell('USD'))

// The rate lands like the board of an exchange house (utils/pizarraRoll.ts): once, when the
// figures replace the skeleton bars. The element exists only after the trend loads, so the ref
// itself is the signal; the server never sets template refs, so this never runs there.
const rateEl = ref<HTMLElement | null>(null)
let rolled = false
watch(
  rateEl,
  el => {
    if (!el || rolled) return
    rolled = true
    requestAnimationFrame(() => rollPizarra(el))
  },
  { flush: 'post' }
)

const chip = computed(() => momentumChip(momentum.value, t, locale.value))
</script>

<style scoped>
/* The loaded row is this component's slot content, so it carries this scope: the shell and the
   skeleton styles are in DollarMomentumSkeleton.vue. */
.spark-wrap {
  min-width: 120px;
  max-width: 240px;
}

/* The Number Breathes Rule: tabular figures, which is also what lets each rolling column of
   the board sit exactly over the digit it becomes. */
.dm-rate {
  font-variant-numeric: tabular-nums;
}
</style>

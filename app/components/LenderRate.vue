<script setup lang="ts">
// A lender's yearly rate with everything the reader has to know before comparing it: what the lender's own
// page leaves unsaid or contradicts, where it was read and when. Without `rate` the figure is this
// catalogue's reference and nobody confirmed it.
import { formatIsoDay } from '~/utils/format'
import { isStaleRate, rateLabel, type RatedLender } from '~/utils/loans'

const props = defineProps<{ lender: Pick<RatedLender, 'teaPct' | 'teaMaxPct' | 'rate'> }>()

const { locale } = useI18n()
const rate = computed(() => props.lender.rate)
const readOn = computed(() => rate.value && formatIsoDay(rate.value.scrapedAt, locale.value))
const stale = computed(() => !!rate.value && isStaleRate(rate.value, Date.now()))
</script>

<template>
  <div class="lender-rate">
    <strong class="lender-rate__figure">{{ rateLabel(lender) }}</strong>
    <template v-if="rate">
      <span v-if="rate.plusVat">más IVA</span>
      <span v-else-if="rate.plusVat === null">El sitio no aclara si incluye el IVA.</span>
      <span v-if="rate.teaMaxPct">Cambia según el monto, el plazo y la forma de cobro.</span>
      <span v-if="!rate.isTea">El sitio no aclara si es la tasa efectiva anual (TEA).</span>
      <span v-if="rate.conflict">
        En otra página del mismo sitio figura otra tasa:
        <a :href="rate.conflict.url" target="_blank" rel="noopener noreferrer" class="cu-link">
          {{ rate.conflict.pct.toLocaleString('es-UY') }}&nbsp;%
        </a>
      </span>
      <span v-if="stale">Puede haber cambiado: no pudimos volver a leerla.</span>
      <a :href="rate.sourceUrl" target="_blank" rel="noopener noreferrer" class="cu-link">
        Leída el <b>{{ readOn }}</b>
      </a>
    </template>
    <span v-else-if="lender.teaPct != null"
      >Sin confirmar: no la encontramos escrita en su sitio.</span
    >
    <span v-else>No encontramos una tasa publicada en su sitio.</span>
  </div>
</template>

<style scoped>
.lender-rate {
  display: grid;
  font-size: var(--cu-font-meta);
  gap: 2px;
  justify-items: start;
  max-width: 34ch;
}
.lender-rate__figure {
  font-size: var(--cu-font-list);
  white-space: nowrap;
}
</style>

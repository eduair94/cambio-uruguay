<!-- «Posiblemente alquilado»: lo que informaron otras personas. Nada si nadie informó. -->
<template>
  <div v-if="summary && summary.count > 0" class="availability-notice">
    <VIcon icon="mdi-information-outline" size="18" aria-hidden="true" />
    <p>
      <strong>{{ t('possible') }}</strong>
      <span>{{ t('users', { n: number(summary.count) }, summary.count) }}</span>
      <small v-if="lastReport">{{ t('lastReport', { date: lastReport }) }}</small>
    </p>
  </div>
</template>

<script setup lang="ts">
import { rentalDate } from '~/utils/rentalPresentation'
import type { RentalAvailabilitySummary } from '~/utils/rentalAvailability'
import { rentalAvailabilityMessages } from '~/utils/rentalAvailabilityMessages'

const props = defineProps<{
  summary?: RentalAvailabilitySummary
  /** Sin la fecha del último reporte. */
  undated?: boolean
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalAvailabilityMessages })
const number = (value: number) => new Intl.NumberFormat(locale.value).format(value)
const lastReport = computed(() =>
  props.undated ? null : rentalDate(props.summary?.lastReportedAt, locale.value)
)
</script>

<style scoped>
.availability-notice {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}
.availability-notice > .v-icon {
  margin-top: 3px;
}
.availability-notice p {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.45;
}
.availability-notice strong,
.availability-notice span,
.availability-notice small {
  display: block;
}
.availability-notice small {
  font-size: 0.75rem;
  margin-top: 2px;
}
</style>

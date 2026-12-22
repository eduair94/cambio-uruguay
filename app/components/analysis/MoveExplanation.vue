<template>
  <div class="move-explanation">
    <template v-if="drivers.length">
      <p class="text-caption text-medium-emphasis mb-1">
        {{ t('porQueDolar.timelineAttribution') }}
      </p>
      <div class="d-flex flex-wrap ga-2 mb-3">
        <VChip
          v-for="a in drivers"
          :key="a.key"
          size="x-small"
          variant="tonal"
          :color="a.dayMovePct >= 0 ? 'success' : 'error'"
        >
          {{ chipLabel(a) }}
        </VChip>
      </div>
    </template>

    <p v-if="move.narrative" class="text-body-2 mb-2">{{ move.narrative }}</p>

    <div v-if="move.headlines.length" class="headline-list">
      <a
        v-for="(headline, i) in move.headlines"
        :key="i"
        :href="safeHref(headline.link)"
        target="_blank"
        rel="noopener noreferrer"
        class="headline-link d-block text-body-2"
      >
        {{ headline.title }}
        <span class="text-caption text-medium-emphasis">— {{ headline.source }}</span>
      </a>
    </div>
    <p v-else-if="!move.narrative" class="text-caption text-medium-emphasis font-italic mb-0">
      {{ t('porQueDolar.timelineNoNews') }}
    </p>
  </div>
</template>

<script setup lang="ts">
// Lo que se sabe de un día de salto del dólar: qué otros precios se movieron ese día (calculado de
// las series de `/api/drivers`), la explicación archivada por `currency-explain` y los titulares
// de ese día. Lo comparten la línea de tiempo de /por-que-sube-el-dolar y el detalle del punto
// elegido en el gráfico de /historico, para que el mismo día se cuente igual en las dos páginas.
import { attributeMove, type DriverDayMove } from '~/utils/attribution'
import { dateLocale } from '~/utils/format'
import { safeHref } from '~/utils/safeHref'

const props = defineProps<{
  move: {
    date: string
    headlines: { title: string; source: string; link: string }[]
    narrative: string | null
  }
  driverSeries: { key: string; points: { date: string; value: number }[] }[]
  driverLabels: Record<string, string>
}>()

const { t, locale } = useI18n()

const drivers = computed(() => attributeMove(props.move.date, props.driverSeries).slice(0, 3))

const pct1 = (value: number) =>
  value.toLocaleString(dateLocale(locale.value), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

const chipLabel = (a: DriverDayMove) => {
  const label = props.driverLabels[a.key] ?? a.key
  return `${label} ${a.dayMovePct >= 0 ? '+' : ''}${pct1(a.dayMovePct)}\u00A0%`
}
</script>

<style scoped>
.headline-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.headline-link {
  color: var(--cu-primary-ink);
  text-decoration: none;
}

.headline-link:hover,
.headline-link:focus-visible {
  text-decoration: var(--cu-link-hover, underline);
}
</style>

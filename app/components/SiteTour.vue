<template>
  <VBtn
    variant="tonal"
    color="primary"
    size="small"
    rounded="pill"
    class="tour-trigger text-none"
    prepend-icon="mdi-gesture-tap"
    data-testid="tour-start"
    @click="start('button')"
  >
    {{ t('tour.start') }}
  </VBtn>
</template>

<script setup lang="ts">
// A walk through the converter, one control at a time (2026-11-29). The old tour spent one step on
// the converter and the rest on the site (a promo strip, the theme toggle); Clarity showed readers
// stuck on the converter itself: retyping and pressing "find" after every change, tapping facts
// that are not links. So every step now points at a control of the converter, in the order a
// person fills it, and the ranking's frozen-price badge gets its own explanation.
//
// The visitor starts this tour explicitly. Loading the page, deciding about
// cookies, scrolling or waiting must never open it or download driver.js.
const { t } = useI18n()
const track = useTrack()

/** An engraving from the home's own set above a step's text (DESIGN.md, Engravings). */
const art = (name: string) =>
  `<img src="/img/grabados/${name}.webp" alt="" class="cu-tour__art" loading="lazy" decoding="async">`

async function start(trigger: 'button') {
  if (!import.meta.client) return

  const [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css')])

  const step = (key: string, element?: string, engraving?: string) => ({
    ...(element ? { element } : {}),
    popover: {
      title: t(`tour.${key}.title`),
      description: (engraving ? art(engraving) : '') + t(`tour.${key}.desc`),
    },
  })

  const candidate = [
    step('welcome', undefined, 'paso-monedas'),
    step('amount', '[data-tour="amount"]', 'paso-monto'),
    step('currencies', '[data-tour="currencies"]'),
    step('house', '[data-tour="house"]', 'paso-casa'),
    step('result', '.converter-col--result'),
    step('filters', '[data-tour="filters"]'),
    step('ranking', '[data-tour="ranking"]', 'paso-pizarra'),
    step('frozen', '[data-tour="frozen"]'),
    step('done'),
  ]
  // Drop steps whose target isn't on screen (the frozen filter only shows when a board is frozen).
  const steps = candidate.filter(s => !s.element || document.querySelector(s.element))

  const d = driver({
    showProgress: true,
    allowClose: true,
    overlayOpacity: 0.6,
    stagePadding: 6,
    stageRadius: 12,
    popoverClass: 'cu-tour',
    nextBtnText: t('tour.next'),
    prevBtnText: t('tour.prev'),
    doneBtnText: t('tour.done_btn'),
    progressText: '{{current}}/{{total}}',
    steps,
    // Fires on both finishing the last step and closing early; pair with
    // tour_start in GA4 to read the completion rate.
    onDestroyed: () => track('tour_end', { tour_trigger: trigger }),
  })

  d.drive()
  track('tour_start', { tour_trigger: trigger, steps: steps.length })
}

defineExpose({ start })
</script>

<style scoped>
.tour-trigger {
  font-weight: 600;
  letter-spacing: 0;
}
</style>

<!-- driver.js popover theming, shared with the discounts tour (assets/css/cu-tour.css). -->
<style src="../assets/css/cu-tour.css"></style>

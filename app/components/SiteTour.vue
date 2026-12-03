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
    step('result', '[data-tour="result"]'),
    step('ranking', '[data-tour="ranking"]', 'paso-pizarra'),
    step('frozen', '[data-tour="frozen"]'),
    step('filters', '[data-tour="filters"]'),
    step('house', '[data-tour="filters"]', 'paso-casa'),
    step('done'),
  ]
  // Each step on the first matching element that is on screen: the ranking of the other operation
  // is in the page, hidden, and a board badge may be in it. A step with none is dropped (a frozen
  // badge only shows when a board has not moved).
  const shown = (selector: string) =>
    [...document.querySelectorAll<HTMLElement>(selector)].find(el => el.getClientRects().length)
  const steps = candidate.flatMap(s => {
    if (!s.element) return [s]
    const element = shown(s.element)
    return element ? [{ ...s, element }] : []
  })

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

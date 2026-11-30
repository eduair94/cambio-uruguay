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

<!-- driver.js popover theming (popover is appended to <body>, outside the Vuetify
     theme container, so key on the <html data-theme> the theme composable sets). -->
<style>
.driver-popover.cu-tour {
  border-radius: 12px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35);
}
.driver-popover.cu-tour {
  max-width: 340px;
}
/* The step's engraving: navy ink on the light popover, inverted to a soft light on the dark one. */
.driver-popover.cu-tour .cu-tour__art {
  display: block;
  width: auto;
  max-width: 160px;
  height: 88px;
  object-fit: contain;
  margin: 0 auto 12px;
  opacity: 0.85;
}
html[data-theme='dark'] .driver-popover.cu-tour .cu-tour__art {
  filter: brightness(0) invert(1);
  opacity: 0.55;
}
.driver-popover.cu-tour .driver-popover-description {
  line-height: 1.5;
}
.driver-popover.cu-tour .driver-popover-title {
  font-size: 1.05rem;
  font-weight: 700;
}
.driver-popover.cu-tour .driver-popover-next-btn,
.driver-popover.cu-tour .driver-popover-done-btn {
  background: rgb(var(--v-theme-primary, 25 118 210));
  color: #fff;
  text-shadow: none;
  border: none;
  border-radius: 8px;
}
html[data-theme='dark'] .driver-popover.cu-tour {
  background: #1a2233;
  color: #e7ecf5;
}
html[data-theme='dark'] .driver-popover.cu-tour {
  max-width: 340px;
}
/* The step's engraving: navy ink on the light popover, inverted to a soft light on the dark one. */
.driver-popover.cu-tour .cu-tour__art {
  display: block;
  width: auto;
  max-width: 160px;
  height: 88px;
  object-fit: contain;
  margin: 0 auto 12px;
  opacity: 0.85;
}
html[data-theme='dark'] .driver-popover.cu-tour .cu-tour__art {
  filter: brightness(0) invert(1);
  opacity: 0.55;
}
.driver-popover.cu-tour .driver-popover-description {
  line-height: 1.5;
}
.driver-popover.cu-tour .driver-popover-title {
  color: #fff;
}
html[data-theme='dark'] .driver-popover.cu-tour .driver-popover-description {
  color: #aeb9cc;
}
/* Driver's own "back" button is a white slab; on the dark popover it reads as the primary. */
html[data-theme='dark'] .driver-popover.cu-tour .driver-popover-prev-btn {
  background: transparent;
  color: #e7ecf5;
  text-shadow: none;
  border: 1px solid rgba(255, 255, 255, 0.24);
  border-radius: 8px;
}
html[data-theme='dark'] .driver-popover.cu-tour .driver-popover-close-btn {
  color: #aeb9cc;
}
html[data-theme='dark']
  .driver-popover.cu-tour
  .driver-popover-arrow-side-top.driver-popover-arrow {
  border-top-color: #1a2233;
}
html[data-theme='dark']
  .driver-popover.cu-tour
  .driver-popover-arrow-side-bottom.driver-popover-arrow {
  border-bottom-color: #1a2233;
}
html[data-theme='dark']
  .driver-popover.cu-tour
  .driver-popover-arrow-side-left.driver-popover-arrow {
  border-left-color: #1a2233;
}
html[data-theme='dark']
  .driver-popover.cu-tour
  .driver-popover-arrow-side-right.driver-popover-arrow {
  border-right-color: #1a2233;
}
</style>

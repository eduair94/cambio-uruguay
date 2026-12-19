/**
 * A guided tour (driver.js) that the visitor starts by tapping a button.
 *
 * driver.js and its stylesheet load on that first tap, never with the page. A step whose target is
 * not on screen (a control hidden at this width, a filter that only appears with data) is dropped,
 * so the progress counter never promises a step that cannot be shown. `tour_start`/`tour_end` go
 * to GA4 with the trigger, to read the completion rate per tour.
 *
 * Shared by /avanzado and /descuentos-con-tarjeta-uruguay. The home's SiteTour keeps its own copy:
 * its test mounts driver.js by hand inside a vm and asserts that exact lazy import.
 */
export interface GuidedTourStep {
  /** CSS selector of the highlighted control; none = a centred popover. */
  element?: string
  title: string
  /** HTML is allowed (driver.js renders it): pass only our own strings. */
  description: string
}

export function useGuidedTour() {
  const track = useTrack()
  const { t } = useI18n()

  async function startTour(trigger: string, candidate: GuidedTourStep[]) {
    if (!import.meta.client) return
    const [{ driver }] = await Promise.all([
      import('driver.js'),
      import('driver.js/dist/driver.css'),
      import('~/assets/css/cu-tour.css'),
    ])
    const visible = (selector: string) => {
      const el = document.querySelector<HTMLElement>(selector)
      return Boolean(el && el.offsetParent !== null)
    }
    const steps = candidate
      .filter(step => !step.element || visible(step.element))
      .map(({ element, title, description }) => ({
        ...(element ? { element } : {}),
        popover: { title, description },
      }))
    const tour = driver({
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
      onDestroyed: () => track('tour_end', { tour_trigger: trigger }),
    })
    tour.drive()
    track('tour_start', { tour_trigger: trigger, steps: steps.length })
  }

  return { startTour }
}

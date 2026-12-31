<!--
  The band that offers a website to whoever rents out a home of their own by season. In the flow of
  the page, never floating, one per visit, and «No me interesa» takes it away for good.

  Drawn in the browser only: who sees it depends on what this browser keeps
  (utils/holidayHomeSiteOffer.ts), and the server copy of a page is the same for everybody. Place it
  after the reader's task, below the first screen. A click on it is counted like any other; that it
  was shown, or why, is not.
-->
<template>
  <SurfaceCard v-if="visible" class="site-offer cu-gap-below" data-testid="holiday-site-offer">
    <div class="site-offer__row">
      <img
        src="/img/web-para-tu-casa/recorrido-3d.webp"
        alt="El recorrido 3D de una casa de temporada"
        width="800"
        height="600"
        loading="lazy"
        decoding="async"
        class="site-offer__photo"
      />
      <div class="site-offer__copy">
        <h2 class="cu-block-title">¿Alquilás tu casa en temporada?</h2>
        <p>
          Le hacemos su propia web, con un recorrido 3D para caminarla. US$&nbsp;250 en total, con
          el dominio .uy del primer año.
        </p>
        <div class="cu-actions">
          <VBtn color="primary" :to="localePath(PATH)" data-cta="holiday-site">
            Ver cómo queda
          </VBtn>
          <VBtn variant="text" data-testid="holiday-site-offer-off" @click="dismiss">
            No me interesa
          </VBtn>
        </div>
      </div>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { HOLIDAY_HOME_SITE_PAGE } from '~/utils/holidayHomeSite'
import {
  HOLIDAY_OFFER_DISMISSED_KEY,
  HOLIDAY_OFFER_SHOWN_KEY,
  showsHolidayOffer,
  type HolidayOfferAudience,
} from '~/utils/holidayHomeSiteOffer'

const props = defineProps<{
  /** Who reads this page: only owners, or owners and guests. */
  audience: HolidayOfferAudience
}>()
const PATH = HOLIDAY_HOME_SITE_PAGE.path

const localePath = useLocalePath()
const route = useRoute()
const track = useTrack()
const viewer = useAdFreeViewer()
const { isOwner, mark } = useHomeOwner()
/** What this browser keeps about the band; null until it is read, and where it cannot be. */
const kept = ref<{ dismissed: boolean; shownOn: string | null } | null>(null)
/** Not to who gives money to read without ads, nor before knowing it. */
const visible = computed(
  () =>
    kept.value !== null &&
    viewer.value === 'ads' &&
    showsHolidayOffer({
      ...kept.value,
      audience: props.audience,
      path: route.path,
      ownerSeen: isOwner.value,
    })
)

/** A browser that refuses its storage could not remember a «no»: it is not shown there. */
function stored(work: () => void) {
  try {
    work()
  } catch {
    kept.value = null
  }
}

onMounted(() => {
  stored(() => {
    kept.value = {
      dismissed: localStorage.getItem(HOLIDAY_OFFER_DISMISSED_KEY) !== null,
      shownOn: sessionStorage.getItem(HOLIDAY_OFFER_SHOWN_KEY),
    }
  })
  if (props.audience === 'owners') mark()
})
watch(visible, shown => {
  if (shown) stored(() => sessionStorage.setItem(HOLIDAY_OFFER_SHOWN_KEY, route.path))
})

function dismiss() {
  stored(() => localStorage.setItem(HOLIDAY_OFFER_DISMISSED_KEY, '1'))
  if (kept.value) kept.value.dismissed = true
  track('holiday_site_offer_off')
}
</script>

<style scoped>
.site-offer__row {
  display: grid;
  grid-template-columns: minmax(0, 260px) minmax(0, 1fr);
  gap: 20px;
  align-items: center;
}
.site-offer__photo {
  width: 100%;
  height: auto;
  border-radius: 8px;
}
.site-offer__copy {
  display: grid;
  gap: 12px;
}
@media (max-width: 599.98px) {
  .site-offer__row {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .site-offer__photo {
    aspect-ratio: 5 / 2;
    object-fit: cover;
  }
}
@media print {
  .site-offer {
    display: none;
  }
}
</style>

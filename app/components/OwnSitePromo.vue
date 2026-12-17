<!--
  OwnSitePromo — la banda que lleva a otro sitio del dueño (Con la tuya, Antojo).

  THESIS: Invite readers to a sibling site after they finish the task of this page.
  OWN-WORLD: The host's navy, blue and Open Sans; the name carries the visual identity.
  STORY: One question, an explicit external destination, one action.
  FIRST VIEWPORT: Compact horizontal band; on phones, copy precedes a full-width link.
  FORM: Local extension of the page, in document flow, with no timed or floating UI.
  LANDMARK: a plain block, not an aside named "Publicidad": that name belongs to the ad units, and
  the visible label already says what this is (axe landmark-unique, tests/unit/landmarks.test.ts).
  The destination host is printed next to the link (utils/outboundUtm.ts, rule 2).
-->
<template>
  <div ref="banner" class="own-site-promo on-dark">
    <div class="own-site-promo__identity">
      <span class="own-site-promo__label">{{ label }}</span>
      <span class="own-site-promo__brand">{{ brand }}</span>
    </div>

    <div class="own-site-promo__copy">
      <h2>{{ title }}</h2>
      <p>{{ description }}</p>
    </div>

    <div class="own-site-promo__action">
      <a
        :href="href"
        target="_blank"
        :rel="sponsored ? 'noopener noreferrer sponsored' : 'noopener'"
        class="own-site-promo__link"
        :data-cta="ctaId"
        :aria-label="ctaLabel"
      >
        {{ cta }}
        <VIcon size="18" aria-hidden="true">mdi-open-in-new</VIcon>
      </a>
      <span class="own-site-promo__destination">{{ destination }}</span>
      <span class="own-site-promo__external">{{ external }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { hostnameOf } from '~/utils/outboundUtm'

const props = defineProps<{
  /** Visible label above the brand ("Publicidad", "También de Cambio Uruguay"). */
  label: string
  brand: string
  title: string
  description: string
  cta: string
  /** Accessible name of the link: says where it goes and that it opens a new tab. */
  ctaLabel: string
  /** Under the host: "Sitio externo", "Se abre en una pestaña nueva". */
  external: string
  /** Final URL, with its utm_* (utils/ownSitePromos.ts). */
  href: string
  /** Where it is on the site; sent with the view event. */
  placement: string
  /** GA4 event sent once, when half the band is in view. */
  viewEvent: string
  /** `data-cta` of the link, for plugins/track-clicks.client.ts. */
  ctaId: string
  /** `rel="sponsored"` for a site on another domain; a cambio-uruguay.com subdomain is ours. */
  sponsored?: boolean
}>()

const destination = computed(() => hostnameOf(props.href))
const banner = ref<HTMLElement | null>(null)
const route = useRoute()
const track = useTrack()
let observer: IntersectionObserver | undefined

onMounted(() => {
  if (!banner.value || typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver(
    entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) return
      observer?.disconnect()
      track(props.viewEvent, {
        content_path: route.path,
        promo_placement: props.placement,
      })
    },
    { threshold: 0.5 }
  )
  observer.observe(banner.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.own-site-promo {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 24px;
  border-radius: 12px;
  background: #121a2e;
  color: #fff;
}

.own-site-promo__identity {
  flex: 0 0 150px;
  min-width: 0;
}

.own-site-promo__label {
  display: block;
  margin-bottom: 8px;
  color: #b3bdcc;
  font-size: 0.75rem;
  line-height: 1.4;
}

.own-site-promo__brand {
  display: block;
  max-width: 6ch;
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.own-site-promo__copy {
  flex: 1 1 auto;
  min-width: 0;
}

.own-site-promo__copy h2 {
  margin: 0;
  color: inherit;
  font-size: clamp(1.25rem, 2vw, 1.5rem);
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.01em;
  text-wrap: balance;
}

.own-site-promo__copy p {
  margin: 8px 0 0;
  max-width: 65ch;
  color: #b3bdcc;
  font-size: 0.95rem;
  line-height: 1.5;
}

.own-site-promo__action {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}

.own-site-promo__link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 12px 20px;
  border-radius: 4px;
  background: #1976d2;
  color: #fff;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.4;
  text-align: center;
  text-decoration: none;
}

.own-site-promo__link:hover {
  background: #1565c0;
}

.own-site-promo__link:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 4px;
}

.own-site-promo__destination,
.own-site-promo__external {
  color: #b3bdcc;
  font-size: 0.75rem;
  line-height: 1.4;
  text-align: center;
  overflow-wrap: anywhere;
}

.own-site-promo__destination {
  margin-top: 8px;
}

.own-site-promo__external {
  margin-top: 4px;
}

@media (max-width: 959.98px) {
  .own-site-promo {
    flex-wrap: wrap;
    gap: 16px 24px;
  }

  .own-site-promo__identity {
    display: flex;
    flex-basis: 100%;
    align-items: baseline;
    justify-content: space-between;
    gap: 16px;
  }

  .own-site-promo__brand {
    max-width: none;
    font-size: 1.25rem;
  }

  .own-site-promo__label {
    margin-bottom: 0;
  }

  .own-site-promo__copy {
    flex-basis: 300px;
  }
}

@media (max-width: 599.98px) {
  .own-site-promo {
    padding: 20px;
  }

  .own-site-promo__action,
  .own-site-promo__link {
    width: 100%;
  }
}

@media print {
  .own-site-promo {
    display: none;
  }
}
</style>

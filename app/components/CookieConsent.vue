<template>
  <component
    :is="bannerOpen ? VDialog : 'div'"
    v-if="visible"
    v-bind="containerProps"
    class="cookie-consent"
  >
    <div class="cookie-consent__card" v-bind="cardProps">
      <div class="cookie-consent__text">
        <h2 v-if="bannerOpen" :id="titleId" class="cu-block-title">{{ t('consent.title') }}</h2>
        <p>
          {{ bannerOpen ? t('consent.message') : localT('message') }}
          <NuxtLink
            :to="localePath('/privacidad')"
            class="cookie-consent__link"
            @click="openPolicy"
          >
            {{ t('consent.more') }}
          </NuxtLink>
        </p>
      </div>
      <div class="cookie-consent__actions">
        <VBtn variant="outlined" @click="onReject">{{ t('consent.reject') }}</VBtn>
        <VBtn variant="outlined" @click="onAccept">{{ t('consent.accept') }}</VBtn>
      </div>
    </div>
  </component>
</template>

<script setup lang="ts">
import { VDialog } from 'vuetify/components'
import { consentBannerRendered } from '~/utils/consent'
const { t } = useI18n({ useScope: 'global' })
const { t: localT } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      message: 'Cookies para medir visitas, ver cómo se usa el sitio y mostrar anuncios.',
    },
    en: {
      message: 'Cookies to measure visits, see how the site is used and show ads.',
    },
    pt: {
      message: 'Cookies para medir visitas, ver como o site é usado e mostrar anúncios.',
    },
  },
})
const localePath = useLocalePath()
const { hasDecided, bannerOpen, accept, reject } = useConsent()
const titleId = useId()
// The same HTML for every visitor until this component has mounted: the edge shares one copy of
// each page, so the server must not ask the cookie (utils/consent.ts, consentBannerRendered). A
// visitor who already decided never sees it in between — <html data-cu-consent> is set before the
// first paint and critical.css does not paint it — and it leaves the DOM right here.
const settled = ref(false)
onMounted(() => {
  settled.value = true
})
// The buttons answer as soon as they hydrate, which can be before this component's onMounted (the
// layout waits for the page's async parts): a decision taken in that gap must hide the banner now,
// not when the page finishes mounting.
function onAccept() {
  settled.value = true
  accept()
}
function onReject() {
  settled.value = true
  reject()
}
// Once the app is running, ITS reading of the cookie is the one that counts. The mark on <html> was
// set before the first paint by a script that reads the raw cookie: if the app does not see a
// decision (the cookie was deleted in another tab, or holds a value the app rejects), a mark left
// behind would keep hiding a banner the visitor needs.
watch(
  [settled, hasDecided],
  ([isSettled, decided]) => {
    if (import.meta.client && isSettled && !decided)
      document.documentElement.removeAttribute('data-cu-consent')
  },
  { flush: 'sync' }
)
const visible = computed(() =>
  consentBannerRendered({
    settled: settled.value,
    hasDecided: hasDecided.value,
    dialogOpen: bannerOpen.value,
  })
)
const preferencesTrigger = shallowRef<HTMLElement | null>(null)
watch(
  bannerOpen,
  (open, wasOpen) => {
    if (!import.meta.client) return
    if (open) {
      preferencesTrigger.value =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
    } else if (wasOpen) {
      const trigger = preferencesTrigger.value
      preferencesTrigger.value = null
      nextTick(() => {
        if (trigger?.isConnected) trigger.focus({ preventScroll: true })
      })
    }
  },
  { flush: 'sync' }
)
function openPolicy() {
  // Navigation should reach the policy, without retaining the dialog or
  // returning focus to the footer of the previous page. Consent is unchanged.
  preferencesTrigger.value = null
  bannerOpen.value = false
}
// First visit stays in document flow. Only an explicit footer action opens a
// dialog, so preferences remain reachable without jumping back up the page.
const containerProps = computed(() =>
  bannerOpen.value
    ? {
        modelValue: true,
        'onUpdate:modelValue': (value: boolean) => {
          bannerOpen.value = value
        },
        maxWidth: 560,
        scrollable: true,
        'aria-labelledby': titleId,
      }
    : {
        // A column whose auto-placed unit goes last (critical.css `.cu-keep-together`): Auto Ads
        // put a 280 px unit INSIDE this box on the directories, above the card, and with the
        // region on the box a screen reader heard the ad as part of «Tu privacidad» (site-audit
        // 2026-12-08). The region is the card now, so a unit Google drops here stays outside it.
        class: 'cu-keep-together',
        'data-testid': 'cookie-consent-inline',
        // The first text inside <main> on every page, and now in every server HTML.
        'data-nosnippet': '',
      }
)
const cardProps = computed(() =>
  bannerOpen.value ? {} : { role: 'region', 'aria-label': t('consent.title') }
)
</script>

<style scoped>
.cookie-consent:not(.v-dialog) {
  max-width: 1200px;
  margin: 0 auto;
  padding: 8px 12px;
}
.cookie-consent:not(.v-dialog) .cookie-consent__card {
  border: 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 0;
  padding: 4px 0 8px;
  background: transparent;
}
.cookie-consent__card {
  display: flex;
  align-items: center;
  gap: 12px 24px;
  padding: 12px 16px;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.16);
  border-radius: 12px;
}
.cookie-consent__text {
  flex: 1;
  min-width: 0;
}
.cookie-consent__text p {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
}
.cookie-consent__text h2 {
  margin: 0 0 12px;
}
.cookie-consent__link {
  color: rgb(var(--v-theme-link));
  text-underline-offset: 3px;
}
.cookie-consent__actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
}
.cookie-consent__actions :deep(.v-btn) {
  min-height: 44px;
}
.v-dialog .cookie-consent__card {
  flex-direction: column;
  align-items: stretch;
  padding: 20px;
}
@media (max-width: 599px) {
  .cookie-consent__card {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding: 10px 12px;
  }
  .cookie-consent__actions .v-btn {
    flex: 1;
  }
}
</style>

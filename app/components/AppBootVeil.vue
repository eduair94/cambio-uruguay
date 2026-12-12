<template>
  <!--
    The first load, until the app is in place (2026-12-07, the owner's request).

    The server HTML is painted long before Vue takes over: on a phone, one to three seconds in which
    every button, filter and tab is drawn but dead. A tap in that window is lost (the e2e suite
    retries its first click on a dozen pages for exactly this: "the site-wide first-click hydration
    race"), and the layout still moves while Vuetify measures the app bar and the drawers.

    - It catches taps from the first frame, invisibly: the veil fades in only after 150 ms and the
      pill after 600 ms (the delays of `LoadingState` and `directory/ResultsLoading`), so a fast
      start never flashes.
    - The page under it can still be scrolled: a fixed layer passes the scroll to the document.
    - It leaves when the app resolved its first render (`app:suspense:resolve`), two frames later,
      with a short fade.
    - It can never stay: without scripts it is not drawn (`scripting: none`), and if the app never
      starts it gives the page back after 10 s by CSS alone.
    - It leaves with `v-show`, never `v-if` (2026-12-12, Sentry BACKEND-13): when something outside
      Vue had already pulled the veil out of the document (a translator, an extension, a page
      restored from cache), the `v-if` patch inserted its placeholder into a null parent and threw
      "Cannot read a property of null" from Vue's scheduler. A style toggle needs no parent.
  -->
  <div v-show="!gone" ref="veil" class="cu-boot" aria-hidden="true" data-testid="boot-veil">
    <LoadingState :label="t('loading')" class="cu-boot__pill" />
  </div>
</template>

<script setup lang="ts">
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: { loading: 'Cargando…' },
    en: { loading: 'Loading…' },
    pt: { loading: 'Carregando…' },
  },
})
const nuxtApp = useNuxtApp()
const veil = ref<HTMLElement | null>(null)
const gone = ref(false)

function leave() {
  const element = veil.value
  if (!element || gone.value) return
  element.style.pointerEvents = 'none'
  const from = getComputedStyle(element).opacity
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduce || Number(from) === 0 || typeof element.animate !== 'function') {
    gone.value = true
    return
  }
  element
    .animate([{ opacity: from }, { opacity: 0 }], { duration: 180, easing: 'ease-in' })
    .finished.catch(() => {})
    .finally(() => (gone.value = true))
}

if (import.meta.client) {
  const settle = () => requestAnimationFrame(() => requestAnimationFrame(leave))
  if (nuxtApp.isHydrating) nuxtApp.hooks.hookOnce('app:suspense:resolve', settle)
  else onMounted(settle)
}
</script>

<style>
/* Not scoped: one element of the app shell, named after it. */
.cu-boot {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  /* The page's own background, as the results veil: the page fades toward itself in both themes. */
  background: rgba(var(--v-theme-background, 246, 247, 249), 0.55);
  cursor: progress;
  animation:
    cu-boot-in 0.2s ease-out 0.15s both,
    cu-boot-failsafe 0s linear 10s forwards;
}
.cu-boot__pill.loading-state {
  min-height: 48px;
  padding: 8px 20px 8px 14px;
  border: 1px solid rgba(var(--v-theme-primary, 24, 103, 192), 0.36);
  border-radius: 999px;
  background: rgb(var(--v-theme-surface, 255, 255, 255));
  color: rgb(var(--v-theme-on-surface, 20, 32, 43));
  font-weight: 600;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
  animation: cu-boot-in 0.2s ease-out 0.6s both;
}
@keyframes cu-boot-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes cu-boot-failsafe {
  to {
    visibility: hidden;
  }
}
@media (scripting: none) {
  .cu-boot {
    display: none;
  }
}
</style>

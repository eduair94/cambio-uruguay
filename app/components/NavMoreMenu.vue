<template>
  <!-- The «Más» panel of the app bar: a rail of topics and the chosen topic's key pages.
       Until 2026-12-08 this printed every non-primary entry of NAV_SECTIONS at once (283 links,
       4,621 px inside a 792 px box). Now the rail lists the 17 topics in their 3 groups, and the
       pane shows the topic's key pages (utils/sectionPicks.ts), a few more in small type, and a
       link to the topic's own page, /paginas/<tema>, which lists all of them by attention.
       Plain markup, like the phone drawer and the footer: the links are ordinary <a href>
       handled by one delegated listener (utils/spaLinks.ts), so opening the panel builds no
       component instances per link. The VMenu renders this only once it is first opened. -->
  <div class="nav-more" @click="onLinkClick">
    <div class="nav-more__body">
      <div
        ref="rail"
        class="nav-more__rail"
        role="tablist"
        aria-orientation="vertical"
        :aria-label="t('nav.topics')"
        @keydown="onRailKeydown"
      >
        <template v-for="cluster in clusters" :key="cluster.id">
          <p class="nav-more__cluster" aria-hidden="true">{{ t(cluster.titleKey) }}</p>
          <button
            v-for="topic in cluster.topics"
            :id="`nav-more-tab-${topic.id}`"
            :key="topic.id"
            type="button"
            role="tab"
            class="nav-more__topic"
            :aria-selected="topic.id === selected"
            aria-controls="nav-more-panel"
            :tabindex="topic.id === selected ? 0 : -1"
            :data-topic="topic.id"
            @click="selected = topic.id"
            @pointerenter="onTopicEnter($event, topic.id)"
            @pointerleave="cancelHover"
          >
            <i class="mdi nav-more__topic-icon" :class="topic.icon" aria-hidden="true" />
            <span class="nav-more__topic-label">{{ t(topic.titleKey) }}</span>
            <i class="mdi mdi-chevron-right nav-more__chevron" aria-hidden="true" />
          </button>
        </template>
      </div>

      <div
        id="nav-more-panel"
        class="nav-more__pane"
        role="tabpanel"
        :aria-labelledby="`nav-more-tab-${selected}`"
      >
        <p class="nav-more__title">{{ title }}</p>
        <p class="nav-more__blurb">{{ t(menu.section.blurbKey) }}</p>

        <ul class="nav-more__picks cu-list-reset">
          <li v-for="entry in menu.picks" :key="entry.to">
            <a
              :href="localePath(entry.to!)"
              class="nav-more__pick"
              :class="{ 'nav-more__link--active': entry.to === current?.to }"
              :aria-current="entry.to === current?.to ? current.kind : undefined"
            >
              <i class="mdi nav-more__pick-icon" :class="entry.icon" aria-hidden="true" />
              <span class="nav-more__pick-label">{{ t(entry.labelKey) }}</span>
              <span
                v-if="entry.fresh"
                class="nav-more__live"
                :title="t('nav.liveDataHint')"
                :aria-label="t('nav.liveDataHint')"
                role="img"
              />
            </a>
          </li>
        </ul>

        <template v-if="menu.more.length">
          <p class="nav-more__more-title">{{ t('nav.moreIn', { section: title }) }}</p>
          <ul class="nav-more__more cu-list-reset">
            <li v-for="entry in menu.more" :key="entry.to">
              <a
                :href="localePath(entry.to!)"
                class="nav-more__more-link"
                :class="{ 'nav-more__link--active': entry.to === current?.to }"
                :aria-current="entry.to === current?.to ? current.kind : undefined"
                >{{ t(entry.labelKey) }}</a
              >
            </li>
          </ul>
        </template>

        <a v-if="menu.hidden > 0" :href="seeAllHref" class="nav-more__all cu-link">
          {{ t('nav.seeAllIn', { n: menu.total, section: title }) }}
          <i class="mdi mdi-arrow-right" aria-hidden="true" />
        </a>
      </div>
    </div>

    <div class="nav-more__foot">
      <span class="nav-more__foot-search">
        {{ t('nav.notFound') }}
        <!-- The layout's onSearchTrigger cancels the navigation and opens the palette; the
             delegated handler then sees `defaultPrevented` and leaves the click alone. -->
        <a :href="searchHref" class="nav-more__foot-link cu-link" @click="emit('search', $event)">
          <i class="mdi mdi-magnify" aria-hidden="true" />
          {{ t('nav.searchAll') }}
        </a>
        <kbd v-if="shortcut" class="nav-more__kbd">{{ shortcut }}</kbd>
      </span>
      <!-- The name is the law's (Ley 17.250 art. 16), never translated. -->
      <a
        :href="localePath(WITHDRAWAL_PATH)"
        class="nav-more__foot-link cu-link"
        data-cta="withdrawal_menu"
        ><span lang="es" dir="ltr" translate="no">{{ WITHDRAWAL_LABEL }}</span></a
      >
      <a :href="localePath('/mapa-del-sitio')" class="nav-more__foot-link cu-link">
        {{ t('nav.viewFullSitemap') }}
        <i class="mdi mdi-arrow-right" aria-hidden="true" />
      </a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { sitePagesPath } from '~/utils/sitePages'
import { menuSections, sectionOfPath, withCurrentEntry } from '~/utils/sectionPicks'
import { NAV_CLUSTERS, NAV_SECTIONS } from '~/utils/siteNav'
import { createSpaLinkHandler } from '~/utils/spaLinks'
import { WITHDRAWAL_LABEL, WITHDRAWAL_PATH } from '~/utils/withdrawal'

const props = defineProps<{ open: boolean; searchHref: string }>()
const emit = defineEmits<{ close: []; search: [event: MouseEvent] }>()

const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()

// Static: NAV_SECTIONS never changes at runtime, only the labels do (and they are read in the
// template through `t`).
const MENUS = menuSections(NAV_SECTIONS)
const FALLBACK = 'market'

const clusters = NAV_CLUSTERS.map(cluster => ({
  ...cluster,
  topics: NAV_SECTIONS.filter(section => section.cluster === cluster.id),
}))
const topicIds = clusters.flatMap(cluster => cluster.topics.map(topic => topic.id))

const current = computed(() => sectionOfPath(NAV_SECTIONS, route.path, localePath))

// The panel opens on the reader's own topic (the market when the page is in none), every time
// it opens: a topic browsed last time is not where the reader is now.
const selected = ref(current.value?.sectionId ?? FALLBACK)
watch(
  () => props.open,
  open => {
    if (open) selected.value = current.value?.sectionId ?? FALLBACK
  }
)

const menu = computed(() => {
  const found = MENUS.find(m => m.section.id === selected.value) ?? MENUS[0]!
  return withCurrentEntry(found, current.value?.to)
})
const title = computed(() => t(menu.value.section.titleKey))
const seeAllHref = computed(() => localePath(sitePagesPath(menu.value.section.id)))

// Hover selects after a short pause, so a pointer crossing the rail on its way to the pane does
// not flip the topic under it. Touch and pen select on tap (the click), never on enter.
const HOVER_DELAY_MS = 120
let hoverTimer: ReturnType<typeof setTimeout> | undefined
function onTopicEnter(event: PointerEvent, id: string) {
  if (event.pointerType !== 'mouse') return
  clearTimeout(hoverTimer)
  hoverTimer = setTimeout(() => (selected.value = id), HOVER_DELAY_MS)
}
function cancelHover() {
  clearTimeout(hoverTimer)
}
onBeforeUnmount(cancelHover)

// Arrow keys move along the rail and select as they go (one roving tab stop: Tab leaves the
// rail for the pane's links).
const rail = ref<HTMLElement | null>(null)
function onRailKeydown(event: KeyboardEvent) {
  const index = topicIds.indexOf(selected.value)
  const last = topicIds.length - 1
  let next: number
  if (event.key === 'ArrowDown') next = index >= last ? 0 : index + 1
  else if (event.key === 'ArrowUp') next = index <= 0 ? last : index - 1
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = last
  else return
  event.preventDefault()
  const id = topicIds[next]!
  selected.value = id
  nextTick(() => rail.value?.querySelector<HTMLElement>(`[data-topic="${id}"]`)?.focus())
}

// Rendered only in the browser (the VMenu builds its content on first open), so reading the
// platform cannot cause a hydration mismatch.
const shortcut = computed(() => {
  if (!import.meta.client) return ''
  return /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
})

const onLinkClick = createSpaLinkHandler(path => {
  emit('close')
  return navigateTo(path)
})
</script>

<style scoped>
.nav-more {
  display: flex;
  flex-direction: column;
  width: min(816px, calc(100vw - 32px));
  max-height: calc(100vh - 80px);
  overflow: hidden;
  border: 1px solid var(--cu-panel-stroke);
  border-radius: var(--cu-radius-md);
  background-color: rgb(var(--v-theme-surface));
  color: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity));
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.32);
}

.v-theme--light .nav-more {
  box-shadow: 0 16px 40px rgba(20, 25, 40, 0.14);
}

.nav-more__body {
  display: grid;
  grid-template-columns: 272px minmax(0, 1fr);
  flex: 1 1 auto;
  min-height: 0;
}

/* Each column scrolls on its own on a short window; the footer stays in view. */
.nav-more__rail,
.nav-more__pane {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.nav-more__rail {
  padding: 8px;
  border-inline-end: 1px solid var(--cu-panel-stroke);
  background-color: var(--cu-panel-fill);
}

.nav-more__cluster,
.nav-more__more-title {
  margin: 12px 8px 4px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-label);
  font-weight: 700;
  letter-spacing: 0.07em;
  line-height: 1.3;
  text-transform: uppercase;
}

.nav-more__cluster:first-child {
  margin-top: 4px;
}

.nav-more__topic {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 32px;
  padding: 6px 8px 6px 12px;
  border: 0;
  border-radius: var(--cu-radius-sm);
  background: none;
  color: inherit;
  font: inherit;
  font-size: var(--cu-font-list);
  line-height: 1.3;
  text-align: start;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.nav-more__topic-icon,
.nav-more__pick-icon {
  flex: 0 0 auto;
  font-size: 18px; /* glyph */
  line-height: 1;
  opacity: var(--v-medium-emphasis-opacity);
}

.nav-more__topic-label,
.nav-more__pick-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

.nav-more__chevron {
  flex: 0 0 auto;
  font-size: 18px; /* glyph */
  line-height: 1;
  opacity: 0;
}

.nav-more__topic:hover,
.nav-more__pick:hover,
.nav-more__more-link:hover,
.nav-more__all:hover,
.nav-more__foot-link:hover {
  background-color: rgba(var(--v-theme-on-surface), 0.06);
}

.nav-more__topic[aria-selected='true'] {
  background-color: rgba(var(--v-theme-info), 0.12);
  color: var(--cu-info-ink);
  font-weight: 600;
}

.nav-more__topic[aria-selected='true'] .nav-more__topic-icon,
.nav-more__topic[aria-selected='true'] .nav-more__chevron {
  opacity: 1;
}

.nav-more__topic:focus-visible,
.nav-more__pick:focus-visible,
.nav-more__more-link:focus-visible,
.nav-more__all:focus-visible,
.nav-more__foot-link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-info));
  outline-offset: -2px;
}

.nav-more__pane {
  padding: 20px 24px 16px;
}

.nav-more__title {
  margin: 0;
  font-size: var(--cu-font-title);
  font-weight: 700;
  line-height: 1.3;
}

.nav-more__blurb {
  margin: 4px 0 16px;
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-list);
  line-height: 1.4;
}

.nav-more__picks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 16px;
}

/* The secondary links flow down each column instead of across rows: in a grid, a label that
   wraps to two lines stretched its whole row and left a hole under its one-line neighbour. */
.nav-more__more {
  columns: 2;
  column-gap: 16px;
}

.nav-more__more > li {
  break-inside: avoid;
}

.nav-more__pick {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  padding: 8px;
  border-radius: var(--cu-radius-sm);
  color: inherit;
  font-size: var(--cu-font-list);
  line-height: 1.3;
  text-decoration: none;
  transition: background-color 0.15s ease;
}

.nav-more__more-title {
  margin-top: 20px;
}

.nav-more__more-link {
  display: block;
  padding: 6px 8px;
  border-radius: var(--cu-radius-sm);
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-meta);
  line-height: 1.3;
  text-decoration: none;
  transition: background-color 0.15s ease;
}

.nav-more__link--active,
.nav-more__link--active:hover {
  background-color: rgba(var(--v-theme-info), 0.12);
  color: var(--cu-info-ink);
  font-weight: 600;
}

/* Link ink, weight and no underline come from the quiet-link primitive; this adds the box. */
.nav-more__all,
.nav-more__foot-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: var(--cu-radius-sm);
}

.nav-more__all {
  margin-top: 16px;
  font-size: var(--cu-font-list);
}

/* Live-data signal: a quiet pulse on the links backed by data that updates on its own (rates,
   scraped news, daily rankings), so the visitor sees which destinations are worth a look today. */
.nav-more__live {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: rgb(var(--v-theme-info));
  animation: nav-more-live-pulse 2.2s ease-in-out infinite;
}

@keyframes nav-more-live-pulse {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(0.85);
  }
  50% {
    opacity: 1;
    transform: scale(1.15);
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-more__live {
    animation: none;
  }
}

.nav-more__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 16px;
  padding: 8px 16px;
  border-top: 1px solid var(--cu-panel-stroke);
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-meta);
}

.nav-more__foot-search {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.nav-more__kbd {
  padding: 0 4px;
  border: 1px solid var(--cu-panel-stroke);
  border-radius: var(--cu-radius-xs);
  font-family: inherit;
  font-size: var(--cu-font-label);
}
</style>

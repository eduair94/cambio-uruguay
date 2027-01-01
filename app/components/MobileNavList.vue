<template>
  <!-- The mobile menu, in plain markup. It used to be a VList of 12 VListGroups and 263 VListItems:
       the first tap on the hamburger built ~1,000 component instances (288 ms median unthrottled,
       5.6 s at 4x CPU, measured 2026-11-19), and because Vuetify's render functions pass slots
       without `$stable`, every later hover, focus or open/close of the drawer re-rendered all of
       them (2-5 s at 4x), charged to whatever the visitor tapped next. Plain elements have no slotted
       children to force-update, and this component takes no slot and only stable props, so the
       drawer re-rendering skips it entirely.
       The links are ordinary <a href> handled by ONE delegated listener (utils/spaLinks.ts, the same
       as the footer). Collapsed topics are `<ul hidden>`: their links stay in the DOM.
       Since 2026-12-08 it is organized like the «Más» panel (components/NavMoreMenu.vue): the app
       bar's pages first, then the topics in their three groups, each with its key pages and a link
       to its own page, /paginas/<tema>. It used to list all ~290 pages under 12 headings. -->
  <div class="mobile-nav" @click="onLinkClick">
    <div class="mobile-nav__header">
      <span class="mobile-nav__title text-h6">Menu</span>
      <div class="d-flex align-center">
        <ThemeToggle />
        <VBtn
          icon="mdi-close"
          variant="text"
          size="small"
          :aria-label="t('a11y.close')"
          @click="emit('close')"
        />
      </div>
    </div>

    <VDivider />

    <!-- The parent's onSearchTrigger cancels the navigation and opens the palette; the delegated
         handler below then sees `defaultPrevented` and leaves the click alone. -->
    <a class="mobile-nav__row mobile-nav__link" :href="searchHref" @click="emit('search', $event)">
      <i class="mdi mdi-magnify mobile-nav__icon" aria-hidden="true" />
      <span class="mobile-nav__label">{{ t('search.triggerLabel') }}</span>
    </a>

    <ul class="cu-list-reset">
      <li v-for="entry in primary" :key="entry.id">
        <a
          :href="entry.href"
          class="mobile-nav__row mobile-nav__link"
          :class="{ 'mobile-nav__link--active': entry.to === current?.to }"
          :aria-current="entry.to === current?.to ? current.kind : undefined"
        >
          <i class="mdi mobile-nav__icon" :class="entry.icon" aria-hidden="true" />
          <span class="mobile-nav__label">{{ entry.label }}</span>
        </a>
      </li>
    </ul>

    <!-- The topics, in their three groups. Each shows its key pages (utils/sectionPicks.ts, the
         same as the «Más» panel), the current page when it is not one of them, and a link to the
         topic's own page, /paginas/<tema>, which lists all of them by attention. -->
    <div v-for="cluster in clusters" :key="cluster.id" class="mobile-nav__group">
      <p class="mobile-nav__cluster">{{ cluster.title }}</p>
      <div v-for="section in cluster.sections" :key="section.id" class="mobile-nav__section">
        <button
          :id="`mobile-nav-toggle-${section.id}`"
          type="button"
          class="mobile-nav__row mobile-nav__toggle"
          :aria-expanded="opened.has(section.id)"
          :aria-controls="`mobile-nav-${section.id}`"
          @click="toggle(section.id)"
        >
          <i class="mdi mobile-nav__icon" :class="section.icon" aria-hidden="true" />
          <span class="mobile-nav__label mobile-nav__heading">{{ section.title }}</span>
          <i
            class="mdi mobile-nav__chevron"
            :class="opened.has(section.id) ? 'mdi-chevron-up' : 'mdi-chevron-down'"
            aria-hidden="true"
          />
        </button>
        <ul
          :id="`mobile-nav-${section.id}`"
          class="mobile-nav__list cu-list-reset"
          :aria-labelledby="`mobile-nav-toggle-${section.id}`"
          :hidden="!opened.has(section.id)"
        >
          <li v-for="entry in entriesOf(section)" :key="entry.id">
            <a
              :href="entry.href"
              class="mobile-nav__row mobile-nav__link mobile-nav__sub"
              :class="{ 'mobile-nav__link--active': entry.to === current?.to }"
              :aria-current="entry.to === current?.to ? current.kind : undefined"
            >
              <span class="mobile-nav__label">{{ entry.label }}</span>
            </a>
          </li>
          <li v-if="section.seeAll">
            <a
              :href="section.seeAll"
              class="mobile-nav__row mobile-nav__link mobile-nav__sub mobile-nav__all"
            >
              <span class="mobile-nav__label">
                {{ t('nav.seeAllCount', { n: section.total }) }}
              </span>
              <i class="mdi mdi-arrow-right mobile-nav__chevron" aria-hidden="true" />
            </a>
          </li>
        </ul>
      </div>
    </div>

    <!-- The name is the law's (Ley 17.250 art. 16), never translated. -->
    <a
      :href="localePath(WITHDRAWAL_PATH)"
      class="mobile-nav__row mobile-nav__link mobile-nav__last"
      data-cta="withdrawal_menu"
    >
      <i class="mdi mdi-undo-variant mobile-nav__icon" aria-hidden="true" />
      <span class="mobile-nav__label">
        <span lang="es" dir="ltr" translate="no">{{ WITHDRAWAL_LABEL }}</span>
      </span>
    </a>
  </div>
</template>

<script setup lang="ts">
import { sitePagesPath } from '~/utils/sitePages'
import { MENU_PICKS, sectionOfPath, sectionPicks } from '~/utils/sectionPicks'
import { NAV_CLUSTERS, NAV_SECTIONS, type NavEntry } from '~/utils/siteNav'
import { createSpaLinkHandler } from '~/utils/spaLinks'
import { WITHDRAWAL_LABEL, WITHDRAWAL_PATH } from '~/utils/withdrawal'

defineProps<{ searchHref: string }>()
const emit = defineEmits<{ close: []; search: [event: MouseEvent] }>()

const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()

interface MenuEntry {
  id: string
  to: string
  href: string
  label: string
  icon: string
}

interface MenuTopic {
  id: string
  title: string
  icon: string
  picks: MenuEntry[]
  /** The topic's other pages, so the current one can join the list when it is not a pick. */
  rest: MenuEntry[]
  total: number
  seeAll: string
}

const toEntry = (entry: NavEntry): MenuEntry => ({
  id: entry.to as string,
  to: entry.to as string,
  href: localePath(entry.to as string),
  label: t(entry.labelKey),
  icon: entry.icon,
})

const notInBar = (entry: NavEntry) => !entry.primary

// Resolved once per locale, not once per render: the template only reads strings.
// The app bar's pages (`primary`) come first, as rows of their own.
const primary = computed(() =>
  NAV_SECTIONS.flatMap(section =>
    section.entries.filter(entry => entry.primary && entry.to).map(toEntry)
  )
)

const clusters = computed(() =>
  NAV_CLUSTERS.map(cluster => ({
    id: cluster.id,
    title: t(cluster.titleKey),
    sections: NAV_SECTIONS.filter(section => section.cluster === cluster.id).map(
      (section): MenuTopic => {
        const internal = section.entries.filter(entry => entry.to && notInBar(entry))
        const picks = sectionPicks(section, MENU_PICKS, notInBar)
        return {
          id: section.id,
          title: t(section.titleKey),
          icon: section.icon,
          picks: picks.map(toEntry),
          rest: internal.filter(entry => !picks.includes(entry)).map(toEntry),
          total: section.entries.filter(entry => entry.to).length,
          seeAll: internal.length > picks.length ? localePath(sitePagesPath(section.id)) : '',
        }
      }
    ),
  }))
)

/**
 * The one link that is the current page (utils/sectionPicks.ts): `page` when it IS the page,
 * `true` for its parent hub.
 */
const current = computed(() => sectionOfPath(NAV_SECTIONS, route.path, localePath))

/** A topic's key pages, plus the current page at the end when it is not one of them. */
function entriesOf(section: MenuTopic): MenuEntry[] {
  const here = current.value?.sectionId === section.id ? current.value.to : null
  if (!here || section.picks.some(entry => entry.to === here)) return section.picks
  const extra = section.rest.find(entry => entry.to === here)
  return extra ? [...section.picks, extra] : section.picks
}

// Open state. The topic that owns the current page opens on its own (none when the page is one
// of the app bar's, which are rows of their own); a topic the visitor opened stays open, and
// nothing is reassigned per navigation.
const currentTopic = computed(() => {
  const found = current.value
  if (!found) return null
  const section = NAV_SECTIONS.find(s => s.id === found.sectionId)
  return section?.entries.find(e => e.to === found.to)?.primary ? null : found.sectionId
})
const opened = reactive(new Set<string>())
watch(
  currentTopic,
  id => {
    if (id) opened.add(id)
  },
  { immediate: true }
)

function toggle(id: string) {
  if (opened.has(id)) opened.delete(id)
  else opened.add(id)
}

const onLinkClick = createSpaLinkHandler(path => {
  emit('close')
  return navigateTo(path)
})
</script>

<style scoped>
.mobile-nav {
  padding-block: 8px;
  color: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity));
}

.mobile-nav__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding: 4px 8px 4px 16px;
}

/* One row style for the search link, the app bar pages, the topic toggles and their pages: 48 px
   tall, the label wraps instead of being cut with an ellipsis (a 288 px drawer cut "Cobrás en
   dólares, gast…" and "Comisiones de transfer…"). */
.mobile-nav__row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 48px;
  padding: 8px 16px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 1rem;
  letter-spacing: 0.009375em;
  line-height: 1.3;
  text-align: start;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.mobile-nav__label {
  flex: 1 1 auto;
  min-width: 0;
  white-space: normal;
  overflow-wrap: anywhere;
}

.mobile-nav__heading {
  font-weight: 500;
}

.mobile-nav__cluster {
  margin: 8px 0 0;
  padding: 16px 16px 4px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-label);
  font-weight: 700;
  letter-spacing: 0.07em;
  line-height: 1.3;
  text-transform: uppercase;
}

/* After the last topic: its own block, like each group. */
.mobile-nav__last {
  margin-top: 8px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

/* A topic's pages sit under its label, past the icon column (16 + 24 + 12). The gap was 32 px
   (the Material 2 list inset) and put the pages 72 px in: on a phone that is a quarter of the
   drawer, and a long page name wrapped into three lines (owner, 2026-12-17). 12 px is Material 3's
   navigation-drawer gap. */
.mobile-nav__sub {
  min-height: 44px;
  padding-inline-start: 52px;
  font-size: var(--cu-font-list);
}

.mobile-nav__all {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}

.mobile-nav__icon,
.mobile-nav__chevron {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  font-size: 24px; /* glyph */
  line-height: 1;
  font-style: normal;
}

.mobile-nav__icon {
  opacity: var(--v-medium-emphasis-opacity);
}

.mobile-nav__row:hover {
  background-color: rgba(var(--v-theme-on-surface), 0.04);
}

.mobile-nav__row:focus-visible {
  outline: 2px solid rgb(var(--v-theme-info));
  outline-offset: -2px;
}

.mobile-nav__link--active,
.mobile-nav__link--active:hover {
  background-color: rgba(var(--v-theme-on-surface), 0.12);
}
</style>

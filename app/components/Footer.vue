<template>
  <VFooter class="cu-footer">
    <div class="cu-footer__inner">
      <!-- Top zone: a fixed brand rail beside the dense link directory. This
           two-column split is what replaces the old full-width stacked blocks
           (copyright / icon strip / sitemap / credits), each of which used to
           claim its own row and blow the footer up vertically. -->
      <div class="cu-footer__top">
        <!-- Brand rail: identity + the "connect with us" cluster that drives
             referral traffic and backlinks. -->
        <div class="cu-footer__brand">
          <NuxtLink :to="localePath('/')" class="cu-footer__logo" :aria-label="$t('inicio')">
            <img
              width="176"
              height="26"
              alt="Cambio Uruguay"
              src="/img/logo.webp"
              loading="lazy"
              decoding="async"
            />
          </NuxtLink>

          <p class="cu-footer__tagline">{{ $t('subtitle') }}</p>

          <!-- Site-wide share entry point: lets visitors share the site from
               any page. Kept as its own labelled action above the icon strip so
               it stays discoverable. -->
          <ShareButtons label variant="tonal" color="white" class="cu-footer__share" />
          <!-- What else a visitor can do from any page, as one list with the rows below it:
               install the site, browse without ads (hidden for a donor). Each comes from its own
               component and all three draw the same row (`footer-row`, in the styles). -->
          <div class="cu-footer__actions">
            <AdFreeLink placement="footer" />
            <!-- Last: it arrives on hydration, and nothing of this list should move when it does. -->
            <ClientOnly><PwaInstallAction row /></ClientOnly>
          </div>

          <!-- The suggestion box and the bug report, from every page. Plain links to the form on
               /contacto (works without JS, no modal); `?tipo=bug` preselects the report. -->
          <div class="cu-footer__feedback" @click="onDirectoryClick">
            <p class="cu-footer__feedback-title">{{ fbT('footer.title') }}</p>
            <a
              :href="localePath('/contacto') + '#sugerencias'"
              class="cu-footer__feedback-link"
              data-cta="footer_suggest"
            >
              <VIcon size="18" aria-hidden="true">mdi-lightbulb-on-outline</VIcon>
              {{ fbT('footer.suggest') }}
            </a>
            <a
              :href="localePath('/contacto') + '?tipo=bug#sugerencias'"
              class="cu-footer__feedback-link"
              data-cta="footer_bug"
            >
              <VIcon size="18" aria-hidden="true">mdi-bug-outline</VIcon>
              {{ fbT('footer.bug') }}
            </a>
            <!-- Lo que ya se arregló, a la vista de quien está por reportar (/novedades). -->
            <NuxtLink
              :to="localePath('/novedades')"
              class="cu-footer__feedback-link"
              data-cta="footer_changelog"
            >
              <VIcon size="18" aria-hidden="true">mdi-update</VIcon>
              {{ fbT('footer.changelog') }}
            </NuxtLink>
          </div>

          <!-- External + connect channels. Native title + aria-label instead of
               VTooltip: avoids empty role=tooltip overlays that fail the
               aria-tooltip-name audit. -->
          <nav class="cu-footer__social" :aria-label="$t('search.section.connect')">
            <VBtn
              v-for="link in socialLinks"
              :key="link.key"
              v-bind="link.to ? { to: localePath(link.to) } : linkAttrs(link.href)"
              :aria-label="$t(link.labelKey)"
              :title="$t(link.labelKey)"
              icon
              size="small"
              variant="text"
              class="cu-footer__social-btn"
            >
              <VIcon size="20">{{ link.icon }}</VIcon>
            </VBtn>
          </nav>
        </div>

        <!-- Link directory: every internal route, grouped by section from
             NAV_SECTIONS so the footer, header and drawer can never disagree
             about what exists. This is where crawlers pick up the long-tail
             pages, so the links stay — they're just packed tighter now. -->
        <!-- Plain anchors + one delegated click handler, not NuxtLink: see utils/spaLinks.ts. -->
        <!-- En el teléfono cada sección es un desplegable CERRADO: abiertas, las once sumaban 7.290 px
             de 12.153 en una página de indicador (16/11/2026) — el 60 % del alto de la página era
             pie. Los enlaces siguen todos en el HTML del servidor (es CSS lo que los pliega), el
             botón aparece recién al hidratar y sólo bajo 600 px, y sin JavaScript el <noscript> del
             head (useHead, abajo) las deja abiertas. -->
        <nav class="cu-footer__dir" :aria-label="$t('nav.sitemap')" @click="onDirectoryClick">
          <div v-for="section in footerSections" :key="section.id" class="cu-footer__col">
            <h2 class="cu-footer__heading">
              <button
                v-if="compact"
                type="button"
                class="cu-footer__toggle"
                :aria-expanded="isOpen(section.id)"
                :aria-controls="`cu-footer-dir-${section.id}`"
                @click.stop="toggle(section.id)"
              >
                <span>{{ $t(section.titleKey) }}</span>
                <VIcon size="18" aria-hidden="true">
                  {{ isOpen(section.id) ? 'mdi-chevron-up' : 'mdi-chevron-down' }}
                </VIcon>
              </button>
              <template v-else>{{ $t(section.titleKey) }}</template>
            </h2>
            <ul
              :id="`cu-footer-dir-${section.id}`"
              class="cu-footer__list"
              :class="{ 'cu-footer__list--open': isOpen(section.id) }"
            >
              <li v-for="entry in section.entries" :key="entry.to">
                <a
                  :href="localePath(entry.to as string)"
                  class="cu-footer__link"
                  :data-cta="entry.to === '/mapa-del-sitio' ? 'footer-sitemap' : undefined"
                >
                  {{ $t(entry.labelKey) }}
                </a>
              </li>
            </ul>
          </div>
        </nav>
      </div>

      <!-- Slim bottom bar: copyright + cookie settings on one side, credits on
           the other. Replaces three spacer-separated blocks with a single row. -->
      <div class="cu-footer__bar">
        <div class="cu-footer__meta">
          <span>Cambio Uruguay &copy; {{ new Date().getFullYear() }}</span>
          <span class="cu-footer__dot" aria-hidden="true">·</span>
          <button type="button" class="cu-footer__cookies" @click="reopenConsent">
            {{ $t('consent.settings') }}
          </button>
        </div>

        <p class="cu-footer__credits">
          {{ $t('hechoConAmor') }}
          <VIcon color="#ff5c72" size="14">mdi-heart</VIcon>
          {{ $t('porText') }}
          <a
            href="https://www.linkedin.com/in/eduardo-airaudo/"
            target="_blank"
            rel="noopener noreferrer"
            >Eduardo Airaudo</a
          >
          {{ $t('yText') }}
          <a
            href="https://www.linkedin.com/in/reginascagliotti/"
            target="_blank"
            rel="noopener noreferrer"
            >Regina Scagliotti</a
          >
        </p>
      </div>
    </div>
  </VFooter>
</template>

<script setup lang="ts">
import { NAV_SECTIONS } from '~/utils/siteNav'
import { createSpaLinkHandler } from '~/utils/spaLinks'
import { siteFeedbackMessages } from '~/utils/siteFeedbackMessages'

/** The same breakpoint the stylesheet folds the directory at. */
const FOOTER_COMPACT_QUERY = '(max-width: 599.98px)'

const localePath = useLocalePath()
const { t: fbT } = useI18n({ useScope: 'local', messages: siteFeedbackMessages })
const onDirectoryClick = createSpaLinkHandler(path => navigateTo(path))
const { reopen } = useConsent()
const reopenConsent = () => reopen()

// Shared attrs for the external (non-routed) social links.
const linkAttrs = (href?: string) => ({
  href,
  target: '_blank',
  rel: 'noopener noreferrer',
})

// The "connect with us" cluster. Internal entries carry `to`; external ones
// carry `href`. Order runs share-adjacent (API, dev channels) → social reach.
const socialLinks = [
  { key: 'api', to: '/desarrolladores', labelKey: 'dev.title', icon: 'mdi-api' },
  {
    key: 'twitter',
    href: 'https://twitter.com/cambio_uruguay',
    labelKey: 'siguenos.twitter',
    icon: 'mdi-twitter',
  },
  {
    key: 'tg-bot',
    href: 'https://t.me/cambio_uruguay_bot',
    labelKey: 'siguenos.telegram',
    icon: '$telegram',
  },
  {
    key: 'tg-channel',
    href: 'https://t.me/cambio_uruguay',
    labelKey: 'siguenos.channel',
    icon: 'mdi-bullhorn',
  },
  { key: 'mcp', to: '/conectar', labelKey: 'siguenos.mcp', icon: 'mdi-robot-happy' },
  { key: 'discord', to: '/conectar', labelKey: 'siguenos.discord', icon: '$discord' },
  {
    key: 'linkedin',
    href: 'https://www.linkedin.com/company/cambio-uruguay/',
    labelKey: 'siguenos.linkedin',
    icon: 'mdi-linkedin',
  },
  {
    key: 'medium',
    href: 'https://medium.com/@cambio-uruguay',
    labelKey: 'siguenos.medium',
    icon: '$medium',
  },
  {
    key: 'kofi',
    href: 'https://ko-fi.com/cambio_uruguay',
    labelKey: 'siguenos.kofi',
    icon: 'mdi-heart',
  },
] as const

// The directory folds on phones (see the template). `compact` starts false so the server and the
// first client render agree; the media query decides after mount and follows a rotation.
const compact = ref(false)
const openSections = ref<ReadonlySet<string>>(new Set())
const isOpen = (id: string) => openSections.value.has(id)
function toggle(id: string) {
  const next = new Set(openSections.value)
  if (!next.delete(id)) next.add(id)
  openSections.value = next
}
let stopWatchingViewport: (() => void) | null = null
onMounted(() => {
  if (typeof window.matchMedia !== 'function') return
  const query = window.matchMedia(FOOTER_COMPACT_QUERY)
  const sync = () => {
    compact.value = query.matches
  }
  sync()
  query.addEventListener('change', sync)
  stopWatchingViewport = () => query.removeEventListener('change', sync)
})
onBeforeUnmount(() => stopWatchingViewport?.())
// Without JavaScript nothing can open a section: leave them all open. In the head because a
// <noscript> inside a hydrated template is parsed as text by a scripting browser and mismatches.
useHead({
  noscript: [
    {
      key: 'cu-footer-dir',
      innerHTML: '<style>.cu-footer__list{display:flex!important}</style>',
    },
  ],
})

// Internal routes only: the external links have their own icon row above.
const footerSections = computed(() =>
  NAV_SECTIONS.map(section => ({
    ...section,
    entries: section.entries.filter(entry => entry.to),
  }))
)
</script>

<style lang="scss" scoped>
// The footer is a permanently-dark brand band in BOTH themes. All colors are
// hardcoded here (not theme tokens) so the light theme can't repaint the
// white-on-navy text — same rationale as the old scoped override, kept.
$ink: #ffffff;
$muted: rgba(255, 255, 255, 0.6);
$faint: rgba(255, 255, 255, 0.5);
$line: rgba(255, 255, 255, 0.09);
$teal: #4dd0e1;

.cu-footer.v-footer {
  display: block;
  padding: 0;
  background-color: #0a0e1a;
  color: $ink;

  // Signature: a single hairline top rule that fades a teal accent out from the
  // left, echoing the site's hero gradients. One accent, nothing else shouts.
  border-top: 1px solid transparent;
  border-image: linear-gradient(
      90deg,
      rgba(77, 208, 225, 0.55) 0%,
      rgba(77, 208, 225, 0.12) 22%,
      rgba(255, 255, 255, 0.06) 55%,
      transparent 100%
    )
    1;
}

.cu-footer__inner {
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 40px 24px 20px;
}

// ── Top zone: brand rail + directory ──────────────────────────────────────
.cu-footer__top {
  display: grid;
  grid-template-columns: minmax(0, 240px) 1fr;
  gap: 40px;
}

.cu-footer__brand {
  min-width: 0;
}

.cu-footer__logo {
  display: inline-flex;

  img {
    height: 26px;
    width: auto;
  }
}

.cu-footer__tagline {
  margin: 14px 0 18px;
  max-width: 30ch;
  color: $muted;
  font-size: 0.82rem;
  line-height: 1.55;
}

.cu-footer__share {
  margin-bottom: 8px;
}

// Every action of the rail under the share button is the same row: an 18px teal icon, 8px, the
// label in white at 0.9rem/600, 44px tall to tap, starting on the rail's edge. Three components
// draw it (the install action, the ad-free link, the feedback links) and until 2026-11-30 each
// brought its own: the install action was a text button in capitals whose icon sat 16px in
// from every other row, the ad-free link was lighter and tighter. One definition, so the
// icons share a column and the labels share another.
@mixin footer-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  color: $ink;
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.35;
  text-decoration: none;
  text-align: start;

  .v-icon {
    flex: 0 0 auto;
    color: $teal;
  }
  &:hover {
    text-decoration: var(--cu-link-hover, underline);
  }
  &:focus-visible {
    outline: 2px solid $teal;
    outline-offset: 2px;
  }
}

.cu-footer__actions {
  display: grid;
  justify-items: start;

  :deep(.pwa-install-action__row),
  :deep(.ad-free-link__a) {
    @include footer-row;
  }

  // The note the install action opens (how to add the site on iOS) is the tagline's voice.
  :deep(.pwa-install-action p) {
    margin: 0 0 8px;
    max-width: 30ch;
    color: $muted;
    font-size: 0.82rem;
  }
}

// The suggestion box: the same rows under a quiet question, in the tagline's muted ink.
.cu-footer__feedback {
  display: grid;
  justify-items: start;
  margin: 8px 0 12px;
}
.cu-footer__feedback-title {
  margin: 0;
  color: $muted;
  font-size: 0.82rem;
}
.cu-footer__feedback-link {
  @include footer-row;
}

.cu-footer__social {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  margin-left: -6px; // pull the icon-button padding back to the rail edge
}

.cu-footer__social-btn {
  color: rgba(255, 255, 255, 0.72);

  &:hover {
    color: $teal;
  }
}

// ── Directory ─────────────────────────────────────────────────────────────
// Explicit column counts (not auto-fill) so the 11 sections stay balanced:
// 6 columns fills two near-full rows (6 + 5) with no orphaned single-section
// row, and the count steps down cleanly with width.
.cu-footer__dir {
  display: grid;
  min-width: 0;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px 20px;
  // Long labels must still fit their column when browser text is enlarged.
  overflow-wrap: anywhere;
}

@media (min-width: 600px) {
  .cu-footer__dir {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  .cu-footer__dir {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    column-gap: 24px;
  }
}

.cu-footer__col {
  min-width: 0;
}

.cu-footer__heading {
  margin: 0 0 10px;
  color: $faint;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.cu-footer__toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: 48px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-align: start;
  text-transform: inherit;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid $teal;
    outline-offset: 2px;
    border-radius: 4px;
    color: $ink;
  }
}

.cu-footer__list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cu-footer__link {
  display: inline-block;
  max-width: 100%;
  color: $muted;
  font-size: 0.8125rem;
  line-height: 1.35;
  text-decoration: none;
  transition: color 0.18s ease;

  &:hover {
    color: $ink;
  }

  &:focus-visible {
    outline: 2px solid $teal;
    outline-offset: 2px;
    border-radius: 4px;
    color: $ink;
  }
}

// ── Bottom bar ────────────────────────────────────────────────────────────
.cu-footer__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 20px;
  margin-top: 32px;
  padding-top: 18px;
  border-top: 1px solid $line;
  font-size: 0.75rem;
}

.cu-footer__meta {
  display: flex;
  align-items: center;
  gap: 10px;
  color: $faint;
}

.cu-footer__dot {
  color: rgba(255, 255, 255, 0.3);
}

// Es la única forma de volver a abrir el consentimiento: 44 px de alto para el dedo (medía 18).
.cu-footer__cookies {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0;
  border: none;
  background: none;
  color: $muted;
  font: inherit;
  cursor: pointer;
  transition: color 0.18s ease;

  &:hover {
    color: $ink;
  }

  &:focus-visible {
    outline: 2px solid $teal;
    outline-offset: 2px;
    border-radius: 4px;
    color: $ink;
  }
}

.cu-footer__credits {
  margin: 0;
  color: $faint;

  a {
    color: rgba(255, 255, 255, 0.78);
    text-decoration: none;

    &:hover {
      color: $ink;
      text-decoration: var(--cu-link-hover, underline);
    }
  }
}

// ── Responsive ────────────────────────────────────────────────────────────
// Below md the rail stops sitting beside the directory — it stacks on top and
// the directory reflows into its own auto-fill grid underneath.
@media (max-width: 959.98px) {
  .cu-footer__top {
    grid-template-columns: 1fr;
    gap: 32px;
  }
}

@media (max-width: 599.98px) {
  .cu-footer__inner {
    padding: 32px 16px 18px;
  }

  // The nine channels fit one row on a phone. At their fixed 40px they needed 376 of the 364
  // the rail has at 390, so the last icon wrapped to a row of its own and pushed the directory
  // 42px down. They share the row's width instead (40.4px each at 390, 33 at 320) and keep
  // their 40px height.
  .cu-footer__social {
    flex-wrap: nowrap;
    gap: 0;
  }

  .cu-footer__social-btn {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    max-width: 44px;
  }

  // One column of closed sections: a heading per row, its links one tap away.
  .cu-footer__dir {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }

  .cu-footer__col {
    border-bottom: 1px solid $line;
  }

  .cu-footer__heading {
    display: flex;
    align-items: center;
    min-height: 48px;
    margin: 0;
  }

  .cu-footer__list {
    display: none;
    padding-bottom: 14px;
  }

  .cu-footer__list--open {
    display: flex;
  }

  .cu-footer__link {
    padding-block: 5px;
  }

  .cu-footer__bar {
    justify-content: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cu-footer__link,
  .cu-footer__cookies,
  .cu-footer__social-btn {
    transition: none;
  }
}
</style>

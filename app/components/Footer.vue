<template>
  <VFooter class="cu-footer">
    <!-- `google-side-rail-overlap="false"`: el riel lateral de Auto Ads (formato superpuesto, sólo
         en pantallas anchas) se pegaba al borde derecho ENCIMA de las columnas del directorio, en
         gris mientras cargaba (reportado el 1/12/2026). Es el atributo que documenta Google para
         que un riel no tape una sección (support.google.com/adsense/answer/16531757). Va en el
         contenedor centrado y no en el <footer> a todo el ancho: con el ancho entero el riel no
         encuentra lugar al llegar al pie y aparece y desaparece al scrollear. -->
    <div class="cu-footer__inner" google-side-rail-overlap="false">
      <!-- Top zone: a fixed brand rail beside the dense link directory. This
           two-column split is what replaces the old full-width stacked blocks
           (copyright / icon strip / sitemap / credits), each of which used to
           claim its own row and blow the footer up vertically. -->
      <div class="cu-footer__top">
        <!-- Brand rail: identity + the "connect with us" cluster that drives
             referral traffic and backlinks. -->
        <div class="cu-footer__brand">
          <div class="cu-footer__identity">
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
            <div class="cu-footer__cta">
              <ShareButtons label variant="tonal" color="rgb(var(--v-theme-on-surface))" />
              <!-- What else a visitor can do from any page, as one list with the rows below it:
                   install the site, browse without ads (hidden for a donor). Each comes from its own
                   component and all three draw the same row (`footer-row`, in the styles). -->
              <div class="cu-footer__actions">
                <AdFreeLink placement="footer" />
                <!-- Last: it arrives on hydration, and nothing of this list should move when it does. -->
                <ClientOnly><PwaInstallAction row /></ClientOnly>
              </div>
            </div>
          </div>

          <!-- The suggestion box, the bug report and what was already fixed, from every page. Links
               with a button's face (they work without JS, no modal). -->
          <div class="cu-footer__feedback" @click="onDirectoryClick">
            <p class="cu-footer__feedback-title">{{ fbT('footer.title') }}</p>
            <div class="cu-footer__feedback-links">
              <VBtn
                v-for="action in feedbackActions"
                :key="action.key"
                :href="localePath(action.to) + action.suffix"
                :prepend-icon="action.icon"
                :data-cta="action.cta"
                variant="outlined"
                class="text-none cu-footer__feedback-btn"
              >
                {{ fbT(`footer.${action.key}`) }}
              </VBtn>
            </div>
          </div>

          <!-- External + connect channels. Native title + aria-label instead of
               VTooltip: avoids empty role=tooltip overlays that fail the
               aria-tooltip-name audit. -->
          <nav class="cu-footer__social" :aria-label="$t('search.section.connect')">
            <VBtn
              v-for="link in socialLinks"
              :key="link.key"
              v-bind="link.to ? { to: localePath(link.to) } : linkAttrs(link.href)"
              :aria-label="socialLabel(link)"
              :title="socialLabel(link)"
              icon
              size="small"
              variant="text"
              class="cu-footer__social-btn"
            >
              <VIcon size="20">{{ link.icon }}</VIcon>
            </VBtn>
          </nav>
        </div>

        <!-- Link directory: a few picked pages per NAV_SECTIONS section, and a link to the rest of
             that section on its own page, /paginas/<tema> (utils/footerNav.ts says why and how they are picked:
             printing all 279 entries made the footer 5,578 px tall and nobody navigated with it).
             Plain anchors + one delegated click handler, not NuxtLink: see utils/spaLinks.ts. -->
        <!-- En el teléfono las secciones son un acordeón de Vuetify CERRADO (regla del sitio:
             todo plegable es un VExpansionPanel). El servidor dibuja siempre las columnas, que
             bajo 600 px muestran sólo los títulos hasta hidratar; ahí el acordeón las reemplaza
             con los enlaces en el HTML (`eager`). Sin JavaScript el <noscript> del head (useHead,
             abajo) deja las columnas abiertas. -->
        <nav class="cu-footer__dir-nav" :aria-label="$t('nav.sitemap')" @click="onDirectoryClick">
          <VExpansionPanels
            v-if="compact"
            v-model="openSections"
            multiple
            flat
            bg-color="transparent"
            class="cu-footer__panels"
          >
            <VExpansionPanel
              v-for="section in footerSections"
              :key="section.id"
              :value="section.id"
              eager
            >
              <VExpansionPanelTitle class="cu-footer__panel-title">
                {{ $t(section.titleKey) }}
              </VExpansionPanelTitle>
              <VExpansionPanelText>
                <ul class="cu-footer__list cu-footer__list--panel cu-list-reset">
                  <li v-for="entry in section.entries" :key="entry.to">
                    <a
                      :href="localePath(entry.to as string)"
                      class="cu-footer__link"
                      :data-cta="entry.to === '/mapa-del-sitio' ? 'footer-sitemap' : undefined"
                    >
                      {{ $t(entry.labelKey) }}
                    </a>
                  </li>
                  <li v-if="section.seeAll">
                    <a
                      :href="seeAllHref(section.id)"
                      class="cu-footer__more"
                      :aria-label="seeAllLabel(section)"
                      data-cta="footer-see-all"
                    >
                      {{ fbT('footer.seeAll', { n: section.total }) }}
                      <VIcon size="16" aria-hidden="true">mdi-arrow-right</VIcon>
                    </a>
                  </li>
                </ul>
              </VExpansionPanelText>
            </VExpansionPanel>
          </VExpansionPanels>
          <div v-else class="cu-footer__dir">
            <div v-for="section in footerSections" :key="section.id" class="cu-footer__col">
              <h2 class="cu-eyebrow cu-footer__heading">{{ $t(section.titleKey) }}</h2>
              <ul class="cu-footer__list cu-list-reset">
                <li v-for="entry in section.entries" :key="entry.to">
                  <a
                    :href="localePath(entry.to as string)"
                    class="cu-footer__link"
                    :data-cta="entry.to === '/mapa-del-sitio' ? 'footer-sitemap' : undefined"
                  >
                    {{ $t(entry.labelKey) }}
                  </a>
                </li>
                <li v-if="section.seeAll">
                  <a
                    :href="seeAllHref(section.id)"
                    class="cu-footer__more"
                    :aria-label="seeAllLabel(section)"
                    data-cta="footer-see-all"
                  >
                    {{ fbT('footer.seeAll', { n: section.total }) }}
                    <VIcon size="16" aria-hidden="true">mdi-arrow-right</VIcon>
                  </a>
                </li>
              </ul>
            </div>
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
          <span class="cu-footer__dot" aria-hidden="true">·</span>
          <a
            :href="localePath(WITHDRAWAL_PATH)"
            class="cu-footer__cookies"
            data-cta="withdrawal_footer"
          >
            <span lang="es" translate="no">{{ WITHDRAWAL_LABEL }}</span>
          </a>
        </div>

        <!-- One message per sentence, with the names as slots: each language puts them where its
             grammar needs them. `scope="global"` because this component also has a local one. -->
        <div class="cu-footer__credits">
          <i18n-t keypath="footerMadeBy" tag="p" scope="global">
            <template #heart>
              <VIcon color="#ff5c72" size="14">mdi-heart</VIcon>
            </template>
            <template #author>
              <a
                href="https://www.linkedin.com/in/eduardo-airaudo/"
                target="_blank"
                rel="noopener noreferrer"
                >Eduardo Airaudo</a
              >
            </template>
          </i18n-t>
          <i18n-t keypath="footerTestedBy" tag="p" scope="global">
            <template #tester>
              <a
                href="https://www.linkedin.com/in/reginascagliotti/"
                target="_blank"
                rel="noopener noreferrer"
                >Regina Scagliotti</a
              >
            </template>
          </i18n-t>
        </div>
      </div>
    </div>
  </VFooter>
</template>

<script setup lang="ts">
import { NAV_SECTIONS } from '~/utils/siteNav'
import { footerSections as pickFooterSections, type FooterSection } from '~/utils/footerNav'
import { sitePagesPath } from '~/utils/sitePages'
import { INSTAGRAM_URL, TIKTOK_URL, YOUTUBE_CHANNEL_URL } from '~/utils/organizationProfiles'
import { createSpaLinkHandler } from '~/utils/spaLinks'
import { siteFeedbackMessages } from '~/utils/siteFeedbackMessages'
import { WITHDRAWAL_LABEL, WITHDRAWAL_PATH } from '~/utils/withdrawal'

/** The same breakpoint the stylesheet folds the directory at. */
const FOOTER_COMPACT_QUERY = '(max-width: 599.98px)'

const localePath = useLocalePath()
const { t } = useI18n()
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

// `?tipo=bug` preselects the report on the form of /contacto. The changelog goes last: what was
// already fixed, in sight of whoever is about to report it.
const feedbackActions = [
  {
    key: 'suggest',
    to: '/contacto',
    suffix: '#sugerencias',
    icon: 'mdi-lightbulb-on-outline',
    cta: 'footer_suggest',
  },
  {
    key: 'bug',
    to: '/contacto',
    suffix: '?tipo=bug#sugerencias',
    icon: 'mdi-bug-outline',
    cta: 'footer_bug',
  },
  {
    key: 'changelog',
    to: '/novedades',
    suffix: '',
    icon: 'mdi-update',
    cta: 'footer_changelog',
  },
] as const

// The "connect with us" cluster. Internal entries carry `to`; external ones
// carry `href`. Order runs share-adjacent (API, dev channels) → social reach.
// A name that reads the same in every language carries a literal `label` instead of a `labelKey`:
// a message key has to exist in all 41 locale files, and machine translation renames brands
// ("Discord" came back as "Discorde" in French).
type SocialLink = {
  key: string
  icon: string
  to?: string
  href?: string
  label?: string
  labelKey?: string
}
const socialLabel = (link: SocialLink) => link.label ?? t(link.labelKey!)
const socialLinks: readonly SocialLink[] = [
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
  { key: 'youtube', href: YOUTUBE_CHANNEL_URL, label: 'YouTube', icon: 'mdi-youtube' },
  { key: 'instagram', href: INSTAGRAM_URL, label: 'Instagram', icon: 'mdi-instagram' },
  { key: 'tiktok', href: TIKTOK_URL, label: 'TikTok', icon: '$tiktok' },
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
]

// The directory folds on phones (see the template). `compact` starts false so the server and the
// first client render agree; the media query decides after mount and follows a rotation.
const compact = ref(false)
const openSections = ref<string[]>([])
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

// A few picked pages per section; the rest are one click away on the section's own page,
// /paginas/<tema> (utils/sitePages.ts). Internal routes only: the external links have their own
// icon row above.
const footerSections = pickFooterSections(NAV_SECTIONS)
const seeAllHref = (id: string) => localePath(sitePagesPath(id))
const seeAllLabel = (section: FooterSection) =>
  fbT('footer.seeAllLabel', { n: section.total, section: t(section.titleKey) })
</script>

<style lang="scss" scoped>
// The footer follows the theme like the rest of the page. Until 2026-12-27 it was navy in both:
// under a light page it read as a page that had half loaded. What the two themes need different
// (the ground, two opacities, the accent) is in the custom properties below; the rest is the
// theme's own ink at some alpha. tests/unit/footerTheme.test.ts keeps fixed colours out.
$ink: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity));
$muted: rgba(var(--v-theme-on-surface), var(--cu-footer-muted));
$faint: rgba(var(--v-theme-on-surface), var(--cu-footer-faint));
$line: rgba(var(--v-border-color), 0.09);
$teal: var(--cu-footer-accent);

.cu-footer.v-footer {
  // White like the site bar, one step up from the page's grey.
  --cu-footer-muted: var(--v-medium-emphasis-opacity);
  --cu-footer-faint: 0.66;
  --cu-footer-accent: var(--cu-info-ink);
  --cu-footer-rule-end: rgba(var(--v-border-color), var(--v-border-opacity));

  display: block;
  padding: 0;
  background-color: rgb(var(--v-theme-surface));
  color: $ink;

  // Signature: a single hairline top rule that fades a teal accent out from the
  // left, echoing the site's hero gradients. One accent, nothing else shouts.
  border-top: 1px solid transparent;
  border-image: linear-gradient(
      90deg,
      color-mix(in srgb, #{$teal} 55%, transparent) 0%,
      color-mix(in srgb, #{$teal} 12%, transparent) 22%,
      rgba(var(--v-border-color), 0.06) 55%,
      var(--cu-footer-rule-end) 100%
    )
    1;
}

.cu-footer.v-footer.v-theme--dark {
  --cu-footer-muted: 0.6;
  --cu-footer-faint: 0.5;
  --cu-footer-accent: #4dd0e1;
  --cu-footer-rule-end: transparent;

  background-color: rgb(var(--v-theme-background));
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
    filter: var(--cu-logo-filter);
  }
}

.cu-footer__tagline {
  margin: 14px 0 18px;
  max-width: 30ch;
  color: $muted;
  font-size: var(--cu-font-meta);
  line-height: 1.55;
}

// Share, browse without ads and install: side by side where they fit, one under the other in the
// desktop rail. `actions` is only the scope of its rows' styles.
.cu-footer__cta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
}

// Every action of the rail under the share button is the same row: an 18px teal icon, 8px, the
// label in full ink at 0.9rem/600, 44px tall to tap, starting on the rail's edge. Two components
// draw it (the install action and the ad-free link) and until 2026-11-30 each brought
// its own: the install action was a text button in capitals whose icon sat 16px in from every
// other row, the ad-free link was lighter and tighter. One definition, so the icons share a column
// and the labels share another.
@mixin footer-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  color: $ink;
  font-size: var(--cu-font-list);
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
  display: contents;

  :deep(.pwa-install-action__row),
  :deep(.ad-free-link__a) {
    @include footer-row;
  }

  // The note the install action opens (how to add the site on iOS) is the tagline's voice.
  :deep(.pwa-install-action p) {
    margin: 0 0 8px;
    max-width: 30ch;
    color: $muted;
    font-size: var(--cu-font-meta);
  }
}

// The suggestion box: a question and its answers as outlined buttons. As bare rows, with the
// question right on top of them, they did not read as something to press (the owner, 2026-12-27).
.cu-footer__feedback {
  display: grid;
  gap: 12px;
  margin: 20px 0;
}
.cu-footer__feedback-title {
  margin: 0;
  color: $ink;
  font-size: var(--cu-font-list);
  font-weight: 600;
  line-height: 1.35;
}
// Each button grows to fill its line, so whatever fits side by side (it changes with the language
// and the width) both edges stay straight.
.cu-footer__feedback-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.cu-footer__feedback-btn {
  flex: 1 1 auto;
  max-width: 100%;
  min-height: 44px;
  border-color: color-mix(in srgb, #{$teal} 75%, transparent);
  color: $ink;
  font-size: var(--cu-font-list);
  letter-spacing: normal;

  :deep(.v-icon) {
    color: $teal;
  }
}

.cu-footer__social {
  display: flex;
  flex-wrap: wrap;
  margin-left: -6px; // pull the icon-button padding back to the rail edge
}

.cu-footer__social-btn {
  color: rgba(var(--v-theme-on-surface), 0.72);

  &:hover {
    color: $teal;
  }
}

// ── Directory ─────────────────────────────────────────────────────────────
// Explicit column counts (not auto-fill) so the 12 sections stay balanced:
// 6 columns fill two full rows, 4 fill three, and the count steps down cleanly
// with width. Each column is at most six links plus its "see all" row
// (utils/footerNav.ts), so every row of sections is about the same height.
.cu-footer__dir-nav {
  min-width: 0;
}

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

.cu-footer__list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.cu-footer__link {
  display: inline-block;
  max-width: 100%;
  color: $muted;
  font-size: var(--cu-font-meta);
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

// The way to the rest of the section: brighter than the links, the accent only on its arrow, which
// steps forward on hover (row links carry no underline on this site; the arrow is the affordance).
// Twelve of them in teal made the directory shout.
.cu-footer__more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: rgba(var(--v-theme-on-surface), 0.82);
  font-size: var(--cu-font-meta);
  font-weight: 600;
  line-height: 1.35;
  text-decoration: none;

  .v-icon {
    color: $teal;
    transition: transform 0.18s ease;
  }
  &:hover {
    color: $ink;
    .v-icon {
      transform: translateX(2px);
    }
  }
  &:focus-visible {
    outline: 2px solid $teal;
    outline-offset: 2px;
    border-radius: 4px;
  }
}

// ── Bottom bar ────────────────────────────────────────────────────────────
.cu-footer__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 20px;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid $line;
  font-size: 0.75rem;
}

.cu-footer__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 10px;
  color: $faint;
}

.cu-footer__dot {
  color: rgba(var(--v-theme-on-surface), 0.3);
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
  color: $faint;
  text-align: end;

  p {
    margin: 0;
  }

  a {
    color: rgba(var(--v-theme-on-surface), 0.78);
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
    gap: 24px;
  }

  // The bar can wrap from here down, and then the credits start their own row.
  .cu-footer__credits {
    text-align: start;
  }
}

// Stacked, the rail has the whole width: who we are on the left half, what a visitor can tell us on
// the right one, which starts on the third of the directory's four columns (the same 20px gap).
// In one column it left more than half of the footer's first screen empty.
@media (min-width: 600px) and (max-width: 959.98px) {
  .cu-footer__brand {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px 20px;
  }

  .cu-footer__feedback {
    align-content: start;
    margin: 0 0 8px;
  }

  .cu-footer__social {
    grid-column: 1 / -1;
  }
}

@media (max-width: 599.98px) {
  .cu-footer__inner {
    padding: 24px 16px 18px;
  }

  // The suggestion takes a line and the two short labels share the next one from 360px on: at
  // Vuetify's 16px of padding they needed 358 of the 343px a 375px phone has.
  .cu-footer__feedback-btn {
    padding-inline: 8px;

    &:first-child {
      flex-basis: 100%;
    }
  }

  // The nine channels fit one row on a phone. At their fixed 40px they needed 376 of the 364
  // the rail has at 390, so the last icon wrapped to a row of its own and pushed the directory
  // 42px down. They share the row's width instead (40.4px each at 390, 33 at 320) and keep
  // their 40px height.
  .cu-footer__social {
    flex-wrap: nowrap;
  }

  .cu-footer__social-btn {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    max-width: 44px;
  }

  // Before hydration the server's columns show only their headings, one per row, the height of
  // the closed accordion that replaces them; the lists wait for the accordion.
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
    min-height: 52px;
    margin: 0;
  }

  .cu-footer__dir .cu-footer__list {
    display: none;
  }

  .cu-footer__link,
  .cu-footer__more {
    padding-block: 5px;
  }

  .cu-footer__bar {
    justify-content: flex-start;
  }
}

// The accordion keeps the site's panel look (assets/css/collapsibles.css); the footer only supplies
// its own ground and a quieter heading.
.cu-footer__panels {
  --cu-panel-line: #{$line};
}

.cu-footer__panel-title {
  color: rgba(var(--v-theme-on-surface), 0.78);
  font-size: 0.875rem;
}

.cu-footer__list--panel {
  gap: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .cu-footer__more .v-icon,
  .cu-footer__link,
  .cu-footer__cookies,
  .cu-footer__social-btn {
    transition: none;
  }
}
</style>

<!--
THESIS: Alguien buscó el nombre de una app uruguaya (o llegó desde la lista) y quiere saber qué es,
cómo se usa y si le sirve, sin salir del sitio: capturas, los pasos en orden, qué ofrece, para quién,
el precio si el proyecto lo publica y de dónde sale lo de "hecho en Uruguay", con las fuentes fechadas.
FIRST VIEWPORT: Migas, nombre (H1), la frase de qué hace, botones para abrirla y la captura.
FORM: Lectura. Datos de /api/apps-hechas/<slug> (colección `hechasenuyapps`); capturas del job
`currency-apps-uy`. Oculta o inexistente → 404; base caída → 503; web caída hace más de 14 días →
aviso + noindex.
-->
<template>
  <VContainer v-if="app" class="af-page py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Apps hechas en Uruguay', to: localePath(BASE_PATH) },
        { title: app.name, disabled: true },
      ]"
      class="px-0 pb-2"
    />

    <header class="af-header">
      <div class="af-header__text">
        <p class="af-eyebrow">{{ categoryLabel }}</p>
        <h1 class="af-title" translate="no">{{ app.name }}</h1>
        <p class="af-tagline">{{ capitalize(app.tagline) }}</p>
        <p class="af-lead">{{ app.what }}</p>
        <ul class="af-chips" aria-label="Dónde se usa">
          <li v-for="platform in app.platforms" :key="platform" class="af-chip">
            <VIcon size="14" aria-hidden="true">{{ HECHAS_EN_UY_PLATFORM_ICONS[platform] }}</VIcon>
            {{ HECHAS_EN_UY_PLATFORM_LABELS[platform] }}
          </li>
        </ul>
        <div class="af-actions">
          <VBtn
            v-for="(link, index) in links.site"
            :key="link.href"
            :href="link.href"
            target="_blank"
            rel="noopener"
            color="primary"
            :variant="index === 0 ? 'flat' : 'tonal'"
            :prepend-icon="link.icon"
            :aria-label="link.ariaLabel"
          >
            {{ link.label }}
          </VBtn>
          <VBtn
            v-for="link in links.stores"
            :key="link.href"
            :href="link.href"
            target="_blank"
            rel="noopener noreferrer nofollow"
            color="primary"
            :variant="links.site.length ? 'tonal' : 'flat'"
            :prepend-icon="link.icon"
            :aria-label="link.ariaLabel"
          >
            {{ link.label }}
          </VBtn>
        </div>
      </div>
    </header>

    <VAlert v-if="app.stale" type="warning" variant="tonal" class="af-block">
      La web de {{ app.name }} no contesta hace más de dos semanas. Puede que el proyecto haya
      cambiado de dirección o que ya no esté disponible.
    </VAlert>

    <section v-if="desktopShot || mobileShot" class="af-shots" aria-label="Capturas">
      <figure v-if="desktopShot" class="af-shot af-shot--desktop">
        <img
          :src="desktopShot.src"
          :alt="desktopShot.alt"
          :width="desktopShot.w"
          :height="desktopShot.h"
          fetchpriority="high"
          decoding="async"
        />
        <figcaption>En la computadora</figcaption>
      </figure>
      <figure v-if="mobileShot" class="af-shot af-shot--mobile">
        <img
          :src="mobileShot.src"
          :alt="mobileShot.alt"
          :width="mobileShot.w"
          :height="mobileShot.h"
          loading="lazy"
          decoding="async"
        />
        <figcaption>En el celular</figcaption>
      </figure>
    </section>

    <section v-if="app.howItWorks.length" class="af-block" aria-labelledby="af-como">
      <h2 id="af-como" class="af-section-title">Cómo funciona</h2>
      <StepList :steps="app.howItWorks" title-tag="h3" />
    </section>

    <section v-if="app.features.length" class="af-block" aria-labelledby="af-ofrece">
      <h2 id="af-ofrece" class="af-section-title">Qué ofrece</h2>
      <ul class="af-features">
        <li v-for="feature in app.features" :key="feature">
          <VIcon size="18" color="primary" aria-hidden="true">mdi-check-circle-outline</VIcon>
          <span>{{ feature }}</span>
        </li>
      </ul>
    </section>

    <section class="af-block af-facts" aria-labelledby="af-datos">
      <h2 id="af-datos" class="af-section-title">En pocas palabras</h2>
      <dl class="af-facts__list">
        <div v-if="app.audience">
          <dt>Para quién es</dt>
          <dd>{{ app.audience }}</dd>
        </div>
        <div>
          <dt>Precio</dt>
          <dd>{{ app.price ?? 'El proyecto no publica un precio.' }}</dd>
        </div>
        <div v-if="app.publisher">
          <dt>Lo publica</dt>
          <dd>{{ app.publisher }}.</dd>
        </div>
        <div>
          <dt>Hecho en Uruguay</dt>
          <dd>
            {{ app.origin }}
            <span class="af-muted">{{ ORIGIN_EXPLAINED[app.uruguayBy] }}</span>
          </dd>
        </div>
        <div v-if="app.note">
          <dt>A tener en cuenta</dt>
          <dd>{{ app.note }}</dd>
        </div>
      </dl>
    </section>

    <FaqSection
      v-if="faqItems.length"
      :items="faqItems"
      :heading="`Preguntas sobre ${app.name}`"
      :expanded="true"
    />

    <section class="af-block" aria-labelledby="af-fuentes">
      <h2 id="af-fuentes" class="af-section-title">De dónde sale esta ficha</h2>
      <p class="af-muted">
        La escribimos con lo que dice el propio proyecto, en estas páginas. Revisada el
        {{ usefulAppsLongDate(app.verifiedAt) }}.
      </p>
      <ul class="af-sources">
        <li v-for="source in app.sources" :key="source.url">
          <a :href="source.url" target="_blank" rel="noopener">{{ source.label }}</a>
          <span class="af-muted"> · leída el {{ usefulAppsLongDate(source.readAt) }}</span>
        </li>
      </ul>
    </section>

    <section v-if="related.length" class="af-block" aria-labelledby="af-otras">
      <h2 id="af-otras" class="af-section-title">Otras apps hechas en Uruguay</h2>
      <ul class="af-related">
        <li v-for="item in related" :key="item.id">
          <NuxtLink :to="localePath(`${BASE_PATH}/${item.id}`)" class="af-related__link">
            <span class="af-related__name" translate="no">{{ item.name }}</span>
            <span class="af-related__tag">{{ item.tagline }}</span>
          </NuxtLink>
        </li>
      </ul>
      <VBtn
        :to="localePath(BASE_PATH)"
        variant="text"
        color="primary"
        prepend-icon="mdi-arrow-left"
      >
        Ver todas
      </VBtn>
    </section>

    <section class="af-block" aria-labelledby="af-corregir">
      <h2 id="af-corregir" class="af-section-title">¿Es tuya y algo está mal?</h2>
      <p class="af-muted">
        Contanos qué cambió y lo revisamos en tu web. Si preferís que no aparezca, también.
      </p>
      <SurfaceCard class="af-form">
        <FeedbackForm embedded lock-kind initial-kind="suggestion" anchor-id="corregir-ficha" />
      </SurfaceCard>
    </section>

    <div class="af-share">
      <ShareButtons :text="`${app.name}: ${app.tagline}`" variant="tonal" color="primary" />
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import {
  HECHAS_EN_UY_CATEGORIES,
  HECHAS_EN_UY_PLATFORM_ICONS,
  HECHAS_EN_UY_PLATFORM_LABELS,
  type HechaEnUyOrigin,
  type HechaEnUyPublic,
  hechasEnUyLinks,
} from '~/utils/appsHechasEnUruguay'
import { fichaAppNode, fichaDescription, fichaRelated, fichaTitle } from '~/utils/appsHechasFicha'
import type { FaqItem } from '~/utils/faqAnswers'
import { usefulAppsLongDate } from '~/utils/usefulAppsStores'

const SITE = 'https://cambio-uruguay.com'
const BASE_PATH = '/apps-hechas-en-uruguay'

const route = useRoute()
const localePath = useLocalePath()
const rawSlug = String(route.params.slug ?? '')
const slug = rawSlug
  .trim()
  .replace(/^\/+|\/+$/g, '')
  .toLowerCase()

// `/apps-hechas-en-uruguay/Subtitio/` y `/subtitio` son la misma ficha: una sola URL.
if (rawSlug !== slug) {
  await navigateTo(localePath(`${BASE_PATH}/${slug}`), { redirectCode: 301 })
}

const { data: app, error } = await useFetch<HechaEnUyPublic>(`/api/apps-hechas/${slug}`, {
  key: `apps-hechas-${slug}`,
})
if (error.value || !app.value) {
  const status = error.value?.statusCode === 503 ? 503 : 404
  throw createError({
    statusCode: status,
    statusMessage: status === 503 ? 'No pudimos cargar la ficha' : 'No existe esa app',
    fatal: true,
  })
}

// Los vecinos salen de la misma lista que el índice (cacheada en el borde).
const { data: list } = await useFetch<{ items: HechaEnUyPublic[]; unavailable: boolean }>(
  '/api/apps-hechas',
  { key: 'apps-hechas', default: () => ({ items: [], unavailable: false }) }
)

const ORIGIN_EXPLAINED: Record<HechaEnUyOrigin, string> = {
  'hecha-por-uruguayos': 'Lo dice el propio proyecto.',
  'domicilio-en-uruguay': 'Lo ubica en Uruguay su propia fuente.',
  'para-uruguay': 'Está hecha para el mercado uruguayo; la fuente no dice quién la hace.',
  hilo: 'La fuente no dice de dónde es.',
}

const categoryLabel = computed(
  () => HECHAS_EN_UY_CATEGORIES.find(c => c.id === app.value!.category)?.label ?? ''
)
const links = computed(() => hechasEnUyLinks(app.value!))
const desktopShot = computed(() => app.value!.shots.find(s => s.kind === 'desktop') ?? null)
const mobileShot = computed(() => app.value!.shots.find(s => s.kind === 'mobile') ?? null)
const related = computed(() => fichaRelated(app.value!, list.value?.items ?? [], 4))
const faqItems = computed<FaqItem[]>(() =>
  app.value!.faq.map((item, index) => ({
    id: `faq-${index + 1}`,
    question: item.q,
    answer: item.a,
  }))
)

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Literal y absoluta, nunca armada con localePath: las copias /en/ y /pt/ apuntan a la española.
const canonicalUrl = `${SITE}${BASE_PATH}/${slug}`
const title = fichaTitle(app.value)
const description = fichaDescription(app.value)
// La captura de escritorio es la imagen al compartir. Con `defineOgImage({ url })`, como los avisos
// de autos: un `ogImage` en useSeoMeta lo pisa nuxt-og-image con su tarjeta por defecto.
if (desktopShot.value) {
  defineOgImage({
    url: desktopShot.value.src,
    width: desktopShot.value.w,
    height: desktopShot.value.h,
  })
} else {
  defineOgImageComponent('Cambio', {
    title: app.value.name,
    subtitle: capitalize(app.value.tagline),
    tag: 'HECHO EN URUGUAY',
  })
}

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
  robots: () => (app.value?.stale ? 'noindex, follow' : undefined),
})

// El FAQPage lo emite FaqSection: no se repite acá.
useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          fichaAppNode(app.value!, canonicalUrl, SITE),
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Cambio Uruguay', item: `${SITE}/` },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Apps hechas en Uruguay',
                item: `${SITE}${BASE_PATH}`,
              },
              { '@type': 'ListItem', position: 3, name: app.value!.name, item: canonicalUrl },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.af-page) :where(p, h1, h2, h3, ul, ol, dl, dd, figure) {
    margin-top: 0;
  }
}
.af-page {
  max-width: 1040px;
}
.af-eyebrow {
  margin-bottom: 8px;
  color: rgb(var(--v-theme-link));
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}
.af-title {
  margin-bottom: 4px;
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  line-height: 1.1;
}
.af-tagline {
  margin-bottom: 12px;
  font-size: 1.25rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.af-lead {
  max-width: 68ch;
  margin-bottom: 16px;
  font-size: 1.075rem;
  line-height: 1.6;
}
.af-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 16px;
  padding: 0;
  list-style: none;
}
.af-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(var(--v-theme-primary), 0.08);
  font-size: 0.8rem;
}
.af-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.af-actions .v-btn {
  min-height: 44px;
}
.af-block {
  margin-top: 40px;
}
.af-section-title {
  margin-bottom: 16px;
  font-size: clamp(1.35rem, 3vw, 1.75rem);
}
.af-shots {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  margin-top: 32px;
}
@media (min-width: 960px) {
  .af-shots {
    grid-template-columns: minmax(0, 3fr) minmax(0, 1fr);
    align-items: start;
  }
}
.af-shot {
  margin: 0;
}
.af-shot img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  box-shadow: 0 12px 32px -20px rgba(0, 0, 0, 0.45);
}
.af-shot--mobile {
  max-width: 280px;
  justify-self: center;
}
.af-shot figcaption {
  margin-top: 6px;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), 0.65);
  text-align: center;
}
.af-features {
  display: grid;
  gap: 10px;
  padding: 0;
  list-style: none;
}
@media (min-width: 720px) {
  .af-features {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.af-features li {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  line-height: 1.5;
}
.af-facts__list {
  display: grid;
  gap: 16px;
}
.af-facts__list dt {
  font-weight: 700;
  margin-bottom: 2px;
}
.af-facts__list dd {
  margin-left: 0;
  line-height: 1.55;
}
.af-muted {
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.af-sources {
  display: grid;
  gap: 6px;
  padding-left: 18px;
}
.af-related {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
  gap: 12px;
  margin-bottom: 8px;
  padding: 0;
  list-style: none;
}
.af-related__link {
  display: flex;
  flex-direction: column;
  gap: 4px;
  height: 100%;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: inherit;
  text-decoration: none;
}
.af-related__link:hover {
  border-color: rgb(var(--v-theme-primary));
}
.af-related__name {
  font-weight: 700;
}
.af-related__tag {
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.af-share {
  margin-top: 40px;
}
</style>

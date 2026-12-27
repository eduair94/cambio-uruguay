<!--
THESIS: Alguien buscó el nombre de una app uruguaya (o llegó desde la lista) y quiere saber qué es,
cómo se usa y si le sirve, sin salir del sitio: capturas, los pasos en orden, qué ofrece, para quién,
el precio si el proyecto lo publica y de dónde sale lo de "hecho en Uruguay", con las fuentes fechadas.
FIRST VIEWPORT: Migas, nombre (H1), la frase de qué hace, botones para abrirla y la captura.
FORM: Lectura. Datos de /api/apps-hechas/<slug> (colección `hechasenuyapps`); capturas del job
`currency-apps-uy`. Un juego cuelga de /juegos-hechos-en-uruguay (migas, vecinos y «Ver todos») y, si
está en Steam, muestra las imágenes, el precio de lista y las reseñas de esa ficha. Oculta o inexistente → 404; base caída → 503; web caída hace más de 14 días →
aviso + noindex.
-->
<template>
  <VContainer v-if="app" class="af-page py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: hub.label, to: localePath(hub.path) },
        { title: app.name, disabled: true },
      ]"
      class="px-0 pb-2"
    />

    <header class="af-header">
      <div class="af-header__text">
        <p class="af-eyebrow">{{ topicLabel }}</p>
        <h1 class="cu-page-title af-title" translate="no">{{ app.name }}</h1>
        <p class="af-tagline">{{ capitalize(fichaTagline(app)) }}</p>
        <p class="af-lead">{{ app.what }}</p>
        <ul class="af-chips" aria-label="Dónde se usa">
          <li v-for="platform in app.platforms" :key="platform" class="af-chip">
            <VIcon size="14" aria-hidden="true">{{ HECHAS_EN_UY_PLATFORM_ICONS[platform] }}</VIcon>
            {{ HECHAS_EN_UY_PLATFORM_LABELS[platform] }}
          </li>
        </ul>
        <div class="af-actions cu-actions">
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
          <ShareButtons :text="`${app.name}: ${fichaTagline(app)}`" />
        </div>
      </div>
    </header>

    <VAlert v-if="app.stale" type="warning" variant="tonal" class="af-block">
      La web de {{ app.name }} no contesta hace más de dos semanas. Puede que el proyecto haya
      cambiado de dirección o que ya no esté disponible.
    </VAlert>

    <section v-if="steamImages.length" class="af-block" aria-label="Imágenes del juego">
      <ul class="af-gallery cu-list-reset" :class="{ 'af-gallery--one': steamImages.length === 1 }">
        <li v-for="(image, index) in steamImages" :key="image.src">
          <button
            type="button"
            class="af-zoom"
            :aria-label="openPhotoLabel(index)"
            @click="openViewer(index)"
          >
            <img
              :src="image.src"
              :alt="image.alt"
              :width="image.w"
              :height="image.h"
              :loading="index < 2 ? 'eager' : 'lazy'"
              :fetchpriority="index === 0 ? 'high' : undefined"
              decoding="async"
              referrerpolicy="no-referrer"
            />
          </button>
        </li>
      </ul>
      <p class="af-muted af-gallery__note">Imágenes de su ficha en Steam.</p>
    </section>
    <section v-else-if="desktopShot || mobileShot" class="af-shots" aria-label="Capturas">
      <figure v-if="desktopShot" class="af-shot af-shot--desktop">
        <button
          type="button"
          class="af-zoom"
          :aria-label="openPhotoLabel(0)"
          @click="openViewer(0)"
        >
          <img
            :src="desktopShot.src"
            :alt="desktopShot.alt"
            :width="desktopShot.w"
            :height="desktopShot.h"
            fetchpriority="high"
            decoding="async"
          />
        </button>
        <figcaption>En la computadora</figcaption>
      </figure>
      <figure v-if="mobileShot" class="af-shot af-shot--mobile">
        <button
          type="button"
          class="af-zoom"
          :aria-label="openPhotoLabel(desktopShot ? 1 : 0)"
          @click="openViewer(desktopShot ? 1 : 0)"
        >
          <img
            :src="mobileShot.src"
            :alt="mobileShot.alt"
            :width="mobileShot.w"
            :height="mobileShot.h"
            loading="lazy"
            decoding="async"
          />
        </button>
        <figcaption>En el celular</figcaption>
      </figure>
    </section>
    <!-- Una captura se toca para leerla: en el teléfono la de escritorio mide un tercio de su ancho. -->
    <MediaPhotoViewer
      v-if="viewerPhotos.length"
      v-model="viewerOpen"
      :photos="viewerPhotos"
      :title="app.name"
      :start-index="viewerStart"
      referrer-policy="no-referrer"
    />

    <section v-if="app.howItWorks.length" class="af-block" aria-labelledby="af-como">
      <h2 id="af-como" class="cu-section-title af-section-title">Cómo funciona</h2>
      <StepList :steps="app.howItWorks" title-tag="h3" />
    </section>

    <section v-if="app.features.length" class="af-block" aria-labelledby="af-ofrece">
      <h2 id="af-ofrece" class="cu-section-title af-section-title">Qué ofrece</h2>
      <ul class="af-features">
        <li v-for="feature in app.features" :key="feature">
          <VIcon size="18" color="primary" aria-hidden="true">mdi-check-circle-outline</VIcon>
          <span>{{ feature }}</span>
        </li>
      </ul>
    </section>

    <section class="af-block af-facts" aria-labelledby="af-datos">
      <h2 id="af-datos" class="cu-section-title af-section-title">En pocas palabras</h2>
      <dl class="af-facts__list">
        <div v-if="app.audience">
          <dt>Para quién es</dt>
          <dd>{{ app.audience }}</dd>
        </div>
        <div>
          <dt>Precio</dt>
          <dd>{{ priceText }}</dd>
        </div>
        <div v-if="release">
          <dt>Lanzamiento</dt>
          <dd>{{ release }}</dd>
        </div>
        <div v-if="reviews">
          <dt>Qué dicen quienes lo jugaron</dt>
          <dd>{{ reviews }}, al {{ steamReadLabel }}.</dd>
        </div>
        <div v-if="app.publisher">
          <dt>Quién lo hace</dt>
          <dd>{{ capitalize(app.publisher) }}.</dd>
        </div>
        <div>
          <dt>Hecho en Uruguay</dt>
          <dd>
            {{ app.origin }}
          </dd>
        </div>
        <div v-if="app.note">
          <dt>A tener en cuenta</dt>
          <dd>{{ app.note }}</dd>
        </div>
      </dl>
    </section>

    <DirectoryInterest
      directory="apps"
      :item="slug"
      :links="[...links.site, ...links.stores].map(link => link.href)"
      section
      class="af-block"
    />

    <FaqSection
      v-if="faqItems.length"
      :items="faqItems"
      :heading="`Preguntas sobre ${app.name}`"
      :expanded="true"
    />

    <section class="af-block" aria-labelledby="af-fuentes">
      <h2 id="af-fuentes" class="cu-section-title af-section-title">De dónde sale esta ficha</h2>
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
      <h2 id="af-otras" class="cu-section-title af-section-title">
        {{ isGame ? 'Otros juegos hechos en Uruguay' : 'Otras apps hechas en Uruguay' }}
      </h2>
      <ul class="af-related">
        <li v-for="item in related" :key="item.id">
          <NuxtLink :to="localePath(`${BASE_PATH}/${item.id}`)" class="af-related__link">
            <span class="af-related__name" translate="no">{{ item.name }}</span>
            <span class="af-related__tag">{{ capitalize(fichaTagline(item)) }}</span>
          </NuxtLink>
        </li>
      </ul>
      <VBtn
        :to="localePath(hub.path)"
        variant="text"
        color="primary"
        class="cu-btn-flush"
        prepend-icon="mdi-arrow-left"
      >
        {{ isGame ? 'Ver todos' : 'Ver todas' }}
      </VBtn>
    </section>

    <section class="af-block" aria-labelledby="af-corregir">
      <h2 id="af-corregir" class="cu-section-title af-section-title">¿Es tuya y algo está mal?</h2>
      <p class="af-muted">
        Contanos qué cambió y lo revisamos en tu web. Si preferís que no aparezca, también.
      </p>
      <SurfaceCard class="af-form">
        <FeedbackForm embedded lock-kind initial-kind="suggestion" anchor-id="corregir-ficha" />
      </SurfaceCard>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import {
  HECHAS_EN_UY_CATEGORIES,
  HECHAS_EN_UY_GENRES,
  HECHAS_EN_UY_PLATFORM_ICONS,
  HECHAS_EN_UY_PLATFORM_LABELS,
  JUEGOS_HECHOS_EN_UY_PATH,
  hechasEnUyLinks,
  hechasEnUyPesos,
  hechasEnUyReviewsLine,
} from '~/utils/appsHechasEnUruguay'
import { STEAM_COVER_SIZE } from '~/utils/appsHechasDirectory'
import {
  type FichaResponse,
  fichaAppNode,
  fichaDescription,
  fichaReleaseLine,
  appsHechasViewerPhotos,
  fichaTagline,
  fichaTitle,
} from '~/utils/appsHechasFicha'
import type { FaqItem } from '~/utils/faqAnswers'
import { usefulAppsLongDate } from '~/utils/usefulAppsStores'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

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

const { data: app, error } = await useFetch<FichaResponse>(`/api/apps-hechas/${slug}`, {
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

const isGame = computed(() => app.value!.category === 'juegos')
/** La lista de la que cuelga la ficha: la de juegos o la de apps. */
const hub = computed(() =>
  isGame.value
    ? { path: JUEGOS_HECHOS_EN_UY_PATH, label: 'Juegos hechos en Uruguay' }
    : { path: BASE_PATH, label: 'Apps hechas en Uruguay' }
)
const topicLabel = computed(() =>
  app.value!.genre
    ? `Juego de ${HECHAS_EN_UY_GENRES.find(g => g.id === app.value!.genre)?.label.toLowerCase()}`
    : (HECHAS_EN_UY_CATEGORIES.find(c => c.id === app.value!.category)?.label ?? '')
)
const links = computed(() => hechasEnUyLinks(app.value!))
const desktopShot = computed(() => app.value!.shots.find(s => s.kind === 'desktop') ?? null)
const mobileShot = computed(() => app.value!.shots.find(s => s.kind === 'mobile') ?? null)
const related = computed(() => app.value!.related)

// Lo que trae la ficha de Steam. Las imágenes son las suyas, enlazadas; el precio es el de lista.
const steam = computed(() => app.value!.steamInfo)
const steamImages = computed(() => {
  const info = steam.value
  if (!info) return []
  if (info.screenshots.length) {
    return info.screenshots.map((src, index) => ({
      src,
      w: 600,
      h: 338,
      alt: `Captura ${index + 1} de ${app.value!.name}`,
    }))
  }
  return info.coverUrl
    ? [{ src: info.coverUrl, ...STEAM_COVER_SIZE, alt: `Portada de ${app.value!.name}` }]
    : []
})

// Las mismas imágenes, en el mismo orden en que están en la página, a pantalla completa.
const { t } = useI18n()
const viewerPhotos = computed(() => appsHechasViewerPhotos(app.value!, steamImages.value))
const viewerOpen = ref(false)
const viewerStart = ref(0)
const openPhotoLabel = (index: number) =>
  t('photoViewer.openPhoto', { n: index + 1, total: viewerPhotos.value.length })
function openViewer(index: number) {
  viewerStart.value = index
  viewerOpen.value = true
}
const steamReadLabel = computed(() =>
  steam.value ? usefulAppsLongDate(steam.value.checkedAt.slice(0, 10)) : ''
)
const release = computed(() => (steam.value ? fichaReleaseLine(steam.value) : ''))
const reviews = computed(() => hechasEnUyReviewsLine(steam.value?.reviews))
const priceText = computed(() => {
  const info = steam.value
  if (info?.state === 'proximamente') return 'Todavía no salió, así que no tiene precio.'
  const own = app.value!.price ?? (info ? '' : 'El proyecto no publica un precio.')
  const listed = info?.listPriceUyu
    ? `En Steam cuesta ${hechasEnUyPesos(info.listPriceUyu)} para Uruguay, sin contar rebajas, al ${steamReadLabel.value}.`
    : ''
  return [own, listed].filter(Boolean).join(' ')
})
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
if (steam.value?.coverUrl) {
  defineOgImage({
    url: steam.value.coverUrl,
    width: STEAM_COVER_SIZE.w,
    height: STEAM_COVER_SIZE.h,
  })
} else if (desktopShot.value) {
  defineOgImage({
    url: desktopShot.value.src,
    width: desktopShot.value.w,
    height: desktopShot.value.h,
  })
} else {
  defineOgImageComponent('Cambio', {
    title: app.value.name,
    subtitle: capitalize(fichaTagline(app.value)),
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
  robots: () => (app.value?.stale ? 'noindex, follow' : ROBOTS_INDEXABLE),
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
                name: hub.value.label,
                item: `${SITE}${hub.value.path}`,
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
  margin-top: var(--cu-section-gap);
}
.af-section-title {
  margin-bottom: 16px;
}
.af-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: var(--cu-space-3);
}
/* Sin capturas queda la portada, a su tamaño: estirada a lo ancho se veía borrosa. */
.af-gallery--one {
  max-width: 460px;
}
.af-gallery img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 12px;
}
.af-gallery__note {
  margin-top: var(--cu-space-2);
  font-size: var(--cu-font-meta);
}
.af-zoom {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: none;
  cursor: zoom-in;
}
.af-zoom:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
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
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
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
  gap: 12px;
  margin-bottom: 8px;
  padding: 0;
  list-style: none;
}
/* Son cuatro: de a dos cierran la grilla (de a tres, la cuarta quedaba sola en su fila). */
@media (min-width: 600px) {
  .af-related {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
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
</style>

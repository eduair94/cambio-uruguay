<!--
THESIS: Alguien buscó "apps uruguayas" y quiere ver qué hace la gente de acá. Que en un vistazo vea
cada proyecto con lo que dice SU PROPIA web (no lo que se dijo de él en Reddit), pueda abrirlo, y
sepa cómo mandar el suyo.
FIRST VIEWPORT: Migas, título, la respuesta en un párrafo (cuántos, cuáles, de dónde sale la
lista) y los atajos. Las tarjetas por categoría abajo.
FORM: Lectura. Lista editorial servida desde la base del app (`hechasenuyapps`, /api/apps-hechas,
desde el 1/12/2026); cada tarjeta lleva a su ficha (/apps-hechas-en-uruguay/<slug>) con cómo
funciona y capturas. Todo se dibuja en el servidor. El único elemento interactivo propio es el buzón
de sugerencias que el sitio ya tiene.
-->
<template>
  <VContainer class="ah-page py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Apps hechas en Uruguay', disabled: true },
      ]"
      class="px-0 pb-2"
    />

    <header class="ah-header">
      <ShareButtons
        corner
        text="Apps y webs hechas en Uruguay por desarrolladores independientes"
      />
      <p class="ah-eyebrow">Lista revisada a mano</p>
      <h1 class="ah-title cu-page-title">
        Apps hechas en Uruguay por desarrolladores independientes
      </h1>
      <p class="cu-lead ah-lead">
        {{ items.length }} apps, webs y herramientas que hacen desarrolladores uruguayos por su
        cuenta: para saber dónde viene el ómnibus, ver la cartelera de cine, dividir gastos o jugar
        un rato. Cada una la revisamos en su propia web o en su ficha de tienda; la última revisión
        fue el {{ verifiedLabel }}.
      </p>
      <div class="ah-stats">
        <StatTile
          label="Proyectos"
          :value="String(items.length)"
          :note="`en ${groups.length} categorías`"
        />
        <StatTile
          label="Con app en tienda"
          :value="String(withStore)"
          note="Google Play o App Store"
        />
        <StatTile label="Última revisión" :value="verifiedShort" note="cada ficha dice su día" />
      </div>
      <ContentTaskLinks label="En esta página" :items="taskLinks" />
    </header>

    <VAlert v-if="unavailable" type="warning" variant="tonal" class="ah-block">
      No pudimos cargar la lista en este momento. Probá de nuevo en unos minutos.
    </VAlert>

    <section
      v-for="group in groups"
      :id="group.category.id"
      :key="group.category.id"
      class="ah-block"
      :aria-labelledby="`ah-cat-${group.category.id}`"
    >
      <h2 :id="`ah-cat-${group.category.id}`" class="ah-section-title cu-section-title">
        <VIcon size="26" aria-hidden="true">{{ group.category.icon }}</VIcon>
        {{ group.category.label }}
      </h2>
      <p class="ah-section-intro">{{ group.category.blurb }}</p>
      <ul class="ah-grid">
        <li v-for="item in group.items" :key="item.id">
          <SurfaceCard :id="item.id" stretch padding="compact" class="ah-card">
            <div class="ah-card__body">
              <NuxtLink
                :to="fichaPath(item)"
                class="ah-card__thumb"
                :class="{ 'ah-card__thumb--icon': !thumbOf(item) }"
                tabindex="-1"
                aria-hidden="true"
              >
                <img
                  v-if="thumbOf(item)"
                  class="cu-cover"
                  :src="thumbOf(item)!.src"
                  alt=""
                  :width="thumbOf(item)!.w"
                  :height="thumbOf(item)!.h"
                  loading="lazy"
                  decoding="async"
                />
                <UsefulAppsIcon v-else :name="item.name" :size="48" />
              </NuxtLink>
              <div class="ah-card__title">
                <h3 class="ah-card__name" translate="no">
                  <NuxtLink :to="fichaPath(item)">{{ item.name }}</NuxtLink>
                </h3>
                <p class="ah-card__facts">{{ factsOf(item) }}</p>
              </div>
              <p class="ah-card__what">{{ item.what }}</p>
            </div>

            <template #footer>
              <div class="ah-card__actions">
                <VBtn
                  :to="fichaPath(item)"
                  color="primary"
                  variant="tonal"
                  :aria-label="`Cómo funciona ${item.name}`"
                >
                  Cómo funciona
                </VBtn>
                <VBtn
                  v-for="link in linksOf(item).site"
                  :key="link.href"
                  :href="link.href"
                  target="_blank"
                  rel="noopener"
                  color="primary"
                  variant="text"
                  :icon="link.icon"
                  :title="link.label"
                  :aria-label="link.ariaLabel"
                />
                <VBtn
                  v-for="link in linksOf(item).stores"
                  :key="link.href"
                  :href="link.href"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  color="primary"
                  variant="text"
                  :icon="link.icon"
                  :title="link.label"
                  :aria-label="link.ariaLabel"
                />
              </div>
            </template>
          </SurfaceCard>
        </li>
      </ul>
    </section>

    <section id="oficiales" class="ah-block" aria-labelledby="ah-oficiales-title">
      <h2 id="ah-oficiales-title" class="ah-section-title cu-section-title">
        ¿Buscás la app oficial de un trámite o un servicio?
      </h2>
      <p class="ah-section-intro">
        Las del BPS, ASSE, UTE, el ómnibus o la DGI están en
        <NuxtLink :to="localePath('/apps-utiles-uruguay')">apps útiles en Uruguay</NuxtLink>, con el
        desarrollador tal cual figura en cada tienda. Ahí entran las que publica quien presta el
        servicio y, como excepción, alguna no oficial que usa muchísima gente; los de esta página
        son proyectos independientes. Las de bancos, billeteras e inversión, incluidas las que hace
        la comunidad, están en
        <NuxtLink :to="localePath('/apps-economia-uruguay')">apps de economía</NuxtLink>.
      </p>
    </section>

    <section id="manda-tu-app" class="ah-block" aria-labelledby="ah-manda-title">
      <h2 id="ah-manda-title" class="ah-section-title cu-section-title">
        <VIcon size="26" aria-hidden="true">mdi-send-outline</VIcon>
        ¿Hiciste una app o una web? Mandala
      </h2>
      <p class="ah-section-intro">
        Escribinos el nombre, el enlace a su web o a su ficha de tienda y qué hace en una frase. La
        revisamos en su propia web y, si encaja, la sumamos con lo que dice ella; no se cobra nada
        por aparecer.
      </p>
      <SurfaceCard class="ah-form">
        <FeedbackForm embedded lock-kind initial-kind="suggestion" anchor-id="enviar-app" />
      </SurfaceCard>
      <p class="ah-section-intro">
        ¿Preferís otro canal? Está el
        <NuxtLink :to="localePath('/contacto') + '#sugerencias'">buzón de contacto</NuxtLink>.
      </p>
    </section>

    <section id="metodo" class="ah-block" aria-labelledby="ah-metodo-title">
      <h2 id="ah-metodo-title" class="ah-section-title cu-section-title">
        De dónde sale esta lista
      </h2>
      <ul class="ah-steps">
        <li>
          Empezó con el hilo
          <a v-bind="threadLink">«{{ HECHAS_EN_UY_THREAD.title }}»</a>
          de {{ HECHAS_EN_UY_THREAD.subreddit }}, del {{ threadLabel }}, donde la gente compartió
          apps de acá, muchas hechas por quien las compartía. No nombramos a nadie ni copiamos sus
          comentarios. Las que llegan después por el formulario de esta página, o porque quien las
          hizo las presentó en r/uruguay u otra comunidad de acá, se revisan igual.
        </li>
        <li>
          «Revisado» quiere decir que abrimos la web o la ficha de tienda de cada proyecto ese día,
          y que su ficha dice sólo lo que el proyecto dice de sí mismo. Un precio aparece únicamente
          si el proyecto lo publica.
        </li>
        <li>
          «Hecho en Uruguay», en cada ficha, dice de dónde sale: con lo que dice la fuente: si el
          proyecto dice que lo hacen uruguayos, si sus términos o su ficha de tienda lo ubican acá,
          si su web está hecha para el mercado uruguayo sin decir quién la hace, o si su web no dice
          nada y llegó porque su autor lo compartió en una comunidad uruguaya de Reddit.
        </li>
        <li>
          Quedó afuera lo que todavía no está publicado y lo que no se pudo identificar con certeza.
        </li>
        <li>
          Nadie paga por aparecer y los enlaces no son de afiliados. Los enlaces a la web de cada
          proyecto son una elección nuestra y llegan como una visita desde este sitio; los botones
          de tienda siguen la misma regla que en apps útiles.
        </li>
      </ul>
      <p class="ah-section-intro">
        Cómo ve la comunidad el trabajo en software en Uruguay, en
        <NuxtLink :to="localePath('/mercado-it-uruguay')"
          >el mercado IT según r/CharruaDevs</NuxtLink
        >.
      </p>
    </section>

    <FaqSection :items="faqItems" heading="Preguntas frecuentes" :expanded="true" />
  </VContainer>
</template>

<script setup lang="ts">
import {
  HECHAS_EN_UY_THREAD,
  type HechaEnUy,
  type HechaEnUyPublic,
  hechasEnUyByCategory,
  hechasEnUyFaq,
  hechasEnUyFacts,
  hechasEnUyLinks,
  hechasEnUyVerifiedAt,
  hechasEnUyWithStore,
} from '~/utils/appsHechasEnUruguay'
import { usefulAppsLongDate } from '~/utils/usefulAppsStores'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const localePath = useLocalePath()
const BASE_PATH = '/apps-hechas-en-uruguay'
// Literal y absoluta, nunca armada con localePath: las copias /en/ y /pt/ apuntan a la española.
const canonicalUrl = 'https://cambio-uruguay.com/apps-hechas-en-uruguay'

// La lista viene de la base (/api/apps-hechas). Sin base y sin snapshot del proceso: lista vacía con
// `unavailable`, la página lo dice y esa respuesta no se indexa.
const { data } = await useFetch<{ items: HechaEnUyPublic[]; unavailable: boolean }>(
  '/api/apps-hechas',
  { key: 'apps-hechas', default: () => ({ items: [], unavailable: false }) }
)
const items = computed(() => data.value?.items ?? [])
const unavailable = computed(() => Boolean(data.value?.unavailable))

const groups = computed(() => hechasEnUyByCategory(items.value))
const withStore = computed(() => hechasEnUyWithStore(items.value))
const verifiedLabel = computed(() =>
  items.value.length ? usefulAppsLongDate(hechasEnUyVerifiedAt(items.value)) : ''
)
const verifiedShort = computed(() => verifiedLabel.value.replace(/ de \d{4}$/, ''))
const threadLabel = usefulAppsLongDate(HECHAS_EN_UY_THREAD.date)
const linksById = computed(() => new Map(items.value.map(item => [item.id, hechasEnUyLinks(item)])))
const faqItems = computed(() => hechasEnUyFaq(items.value))
// El hilo se cita como fuente: sin nofollow, igual que los proyectos (sólo noopener).
const threadLink = { href: HECHAS_EN_UY_THREAD.url, target: '_blank', rel: 'noopener' }

function linksOf(item: HechaEnUy) {
  return linksById.value.get(item.id) ?? hechasEnUyLinks(item)
}

function fichaPath(item: HechaEnUy): string {
  return localePath(`${BASE_PATH}/${item.id}`)
}

const factsOf = hechasEnUyFacts

function thumbOf(item: HechaEnUyPublic) {
  return item.shots.find(shot => shot.kind === 'desktop') ?? null
}

// Un atajo por categoría con apps: la lista ya no entra en una pantalla.
const taskLinks = computed(() => [
  ...groups.value.map(({ category }) => ({
    label: category.label,
    to: `${localePath(BASE_PATH)}#${category.id}`,
  })),
  { label: 'Mandá la tuya', to: localePath(BASE_PATH) + '#manda-tu-app' },
  { label: 'Las apps oficiales', to: localePath('/apps-utiles-uruguay') },
])

// 37 + 17 de « | Cambio Uruguay» = 54: la consulta de cabeza y el ángulo que la separa de apps útiles.
const title = 'Apps uruguayas de devs independientes'
// Dice para qué sirven y no cuántas son: la lista crece con la base y un número quedaría viejo. La
// anterior nombraba tres proyectos y contaba «nueve más»; duró hasta que cerró su ventana de medición.
const description =
  'Ómnibus en vivo, cartelera de cine, descuentos de tarjetas, gastos compartidos y juegos: apps de desarrolladores de acá, revisadas una por una en su web.'

defineOgImageComponent('Cambio', {
  title: 'Apps hechas en Uruguay',
  subtitle: 'Lo que construyen desarrolladores de acá, revisado en la web de cada proyecto',
  tag: 'LISTA',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  robots: () => (unavailable.value ? 'noindex, follow' : ROBOTS_INDEXABLE),
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

// El FAQPage lo emite FaqSection: no se repite acá. Sin nodos SoftwareApplication: no hay precio ni
// calificación propia que ponerles, y copiarlos de una tienda no corresponde.
useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com/',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Apps hechas en Uruguay',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'ItemList',
            name: 'Apps hechas en Uruguay',
            numberOfItems: items.value.length,
            itemListElement: items.value.map((item, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: item.name,
              url: `${canonicalUrl}/${item.id}`,
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
/* Reset en :where() (especificidad 0), como en apps-utiles-uruguay.vue. */
@layer vuetify-overrides.cu-reset {
  :where(.ah-page) :where(p, h1, h2, h3, ul, ol) {
    margin-top: 0;
  }
}
.ah-eyebrow {
  margin-bottom: 8px;
  color: rgb(var(--v-theme-link));
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}
.ah-title {
  margin-bottom: 16px;
}
.ah-lead {
  margin-bottom: 24px;
}
.ah-lead a,
.ah-section-intro a,
.ah-steps a {
  color: rgb(var(--v-theme-link));
}
.ah-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: 16px;
  max-width: 720px;
  margin-bottom: 24px;
}
.ah-block {
  margin-top: var(--cu-section-gap);
  /* Las anclas de los atajos: que el encabezado fijo no tape el título. */
  scroll-margin-top: 84px;
}
.ah-section-title {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
.ah-section-title .v-icon {
  flex-shrink: 0;
}
.ah-section-intro {
  max-width: 72ch;
  margin-top: 12px;
  line-height: 1.6;
}
.ah-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}
.ah-grid > li {
  min-width: 0;
}
.ah-grid > :deep(.google-auto-placed) {
  grid-column: 1 / -1;
}
.ah-card {
  scroll-margin-top: 84px;
}
/* En el teléfono la captura va chica al costado del nombre: con decenas de apps, una captura entera
   por tarjeta dejaba la página en 45.000 px. Desde 600 px va arriba, a lo ancho. */
.ah-card__body {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 8px 12px;
  align-items: center;
}
.ah-card__thumb {
  display: block;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  aspect-ratio: 16 / 10;
}
.ah-card__thumb img {
  object-position: top center;
}
.ah-card__thumb--icon {
  display: grid;
  place-items: center;
}
.ah-card__title {
  min-width: 0;
}
.ah-card__name {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.ah-card__name a {
  color: inherit;
}
.ah-card__facts {
  margin: 2px 0 0;
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.ah-card__what {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.5;
}
.ah-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}
.ah-card__actions .v-btn {
  min-height: 44px;
}
@media (min-width: 600px) {
  .ah-grid {
    grid-template-columns: repeat(auto-fill, minmax(264px, 1fr));
    gap: 16px;
  }
  .ah-card__body {
    grid-template-columns: minmax(0, 1fr);
  }
}
.ah-form {
  max-width: 720px;
  margin-top: 16px;
}
.ah-steps {
  max-width: 72ch;
  margin-top: 12px;
  padding-left: 22px;
  line-height: 1.55;
}
.ah-steps li + li {
  margin-top: 8px;
}
</style>

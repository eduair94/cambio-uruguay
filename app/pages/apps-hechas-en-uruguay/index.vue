<!--
THESIS: Alguien buscó "apps uruguayas" y quiere ver qué hace la gente de acá. Que en un vistazo vea
cada proyecto con lo que dice SU PROPIA web (no lo que se dijo de él en Reddit), pueda abrirlo, y
sepa cómo mandar el suyo.
FIRST VIEWPORT: Migas, título, la respuesta en un párrafo (cuántos, cuáles, de dónde sale la
lista) y los atajos. Las tarjetas por categoría abajo.
FORM: Lectura arriba y un directorio abajo. La lista vive en la base del app (`hechasenuyapps`) y desde
el 23/12/2026 se pide de a una página, buscada y filtrada en el servidor (`AppsHechasDirectory`): con
56 apps en una sola tira la página medía 45.800 px en el celular. Cada tarjeta lleva a su ficha. Los
juegos tienen su página, /juegos-hechos-en-uruguay.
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
        {{ summary.total }} apps, webs y herramientas que hacen desarrolladores uruguayos por su
        cuenta: para saber dónde viene el ómnibus, ver la cartelera de cine, dividir gastos o llevar
        un negocio. Cada una la revisamos en su propia web o en su ficha de tienda; la última
        revisión fue el {{ verifiedLabel }}. Los
        <NuxtLink :to="localePath(JUEGOS_HECHOS_EN_UY_PATH)"
          >{{ summary.games }} juegos hechos por uruguayos</NuxtLink
        >
        tienen su propia lista.
      </p>
      <div class="ah-stats">
        <StatTile
          label="Proyectos"
          :value="String(summary.total)"
          :note="`en ${summary.groups.length} categorías`"
        />
        <StatTile
          label="Con app en tienda"
          :value="String(summary.withStore)"
          note="Google Play o App Store"
        />
        <StatTile label="Última revisión" :value="verifiedShort" note="cada ficha dice su día" />
      </div>
      <ContentTaskLinks label="En esta página" :items="taskLinks" />
    </header>

    <AppsHechasDirectory :directory="directory" class="ah-block" />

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

    <AppsHechasSubmit title="¿Hiciste una app o una web? Mandala" class="ah-block" />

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
          «Hecho en Uruguay», en cada ficha, dice de dónde sale ese dato: si el proyecto dice que lo
          hacen uruguayos, si sus términos o su ficha de tienda lo ubican acá, si su web está hecha
          para el mercado uruguayo sin decir quién la hace, o si su web no dice nada y llegó porque
          su autor lo compartió en una comunidad uruguaya de Reddit.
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
import { HECHAS_EN_UY_THREAD, JUEGOS_HECHOS_EN_UY_PATH } from '~/utils/appsHechasEnUruguay'
import { APPS_HECHAS_FILTERS, appsHechasFaq } from '~/utils/appsHechasDirectory'
import { usefulAppsLongDate } from '~/utils/usefulAppsStores'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const localePath = useLocalePath()
const BASE_PATH = '/apps-hechas-en-uruguay'
// Literal y absoluta, nunca armada con localePath: las copias /en/ y /pt/ apuntan a la española.
const canonicalUrl = 'https://cambio-uruguay.com/apps-hechas-en-uruguay'

// La lista viene de la base (/api/apps-hechas). Sin base y sin snapshot del proceso: lista vacía con
// `unavailable`, la página lo dice y esa respuesta no se indexa.
const directory = useAppsHechasDirectory('apps')
await directory.ready
const summary = computed(() => directory.payload.value.summary)
const unavailable = computed(() => directory.payload.value.unavailable)
const isView = directory.isView

const verifiedLabel = computed(() =>
  summary.value.verifiedAt ? usefulAppsLongDate(summary.value.verifiedAt) : ''
)
const verifiedShort = computed(() => verifiedLabel.value.replace(/ de \d{4}$/, ''))
const threadLabel = usefulAppsLongDate(HECHAS_EN_UY_THREAD.date)
const faqItems = computed(() => appsHechasFaq(summary.value))
// El hilo se cita como fuente: sin nofollow, igual que los proyectos (sólo noopener).
const threadLink = { href: HECHAS_EN_UY_THREAD.url, target: '_blank', rel: 'noopener' }

// Un atajo por categoría con apps: abre la lista ya filtrada.
const taskLinks = computed(() => [
  ...summary.value.groups.map(({ id }) => ({
    label: APPS_HECHAS_FILTERS.apps[0]!.options.find(option => option.id === id)?.label ?? id,
    to: `${localePath(BASE_PATH)}?tema=${id}#lista`,
  })),
  { label: 'Juegos', to: localePath(JUEGOS_HECHOS_EN_UY_PATH) },
  { label: 'Mandá la tuya', to: `${localePath(BASE_PATH)}#manda-tu-app` },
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
  robots: () => (unavailable.value || isView.value ? 'noindex, follow' : ROBOTS_INDEXABLE),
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
            numberOfItems: summary.value.total,
            itemListElement: summary.value.index.map((item, index) => ({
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

<!--
THESIS: Alguien buscó «videojuegos uruguayos» y quiere ver qué hay: los conocidos, los nuevos y los de
truco, con la portada, cuánto salen en pesos y dónde se juegan, sin recorrer cada tienda.
FIRST VIEWPORT: Migas, título, la respuesta en un párrafo (cuántos, de qué estudios) y los géneros.
La lista filtrable enseguida.
FORM: Directorio. La lista es de la base del app (`hechasenuyapps`, la misma de
/apps-hechas-en-uruguay) y se pide de a una página (`AppsHechasDirectory`). Portada, precio de lista y
reseñas salen de la ficha de Steam de cada juego, leída por el job `currency-apps-uy`. Cada tarjeta
lleva a su ficha.
-->
<template>
  <VContainer class="jh-page py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: JUEGOS_HECHOS_PAGE.crumb, disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead
      align="start"
      eyebrow="LISTA REVISADA A MANO"
      icon="mdi-gamepad-variant-outline"
      title="Juegos hechos por uruguayos"
      lead-class="cu-links"
    >
      <template v-if="summary.total">
        {{ summary.total }} juegos de estudios y desarrolladores de Uruguay: qué son, dónde se
        juegan y cuánto salen en pesos. {{ summary.prices.gratis }} son gratis y
        {{ summary.upcoming }} todavía no salieron.
        <template v-if="summary.mostReviewed">
          El más comentado en Steam es
          <NuxtLink
            :to="localePath(`${HECHAS_EN_UY_PATH}/${summary.mostReviewed.id}`)"
            translate="no"
            >{{ summary.mostReviewed.name }}</NuxtLink
          >.
        </template>
      </template>
      <template v-else>
        Juegos de estudios y desarrolladores de Uruguay: qué son, dónde se juegan y cuánto salen.
      </template>
      <template #share>
        <ShareButtons corner text="Juegos hechos por uruguayos" />
      </template>
      <template #after>
        <ContentTaskLinks label="Por género" :items="genreLinks" />
      </template>
    </PageHead>

    <AppsHechasDirectory :directory="directory" class="cu-gap-below" />

    <PageSection
      v-if="studioRows.length"
      id="estudios"
      title="Los estudios de la lista"
      intro="Tocá uno para ver sus juegos."
      free
    >
      <LinkRows :items="studioRows" :visible="9" more-label="Ver todos los estudios" />
    </PageSection>

    <PageSection id="de-donde-sale" title="Qué entra en la lista">
      <p>
        Juegos publicados o anunciados que hace gente de Uruguay. Cada ficha dice de dónde sale eso:
        la web del estudio lo ubica acá, el estudio figura entre los socios de la Cámara Uruguaya de
        Videojuegos, el juego está hecho para el público uruguayo o su autor lo presentó en una
        comunidad uruguaya de Reddit.
      </p>
      <p>
        No están todos: Uruguay XXI contaba en abril de 2026 más de 50 estudios activos y más de 80
        títulos propios. Lo que hace cada juego está leído en su web o en su ficha de tienda. El
        precio en pesos es el de lista en Steam para Uruguay, sin rebajas, y se relee todas las
        semanas junto con las reseñas. Nadie paga por aparecer y los enlaces no son de afiliados.
      </p>
    </PageSection>

    <AppsHechasSubmit title="¿Hiciste un juego? Mandalo" class="cu-gap-below" />

    <FaqSection
      v-if="summary.total"
      :items="faqItems"
      heading="Preguntas frecuentes"
      :expanded="true"
      class="cu-gap-below"
    />
    <PageNextSteps :links="JUEGOS_HECHOS_RELATED" class="cu-gap-below" />
    <PageSources
      :sources="JUEGOS_HECHOS_PAGE.sources"
      :verified-at="JUEGOS_HECHOS_PAGE.verifiedAt"
      note="Las fuentes de cada juego están en su ficha."
    />
  </VContainer>
</template>

<script setup lang="ts">
import { APPS_HECHAS_FILTERS, juegosHechosFaq } from '~/utils/appsHechasDirectory'
import { HECHAS_EN_UY_PATH, JUEGOS_HECHOS_EN_UY_PATH } from '~/utils/appsHechasEnUruguay'
import { JUEGOS_HECHOS_PAGE, JUEGOS_HECHOS_RELATED } from '~/utils/juegosHechos'
import { pageUrl } from '~/utils/pageSeo'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const localePath = useLocalePath()
const directory = useAppsHechasDirectory('juegos')
await directory.ready
const summary = computed(() => directory.payload.value.summary)
const faqItems = computed(() => juegosHechosFaq(summary.value))

/** La lista ya filtrada, en esta misma página. */
const listLink = (query: string) => `${localePath(JUEGOS_HECHOS_EN_UY_PATH)}?${query}#lista`
const genreLinks = computed(() =>
  summary.value.groups.map(({ id }) => ({
    label: APPS_HECHAS_FILTERS.juegos[0]!.options.find(option => option.id === id)?.label ?? id,
    to: listLink(`tema=${id}`),
  }))
)
const studioRows = computed(() =>
  summary.value.studios.map(({ name, total }) => ({
    to: JUEGOS_HECHOS_EN_UY_PATH,
    href: listLink(`q=${encodeURIComponent(name)}`),
    label: name,
    meta: total === 1 ? '1 juego' : `${total} juegos`,
  }))
)

// Sin base (lista vacía) la página no se indexa; una búsqueda o un filtro, tampoco.
const indexable = computed(() => !directory.payload.value.unavailable && !directory.isView.value)
usePageSeo(() => ({
  ...JUEGOS_HECHOS_PAGE,
  robots: indexable.value ? ROBOTS_INDEXABLE : 'noindex, follow',
  graph: [
    {
      '@type': 'ItemList',
      name: 'Juegos hechos por uruguayos',
      numberOfItems: summary.value.total,
      itemListElement: summary.value.index.map((game, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: game.name,
        url: pageUrl(`${HECHAS_EN_UY_PATH}/${game.id}`),
      })),
    },
  ],
}))
</script>

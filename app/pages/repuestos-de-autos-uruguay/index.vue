<!--
THESIS: Quien necesita un faro o una puerta recorre desarmadoras por teléfono, Mercado Libre y grupos
de Facebook sin saber si la pieza existe ni cuánto se pide. Esta página los pone en una lista,
identificados con el mismo diccionario que /autos-usados-uruguay: primero el auto, después la pieza.
OWN-WORLD: La forma de los demás directorios de vehículos (migas, H1, cuántos avisos, columna de
filtros, grilla de tarjetas a todo el ancho) y, debajo de la lista, una página por marca.
FAMILY: Sólo español, como autos, motos y computadoras: el canonical es literal, sin prefijo de idioma.
-->
<template>
  <VContainer class="py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Repuestos de autos' },
      ]"
      class="px-0 pb-2"
    />
    <!-- Los bloques de acá adentro quedan como hijos directos del contenedor (Directory.vue). -->
    <RepuestosDirectory :query="query" :payload="payload" :pending="pending" @update="update">
      <template #header>
        <h1 class="cr-title cu-page-title">Repuestos de autos en Uruguay, usados y nuevos</h1>
        <p class="cr-lead">
          Piezas de desarmadoras, casas de repuestos y Mercado Libre, y autos que se venden por
          partes, ordenados por marca, modelo y año. Son precios <strong>pedidos en avisos</strong>.
          <template v-if="total">Hoy hay {{ carPartsNumber(total) }} avisos vigentes.</template>
        </p>
      </template>

      <!-- Debajo de la lista, como «Precios por modelo» en autos: la marca se elige en los filtros, y
           estos enlaces llevan a la página de cada una. -->
      <section v-if="brands.length" class="cu-gap-above" aria-labelledby="cr-marcas">
        <h2 id="cr-marcas" class="cu-section-title mb-3">Repuestos por marca</h2>
        <RepuestosBrandLinks :brands="brands" />
      </section>

      <section class="cu-gap-above">
        <h2 class="cu-section-title mb-3">Antes de comprar un repuesto usado</h2>
        <BulletList class="mb-0">
          <li>
            <strong>Pasale al vendedor el número de chasis</strong> (o el número OEM que trae
            grabado la pieza vieja). Es lo que confirma que sirve: el modelo y el año no siempre
            alcanzan.
          </li>
          <li>
            <strong>Pedí fotos de los anclajes y de los conectores.</strong> En ópticas, paragolpes
            y espejos es lo que más se rompe y lo que menos se ve en la foto del aviso.
          </li>
          <li>
            <strong>En motor, caja y electrónica, pedí garantía por escrito</strong> y cuántos días
            tenés para probarla puesta.
          </li>
          <li>
            <strong>Frenos, dirección, suspensión y airbags conviene comprarlos nuevos</strong>: el
            desgaste de uno usado no se ve a simple vista.
          </li>
          <li>
            <strong>Sumá la mano de obra y la pintura.</strong> Una puerta usada de otro color puede
            terminar costando más que lo que decía el aviso.
          </li>
          <li>
            <strong>¿La pieza no está publicada?</strong> Llamá a un
            <NuxtLink :to="localePath('/desarmaderos-de-autos-uruguay')">desarmadero</NuxtLink> de
            tu zona y preguntá.
          </li>
          <li>
            <strong>¿Quién te la coloca?</strong> Buscá un
            <NuxtLink :to="localePath(WORKSHOPS_PATH)">taller mecánico</NuxtLink> cerca o el
            <NuxtLink :to="localePath(OFFICIAL_SERVICES_PATH)">service oficial</NuxtLink> de tu
            marca.
          </li>
        </BulletList>
      </section>

      <section class="cu-gap-above">
        <h2 class="cu-section-title mb-3">Si todavía no compraste el auto</h2>
        <VRow dense>
          <VCol v-for="card in cards" :key="card.to" cols="12" md="4">
            <VCard variant="outlined" :to="localePath(card.to)" class="pa-4 h-100">
              <p class="cr-card-title">{{ card.title }}</p>
              <p class="cr-card-text">{{ card.text }}</p>
            </VCard>
          </VCol>
        </VRow>
      </section>
    </RepuestosDirectory>

    <!-- :ad="false": el directorio ya lleva su unidad en la grilla. -->
    <FaqSection :items="faq" heading="Preguntas frecuentes" :ad="false" class="cu-gap-above mb-8" />
  </VContainer>
</template>

<script setup lang="ts">
import { OFFICIAL_SERVICES_PATH, WORKSHOPS_PATH } from '~/utils/officialServices'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import type { FaqItem } from '~/utils/faqAnswers'
import {
  CAR_PARTS_PATH,
  carPartsFiltered,
  carPartsIndexableBrands,
  carPartsNumber,
} from '~/utils/carPartsDirectory'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Directorio: filtros + grilla con el ancho del marco, como autos (`.container_custom--wide`).
definePageMeta({ wide: true })
const localePath = useLocalePath()
const { query, payload, pending, update } = await useCarPartsDirectory()

const total = computed(() => payload.value.coverage?.total ?? 0)
const brands = computed(() => carPartsIndexableBrands(payload.value.coverage?.brands ?? []))

const cards = [
  {
    to: '/autos-usados-uruguay',
    title: 'Autos usados, con sus repuestos',
    text: 'Cada auto en venta dice qué tan fácil es conseguir sus piezas y cuánto cuestan. También se puede filtrar por eso.',
  },
  {
    to: '/que-auto-comprar-uruguay',
    title: 'Qué auto comprar',
    text: 'Un puntaje por modelo con precio, consumo, seguridad y costo de los repuestos, según cómo lo vas a usar.',
  },
  {
    to: '/autos-chocados-y-con-deuda-uruguay',
    title: 'Autos chocados y con deuda',
    text: 'Los avisos que declaran un choque, una deuda o un problema de papeles, con lo que dice el vendedor.',
  },
]

// Lo visible y el schema.org salen de los mismos textos.
const faq: FaqItem[] = [
  {
    id: 'cr-donde',
    question: '¿Dónde comprar repuestos usados de autos en Uruguay?',
    answer:
      'En desarmadoras con catálogo en internet, como Autopartes Gil, en Mercado Libre y a particulares que venden un auto por partes en Facebook Marketplace. Esta página junta esos avisos y cada uno lleva a la publicación original.',
  },
  {
    id: 'cr-sirve',
    question: '¿Cómo sé si un repuesto sirve para mi auto?',
    answer:
      'Comparando el número OEM, que viene grabado en la pieza vieja, o pasándole al vendedor el número de chasis. La marca, el modelo y los años que figuran acá son los que dice el aviso: sirven para buscar, no para confirmar.',
  },
  {
    id: 'cr-auto-por-partes',
    question: '¿Qué es un auto por partes?',
    answer:
      'Un auto entero que el dueño vende para repuestos o pieza por pieza, casi siempre porque está chocado o fundido. Se busca con el botón «Autos por partes». Para llevarte el auto entero, preguntá antes por los papeles y las deudas.',
  },
  {
    id: 'cr-precio',
    question: '¿Conviene un repuesto usado o uno nuevo?',
    answer:
      'En carrocería, vidrios, ópticas e interior, una pieza usada sana cumple igual. En lo que se gasta (frenos, suspensión, correas, filtros) conviene nueva. En la página de cada marca está lo que se pide por cada pieza, usada y nueva por separado.',
  },
]

// ── SEO ────────────────────────────────────────────────────────────────────
// Absoluto y literal, nunca con localePath: esta familia es sólo en español.
const CANONICAL = `https://cambio-uruguay.com${CAR_PARTS_PATH}`
const TITLE = 'Repuestos de autos usados y nuevos'
const DESCRIPTION =
  'Repuestos de autos en Uruguay: piezas usadas de desarmadoras, nuevas y autos por partes, con precio, por marca, modelo y año. Avisos de varias fuentes.'

defineOgImageComponent('Cambio', {
  title: 'Repuestos de autos en Uruguay',
  subtitle: 'Usados y nuevos, por marca, modelo y año',
  tag: 'AUTOS · REPUESTOS',
})

useSeoMeta({
  title: `${TITLE} | Cambio Uruguay`,
  description: DESCRIPTION,
  ogTitle: TITLE,
  ogDescription: DESCRIPTION,
  ogType: 'website',
  ogUrl: CANONICAL,
  twitterCard: 'summary_large_image',
  // Cada combinación de filtros es una copia fina de esta página: sólo la URL base se indexa.
  robots: () => (carPartsFiltered(query.value) ? 'noindex, follow' : ROBOTS_INDEXABLE),
})

// El FAQPage lo emite FaqSection: no se repite acá.
useHead({
  link: [{ rel: 'canonical', href: CANONICAL }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', name: TITLE, description: DESCRIPTION, url: CANONICAL },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              directoriosHubListItem(2),
              { '@type': 'ListItem', position: 3, name: 'Repuestos de autos', item: CANONICAL },
            ],
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
.cr-title {
  margin: 0 0 8px;
}
/* El reset de Vuetify 4 no cero-ea el margen de bloque del texto (app/AGENTS.md). */
.cr-lead {
  margin: 0;
}
.cr-card-title {
  margin: 0;
  font-weight: 700;
}
.cr-card-text {
  margin: 6px 0 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>

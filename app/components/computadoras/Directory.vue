<!--
THESIS: Quien mira una PC usada en Uruguay no tiene contra qué compararla: el aviso dice «PC gamer
i5 + GTX 1060 $ 23.900» y nadie sabe si eso es mucho. La respuesta está en el mismo mercado: cuánto
salen hoy esas piezas nuevas, cuánto salen usadas sueltas y cuánto piden por máquinas iguales. Esta
página junta las tres cosas por aviso, con los avisos de Facebook Marketplace y Mercado Libre.
OWN-WORLD: La forma de /autos-usados-uruguay y /motos-usadas-uruguay (migas, H1, cuántos avisos y
cuándo se leyeron, columna de filtros, grilla de tarjetas), más el desglose de piezas como dato
propio de la tarjeta.
FAMILY: Sólo español, como autos y motos: el canonical es literal, sin prefijo de idioma.
-->
<template>
  <VContainer class="pc-hub py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        ...(landing
          ? [
              { title: 'Computadoras usadas', to: localePath(COMPUTADORAS_PATH) },
              { title: landing.name },
            ]
          : [{ title: 'Computadoras usadas' }]),
      ]"
      class="px-0 pb-2"
    />

    <header class="mb-6">
      <h1 class="pc-title cu-page-title">
        {{ landing?.name ?? 'Computadoras usadas en Uruguay, y cuánto valen sus piezas' }}
      </h1>
      <DirectoryLead>
        <template v-if="landing">{{ landing.lead }}</template>
        <template v-else>
          Notebooks, PCs de escritorio, all-in-one y piezas sueltas publicadas en Facebook
          Marketplace y Mercado Libre, con lo que dice cada aviso (procesador, placa de video, RAM,
          disco) y, en las PCs de escritorio, cuánto saldría armarlas hoy con piezas nuevas y cuánto
          juntar las mismas piezas usadas.
        </template>
        Son precios <strong>pedidos en avisos</strong>, no precios de venta cerrados.
        <template v-if="payload.status === 'ok' && payload.total > 0">
          Hoy hay {{ payload.total.toLocaleString('es-UY') }}
          {{ payload.total === 1 ? 'aviso' : 'avisos' }} con estos filtros{{
            readAt ? `, última lectura el ${readAt}` : ''
          }}.
        </template>
        <template #links>
          <!-- De dónde salen los avisos y cuántos aporta cada fuente, en un popup: «Cómo leer estos
           datos» queda debajo de una lista que crece al bajar. -->
          <DirectoryCoverageLink anchor="como-leer" @open="coverageOpen = true">
            Fuentes y cobertura
          </DirectoryCoverageLink>
          <DirectoryClosedLink page="computadoras" />
          <slot name="links" />
        </template>
      </DirectoryLead>
    </header>

    <ComputadorasResults
      :query="query"
      :payload="payload"
      :loaded="Boolean(data)"
      :pending="pending"
      @update="update"
    >
      <template #actions="{ savedCount, openSaved }">
        <!-- Las páginas que salen de este catálogo, a la vista: la barra de la familia también las nombra,
             pero en el celular es un desplegable cerrado y estas son las preguntas que más trae la gente
             («¿hay alguna barata?», «¿cuánto sale una notebook?», «¿y si la armo?»). -->
        <div class="d-flex flex-wrap ga-2 mb-6 cu-actions" data-testid="pc-ctas">
          <VBtn
            color="primary"
            variant="flat"
            size="small"
            prepend-icon="mdi-tag-arrow-down-outline"
            :to="localePath(COMPUTER_OPPORTUNITIES_PATH)"
          >
            Oportunidades
          </VBtn>
          <VBtn
            variant="outlined"
            size="small"
            prepend-icon="mdi-chart-box-outline"
            :to="localePath(COMPUTER_NOTEBOOKS_PATH)"
          >
            Precios de notebooks
          </VBtn>
          <VBtn
            variant="outlined"
            size="small"
            prepend-icon="mdi-desktop-tower"
            :to="localePath(PC_BUILDER_PATH)"
          >
            Armar una PC
          </VBtn>
          <VBtn
            v-if="!query.tipo"
            variant="outlined"
            size="small"
            prepend-icon="mdi-expansion-card"
            @click="applyShortcut({ tipo: 'piezas' })"
          >
            Ver piezas sueltas usadas
          </VBtn>
          <!-- Lo guardado desde la vista rápida (modo repaso, docs/app/MODO_REPASO.md). -->
          <DirectorySavedButton :count="savedCount" @click="openSaved" />
        </div>
      </template>
    </ComputadorasResults>

    <SearchLandingsLaptopPrices v-if="landing?.filters.tipo === 'notebook'" />
    <SearchLandingsLinks
      :landings="[LAPTOPS_LANDING, ...LAPTOP_LANDINGS, ...COMPUTER_LANDINGS]"
      :current="landing?.path"
    />

    <!-- ── Cómo leer estos datos ──────────────────────────────────────────── -->
    <section id="como-leer" class="hub-section">
      <h2 class="cu-section-title">Cómo leer estos datos</h2>
      <BulletList class="mb-0">
        <li>
          Son precios <strong>pedidos</strong> en avisos vigentes, no precios de venta cerrados.
          Nadie publica cuánto se pagó por una computadora usada en Uruguay: lo que se puede medir
          es la oferta.
        </li>
        <li>
          <ProseText class="mb-0">
            <p>
              <strong>Las especificaciones son lo que dice el aviso</strong>, leídas del título y,
              en Facebook, de la descripción.
            </p>
            <p>
              Cuando el vendedor no las escribe y sube una captura del sistema, la etiqueta o la
              factura, las leemos de esa foto con una IA, y la ficha del aviso lo dice.
            </p>
            <p>
              No las verificamos: un «i7» puede ser de 2012 o de 2024, y por eso un procesador sin
              modelo exacto queda sin precio en vez de valuarse como el más caro o el más barato de
              su familia.
            </p>
          </ProseText>
        </li>
        <li>
          <ProseText class="mb-0">
            <p>
              <strong>Cuánto saldría armarla</strong> suma, pieza por pieza, la mediana de hoy de
              cada pieza nueva en Mercado Libre Uruguay y en tiendas de informática uruguayas.
            </p>
            <p>
              <strong>Sus piezas usadas</strong> suma la mediana de las mismas piezas vendidas
              sueltas en Facebook y Mercado Libre.
            </p>
            <p>
              La mother, la fuente y el gabinete casi nunca se declaran: se suponen, y la ficha lo
              dice. Se toma:
            </p>
            <BulletList>
              <li><strong>Mother:</strong> la más barata del socket.</li>
              <li><strong>Fuente:</strong> una que alcance para la placa.</li>
              <li><strong>Gabinete:</strong> uno básico.</li>
            </BulletList>
          </ProseText>
        </li>
        <li>
          <strong>Un total sólo se publica si todas las piezas tienen precio.</strong> Sumar las que
          lo tienen daría un número más bajo que el real y haría parecer cara cualquier PC: en esos
          avisos decimos cuántas piezas tienen precio y cuáles faltan.
        </li>
        <li>
          <strong>Cada aviso se muestra en la moneda en la que se publicó.</strong> Facebook marca
          los precios en pesos por defecto; cuando un monto sólo cierra en dólares («PC gamer RTX
          4060 $ 950») lo leemos en dólares, lo decimos en la tarjeta y ese aviso no entra en
          ninguna comparación.
        </li>
        <li>
          <ProseText class="mb-0">
            <p>
              <strong>El rendimiento estimado</strong> (el orden «Mejor rendimiento») es un índice
              propio de 0 a 100 armado con las piezas que declara el aviso:
            </p>
            <BulletList>
              <li><strong>Procesador:</strong> 45 %.</li>
              <li>
                <strong>Gráficos:</strong> 40 % (la placa de video, o los integrados del procesador
                si no tiene).
              </li>
              <li><strong>Memoria:</strong> 10 %.</li>
              <li><strong>Disco:</strong> 5 %.</li>
            </BulletList>
            <p>
              Lo que el aviso no dice cuenta como lo más básico, y un procesador del que sólo se
              sabe la familia («i7», sin modelo) se toma como el más viejo de esa familia y se marca
              con «≈».
            </p>
            <p>
              Sirve para ordenar la lista, no reemplaza un benchmark: no mide la refrigeración, la
              pantalla ni el estado de la máquina.
            </p>
          </ProseText>
        </li>
        <li>
          <strong>El gasto de luz y el índice de servidor son estimaciones nuestras.</strong> Nadie
          enchufó estas máquinas a un medidor: partimos del consumo en reposo de cada tipo de
          equipo, del límite de potencia de su procesador y su placa y de los discos que declara.
          Para el día completo suponemos el procesador trabajando al 15 % en promedio, sin monitor.
          En el índice pesan el procesador (40 %), la memoria (30 %), el bajo consumo (20 %) y el
          disco (10 %).
        </li>
        <li>
          «Pide menos de lo que vale» compara una PC contra lo que salen hoy sus mismas piezas, y
          una notebook, una all-in-one o una mini PC (que no se arman) contra lo que piden por
          máquinas iguales en el directorio. No dice que convenga: no sabemos si la máquina anda,
          cuánto uso tiene ni si trae garantía. Lo que el aviso declara que falla («no enciende»,
          «para repuesto») se muestra y deja al aviso fuera del veredicto.
        </li>
        <li>
          Tampoco publicamos el nombre ni el teléfono del vendedor, ni la descripción del aviso: el
          enlace va al aviso original.
        </li>
        <li v-if="sourceLine">
          Fuentes leídas en la última corrida: {{ sourceLine }}. {{ COVERAGE_LIMIT_NOTE }}
        </li>
      </BulletList>
    </section>

    <!-- ── Seguí con el detalle ───────────────────────────────────────────── -->
    <section class="hub-section">
      <h2 class="cu-section-title">Seguí con el detalle</h2>
      <VRow dense>
        <VCol cols="12" md="6">
          <VCard variant="outlined" :to="localePath(PC_BUILDER_PATH)" class="pa-4 h-100">
            <p class="card-title">Armar una PC con tu presupuesto</p>
            <p class="card-text">
              Piezas nuevas y usadas publicadas hoy que entran entre sí, con el aviso de cada una.
            </p>
          </VCard>
        </VCol>
        <VCol cols="12" md="6">
          <VCard variant="outlined" :to="localePath(PC_ANALYSIS_PATH)" class="pa-4 h-100">
            <p class="card-title">¿Armar una PC o comprarla armada?</p>
            <p class="card-text">
              Qué rinde más con cada presupuesto y qué piezas conviene comprar usadas.
            </p>
          </VCard>
        </VCol>
        <VCol cols="12" md="6">
          <VCard variant="outlined" :to="localePath(COMPUTER_COMPONENTS_PATH)" class="pa-4 h-100">
            <p class="card-title">Precios de componentes de PC en Uruguay</p>
            <p class="card-text">
              Procesadores, placas de video, RAM, discos y fuentes: lo que sale cada uno nuevo y
              usado hoy, y cuánto sale armar una PC de oficina o una gamer.
            </p>
          </VCard>
        </VCol>
        <VCol cols="12" md="6">
          <VCard variant="outlined" :to="localePath('/celulares-uruguay')" class="pa-4 h-100">
            <p class="card-title">Precio de celulares en Uruguay</p>
            <p class="card-text">
              Cuánto sale cada modelo acá y cuánto costaría el mismo equipo traído de Estados
              Unidos.
            </p>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- :ad="false": el directorio ya lleva su unidad en la grilla (tests/unit/feedAd.test.ts). -->
    <FaqSection
      :items="faq"
      heading="Preguntas frecuentes"
      :expanded="true"
      :ad="false"
      class="mb-8"
    />

    <VAlert type="info" variant="tonal" density="comfortable" icon="mdi-scale-balance">
      Esto es una comparación de precios pedidos en avisos públicos, con su fecha. No es una
      tasación, no es una recomendación de compra y no dice si una computadora anda.
    </VAlert>
    <DirectoryCoverageDialog
      v-model:open="coverageOpen"
      anchor="como-leer"
      title="Fuentes y cobertura"
      lead="Son precios pedidos en avisos vigentes, no precios de venta cerrados. Nadie publica cuánto se pagó por una computadora usada en Uruguay: lo que se puede medir es la oferta."
      :total="payload.coverage ? payload.coverage.counts.total.toLocaleString('es-UY') : ''"
      total-label="Avisos vigentes"
      :total-note="readAt ? `Última lectura el ${readAt}` : undefined"
      :unavailable="
        payload.status === 'preparing'
          ? 'El relevamiento está arrancando: todavía no publicamos ningún aviso.'
          : 'No pudimos leer el catálogo en este momento. Probá de nuevo en unos minutos.'
      "
      :sources="coverageRows"
      :notes="coverageNotes"
    />
  </VContainer>
</template>

<script setup lang="ts">
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import type { FaqItem } from '~/utils/faqAnswers'
import {
  COMPUTADORAS_PATH,
  COMPUTER_COMPONENTS_PATH,
  COMPUTER_NOTEBOOKS_PATH,
  COMPUTER_OPPORTUNITIES_PATH,
  computerAvisoPath,
  computerFiltered,
  computerLongDate,
  computerNormalizeQuery,
  computerPrecioTipicoAnswer,
} from '~/utils/computadoras'
import { PC_ANALYSIS_PATH, PC_BUILDER_PATH } from '~/utils/pcBuilder'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import {
  COMPUTER_LANDINGS,
  LAPTOPS_LANDING,
  LAPTOP_LANDINGS,
} from '~/utils/searchLandings/computers'
import type { SearchLanding } from '~/utils/searchLandings/core'

/** `landing`: este directorio como página de búsqueda, con un filtro ya puesto (utils/searchLandings/). */
const props = defineProps<{ landing?: SearchLanding }>()
const localePath = useLocalePath()
const { query, data, payload, pending, update } = await useComputerDirectory({
  landing: props.landing,
})

const readAt = computed(() => computerLongDate(payload.value.coverage?.generatedAt || null))
const sourceLine = computed(() => {
  const counts = payload.value.coverage?.counts
  if (!counts) return ''
  return [
    counts.facebook ? `Facebook Marketplace (${counts.facebook.toLocaleString('es-UY')})` : null,
    counts.mercadolibre ? `Mercado Libre (${counts.mercadolibre.toLocaleString('es-UY')})` : null,
  ]
    .filter(Boolean)
    .join(' · ')
})

/** Lo mismo en «Cómo leer estos datos» y en el popup de fuentes: se escribe una vez. */
const COVERAGE_LIMIT_NOTE =
  'Ninguna declara haber leído todo el mercado, así que el conteo es de avisos vistos y no de computadoras en venta en Uruguay.'

// «Fuentes y cobertura» (components/directory/CoverageDialog.vue). Dos fuentes traen avisos
// (`counts` dice cuántos de cada una) y las demás que la corrida declara dan el precio de las
// piezas nuevas: van sin cifra, con su fecha de lectura.
const ADVERT_SOURCES = [
  { id: 'facebook', name: 'Facebook Marketplace' },
  { id: 'mercadolibre', name: 'Mercado Libre' },
] as const
const coverageOpen = ref(false)
const coverageRows = computed(() => {
  const coverage = payload.value.coverage
  if (!coverage) return []
  const runs = new Map(coverage.sources.map(run => [run.id, run]))
  return coverageRowsFromReads(
    [
      ...ADVERT_SOURCES.map(source => ({
        ...source,
        listings: coverage.counts[source.id],
        // Sin registro de la corrida no se afirma un problema que nadie midió.
        ok: runs.get(source.id)?.ok ?? true,
        lastReadAt: runs.get(source.id)?.lastOkAt,
      })),
      ...coverage.sources
        .filter(run => !ADVERT_SOURCES.some(source => source.id === run.id))
        .map(run => ({
          id: run.id,
          name: run.label,
          listings: 0,
          ok: run.ok,
          lastReadAt: run.lastOkAt,
          badge: 'Precios de referencia',
        })),
    ],
    { number: value => value.toLocaleString('es-UY'), date: computerLongDate }
  )
})
const coverageNotes = computed(() =>
  [
    COVERAGE_LIMIT_NOTE,
    coverageRows.value.some(row => row.badge)
      ? 'Los precios de referencia son los de cada pieza nueva en Mercado Libre Uruguay y en tiendas de informática uruguayas: de ahí sale cuánto saldría armar cada PC hoy.'
      : '',
  ].filter(Boolean)
)

/** Un atajo reemplaza los filtros, conserva el orden y sube a la lista. */
function applyShortcut(params: Record<string, string>) {
  update(computerNormalizeQuery({ ...params, orden: query.value.orden }))
  scrollToPageTop('pc-resultados')
}

// Las respuestas se calculan de los MISMOS datos que la página imprime, así el texto visible y el
// schema.org no pueden divergir (misma técnica que /motos-usadas-uruguay).
const faq = computed<FaqItem[]>(() => [
  {
    id: 'pc-precio-tipico',
    question: '¿Cuánto sale una computadora usada en Uruguay?',
    answer: computerPrecioTipicoAnswer(payload.value.items, payload.value.coverage),
  },
  {
    id: 'pc-armarla',
    question: '¿Cómo sé si una PC usada está cara?',
    answer:
      'Comparando lo que piden contra lo que salen hoy sus mismas piezas.\n' +
      'En cada PC de escritorio hacemos dos sumas:\n' +
      '- Armarla nueva: la mediana del precio nuevo de cada pieza en Mercado Libre Uruguay y en tiendas uruguayas.\n' +
      '- Juntarlas usadas: la mediana de las mismas piezas vendidas sueltas y usadas.\n' +
      'Lo que publicamos depende de si están todos los precios:\n' +
      '- Si todas las piezas tienen precio: decimos cuánto pide el aviso contra esa suma.\n' +
      '- Si a alguna le falta: no publicamos un total, porque daría un número más bajo que el real.',
  },
  {
    id: 'pc-precio-pedido',
    question: '¿Estos precios son de venta o de aviso?',
    answer:
      'Son precios pedidos en avisos vigentes, no precios de venta cerrados. Nadie publica cuánto se pagó por una computadora usada en Uruguay, así que lo que se puede medir es la oferta.',
  },
  {
    id: 'pc-especificaciones',
    question: '¿Las especificaciones están verificadas?',
    answer:
      'No. Son lo que dice el aviso. Antes de pagar, pedí ver la máquina encendida y el modelo exacto de cada pieza.\n' +
      'Las leemos del título y de la descripción y, cuando el vendedor sube una captura o una etiqueta con las especificaciones, de esa foto (la ficha aclara qué dato salió de una foto).\n' +
      'Un procesador sin modelo exacto («i7») no se valúa como ningún i7 concreto: queda sin precio, porque un i7 de 2012 y uno de 2024 valen cosas muy distintas.',
  },
  {
    id: 'pc-moneda',
    question: '¿Por qué algunos precios están en pesos y otros en dólares?',
    answer:
      'Porque así los publica cada vendedor, y la cifra que leés es la del aviso. Facebook marca todo en pesos por defecto: cuando un monto sólo cierra en dólares lo leemos en dólares y lo decimos, y esos avisos no entran en ninguna comparación. El filtro y el orden por precio usan el valor en dólares que calculamos con la cotización de la corrida.',
  },
])

// ── SEO ────────────────────────────────────────────────────────────────────
// Absoluto y literal, nunca con localePath: esta familia es sólo en español.
if (props.landing) {
  useSearchLandingSeo({
    landing: props.landing,
    directory: { label: 'Computadoras usadas', path: COMPUTADORAS_PATH },
    tag: 'COMPUTADORAS USADAS',
    total: () => payload.value.total,
    failed: () => payload.value.status !== 'ok',
    items: () =>
      payload.value.items.map(item => ({ name: item.title, path: computerAvisoPath(item.slug) })),
  })
} else {
  const CANONICAL = `https://cambio-uruguay.com${COMPUTADORAS_PATH}`
  const TITLE = 'Computadoras usadas en Uruguay'
  const DESCRIPTION =
    'Notebooks, PCs y piezas usadas de Facebook y Mercado Libre, con lo que saldría armar cada PC con piezas nuevas y cuánto valen sus piezas usadas hoy.'

  defineOgImageComponent('Cambio', {
    title: TITLE,
    subtitle: 'Y cuánto saldría armarlas con piezas nuevas',
    tag: 'COMPUTADORAS · PRECIOS',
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
    robots: () => (computerFiltered(query.value) ? 'noindex, follow' : ROBOTS_INDEXABLE),
  })

  // El FAQPage lo emite FaqSection: no se repite acá.
  useHead(() => ({
    link: [{ rel: 'canonical', href: CANONICAL }],
    meta: [
      {
        name: 'keywords',
        content:
          'computadoras usadas uruguay, notebook usada uruguay, pc gamer usada montevideo, placa de video usada uruguay, cuanto sale armar una pc uruguay',
      },
    ],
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
                { '@type': 'ListItem', position: 3, name: 'Computadoras usadas', item: CANONICAL },
              ],
            },
          ],
        }),
      },
    ],
  }))
}
</script>

<style scoped>
/* Rol Display de DESIGN.md (el idiom .hero-title): a tamaño fijo un título de 50+ caracteres ocupa
   cinco líneas a 390 px de ancho. */
.pc-title {
  margin: 0 0 8px;
}
.hub-section {
  margin-top: var(--cu-section-gap);
}
.hub-section h2 {
  margin: 0 0 12px;
}
.card-title {
  margin: 0;
  font-weight: 700;
}
.card-text {
  margin: 6px 0 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>

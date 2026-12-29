<!--
THESIS: who wants a PS5 or an iPad opens Mercado Libre, four shops and Marketplace, and still does not
know whether the used one is worth it. Here the three are one list, and above it each kind says what it
is asked for new and used.
OWN-WORLD: the form of /computadoras-usadas-uruguay and /cortadoras-de-cesped-uruguay (breadcrumb, H1,
figures that filter, filter column, grid of cards).
Shared by the directories of utils/tecnologia.ts and by their search pages (`landing`: the same list
with a filter already set). Spanish only: docs/app/TECNOLOGIA.md.
-->
<template>
  <VContainer class="py-6 py-md-10">
    <PageCrumbs :items="crumbs" class="px-0 pb-2" />
    <header class="mb-6">
      <h1 class="cu-page-title mt-0 mb-2">{{ landing?.name ?? copy.title }}</h1>
      <DirectoryLead>
        {{ landing?.lead ?? copy.lead }}
        <template v-if="payload.total > 0">
          Hoy hay <strong>{{ payload.total.toLocaleString('es-UY') }}</strong>
          {{ payload.total === 1 ? 'aviso' : 'avisos'
          }}<template v-if="readAt">, leídos el {{ readAt }}</template
          >.
        </template>
        <template v-if="!landing" #links>
          <DirectoryCoverageLink anchor="como-leer" @open="coverageOpen = true">
            Fuentes y cobertura
          </DirectoryCoverageLink>
        </template>
      </DirectoryLead>
    </header>

    <DirectoryPriceTiles
      v-if="!landing && tiles.length"
      heading="Cuánto se pide hoy"
      :tiles="tiles"
      @pick="pickTile"
    >
      Lo que se suele pedir (la mediana) por cada opción. Tocá una para ver sus avisos.
    </DirectoryPriceTiles>

    <VAlert
      v-if="payload.status === 'preparing'"
      type="info"
      variant="tonal"
      icon="mdi-progress-clock"
      class="mb-6"
    >
      El primer relevamiento todavía no terminó, así que no hay avisos para mostrar. Volvé a mirar
      mañana.
    </VAlert>
    <VAlert
      v-else-if="payload.status === 'unavailable'"
      type="warning"
      variant="tonal"
      icon="mdi-database-off-outline"
      class="mb-6"
    >
      No pudimos leer los avisos en este momento. Probá de nuevo en unos minutos.
    </VAlert>
    <TecnologiaDirectory
      v-else
      :query="query"
      :payload="payload"
      :loaded="Boolean(data)"
      :pending="pending"
      @update="update"
    />

    <SearchLandingsLinks
      v-if="TECNOLOGIA_LANDINGS[category].length"
      :landings="TECNOLOGIA_LANDINGS[category]"
      :current="landing?.path"
    />

    <template v-if="!landing">
      <section class="cu-gap-above" aria-labelledby="tec-elegir">
        <h2 id="tec-elegir" class="cu-section-title mt-0 mb-3">Qué mirar antes de comprar</h2>
        <BulletList class="mb-0">
          <li v-for="tip in copy.tips" :key="tip.term">
            <strong>{{ tip.term }}</strong
            >: <span>{{ tip.text }}</span>
          </li>
        </BulletList>
      </section>

      <section id="como-leer" class="cu-gap-above" aria-labelledby="tec-leer">
        <h2 id="tec-leer" class="cu-section-title mt-0 mb-3">Cómo leer estos datos</h2>
        <BulletList class="mb-0">
          <li v-for="note in NOTES" :key="note">{{ note }}</li>
        </BulletList>
      </section>

      <FaqSection :items="faq" heading="Preguntas frecuentes" :ad="false" class="cu-gap-above" />

      <nav class="cu-gap-above" aria-labelledby="tec-otros">
        <h2 id="tec-otros" class="cu-section-title mt-0 mb-4">
          {{ config.vehicle ? 'Otros directorios' : 'Otros directorios de tecnología' }}
        </h2>
        <LinkRows :items="siblings" />
      </nav>

      <DirectoryCoverageDialog
        v-model:open="coverageOpen"
        anchor="como-leer"
        title="Fuentes y cobertura"
        lead="Cada fila dice cuántos avisos leyó esa fuente en la última corrida, contando todos los directorios que salen de esa misma lectura."
        :total="payload.total.toLocaleString('es-UY')"
        total-label="Avisos en esta página"
        :total-note="readAt ? `Última lectura el ${readAt}` : undefined"
        unavailable="No pudimos leer la última corrida. Probá de nuevo en unos minutos."
        :sources="coverageRows"
        :notes="[NOTES[0]]"
      />
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import { equiparMoney } from '~/utils/equipar'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import type { SearchLanding } from '~/utils/searchLandings/core'
import { TECNOLOGIA_LANDINGS } from '~/utils/searchLandings/tecnologia'
import {
  TECNOLOGIA_ANCHOR,
  TECNOLOGIA_PAGES,
  tecnologiaFiltered,
  tecnologiaNormalizeQuery,
  type TecnologiaCategory,
} from '~/utils/tecnologia'
import { TECNOLOGIA_COPY, tecnologiaPriceFaq } from '~/utils/tecnologiaPages'

const props = defineProps<{ category: TecnologiaCategory; landing?: SearchLanding }>()
const config = TECNOLOGIA_PAGES[props.category]
const copy = TECNOLOGIA_COPY[props.category]
const NOTES = [
  'Son precios pedidos en avisos vigentes, no precios de venta cerrados, y no están todos los que hay en Uruguay.',
  config.vehicle
    ? 'La marca, el modelo y la cilindrada son lo que dice el título. No los verificamos.'
    : 'El modelo, la memoria y la pantalla son lo que dice el título. No los verificamos.',
  config.vehicle
    ? 'Los repuestos, cascos, cubiertas, trailers y juguetes a batería quedan afuera, por lo que dicen y por un precio mínimo de cada tipo.'
    : 'Los juegos, fundas, controles, correas y repuestos quedan afuera, por lo que dicen y por un precio mínimo de cada tipo.',
  'Un aviso que nadie volvió a ver en tres días sale de la lista.',
  'No publicamos el nombre ni el teléfono del vendedor particular: el enlace va al aviso original.',
] as const

const localePath = useLocalePath()
const { query, data, pending, payload, update } = await useTecnologiaDirectory(
  props.category,
  props.landing
)

const crumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
  ...(props.landing
    ? [{ title: config.name, to: localePath(config.path) }, { title: props.landing.name }]
    : [{ title: config.name }]),
])

const siblings = computed(() =>
  (config.vehicle
    ? [
        { name: 'Motos usadas', path: '/motos-usadas-uruguay' },
        { name: 'Autos usados', path: '/autos-usados-uruguay' },
        { name: 'Cortadoras de césped y tractores', path: '/cortadoras-de-cesped-uruguay' },
        { name: 'Bicicletas eléctricas', path: '/bicicletas-electricas-uruguay' },
        { name: 'Monopatines eléctricos', path: '/monopatines-electricos-uruguay' },
      ]
    : [
        ...Object.values(TECNOLOGIA_PAGES).filter(
          page => page.path !== config.path && !page.vehicle
        ),
        { name: 'Celulares', path: '/celulares-uruguay' },
        { name: 'Computadoras', path: '/computadoras-usadas-uruguay' },
      ]
  ).map(page => ({ to: localePath(page.path), href: page.path, label: page.name }))
)

const longDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Montevideo',
  })
const readAt = computed(() => {
  const at = payload.value.coverage?.generatedAt
  return at ? longDate(at) : ''
})

/** One tile per kind with a measured price: new on top, used under it. */
const tiles = computed(() =>
  (payload.value.coverage?.summary ?? [])
    .filter(row => row.newMedianUyu || row.usedMedianUyu)
    .map(row => {
      const [ending, both] = [config.feminine ? 'a' : 'o', row.newMedianUyu && row.usedMedianUyu]
      const count = row.newN + row.usedN
      return {
        key: row.variant,
        label: row.label,
        median: equiparMoney((row.newMedianUyu ?? row.usedMedianUyu)!),
        range: both
          ? `Usad${ending}: ${equiparMoney(row.usedMedianUyu!)}`
          : row.newMedianUyu
            ? `Nuev${ending}`
            : `Usad${ending}`,
        n: `${count.toLocaleString('es-UY')} avisos`,
        active: query.value.tipo === row.variant,
      }
    })
)
function pickTile(tile: { key: string; active: boolean }) {
  update(
    tecnologiaNormalizeQuery(
      { tipo: tile.active ? '' : tile.key, orden: query.value.orden },
      props.category
    )
  )
  scrollToPageTop(TECNOLOGIA_ANCHOR)
}

const coverageOpen = ref(false)
const coverageRows = computed(() =>
  coverageRowsFromReads(
    (payload.value.coverage?.runs ?? []).map(run => ({
      id: run.key,
      name: run.label,
      listings: run.listings,
      ok: run.ok,
    })),
    { number: value => value.toLocaleString('es-UY'), date: longDate }
  )
)

const faq = computed(() => {
  const price = tecnologiaPriceFaq(props.category, payload.value.coverage)
  return [...(price ? [price] : []), ...copy.faq]
})

if (props.landing) {
  useSearchLandingSeo({
    landing: props.landing,
    directory: { label: config.name, path: config.path },
    tag: 'TECNOLOGÍA · PRECIOS',
    total: () => payload.value.total,
    failed: () => payload.value.status === 'unavailable',
    // The adverts have no page here: the list in the schema would only point outside.
    items: () => [],
  })
} else {
  usePageSeo(() => ({
    path: config.path,
    title: copy.title,
    description: copy.description,
    crumb: config.name,
    parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
    type: 'website' as const,
    keywords: copy.keywords,
    card: { title: copy.title, subtitle: 'Nuevos y usados, en una sola lista', tag: 'TECNOLOGÍA' },
    // Every combination of filters is a thin copy, and an empty directory is not an answer yet.
    robots:
      tecnologiaFiltered(query.value) ||
      payload.value.status === 'preparing' ||
      (payload.value.status === 'ok' && !payload.value.total)
        ? 'noindex, follow'
        : ROBOTS_INDEXABLE,
  }))
}
</script>

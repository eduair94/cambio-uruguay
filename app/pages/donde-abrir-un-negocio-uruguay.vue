<!--
THESIS: quien va a poner un negocio pregunta «¿dónde falta uno?» o «¿qué falta acá?». Se elige el rubro, la zona o los
dos, y la página contesta con el mapa y una lista ordenada.
OWN-WORLD: el mapa y la respuesta corta, en dos mitades; abajo la tabla entera, los puntos en la calle y cómo se calcula.
Lo calcula sync_negocios_nichos.ts (classes/negocios/nichos/); acá sólo se escribe. docs/app/NICHOS_DE_NEGOCIOS.md.
-->
<template>
  <ContentPage :page="NICHES_PAGE" :robots="robots">
    <template #lead>
      <template v-if="ready">
        Comparamos <strong>{{ formatCount(total) }}</strong> negocios de
        {{ view.rubros.length }} rubros con la gente que vive en {{ view.zones.length }} barrios y
        ciudades. Elegí qué querés abrir, dónde, o las dos cosas.
      </template>
      <template v-else>
        Qué rubro falta en cada barrio de Montevideo y en cada ciudad del interior.
      </template>
    </template>

    <VAlert v-if="view.status === 'preparing'" type="info" variant="tonal" class="cu-gap-below">
      Estamos haciendo la primera cuenta. Volvé en un rato.
    </VAlert>
    <LoadError v-else-if="!ready" class="cu-gap-below" @retry="refresh()" />

    <div v-else class="page-free" @click="showAnswer">
      <NegocioNichosExplorer
        class="cu-gap-below"
        :view="view"
        :asked="chosen"
        :zones="zones"
        :aria-busy="pending"
        @pick="pick"
      />

      <PageSection v-if="tiles.length" id="rubros" title="Qué se puede abrir" free>
        <PhotoTiles :items="tiles" :visible="8" more-label="Ver los demás rubros">
          <template #default="{ item }">
            <span class="photo-tiles__meta">
              <template v-if="item.gaps === 1">Falta en 1 zona</template>
              <template v-else-if="item.gaps">Falta en {{ formatCount(item.gaps) }} zonas</template>
              <template v-else>Sin faltantes claros</template>
            </span>
          </template>
        </PhotoTiles>
      </PageSection>

      <VAlert v-if="rubro?.key === 'farmacias'" type="warning" variant="tonal" class="cu-gap-below">
        En casi todas las ciudades la ley no deja abrir otra farmacia: donde ya hay dos, pide más de
        5.000 habitantes por cada una.
        <a :href="PHARMACY_LAW_URL" target="_blank" rel="noopener" class="cu-link">
          Leer el artículo
        </a>
      </VAlert>
      <VAlert v-if="rubro?.key === 'opticas'" type="info" variant="tonal" class="cu-gap-below">
        Una óptica necesita la habilitación del Ministerio de Salud Pública y un director técnico.
        <a :href="OPTICIAN_PERMIT_URL" target="_blank" rel="noopener" class="cu-link">
          Ver el trámite
        </a>
      </VAlert>

      <PageSection
        v-if="view.spots.length"
        id="puntos"
        title="Puntos con muchos vecinos y ninguno cerca"
        free
      >
        <template #intro>
          Lugares donde el más cercano queda a más de 1 km y ya hay otros comercios. Los números son
          los del mapa.
        </template>
        <FactTable
          :headers="spotHeaders"
          :items="spotRows"
          caption="Puntos con vecinos sin ninguno cerca"
        >
          <template #item.place="{ item }">
            <a :href="item.map" target="_blank" rel="nofollow noopener" class="cu-link cu-target">
              <span v-if="item.street">
                <span>Cerca de</span>&nbsp;<span translate="no">{{ item.street }}</span>
              </span>
              <template v-else>Ver el punto en Google Maps</template>
            </a>
          </template>
          <template #item.zone="{ item }"
            ><span translate="no">{{ item.zone }}</span></template
          >
        </FactTable>
      </PageSection>

      <PageSection
        v-if="sundayZones.length"
        id="domingo"
        title="Zonas donde cierran el domingo"
        free
      >
        <template #intro>
          Otro hueco es el horario. En estas zonas, ninguno de los que publican su horario abre el
          domingo.
        </template>
        <RowList>
          <RowItem v-for="item in sundayZones" :key="item.id" :to="to({ zona: item.id })">
            <span translate="no">{{ item.name }}</span>
            <template #subtitle> {{ formatCount(item.population) }} habitantes </template>
          </RowItem>
        </RowList>
      </PageSection>

      <PageSection id="tabla" free>
        <template #title>
          <template v-if="rubro">
            <span>{{ rubro.title }}</span
            >, zona por zona
          </template>
          <template v-else-if="zone">
            Qué falta en <span translate="no">{{ zone.name }}</span>
          </template>
          <template v-else>Todos los huecos</template>
        </template>
        <component
          :is="folded ? CollapsibleSection : 'div'"
          :key="tableKey"
          v-bind="folded"
        >
          <DataTableTools
            :headers="headers"
            :items="view.rows"
            noun="filas"
            label="dónde falta cada rubro"
          >
            <template #item.rubro="{ item }">
              <NuxtLink :to="to({ rubro: item.rubro, zona: item.zone })" class="cu-link cu-target">
                {{ rubroOfKey(item.rubro).title }}
              </NuxtLink>
            </template>
            <template #item.zone="{ item }">
              <NuxtLink
                v-if="rubro"
                :to="to({ rubro: item.rubro, zona: item.zone })"
                class="cu-link cu-target"
                translate="no"
              >
                {{ nameOf(item) }}
              </NuxtLink>
              <span v-else translate="no">{{ nameOf(item) }}</span>
            </template>
            <template #item.verdict="{ item }"><NegocioNichosVerdict :cell="item" /></template>
          </DataTableTools>
        </component>
      </PageSection>
    </div>

    <PageSection id="como-leerlo" title="Qué quiere decir cada palabra">
      <BulletList>
        <li>
          <strong>Falta.</strong> Hay bastantes menos que en zonas con la misma gente y el mismo
          comercio, y alrededor tampoco sobran.
        </li>
        <li>
          <strong>Podría faltar.</strong> Lo mismo, con una diferencia más chica o en un lugar que
          ya tiene más por vecino que el promedio del país.
        </li>
        <li>
          <strong>Lo cubren cerca.</strong> Hay menos, pero las zonas de al lado compensan: a menos
          de 1,5 km hay más por vecino que en el promedio del país.
        </li>
        <li><strong>Parejo.</strong> Los que corresponden.</li>
        <li><strong>Ya hay muchos.</strong> Más que en las zonas parecidas.</li>
        <li>
          <strong>La ley no deja.</strong> Sólo farmacias: la ciudad ya tiene las que la ley permite
          para su cantidad de habitantes.
        </li>
      </BulletList>
      <template #note>
        Es una cuenta sobre datos públicos, no un estudio de mercado. No mide cuánto se vende ni
        cuánto gana cada negocio.
      </template>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import CollapsibleSection from '~/components/CollapsibleSection.vue'
import { formatCount } from '~/utils/apiKeys'
import type { DataTableToolsHeader } from '~/utils/tableTools'
import {
  closedOnSunday,
  emptyNiches,
  expectedCount,
  type NicheCell,
  nichesQuery,
  nichesQueryParams,
  NICHES_PATH,
  type NichesQuery,
  type NichesView,
  rubroOfKey,
  sundayOf,
  verdictLabel,
} from '~/utils/negocioNichos'
import { NICHES_PAGE, OPTICIAN_PERMIT_URL, PHARMACY_LAW_URL } from '~/utils/negocioNichosContent'
import { negocioRubro } from '~/utils/negociosRubros'

const route = useRoute()
const asked = computed(() => nichesQuery(route.query))
const params = computed(() => nichesQueryParams(asked.value))
const { data, pending, refresh } = await useAsyncData(
  'negocio-nichos',
  () => $fetch<NichesView>('/api/negocio-nichos', { query: params.value }),
  { watch: [() => JSON.stringify(params.value)] }
)
const view = computed(() => data.value ?? emptyNiches('unavailable'))
const ready = computed(() => view.value.status === 'ready')
usePageUnavailable(!ready.value, { keepStatus: true })

/** Un rubro o una zona son vistas de la misma página: se siguen, no se indexan. */
const robots = computed(() => (Object.keys(params.value).length ? 'noindex, follow' : undefined))

const zones = computed(() => new Map(view.value.zones.map(zone => [zone.id, zone])))
/** Lo que contesta la vista cargada: con esto se escribe la página. */
const query = computed(() => view.value.query)
/** Lo pedido en la dirección, sin una zona que ya no está en la lista: lo que muestran los dos campos. */
const chosen = computed(() => ({
  ...asked.value,
  zona: zones.value.has(asked.value.zona) ? asked.value.zona : '',
}))
const rubro = computed(() => negocioRubro(query.value.rubro))
const zone = computed(() => (rubro.value ? null : (zones.value.get(query.value.zona) ?? null)))
const total = computed(() => view.value.rubros.reduce((sum, one) => sum + one.count, 0))
const nameOf = (cell: { zone: string }) => zones.value.get(cell.zone)?.name ?? ''

/** La portada: cada rubro con su dibujo, primero los que faltan en más zonas. */
const localePath = useLocalePath()
const tiles = computed(() =>
  query.value.rubro || query.value.zona
    ? []
    : view.value.rubros
        .map(({ rubro: key }) => ({
          key,
          title: rubroOfKey(key).title,
          photo: `/img/grabados/negocios/${key}.webp`,
          alt: '',
          href: localePath({ path: NICHES_PATH, query: { rubro: key } }),
          gaps: view.value.rows.filter(row => row.rubro === key).length,
        }))
        .sort((a, b) => b.gaps - a.gaps)
)

const pick = (next: NichesQuery) => navigateTo({ query: nichesQueryParams(next) })
const to = (next: Partial<NichesQuery>) => ({
  query: nichesQueryParams({ ...query.value, ...next }),
})
/** Un enlace a otro rubro o a otra zona deja la página donde está: la respuesta queda arriba. */
function showAnswer(event: MouseEvent) {
  const link = (event.target as Element).closest('a')
  if (!link || link.pathname !== location.pathname || event.ctrlKey || event.metaKey) return
  document.getElementById('respuesta')?.scrollIntoView({ block: 'start' })
}

const tableKey = computed(() => (rubro.value ? 'rubro' : zone.value ? 'zona' : 'todo'))
const tableTitle = computed(() => {
  const rowsCount = view.value.rows.length
  if (rubro.value) return `Ver las ${rowsCount} zonas`
  return zone.value ? `Ver los ${rowsCount} rubros` : `Ver los ${rowsCount} huecos`
})
/**
 * Una tabla larga va plegada. Con un rubro se dibuja al abrirla: esas vistas no se indexan, y sus 140 filas le costaban
 * al servidor 3 de los 4 segundos de cada pedido.
 */
const folded = computed(() =>
  view.value.rows.length > 10 ? { title: tableTitle.value, eager: !rubro.value } : undefined
)
const headers = computed((): DataTableToolsHeader<NicheCell>[] => {
  const sunday = (cell: NicheCell) => {
    const open = sundayOf(cell)
    return open === null ? '—' : `${open} de ${cell.hours.known}`
  }
  return [
    ...(rubro.value
      ? []
      : [
          { key: 'rubro', title: 'Rubro', text: (cell: NicheCell) => rubroOfKey(cell.rubro).title },
        ]),
    ...(zone.value
      ? []
      : [
          { key: 'zone', title: 'Zona', text: nameOf },
          {
            key: 'department',
            title: 'Departamento',
            text: (cell: NicheCell) => zones.value.get(cell.zone)?.department,
          },
        ]),
    ...(rubro.value || zone.value
      ? [{ key: 'verdict', title: 'Qué pasa', text: verdictLabel }]
      : []),
    { key: 'count', title: 'Hay', align: 'end' },
    { key: 'expected', title: 'En zonas parecidas', align: 'end', text: expectedCount },
    {
      key: 'far',
      title: 'Vecinos a más de 1 km',
      align: 'end',
      text: cell => `${cell.far} %`,
    },
    {
      key: 'around',
      title: 'Vecinos por negocio, con los de alrededor',
      align: 'end',
      text: cell => cell.around?.toLocaleString('es-UY') ?? 'Ninguno',
    },
    ...(rubro.value || zone.value
      ? [{ key: 'sunday', title: 'Abren el domingo', align: 'end' as const, text: sunday }]
      : []),
  ]
})

const spotHeaders = computed(() => [
  { key: 'n', title: 'N.º' },
  ...(rubro.value ? [] : [{ key: 'rubro', title: 'Rubro' }]),
  { key: 'place', title: 'Lugar' },
  { key: 'zone', title: 'Zona' },
  { key: 'people', title: 'Vecinos sin ninguno cerca', align: 'end' as const },
  { key: 'nearest', title: 'El más cercano', align: 'end' as const },
  { key: 'commerce', title: 'Otros comercios a 1 km', align: 'end' as const },
])
const spotRows = computed(() =>
  view.value.spots.map((spot, index) => ({
    n: index + 1,
    rubro: rubroOfKey(spot.rubro).title,
    zone: nameOf(spot),
    street: spot.street,
    people: spot.people.toLocaleString('es-UY'),
    nearest: `${(spot.nearestM / 1000).toLocaleString('es-UY')} km`,
    commerce: spot.commerce,
    map: `https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`,
  }))
)
const sundayZones = computed(() =>
  rubro.value ? closedOnSunday(view.value.rows, zones.value) : []
)
</script>

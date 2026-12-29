<!-- Una pieza de PC por modelo: cuántos avisos hay de cada uno, desde cuánto, y si por esa plata hay algo mejor. -->
<template>
  <VContainer>
    <PageCrumbs :items="breadcrumbs" class="px-0 pb-2" />
    <LoadError v-if="!data || !piece" @retry="refresh()" />
    <template v-else>
      <PageHead :title="`${PC_ROLE_TITLE[piece.role]} en Uruguay`" align="start">
        <template v-if="data.models.length">
          Hay {{ pcAdverts(data.total) }} publicados hoy en tiendas, Mercado Libre y Marketplace.
          Tocá un modelo para ver sus precios.
        </template>
        <template #after>
          <div class="cu-actions">
            <VBtn
              :to="localePath(directoryLink)"
              color="primary"
              variant="tonal"
              prepend-icon="mdi-format-list-bulleted"
            >
              Ver todos los avisos
            </VBtn>
          </div>
        </template>
      </PageHead>

      <VAlert v-if="!data.models.length" type="info" variant="tonal" class="cu-gap-below">
        Estamos juntando los avisos de hoy. Volvé en un rato.
      </VAlert>

      <PageSection
        v-if="data.example"
        id="mejor"
        title="¿Hay algo mejor por la misma plata?"
        intro="Elegí lo que pensás comprar. Lo comparamos con todos los avisos de hoy, de cualquier marca."
        free
      >
        <PcBetterBox
          :key="piece.role"
          :piece="piece"
          :models="data.models"
          :initial="data.example"
          :usd-uyu="data.usdUyu"
        />
      </PageSection>

      <PageSection
        v-if="data.models.length"
        id="modelos"
        :title="MODELS_TITLE[piece.modelNoun]"
        free
      >
        <div class="piece-filters">
          <VTextField
            v-model="search"
            label="Buscar"
            :placeholder="data.models[0]!.name"
            prepend-inner-icon="mdi-magnify"
            variant="outlined"
            density="comfortable"
            hide-details
            clearable
            data-testid="pc-models-search"
          />
          <DirectoryManySelect
            v-for="facet in facets"
            :key="facet.key"
            :model-value="multiFilterList(query[facet.key])"
            :items="facet.options"
            :label="facet.label"
            placeholder="Cualquiera"
            :data-testid="`pc-models-${facet.key}`"
            @update:model-value="(value: string[]) => set({ [facet.key]: (value ?? []).join(',') })"
          />
          <VSelect
            :model-value="query.orden"
            :items="sorts"
            label="Ordenar"
            variant="outlined"
            density="comfortable"
            hide-details
            data-testid="pc-models-sort"
            @update:model-value="(value: PcModelSort) => set({ orden: value })"
          />
        </div>
        <EmptyResults
          v-if="!matches.length"
          art="computadoras"
          title="Ninguno con esos filtros"
          clearable
          @clear="clear"
        />
        <template v-else>
          <p class="text-body-2 text-medium-emphasis mt-4 mb-3" aria-live="polite">
            <span v-if="matches.length === 1">Uno solo.</span>
            <span v-else>{{ matches.length }} en total.</span>
            {{ ' ' }}<span>{{ SORT_NOTES[query.orden] }}</span>
          </p>
          <PcModelTiles
            v-if="tiles.length"
            :piece="piece"
            :models="tiles"
            :estado="query.estado"
            :visible="filtered ? undefined : TILES_IN_SIGHT"
            :eager="data.example ? 0 : 2"
          />
          <template v-if="few.length">
            <h3 v-if="tiles.length" class="cu-block-title mt-6 mb-3">
              Con uno o dos avisos publicados
            </h3>
            <PcModelTiles
              :piece="piece"
              :models="few"
              :estado="query.estado"
              :visible="filtered ? undefined : FEW_IN_SIGHT"
              :heading="tiles.length ? 'h4' : 'h3'"
            />
          </template>
        </template>
      </PageSection>

      <FaqSection :items="pcPieceFaq(piece)" heading="Preguntas frecuentes" :ad="false" />
      <PageNextSteps :links="nextSteps" class="cu-gap-above" />
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { carPagesLd } from '~/utils/carBrandPage'
import { COMPUTADORAS_PATH } from '~/utils/computadoras'
import { multiFilterList } from '~/utils/multiFilter'
import { PC_BUILDER_PATH, PC_PARTS_PATH, PC_ROLE_TITLE } from '~/utils/pcBuilder'
import {
  PC_MODEL_TILE_MIN,
  PC_PIECES,
  pcAdverts,
  pcFilterModels,
  pcModelFacets,
  pcModelIn,
  pcModelIndexable,
  pcModelPath,
  pcModelsFiltered,
  pcModelSortsOf,
  pcModelsParams,
  pcModelsQuery,
  pcPieceDescription,
  pcPieceFaq,
  pcPieceIndexable,
  pcPieceOfSlug,
  pcPiecePath,
  pcPieceTitle,
  type PcModelSort,
  type PcModelsQuery,
  type PcPieceResponse,
} from '~/utils/pcModels'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

/** Tres filas en el escritorio, seis en el teléfono; el resto, plegado. */
const TILES_IN_SIGHT = 12
const FEW_IN_SIGHT = 8
const MODELS_TITLE: Readonly<Record<string, string>> = {
  modelo: 'Cuántos hay de cada modelo',
  chipset: 'Cuántas hay de cada chipset',
  tamaño: 'Cuántos hay de cada tamaño',
  potencia: 'Cuántas hay de cada potencia',
  tipo: 'Cuántos hay de cada tipo',
}
const SORT_NOTES: Readonly<Record<PcModelSort, string>> = {
  avisos: 'Primero, lo que más se publica.',
  precio: 'Primero, lo más barato.',
  rendimiento: 'Primero, lo que más rinde.',
  relacion: 'Primero, lo que más rinde por cada dólar.',
}

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const slug = String(route.params.pieza || '')
const piece = pcPieceOfSlug(slug)
if (!piece) throw createError({ statusCode: 404, statusMessage: 'Part not found', fatal: true })

const { data, refresh } = await useAsyncData(`pc-pieza-${slug}`, () =>
  $fetch<PcPieceResponse>(`/api/computadoras/piezas/${slug}`)
)
if (import.meta.server && !data.value) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 503)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'
}

// Los filtros viven en la dirección: volver atrás desde un modelo los encuentra puestos.
const query = ref(pcModelsQuery(route.query))
const search = computed({
  get: () => query.value.q,
  set: (value: string | null) => set({ q: value ?? '' }),
})
let timer: ReturnType<typeof setTimeout> | undefined
/** Lo último que esta página escribió en la dirección: al leerlo de vuelta, el campo ya cambió. */
let written = ''
function set(change: Partial<PcModelsQuery>) {
  query.value = { ...query.value, ...change }
  clearTimeout(timer)
  // Quien escribe no reescribe la dirección en cada letra.
  timer = setTimeout(() => {
    const params = pcModelsParams(query.value)
    written = JSON.stringify(pcModelsQuery(params))
    router.replace({ query: params })
  }, 300)
}
const clear = () => set({ ...pcModelsQuery({}), orden: query.value.orden })
onBeforeRouteLeave(() => clearTimeout(timer))
onBeforeUnmount(() => clearTimeout(timer))
watch(
  () => route.query,
  next => {
    const incoming = pcModelsQuery(next)
    const own = JSON.stringify(incoming) === written
    written = ''
    if (own) return
    if (route.params.pieza === slug && JSON.stringify(incoming) !== JSON.stringify(query.value))
      query.value = incoming
  }
)

const models = computed(() => data.value?.models ?? [])
const facets = computed(() => pcModelFacets(models.value))
const sorts = pcModelSortsOf(piece.role)
const filtered = computed(() => pcModelsFiltered(query.value))
const matches = computed(() => pcFilterModels(models.value, query.value))
const advertsOf = (row: (typeof matches.value)[number]) => pcModelIn(row, query.value.estado).count
const tiles = computed(() => matches.value.filter(row => advertsOf(row) >= PC_MODEL_TILE_MIN))
const few = computed(() => matches.value.filter(row => advertsOf(row) < PC_MODEL_TILE_MIN))

const directoryLink = { path: PC_PARTS_PATH, query: { pieza: piece.role } }
const nextSteps = [
  ...PC_PIECES.filter(row => row.role !== piece.role && row.role !== 'cooler')
    .slice(0, 3)
    .map(row => ({
      to: pcPiecePath(row),
      label: PC_ROLE_TITLE[row.role],
      note: 'Cuántas hay de cada una y desde cuánto',
    })),
  {
    to: PC_BUILDER_PATH,
    label: 'Armar una PC',
    note: 'Las piezas que entran juntas, según tu presupuesto',
  },
]
const breadcrumbs = [
  { title: 'Inicio', to: localePath('/') },
  { title: 'Computadoras usadas', to: localePath(COMPUTADORAS_PATH) },
  { title: 'Componentes de PC', to: localePath(PC_PARTS_PATH) },
  { title: PC_ROLE_TITLE[piece.role], disabled: true },
]

usePageSeo(() => ({
  path: pcPiecePath(piece),
  title: pcPieceTitle(piece),
  description: pcPieceDescription(piece, data.value ?? null),
  crumb: PC_ROLE_TITLE[piece.role],
  parents: [
    { label: 'Computadoras usadas', path: COMPUTADORAS_PATH },
    { label: 'Componentes de PC', path: PC_PARTS_PATH },
  ],
  type: 'website' as const,
  card: { subtitle: 'Cuántos hay de cada modelo y desde cuánto', tag: 'DIRECTORIO' },
  graph: models.value.length
    ? [
        carPagesLd({
          name: `${PC_ROLE_TITLE[piece.role]} en Uruguay`,
          path: pcPiecePath(piece),
          items: models.value
            .filter(pcModelIndexable)
            .map(row => ({ name: row.label, path: pcModelPath(row.key)! })),
        }),
      ]
    : [],
  robots:
    pcPieceIndexable(models.value) && !pcModelsFiltered(pcModelsQuery(route.query))
      ? ROBOTS_INDEXABLE
      : 'noindex, follow',
}))
</script>

<style scoped>
.piece-filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: var(--cu-space-3);
}
@media (max-width: 599.98px) {
  .piece-filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .piece-filters > :first-child {
    grid-column: 1 / -1;
  }
  /* «Ordenar» solo en su renglón lo toma entero. */
  .piece-filters > :last-child:nth-child(even) {
    grid-column: 1 / -1;
  }
}
</style>

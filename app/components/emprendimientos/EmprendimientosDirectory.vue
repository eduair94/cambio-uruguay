<!--
El directorio navegable: la búsqueda, la barra de Filtros y Orden de los demás directorios (en el
celular, con el rubro como primer filtro del cajón), los destacados de la primera página, la grilla
con su paginado y, al pie, los enlaces a la página de cada rubro (en el HTML del servidor). El estado
vive en la URL (lo lee el servidor: un enlace compartido llega filtrado); cada cambio reemplaza la
URL y la página vuelve a pedir el listado.
-->
<template>
  <div class="emp-dir">
    <div class="emp-dir__search">
      <VTextField
        v-model="q"
        :label="
          rubro
            ? `Buscar en ${rubroInfo?.label.toLowerCase()}`
            : 'Buscar: tortas, mates, velas, Pocitos…'
        "
        prepend-inner-icon="mdi-magnify"
        density="comfortable"
        variant="outlined"
        hide-details
        clearable
        class="emp-dir__q"
        @click:clear="setQ('')"
      />
      <VBtn
        variant="tonal"
        color="primary"
        size="large"
        prepend-icon="mdi-dice-5-outline"
        :loading="rolling"
        @click="azar"
      >
        Uno al azar
      </VBtn>
    </div>

    <DirectoryFilterPanel
      v-model:open="filtersOpen"
      mobile
      @apply="applyDraft"
      @clear="Object.assign(draft, NO_FILTERS)"
    >
      <EmprendimientosFilterFields
        :filters="draft"
        :facets="response.facets"
        @update="patch => Object.assign(draft, patch)"
      />
    </DirectoryFilterPanel>

    <DirectoryToolbar
      class="emp-dir__toolbar"
      phone-only
      :sort="state.orden"
      :items="ordenItems"
      :active-count="emprendimientosFilterCount(current)"
      :open="filtersOpen"
      @open="openFilters"
      @update:sort="value => update({ orden: value as EmprendimientoOrden })"
    />
    <div class="emp-dir__filters">
      <EmprendimientosFilterFields :filters="current" :facets="response.facets" @update="go" />
      <VSelect
        :model-value="state.orden"
        :items="ordenItems"
        label="Orden"
        hide-details
        @update:model-value="v => update({ orden: v })"
      />
    </div>

    <template v-if="response.destacados">
      <EmprendimientosStrip
        v-if="response.destacados.raros.length"
        title-id="emp-raros"
        title="Cosas que no sabías que existían"
        icon="mdi-star-four-points-outline"
        intro="Lo que vende poca gente en Uruguay: tarjetas que se despliegan en 3D, figuras pintadas a mano, piezas que nadie más hace."
        :items="response.destacados.raros"
        :now="now"
      />
      <EmprendimientosStrip
        v-if="response.destacados.joyitas.length"
        title-id="emp-joyitas"
        title="Joyitas: cuentas chicas que publican seguido"
        icon="mdi-diamond-stone"
        intro="Menos de 3.000 seguidores y una publicación en el último mes: las que el algoritmo casi no muestra."
        :items="response.destacados.joyitas"
        :now="now"
      />
    </template>

    <section id="todos" class="emp-dir__all" aria-labelledby="emp-todos">
      <div class="emp-dir__head">
        <h2 id="emp-todos" class="emp-dir__title">{{ allTitle }}</h2>
        <p class="emp-dir__count" role="status">
          {{ countLine }}
          <NuxtLink v-if="filtered" :to="clearHref" class="emp-dir__clear">
            Sacar los filtros
          </NuxtLink>
        </p>
      </div>
      <div v-if="response.items.length" class="emp-grid">
        <EmprendimientosCard
          v-for="(item, index) in response.items"
          :key="item.handle"
          :item="item"
          :now="now"
          :show-rubro="!rubro"
          :eager="index < 2"
        />
      </div>
      <p v-else class="emp-dir__empty">{{ emptyText }}</p>
      <nav v-if="response.pages > 1" class="emp-pager" aria-label="Páginas">
        <NuxtLink
          v-if="response.page > 1"
          :to="pageHref(response.page - 1)"
          class="emp-pager__link"
          rel="prev"
        >
          <VIcon size="18" aria-hidden="true">mdi-chevron-left</VIcon>
          Anterior
        </NuxtLink>
        <span class="emp-pager__where">Página {{ response.page }} de {{ response.pages }}</span>
        <NuxtLink
          v-if="response.page < response.pages"
          :to="pageHref(response.page + 1)"
          class="emp-pager__link"
          rel="next"
        >
          Siguiente
          <VIcon size="18" aria-hidden="true">mdi-chevron-right</VIcon>
        </NuxtLink>
      </nav>
    </section>

    <nav class="emp-dir__rubros" aria-labelledby="emp-rubros">
      <h2 id="emp-rubros" class="emp-dir__title">Por rubro</h2>
      <ul class="emp-rubros">
        <li>
          <NuxtLink
            :to="rubroHref(null)"
            class="emp-rubro"
            :aria-current="rubro ? undefined : 'page'"
          >
            <VIcon size="20" aria-hidden="true">mdi-shape-outline</VIcon>
            <span>Todos</span>
          </NuxtLink>
        </li>
        <li v-for="r in rubroLinks" :key="r.slug">
          <NuxtLink
            :to="rubroHref(r.slug)"
            class="emp-rubro"
            :aria-current="rubro === r.slug ? 'page' : undefined"
          >
            <VIcon size="20" aria-hidden="true">{{ r.icon }}</VIcon>
            <span>{{ r.label }}</span>
            <span class="emp-rubro__n">{{ r.n }}</span>
          </NuxtLink>
        </li>
      </ul>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import {
  EMPRENDIMIENTO_ORDENES,
  EMPRENDIMIENTOS_PATH,
  emprendimientoRubro,
  emprendimientoRubrosConCuentas,
  emprendimientosFilterCount,
  emprendimientosFiltered,
  emprendimientosQuery,
  type EmprendimientoOrden,
  type EmprendimientosFilters,
  type EmprendimientosResponse,
  type EmprendimientosState,
} from '~/utils/emprendimientos'

const props = defineProps<{
  response: EmprendimientosResponse
  state: EmprendimientosState
  /** El rubro de la ruta (/emprendimientos-de-instagram-uruguay/<rubro>), o null en la portada. */
  rubro: string | null
  now: number
}>()

const localePath = useLocalePath()
const router = useRouter()
const rubroInfo = computed(() => emprendimientoRubro(props.rubro))
const basePath = computed(() =>
  localePath(props.rubro ? `${EMPRENDIMIENTOS_PATH}/${props.rubro}` : EMPRENDIMIENTOS_PATH)
)

function update(patch: Partial<EmprendimientosState>) {
  const next = { ...props.state, ...patch, pagina: patch.pagina ?? 1 }
  router.replace({
    path: basePath.value,
    query: emprendimientosQuery(next, true),
    hash: next.pagina > 1 ? '#todos' : undefined,
  })
}

// La búsqueda se escribe en la URL 400 ms después de la última tecla.
const q = ref(props.state.q)
watch(
  () => props.state.q,
  value => {
    if (value !== q.value) q.value = value
  }
)
let timer: ReturnType<typeof setTimeout> | null = null
watch(q, value => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => setQ(value ?? ''), 400)
})
function setQ(value: string) {
  const clean = value.replace(/\s+/g, ' ').trim().slice(0, 60)
  if (clean !== props.state.q) update({ q: clean })
}
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})

const rubroLinks = computed(() =>
  emprendimientoRubrosConCuentas(props.response.facets, props.rubro)
)
function rubroHref(slug: string | null) {
  const query = emprendimientosQuery(
    { ...props.state, rubro: null, pagina: 1, orden: props.state.orden },
    true
  )
  return {
    path: localePath(slug ? `${EMPRENDIMIENTOS_PATH}/${slug}` : EMPRENDIMIENTOS_PATH),
    query,
  }
}

// Los filtros vigentes. El rubro sale de la ruta: cada uno tiene su página.
const current = computed<EmprendimientosFilters>(() => ({
  rubro: props.rubro,
  depto: props.state.depto,
  solo: props.state.solo,
  raros: props.state.raros,
}))
/** Aplica filtros: si cambia el rubro es otra página; si no, se reemplaza la URL de ésta. */
function go(patch: Partial<EmprendimientosFilters>) {
  const { rubro, ...rest } = { ...current.value, ...patch }
  if (rubro === props.rubro) return update(rest)
  return router.push({
    path: localePath(rubro ? `${EMPRENDIMIENTOS_PATH}/${rubro}` : EMPRENDIMIENTOS_PATH),
    query: emprendimientosQuery({ ...props.state, ...rest, pagina: 1 }, true),
  })
}

// El cajón del celular junta los cambios y navega una sola vez, como el de autos.
const NO_FILTERS: EmprendimientosFilters = { rubro: null, depto: null, solo: false, raros: false }
const draft = reactive<EmprendimientosFilters>({ ...NO_FILTERS })
const filtersOpen = ref(false)
function openFilters() {
  Object.assign(draft, current.value)
  filtersOpen.value = true
}
function applyDraft() {
  filtersOpen.value = false
  go({ ...draft })
}
const { mdAndUp } = useDisplay()
watch(mdAndUp, wide => {
  if (wide) filtersOpen.value = false
})
const ordenItems = EMPRENDIMIENTO_ORDENES.map(o => ({ title: o.label, value: o.id }))

const filtered = computed(() => emprendimientosFiltered(props.state, true))
const clearHref = computed(() => ({ path: basePath.value }))
const pageHref = (page: number) => ({
  path: basePath.value,
  query: emprendimientosQuery({ ...props.state, pagina: page }, true),
  hash: '#todos',
})

const allTitle = computed(() =>
  props.rubro ? `Todos en ${rubroInfo.value?.label.toLowerCase()}` : 'Todos los emprendimientos'
)
const countLine = computed(() => {
  const n = props.response.matched
  if (!n) return 'Ningún emprendimiento con estos filtros.'
  return n === 1 ? '1 emprendimiento.' : `${n.toLocaleString('es-UY')} emprendimientos.`
})
const emptyText = computed(() =>
  props.response.unavailable
    ? 'No pudimos leer el directorio en este momento. Probá de nuevo en un rato.'
    : props.response.total === 0
      ? 'Todavía estamos armando el directorio: las primeras cuentas aparecen en las próximas horas.'
      : 'Probá con otra palabra, otro departamento o sacando un filtro.'
)

const rolling = ref(false)
async function azar() {
  rolling.value = true
  try {
    const res = await $fetch<{ handle: string | null }>('/api/emprendimientos/azar', {
      query: props.rubro ? { rubro: props.rubro } : {},
    })
    if (res.handle) await navigateTo(localePath(`${EMPRENDIMIENTOS_PATH}/cuenta/${res.handle}`))
  } finally {
    rolling.value = false
  }
}
</script>

<style scoped>
.emp-dir {
  display: grid;
  gap: 20px;
}
@layer vuetify-overrides.cu-reset {
  :where(.emp-dir) :where(h2, p) {
    margin: 0;
  }
}
.emp-dir__search {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 12px;
  align-items: center;
}
.emp-dir__q {
  flex: 1 1 280px;
}
@media (max-width: 599px) {
  /* Los dos del mismo ancho. */
  .emp-dir__search > .v-btn {
    flex: 1 1 100%;
  }
}
/* La barra trae su propio aire abajo; la grilla ya separa 20 px. */
.emp-dir__toolbar {
  margin-block: -8px;
}
/* `d-md-grid` no existe en las utilidades de Vuetify: la fila del escritorio se muestra acá. */
.emp-dir__filters {
  display: none;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 16px;
  align-items: center;
}
@media (min-width: 960px) {
  .emp-dir__filters {
    display: grid;
  }
}
/* Los tres campos en la primera fila y las dos casillas en la segunda. */
.emp-dir__filters :deep(.v-checkbox) {
  order: 1;
}
.emp-dir__title {
  font-size: clamp(1.35rem, 3vw, 1.75rem);
  font-weight: 700;
  line-height: 1.2;
}
.emp-dir__rubros {
  display: grid;
  gap: 8px;
}
.emp-rubros {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr));
  gap: 0 24px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.emp-rubro {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 44px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-decoration: none;
}
.emp-rubro__n {
  margin-left: auto;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-variant-numeric: tabular-nums;
}
.emp-rubro[aria-current='page'] {
  color: rgb(var(--v-theme-on-surface));
  font-weight: 800;
}
.emp-dir > .emp-strip,
.emp-dir__all,
.emp-dir__rubros {
  margin-top: 12px;
}
.emp-dir__all {
  display: grid;
  gap: 12px;
}
.emp-dir__head {
  display: grid;
  gap: 4px;
}
.emp-dir__count {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.95rem;
}
.emp-dir__clear {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-left: 8px;
  color: rgb(var(--v-theme-link));
}
.emp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
  gap: 16px;
}
.emp-dir__empty {
  padding: 32px 16px;
  border: 1px dashed rgba(var(--v-border-color), 0.24);
  border-radius: 12px;
  color: rgba(var(--v-theme-on-surface), 0.76);
  text-align: center;
}
.emp-pager {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  align-items: center;
  justify-content: center;
  padding-top: 8px;
}
.emp-pager__link {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-height: 44px;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.emp-pager__where {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.875rem;
}
</style>

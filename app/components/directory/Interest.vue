<!--
  Cuánto se mira un elemento de un directorio: sus visitas de la semana y del mes, día por día, y en
  qué puesto está. Va en la ficha y en la vista rápida, y es también quien cuenta esta visita
  (composables/useListingVisit.ts). docs/app/MAS_VISTOS.md.

    <DirectoryInterest directory="autos" :item="car.key" :links="[car.permalink]" />

  Las cifras se piden recién cuando el bloque está por verse, y su lugar está reservado: no mueve nada.
  No va en un aviso que ya no se ofrece.
-->
<template>
  <section ref="root" class="interest" :aria-labelledby="titleId" data-testid="directory-interest">
    <component
      :is="headingTag"
      :id="titleId"
      class="interest__title"
      :class="section ? 'cu-section-title' : 'cu-block-title'"
    >
      Cuánto se mira
    </component>
    <p v-if="failed" class="interest__text">
      No pudimos leer las visitas en este momento. Probá de nuevo más tarde.
    </p>
    <div v-else class="interest__panel" :aria-busy="!data">
      <div class="interest__figures">
        <p class="interest__figure">
          <b class="interest__number">{{ figure(data?.month) }}</b>
          <span>{{ data?.month === 1 ? 'visita en 30 días' : 'visitas en 30 días' }}</span>
        </p>
        <p class="interest__figure interest__figure--week">
          <b class="interest__number">{{ figure(data?.week) }}</b>
          <span>en 7 días</span>
        </p>
      </div>
      <MostViewedBars :days="days" class="interest__bars" />
      <div class="interest__foot">
        <p class="interest__line interest__rank">
          <VIcon size="18" icon="mdi-podium" aria-hidden="true" />
          <span data-testid="directory-interest-rank">
            <template v-if="!data">Leyendo las visitas…</template>
            <template v-else-if="data.rank && data.ranked">
              Puesto <b>{{ viewsNumber(data.rank) }}</b> de <b>{{ viewsNumber(data.ranked) }}</b>
              entre los que alguien miró en 30 días.
            </template>
            <template v-else-if="data.month">
              Todavía son pocas visitas para decir en qué puesto está.
            </template>
            <template v-else>Todavía no registramos visitas.</template>
          </span>
        </p>
        <p v-if="page.exit && data?.exits" class="interest__line">
          <VIcon size="18" icon="mdi-open-in-new" aria-hidden="true" />
          <span>
            <b>{{ viewsNumber(data.exits) }}</b>
            <span>{{ data.exits === 1 ? ' clic ' : ' clics ' }}</span>
            <span>{{ page.exit }}</span>
          </span>
        </p>
      </div>
    </div>
    <p class="interest__text cu-ink-soft">
      Personas que lo miraron desde Uruguay en este sitio, una vez por día cada una.
    </p>
    <NuxtLink
      v-if="!onRanking"
      :to="localePath(page.path)"
      class="cu-link cu-target interest__more"
    >
      {{ page.path.endsWith('vistas') ? 'Ver las más vistas' : 'Ver los más vistos' }}
    </NuxtLink>
  </section>
</template>

<script setup lang="ts">
import {
  interestDays,
  mostViewedPage,
  viewsNumber,
  type ItemInterest,
  type MostViewedKey,
} from '~/utils/mostViewed'

const props = withDefaults(
  defineProps<{
    directory: MostViewedKey
    /** Su clave en el directorio, la misma que usa su ficha. */
    item: string
    /** Sus páginas en otros sitios: seguir a una cuenta como «siguieron al aviso original». */
    links?: readonly (string | null | undefined)[]
    headingTag?: 'h2' | 'h3'
    /** En una ficha cuyos bloques llevan título de sección. */
    section?: boolean
  }>(),
  { links: () => [], headingTag: 'h2', section: false }
)
const localePath = useLocalePath()
const titleId = useId()
const page = computed(() => mostViewedPage(props.directory))
/** En la ficha emergente del propio ranking, el enlace no llevaría a ningún lado. */
const route = useRoute()
const onRanking = computed(() => route.path === localePath(page.value.path))

useListingVisit(() => ({ directory: props.directory, item: props.item, links: props.links }))

const root = ref<HTMLElement | null>(null)
const data = shallowRef<ItemInterest | null>(null)
const failed = ref(false)
/** El día de hoy lo sabe el navegador: la página puede llevar horas guardada en Cloudflare. */
const today = ref<string | null>(null)
const days = computed(() => interestDays(data.value?.days ?? [], today.value))
const figure = (value: number | undefined) => (value === undefined ? '–' : viewsNumber(value))

let near = false
let observer: IntersectionObserver | undefined
let controller: AbortController | undefined

async function load() {
  if (!near) return
  controller?.abort()
  const own = new AbortController()
  controller = own
  try {
    const response = await $fetch<ItemInterest>(
      `/api/directorios/interes/${props.directory}/${encodeURIComponent(props.item)}`,
      { signal: own.signal, retry: 0 }
    )
    if (controller === own) data.value = response
  } catch {
    if (controller === own && !own.signal.aborted) failed.value = true
  }
}
// La vista rápida pasa de un aviso a otro con el bloque puesto.
watch(
  () => [props.directory, props.item].join('|'),
  () => {
    data.value = null
    failed.value = false
    void load()
  }
)
onMounted(() => {
  today.value = new Date().toISOString()
  observer = new IntersectionObserver(
    entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer?.disconnect()
      near = true
      void load()
    },
    { rootMargin: '300px' }
  )
  if (root.value) observer.observe(root.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  controller?.abort()
})
</script>

<style scoped>
.interest {
  container-type: inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
.interest p,
.interest__title {
  margin: 0;
}
.interest__text {
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
/* La misma caja que la grilla de datos (components/FactsGrid.vue). */
.interest__panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
  padding: var(--cu-space-4);
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--cu-radius-md);
}
.interest__figures {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--cu-space-1) var(--cu-space-4);
}
.interest__figure {
  display: flex;
  align-items: baseline;
  gap: var(--cu-space-2);
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-list);
}
.interest__number {
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--cu-font-stat);
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.interest__figure--week .interest__number {
  font-size: var(--cu-font-title);
}
.interest__foot {
  display: grid;
  align-content: start;
  gap: var(--cu-space-2);
  padding-top: var(--cu-space-3);
  border-top: 1px solid var(--cu-panel-stroke);
}
.interest__line {
  display: flex;
  align-items: flex-start;
  gap: var(--cu-space-2);
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.interest__line > .v-icon {
  flex: none;
  margin-top: 1px;
  color: var(--cu-ink-soft);
}
/* Dos renglones en el teléfono con cifras, uno sin ellas: el lugar es el mismo. */
.interest__rank {
  min-height: 3em;
}
.interest__more {
  justify-self: start;
}
@container (min-width: 440px) {
  .interest__rank {
    min-height: 0;
  }
}
/* Con lugar, las cifras de un lado y los días del otro. */
@container (min-width: 640px) {
  .interest__panel {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    grid-template-rows: auto 1fr;
    column-gap: var(--cu-space-6);
    padding: var(--cu-space-5);
  }
  .interest__bars {
    grid-row: 1 / span 2;
    grid-column: 2;
    --mv-bars-height: 112px;
  }
}
</style>

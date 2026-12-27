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
    <div v-else class="interest__body">
      <div class="interest__figures" :aria-busy="!data">
        <StatTile label="En 7 días" :value="figure(data?.week)" note="visitas" />
        <StatTile label="En 30 días" :value="figure(data?.month)" note="visitas" />
        <StatTile
          v-if="page.exit"
          :class="{ interest__none: !data?.exits }"
          label="Clics"
          :value="figure(data?.exits)"
          :note="page.exit"
        />
      </div>
      <MostViewedBars :days="days" class="interest__bars" />
      <p class="interest__text interest__rank" data-testid="directory-interest-rank">
        <template v-if="!data">Leyendo las visitas…</template>
        <template v-else-if="data.rank && data.ranked">
          Puesto <b>{{ viewsNumber(data.rank) }}</b> de <b>{{ viewsNumber(data.ranked) }}</b> entre
          los que alguien miró en 30 días.
        </template>
        <template v-else-if="data.month">
          Todavía son pocas visitas para decir en qué puesto está.
        </template>
        <template v-else>Todavía no registramos visitas.</template>
      </p>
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
}
.interest,
.interest__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
.interest__title,
.interest__text {
  margin: 0;
}
.interest__text {
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.interest__figures {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 92px), 1fr));
  gap: var(--cu-space-3);
}
/* Se cuenta desde el 26/12/2026: hasta que alguien siga, su lugar queda vacío y no dice cero. */
.interest__none {
  visibility: hidden;
}
.interest__bars {
  --mv-bars-height: 48px;
}
/* Dos renglones en el teléfono con cifras, uno sin ellas: el lugar es el mismo. */
.interest__rank {
  min-height: 3em;
}
.interest__more {
  justify-self: start;
}
/* Con lugar, las cifras de un lado y los días del otro. */
@container (min-width: 640px) {
  .interest__body {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    column-gap: var(--cu-space-6);
  }
  .interest__bars {
    grid-row: span 2;
    grid-column: 2;
    --mv-bars-height: 72px;
  }
}
</style>

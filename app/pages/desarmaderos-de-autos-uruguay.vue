<!--
THESIS: quien busca un desarmadero quiere saber cuál le queda cerca y llamarlo. Título, una frase con
qué es la lista y qué no, los filtros de los demás directorios y una grilla de tarjetas cortas; después,
qué pedir al comprar una pieza y qué hacer con un auto para vender por partes.
OWN-WORLD: el sistema del sitio, con la forma de los directorios de empresas (paneles solares,
armadores) y tarjetas en grilla: cada negocio son cuatro líneas y en una fila sobraba todo el ancho.
Las reglas de los datos están en docs/app/DESARMADEROS.md.
-->
<template>
  <VContainer class="dz-page">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Desarmaderos', disabled: true },
      ]"
      class="px-0 pb-2"
    />

    <header>
      <h1 class="dz-title cu-page-title">Desarmaderos de autos en Uruguay</h1>
      <p class="dz-lead">
        {{ intro }} Si ya sabés qué pieza necesitás, buscala primero en
        <NuxtLink :to="localePath(CAR_PARTS_PATH)">repuestos de autos</NuxtLink>: ahí están los
        avisos con precio.
      </p>
    </header>

    <!-- El cajón del celular: los mismos campos que la grilla del escritorio. -->
    <DirectoryFilterPanel
      v-model:open="filtersOpen"
      mobile
      :total="results.length"
      noun="negocio"
      noun-plural="negocios"
      @apply="filtersOpen = false"
      @clear="clearFilters"
    >
      <DesarmaderosFilterFields :state="state" :entries="entries" @update="update" />
    </DirectoryFilterPanel>

    <section id="directorio" aria-labelledby="dz-directorio-title">
      <template v-if="entries.length">
        <DirectoryToolbar
          phone-only
          :sort="state.orden"
          :items="ORDEN_ITEMS"
          :active-count="filterCount"
          :open="filtersOpen"
          @open="filtersOpen = true"
          @update:sort="value => (state.orden = value as DesarmaderosState['orden'])"
        />
        <div class="dz-filters">
          <DesarmaderosFilterFields :state="state" :entries="entries" @update="update" />
          <VSelect
            v-model="state.orden"
            :items="ORDEN_ITEMS"
            label="Ordenar"
            density="comfortable"
            variant="outlined"
            hide-details
          />
        </div>
      </template>

      <div class="dz-results-head">
        <h2 id="dz-directorio-title" class="dz-results-title">Negocios</h2>
        <p
          v-if="entries.length"
          class="dz-count"
          aria-live="polite"
          data-testid="desarmaderos-count"
        >
          <strong>{{ results.length }}</strong> {{ resultsLabel }}
        </p>
        <VBtn
          v-if="filterCount"
          variant="text"
          size="small"
          prepend-icon="mdi-filter-remove-outline"
          @click="clearFilters"
        >
          Limpiar filtros
        </VBtn>
      </div>

      <CollapsibleSection id="fuentes" title="De dónde salen los datos y qué no verificamos">
        <div class="cu-prose dz-prose">
          <p>
            Son los negocios con ficha en Google Maps que se llaman a sí mismos desarmadero,
            autopartes o repuestos usados.
            <template v-if="readLabel">La última lectura es del {{ readLabel }}</template
            ><template v-else>Los releemos</template> cada quince días; el que deja de aparecer sale
            a los 45 días. El teléfono se pide a Google cuando tocás «Ver teléfono» y no lo
            guardamos.
          </p>
          <p>
            No visitamos ninguno, nadie paga por estar y aparecer acá no es una recomendación. El
            puntaje es el de Google y el orden es por cantidad de reseñas, no por puntaje. No están
            todos: los que no tienen ficha en Google Maps no aparecen.
          </p>
          <p>
            ¿Es tu negocio y hay algo mal, o no querés aparecer? Escribinos desde
            <NuxtLink :to="localePath('/contacto')">contacto</NuxtLink> y lo corregimos o lo
            sacamos.
          </p>
        </div>
      </CollapsibleSection>

      <template v-if="results.length">
        <div class="dz-grid">
          <DesarmaderosBusinessCard
            v-for="entry in visible"
            :key="entry.placeId"
            :entry="entry"
            :read-at="payload!.readAt"
          />
        </div>
        <VBtn
          v-if="results.length > visible.length"
          variant="tonal"
          color="primary"
          size="large"
          class="mt-4"
          data-testid="desarmaderos-more"
          @click="limit += PAGE"
        >
          Mostrar {{ Math.min(PAGE, results.length - visible.length) }} más
        </VBtn>
      </template>
      <EmptyResults
        v-else-if="entries.length"
        title="Ningún negocio con estos filtros"
        clearable
        @clear="clearFilters"
      >
        Probá con un departamento vecino, o buscá la pieza en
        <NuxtLink :to="localePath(CAR_PARTS_PATH)">repuestos de autos</NuxtLink>.
      </EmptyResults>
      <p v-else class="cu-note mt-4" role="status">
        No pudimos leer la lista en este momento. Probá de nuevo en unos minutos.
      </p>
    </section>

    <section id="antes-de-comprar" class="dz-block cu-prose" aria-labelledby="dz-comprar-title">
      <h2 id="dz-comprar-title" class="cu-section-title mb-3">
        Qué pedir al comprar una pieza usada
      </h2>
      <ul class="dz-list">
        <li>
          <strong>Llamá antes de ir.</strong> Tené a mano marca, modelo, año, motor y el número de
          chasis, que está en la libreta: es lo que confirma que la pieza sirve.
        </li>
        <li>
          <strong>Pedí fotos</strong> de la pieza, de los anclajes y del número que tenga grabado.
        </li>
        <li>
          <strong>Pedí la boleta</strong> con el nombre del negocio, la pieza y cuántos días tenés
          para cambiarla si no funciona.
        </li>
        <li>
          <strong>No compres una pieza con el número limado</strong> ni una que el vendedor no puede
          decir de qué auto salió. Comprar algo que viene de un robo puede ser receptación, un
          delito con pena de seis meses de prisión a diez años de penitenciaría (<a
            href="https://www.impo.com.uy/bases/codigo-penal/9155-1933/350_BIS"
            target="_blank"
            rel="noopener nofollow"
            >Código Penal, art. 350 bis</a
          >).
        </li>
        <li>
          <strong>Compará el precio</strong> con lo que se pide por la misma pieza en
          <NuxtLink :to="localePath(CAR_PARTS_PATH)">repuestos de autos</NuxtLink>, usada y nueva.
        </li>
      </ul>
    </section>

    <section id="vender" class="dz-block cu-prose" aria-labelledby="dz-vender-title">
      <h2 id="dz-vender-title" class="cu-section-title mb-3">
        Si tenés un auto para vender por partes
      </h2>
      <p>
        Mientras el auto siga registrado a tu nombre, la patente y las multas también siguen a tu
        nombre, aunque ya lo hayan desarmado. Antes de entregarlo, resolvé los papeles.
      </p>
      <RowList>
        <RowItem :to="localePath('/guias/dar-de-baja-un-vehiculo-uruguay')">
          Cómo dar de baja un vehículo
          <template #subtitle
            >Qué pide cada intendencia y qué cambia si lo vendés para repuestos</template
          >
        </RowItem>
        <RowItem :to="localePath(`${CAR_PARTS_PATH}?tipo=vehiculos`)">
          Autos que se venden por partes
          <template #subtitle>Cuánto se pide hoy por un auto como el tuyo</template>
        </RowItem>
        <RowItem :to="localePath('/vender-mi-auto-uruguay')">
          Vender el auto entero
          <template #subtitle>Cuánto pedir, según los avisos del mismo modelo y año</template>
        </RowItem>
      </RowList>
    </section>

    <FaqSection :items="faqItems" heading="Preguntas frecuentes" :expanded="true" />

    <div class="dz-share">
      <ShareButtons
        text="Desarmaderos y casas de autopartes de Uruguay, por departamento"
        variant="tonal"
        color="primary"
      />
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { CAR_PARTS_PATH } from '~/utils/carPartsDirectory'
import {
  DESARMADEROS_DEFAULT_STATE,
  DESARMADEROS_PATH,
  type DesarmaderosPayload,
  type DesarmaderosState,
  desarmaderosDay,
  desarmaderosDepartmentsLabel,
  desarmaderosQueryFromState,
  desarmaderosResults,
  desarmaderosStateFromQuery,
} from '~/utils/desarmaderos'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import type { FaqItem } from '~/utils/faqAnswers'

const localePath = useLocalePath()
const route = useRoute()
const canonicalUrl = `https://cambio-uruguay.com${DESARMADEROS_PATH}`
const PAGE = 24
const ORDEN_ITEMS = [
  { title: 'Con más reseñas primero', short: 'Más reseñas', value: 'resenas' },
  { title: 'Por nombre', short: 'Por nombre', value: 'nombre' },
]

// El estado sale de la URL también en el servidor: un enlace compartido llega ya filtrado.
const state = reactive<DesarmaderosState>(
  desarmaderosStateFromQuery(route.query as Record<string, unknown>)
)
usePreciosQuerySync(() => desarmaderosQueryFromState(state))

const { data: payload } = await useAsyncData<DesarmaderosPayload | null>(
  'desarmaderos',
  () =>
    $fetch<DesarmaderosPayload | null>('/api/desarmaderos')
      .then(body => body ?? null)
      .catch(() => null),
  { default: () => null }
)
const entries = computed(() => payload.value?.entries ?? [])
const readLabel = computed(() => (payload.value ? desarmaderosDay(payload.value.readAt) : ''))
const intro = computed(() => {
  if (!entries.value.length)
    return 'Desarmaderos y casas de autopartes con ficha en Google Maps, por departamento.'
  const departments = new Set(entries.value.map(entry => entry.department)).size
  return `${entries.value.length} desarmaderos y casas de autopartes de ${departments} departamentos, con la dirección, las reseñas de Google y el teléfono.`
})

const results = computed(() => desarmaderosResults(entries.value, state))
const limit = ref(PAGE)
watch(
  () => desarmaderosQueryFromState(state),
  () => {
    limit.value = PAGE
  },
  { deep: true }
)
const visible = computed(() => results.value.slice(0, limit.value))
const resultsLabel = computed(
  () =>
    (results.value.length === 1 ? 'resultado' : 'resultados') +
    (state.departamento ? ` en ${desarmaderosDepartmentsLabel(state.departamento)}` : '')
)

// El cajón sólo existe en el celular: si la ventana crece con él abierto, la grilla ya está.
const { mdAndUp } = useDisplay()
const filtersOpen = ref(false)
watch(mdAndUp, wide => {
  if (wide) filtersOpen.value = false
})
function update(patch: Partial<DesarmaderosState>) {
  Object.assign(state, patch)
}
function clearFilters() {
  Object.assign(state, { ...DESARMADEROS_DEFAULT_STATE, orden: state.orden })
}
/** Lo que cuenta la barra del celular: los filtros, no el orden. */
const filterCount = computed(
  () => Object.keys(desarmaderosQueryFromState(state)).filter(key => key !== 'orden').length
)

const faqItems: FaqItem[] = [
  {
    id: 'diferencia',
    question: '¿Qué diferencia hay entre un desarmadero y una casa de autopartes?',
    answer:
      'El desarmadero compra autos chocados o en desuso y vende sus piezas usadas. «Autopartes» es más amplio: algunas venden usado, otras nuevo y otras las dos cosas. Acá el tipo sale del nombre del negocio, así que preguntá por teléfono antes de ir.',
  },
  {
    id: 'habilitado',
    question: '¿Hay un registro oficial de desarmaderos en Uruguay?',
    answer:
      'No encontramos un registro nacional publicado que se pueda consultar. Lo que podés pedir vos es la boleta con los datos del negocio y de qué auto salió la pieza.',
  },
  {
    id: 'compran-autos',
    question: '¿Los desarmaderos compran autos chocados o fundidos?',
    answer:
      'Algunos sí: llamá a dos o tres con la marca, el modelo, el año y fotos, y compará lo que ofrecen. Antes de entregarlo, resolvé la baja o la transferencia: mientras siga a tu nombre, la patente y las multas también.',
    link: { label: 'Cómo dar de baja un vehículo.', to: '/guias/dar-de-baja-un-vehiculo-uruguay' },
  },
  {
    id: 'corregir',
    question: '¿Cómo agrego, corrijo o saco un negocio de la lista?',
    answer:
      'La lista sale de Google Maps: si corregís tu ficha ahí, la próxima lectura lo toma. Para sacar un negocio o avisar de un error, escribinos desde la página de contacto. Aparecer no se paga.',
    link: { label: 'Ir a contacto.', to: '/contacto' },
  },
]

// 58 con la marca: el tope del SERP son 60 (seoTitleBudget.test.ts).
const title = 'Desarmaderos de autos en Uruguay por zona'
const description =
  'Desarmaderos y casas de autopartes de todo el país, por departamento: dirección, reseñas y teléfono, y qué pedir antes de comprar una pieza usada.'

defineOgImageComponent('Cambio', {
  title: 'Desarmaderos de autos en Uruguay',
  subtitle: 'Por departamento, con dirección, reseñas y teléfono',
  tag: 'AUTOS · DIRECTORIO',
})

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

// El FAQPage lo emite FaqSection. Las reseñas de Google no van en el schema: no son nuestras.
useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: () =>
        JSON.stringify({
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
                directoriosHubListItem(2),
                { '@type': 'ListItem', position: 3, name: 'Desarmaderos', item: canonicalUrl },
              ],
            },
            {
              '@type': 'CollectionPage',
              name: title,
              url: canonicalUrl,
              inLanguage: 'es-UY',
              ...(payload.value ? { dateModified: payload.value.readAt } : {}),
            },
          ],
        }),
    },
  ],
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.dz-page) :where(p, h1, h2, ul) {
    margin-top: 0;
  }
}
.dz-title {
  margin-bottom: 12px;
}
.dz-lead {
  max-width: 72ch;
  margin-bottom: 8px;
  line-height: 1.55;
}
.dz-page a:not([class]) {
  color: rgb(var(--v-theme-link));
}
.dz-filters {
  display: none;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px 16px;
  align-items: start;
  margin-top: 12px;
}
@media (min-width: 960px) {
  .dz-filters {
    display: grid;
  }
}
.dz-results-head {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  align-items: center;
  margin-block: 12px;
}
.dz-results-title {
  margin-bottom: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}
.dz-count {
  margin-bottom: 0;
  font-variant-numeric: tabular-nums;
}
.dz-prose p {
  margin-bottom: 16px;
}
.dz-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 16px;
  margin-top: 16px;
}
.dz-block {
  margin-block: 40px;
  scroll-margin-top: 84px;
}
.dz-list {
  display: grid;
  gap: 8px;
  max-width: 72ch;
  margin-bottom: 0;
  padding-left: 24px;
}
.dz-share {
  margin-top: 40px;
}
</style>

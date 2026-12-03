<!--
THESIS: El lector ya tiene dos o tres bicis candidatas y quiere ver en qué se diferencian: precio de
hoy, rodado, autonomía (la declarada y la de la calle), potencia, batería, peso, carga que soporta.
Fila por fila, con el mejor marcado sólo donde más (o menos) es mejor.
OWN-WORLD: Mismo esqueleto que /monopatines-electricos-uruguay/comparar, con las filas de una bici.
FIRST VIEWPORT: el H1, el selector y la tabla con los modelos de la URL.
-->
<template>
  <VContainer class="comparar-page py-6 py-md-10">
    <VBreadcrumbs :items="crumbs" class="px-0 mb-2" />

    <header>
      <h1 class="comparar-title">Comparar bicicletas eléctricas</h1>
      <p class="lead">
        Hasta {{ MONOPATIN_COMPARE_MAX }} modelos lado a lado, con lo que declaran sus fichas y el
        precio más bajo de hoy en Uruguay. Marcamos el mejor de cada fila sólo donde más (o menos)
        es mejor: el rodado y la velocidad no se premian, porque una rueda más grande es otra bici,
        no una mejor.
      </p>
    </header>

    <div v-if="chosen.length < MONOPATIN_COMPARE_MAX && options.length" class="picker">
      <VAutocomplete
        :model-value="null"
        :items="options"
        item-title="name"
        item-value="slug"
        label="Agregar un modelo"
        prepend-inner-icon="mdi-plus"
        density="comfortable"
        variant="outlined"
        hide-details
        @update:model-value="add"
      />
    </div>

    <p v-if="chosen.length < 2" class="empty-note">
      {{
        chosen.length
          ? 'Agregá otro modelo para compararlo.'
          : 'Elegí al menos dos modelos para compararlos.'
      }}
      También podés marcarlos en la
      <NuxtLink to="/bicicletas-electricas-uruguay#modelos-title" class="cat-link">
        tabla de modelos</NuxtLink
      >.
    </p>

    <CompareTable
      v-if="chosen.length"
      :columns="tableColumns"
      :rows="rows"
      icon="mdi-bicycle-electric"
      @remove="remove"
    />

    <p class="section-intro notes">
      "Autonomía estimada en la calle" es el 65 % de la declarada: con un adulto, alguna subida y la
      velocidad máxima. Los datos de ficha son los que declaran los vendedores en sus avisos de
      Mercado Libre y de tiendas uruguayas; cuando no coinciden entre sí, la página de cada modelo
      muestra el rango.
    </p>
  </VContainer>
</template>

<script setup lang="ts">
import { VAutocomplete } from 'vuetify/components'
import {
  MONOPATIN_COMPARE_MAX,
  monopatinCompareSlugs,
  type MonopatinModelListResponse,
  type MonopatinModelSummary,
} from '~/utils/monopatinModelos'
import { bicicletaCompareRows, bicicletaModelShortName } from '~/utils/bicicletaModelos'

// Sólo español, como la página de cada modelo.
defineI18nRoute({ locales: ['es'] })

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()

const { data } = await useFetch<MonopatinModelListResponse>('/api/movilidad/modelos', {
  key: 'bicicleta-modelos',
  query: { categoria: 'bicicleta-electrica' },
})
const all = computed<MonopatinModelSummary[]>(() => data.value?.models ?? [])
const known = computed(() => new Set(all.value.map(model => model.slug)))
const slugs = computed(() => monopatinCompareSlugs(route.query.m, known.value))
const chosen = computed(() =>
  slugs.value
    .map(slug => all.value.find(model => model.slug === slug))
    .filter((model): model is MonopatinModelSummary => Boolean(model))
)
const options = computed(() => all.value.filter(model => !slugs.value.includes(model.slug)))
const rows = computed(() => bicicletaCompareRows(chosen.value))
const tableColumns = computed(() =>
  chosen.value.map(model => ({
    key: model.slug,
    name: model.name,
    shortName: bicicletaModelShortName(model),
    image: model.image,
    to: `/bicicletas-electricas-uruguay/${model.slug}`,
  }))
)

function setSlugs(next: string[]) {
  router.replace({ query: next.length ? { m: next.join(',') } : {} })
}
function add(slug: string | null) {
  if (slug && !slugs.value.includes(slug)) setSlugs([...slugs.value, slug])
}
function remove(slug: string) {
  setSlugs(slugs.value.filter(value => value !== slug))
}

const crumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: 'Bicicletas eléctricas', to: '/bicicletas-electricas-uruguay' },
  { title: 'Comparar', disabled: true },
])

const description =
  'Compará hasta tres bicicletas eléctricas lado a lado: precio de hoy en Uruguay, rodado, autonomía, potencia, batería, peso y carga que soportan.'

useSeoMeta({
  title: 'Comparar bicicletas eléctricas | Cambio Uruguay',
  description,
  ogTitle: 'Comparar bicicletas eléctricas',
  ogDescription: description,
  // Cada combinación de modelos la elige el lector: un conjunto infinito de copias de lo mismo.
  robots: 'noindex, follow',
})
useHead({
  link: [
    {
      rel: 'canonical',
      href: 'https://cambio-uruguay.com/bicicletas-electricas-uruguay/comparar',
    },
  ],
})
</script>

<style scoped>
.comparar-page {
  max-width: 1120px;
}
.comparar-page p {
  margin: 12px 0 0;
}
.comparar-title {
  margin: 0;
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.lead {
  max-width: 72ch;
  font-size: 1.075rem;
}
.section-intro {
  max-width: 72ch;
  font-size: 0.95rem;
  opacity: 0.88;
}
.cat-link {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.picker {
  max-width: 420px;
  margin-top: 24px;
}
.empty-note {
  padding: 16px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.04);
  font-size: 0.95rem;
}
.notes {
  margin-top: 24px !important;
}
</style>

<!-- Un modelo de una pieza de PC: cuántos hay, desde cuánto, si por esa plata hay algo mejor y los avisos. -->
<template>
  <VContainer>
    <PageCrumbs :items="breadcrumbs" class="px-0 pb-2" />
    <template v-if="!data">
      <template v-if="failureCode === 404">
        <PageHead title="Hoy no hay avisos de ese modelo" align="start">
          Puede volver a publicarse en cualquier momento. Mientras tanto, mirá los que sí están a la
          venta.
        </PageHead>
        <VBtn color="primary" :to="localePath(pcPiecePath(piece))"> Ver todos los modelos </VBtn>
      </template>
      <LoadError v-else @retry="refresh()" />
    </template>

    <template v-else>
      <PageHead align="start">
        <template #title
          ><span translate="no">{{ name }}</span> en Uruguay</template
        >
        Hoy hay <b>{{ pcAdverts(data.model.total) }}</b> en tiendas, Mercado Libre y Marketplace.
        <template #after><StatRow :stats="stats" /></template>
      </PageHead>

      <PageSection v-if="start" id="mejor" title="¿Hay algo mejor por la misma plata?" free>
        <PcBetterBox
          :piece="piece"
          :models="[data.model]"
          :initial="start"
          :usd-uyu="data.usdUyu"
          fixed
        />
      </PageSection>

      <PageSection
        v-if="data.variants.length"
        id="memoria"
        title="Con cuánta memoria se vende"
        intro="Es el mismo nombre, pero no es la misma placa de video. Preguntá cuál es antes de comparar precios."
      >
        <LinkRows :items="variants" />
        <p v-if="unsaid" class="cu-note cu-gap-above">
          <template v-if="unsaid === 1"
            >Hay un aviso más, en el que no pudimos leer cuánta trae.</template
          >
          <template v-else
            >Hay {{ unsaid }} avisos más, en los que no pudimos leer cuánta traen.</template
          >
        </p>
      </PageSection>

      <PageSection
        id="avisos"
        title="Avisos de hoy"
        intro="Primero, los más baratos con un precio creíble."
      >
        <div class="cu-listing-grid">
          <PcOfferCard
            v-for="(offer, index) in data.offers"
            :key="offer.id"
            :offer="offer"
            :eager="!start && index === 0"
          />
        </div>
        <VBtn
          v-if="data.model.total > data.offers.length"
          color="primary"
          variant="flat"
          :to="localePath(pcOffersOf(data.model.key))"
        >
          <span>Ver los {{ data.model.total }} avisos</span>
        </VBtn>
      </PageSection>

      <PageSection
        v-if="data.similar.length"
        id="parecidos"
        :title="data.model.score ? 'Rinden parecido' : 'También a la venta'"
        free
      >
        <PcModelTiles :piece="piece" :models="data.similar" />
      </PageSection>

      <PageNextSteps :links="nextSteps" class="cu-gap-above" />
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { computerUsd } from '~/utils/computadoras'
import { PC_BUILDER_PATH, PC_PARTS_PATH, PC_ROLE_TITLE } from '~/utils/pcBuilder'
import { pcComparable, pcMainState } from '~/utils/pcBetter'
import {
  pcAdverts,
  pcCapital,
  pcModelDescription,
  pcModelHeading,
  pcModelTitle,
  pcNewWord,
  pcPieceOfSlug,
  pcPiecePath,
  pcUsedWord,
  type PcExample,
  type PcModelResponse,
} from '~/utils/pcModels'
import { pcOffersOf } from '~/utils/pcOffers'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const route = useRoute()
const localePath = useLocalePath()
const piece = pcPieceOfSlug(String(route.params.pieza || ''))!
if (!piece) throw createError({ statusCode: 404, statusMessage: 'Part not found', fatal: true })
const segment = String(route.params.modelo || '')

const { data, error, refresh } = await useAsyncData(`pc-modelo-${piece.slug}-${segment}`, () =>
  $fetch<PcModelResponse>(`/api/computadoras/piezas/${piece.slug}/${encodeURIComponent(segment)}`)
)
const failureCode = computed(() => {
  const failure = error.value as { statusCode?: number; data?: { statusCode?: number } } | null
  return failure?.statusCode === 404 || failure?.data?.statusCode === 404 ? 404 : 503
})
if (import.meta.server && !data.value) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, failureCode.value)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'
}

const name = computed(() => (data.value ? pcModelHeading(piece, data.value.model) : 'Modelo'))
const start = computed<PcExample | null>(() => {
  const row = data.value?.model
  // Una placa o un procesador sin índice no se puede comparar con nada.
  if (!row || !pcComparable(piece.role) || (!row.score && ['cpu', 'gpu'].includes(piece.role)))
    return null
  return { key: row.key, condition: pcMainState(row) }
})
const stats = computed(() => {
  const row = data.value!.model
  const state = (label: string, { count, fromUsd }: typeof row.new) => ({
    label: pcCapital(label),
    value: String(count),
    note: fromUsd === null ? 'Sin un precio claro' : `Desde ${computerUsd(fromUsd)}`,
  })
  return [
    ...(row.new.count ? [state(pcNewWord(piece, row.new.count), row.new)] : []),
    ...(row.used.count ? [state(pcUsedWord(piece, row.used.count), row.used)] : []),
    ...(row.score
      ? [{ label: 'Rendimiento', value: `${row.score} de 100`, note: 'Estimación nuestra' }]
      : []),
  ]
})
/** El directorio no filtra por «no lo dice»: esos avisos se cuentan, sin enlace. */
const unsaid = computed(() => data.value!.variants.find(row => !row.gb)?.count ?? 0)
const variants = computed(() =>
  data
    .value!.variants.filter(row => row.gb)
    .map(row => {
      const to = pcOffersOf(row.slug)
      return {
        to: to.path,
        href: localePath(to),
        label: `${row.gb} GB`,
        meta: [pcAdverts(row.count), row.fromUsd !== null && `desde ${computerUsd(row.fromUsd)}`]
          .filter(Boolean)
          .join(' · '),
      }
    })
)
const nextSteps = [
  {
    to: pcPiecePath(piece),
    label: PC_ROLE_TITLE[piece.role],
    note: 'Cuántos avisos hay de cada modelo y desde cuánto',
  },
  { to: PC_PARTS_PATH, label: 'Todos los componentes', note: 'Las ocho piezas, con filtros' },
  {
    to: PC_BUILDER_PATH,
    label: 'Armar una PC',
    note: 'Las piezas que entran juntas, según tu presupuesto',
  },
]
const breadcrumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: 'Componentes de PC', to: localePath(PC_PARTS_PATH) },
  { title: PC_ROLE_TITLE[piece.role], to: localePath(pcPiecePath(piece)) },
  { title: name.value, disabled: true },
])

usePageSeo(() => ({
  path: `${pcPiecePath(piece)}/${segment}`,
  title: data.value ? pcModelTitle(piece, data.value.model) : 'Modelo sin avisos',
  description: data.value
    ? pcModelDescription(piece, data.value.model)
    : 'Hoy no hay avisos de este modelo.',
  crumb: name.value,
  parents: [
    { label: 'Componentes de PC', path: PC_PARTS_PATH },
    { label: PC_ROLE_TITLE[piece.role], path: pcPiecePath(piece) },
  ],
  type: 'website' as const,
  card: { subtitle: 'Precios de hoy, nuevos y usados', tag: 'PIEZAS DE PC' },
  // Con pocos avisos mañana puede quedar vacía: existe, pero no se ofrece en Google.
  robots: data.value?.indexable ? ROBOTS_INDEXABLE : 'noindex, follow',
}))
</script>

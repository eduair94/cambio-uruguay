<template>
  <ContentPage :page="USD_PURCHASE_PAGE">
    <template #lead>
      Comprar afuera tiene dos costos que se suman: la <strong>comisión</strong> de tu tarjeta y el
      <strong>margen de cambio</strong> si pagás desde pesos. Con saldo en dólares, el segundo no
      existe.
    </template>

    <PageSection id="calculadora" title="Cuánto te sale" free>
      <DebitCardsCostCalculator />
    </PageSection>

    <PageSection
      id="tarjetas"
      title="Una compra de US$&nbsp;50 con cada tarjeta"
      intro="Lo que pagás por encima del precio, según de qué saldo salga."
      note="El margen de cambio es una estimación, porque casi ningún emisor lo publica. Un emisor con un incidente abierto va al final."
    >
      <FactTable :headers="headers" :items="rows" caption="Costo extra por tarjeta">
        <template #item.name="{ item }">
          <NuxtLink v-if="item.path" :to="localePath(item.path)" class="cu-link">{{
            item.name
          }}</NuxtLink>
          <span v-else>{{ item.name }}</span>
        </template>
        <template #item.fromUsd="{ item }">
          <template v-if="item.fromUsd === null">No tiene saldo en dólares</template>
          <template v-else>{{ formatUsd(item.fromUsd) }}</template>
        </template>
        <template #item.fromPesos="{ item }">≈&nbsp;{{ formatUsd(item.fromPesos) }}</template>
      </FactTable>
    </PageSection>

    <PageSection id="los-dos-costos" title="De dónde sale cada costo" free>
      <EngravedHead art="paso-monedas">
        <h3 class="cu-block-title mb-1">La comisión</h3>
        <p class="mb-0">
          Es un porcentaje de la compra, a veces con un cargo fijo, y lleva IVA encima. Prex cobra
          2,5&nbsp;% más US$&nbsp;0,50; en una compra de US$&nbsp;50 son US$&nbsp;2,14 con el IVA.
          En una de US$&nbsp;5, el cargo fijo solo ya es el 10&nbsp;%.
        </p>
      </EngravedHead>
      <h3 class="cu-block-title mt-5 mb-1">El margen de cambio</h3>
      <p class="cu-prose mb-0">
        Si pagás desde pesos, el emisor te vende los dólares a su precio, que está por encima del
        dólar de referencia. No aparece en un renglón: está adentro del tipo de cambio que te
        aplicaron.
      </p>
    </PageSection>

    <PageSection id="pagar-menos" title="Cómo pagar menos" free>
      <ul class="cu-list-reset usd-tips">
        <li v-for="tip in USD_PURCHASE_TIPS" :key="tip.title" class="d-flex align-start ga-3">
          <VIcon :icon="tip.icon" color="primary" aria-hidden="true" class="mt-1" />
          <div>
            <h3 class="text-subtitle-1 font-weight-bold mb-0">{{ tip.title }}</h3>
            <p class="cu-prose mb-0">{{ tip.body }}</p>
          </div>
        </li>
      </ul>
    </PageSection>

    <CreatorVideos
      page="/comprar-en-dolares-con-tarjeta-uruguay"
      title="¿Débito o crédito? En video"
    />
  </ContentPage>
</template>

<script setup lang="ts">
import { purchaseExtra, spreadPctOf } from '~/utils/debitCards'
import { DEBIT_EXAMPLE_USD } from '~/utils/debitCardPages'
import { DEBIT_RANKING } from '~/utils/debitRankingPage'
import { formatUsd } from '~/utils/entityPages'
import { debitCardPagePath } from '~/utils/entityPageSlugs'
import { sinkIncidents } from '~/utils/issuerIncidents'
import { USD_PURCHASE_PAGE, USD_PURCHASE_TIPS } from '~/utils/usdPurchasePage'

const localePath = useLocalePath()

const headers = [
  { key: 'name', title: 'Tarjeta' },
  { key: 'fromUsd', title: 'Con saldo en dólares', align: 'end' as const },
  { key: 'fromPesos', title: 'Con saldo en pesos', align: 'end' as const },
]

/** Cheapest first: what counts is the cheapest way each card allows. */
const rows = sinkIncidents(
  DEBIT_RANKING.map(card => ({
    id: card.id,
    name: card.name,
    path: debitCardPagePath(card.id),
    fromUsd: card.fundeaEnUsd ? purchaseExtra(card, DEBIT_EXAMPLE_USD, 0).extraUsd : null,
    fromPesos: purchaseExtra(card, DEBIT_EXAMPLE_USD, spreadPctOf(card)).extraUsd,
  })).sort(
    (a, b) => (a.fromUsd ?? a.fromPesos) - (b.fromUsd ?? b.fromPesos) || a.fromPesos - b.fromPesos
  ),
  row => row.id
)
</script>

<style scoped>
.usd-tips {
  display: grid;
  gap: var(--cu-space-4);
}
</style>

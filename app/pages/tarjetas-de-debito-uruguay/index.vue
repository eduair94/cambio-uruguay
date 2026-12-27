<template>
  <ContentPage :page="DEBIT_RANKING_PAGE">
    <template #lead>
      {{ ranking.length }} tarjetas que se pueden pedir en Uruguay, ordenadas por lo que cobran al
      pagar afuera, lo que te dejan hacer con la plata y lo que la gente dice de cada una.
      Hoy va primera <strong>{{ ranking[0]?.name }}</strong
      >.
    </template>
    <template v-if="DEBIT_INCIDENT_IDS.length" #after>
      <IssuerIncidentAlert v-for="id in DEBIT_INCIDENT_IDS" :key="id" :issuer-id="id" compact />
    </template>

    <PageSection id="tier-list" title="La tier list" free>
      <div class="debit-filters" role="group" aria-label="Filtrar las tarjetas">
        <DirectoryQuickChip
          v-for="option in DEBIT_KIND_OPTIONS"
          :key="option.id"
          :active="kinds.includes(option.id)"
          :icon="option.icon"
          @click="kinds = toggled(kinds, option.id)"
        >
          {{ option.label }}
        </DirectoryQuickChip>
        <DirectoryQuickChip
          v-for="option in DEBIT_FEATURE_OPTIONS"
          :key="option.id"
          :active="features.includes(option.id)"
          :icon="option.icon"
          @click="features = toggled(features, option.id)"
        >
          {{ option.label }}
        </DirectoryQuickChip>
      </div>
      <RankingTierBoard
        v-if="visible.length"
        :items="tierItems"
        aria-label="Tier list de tarjetas de débito y prepagas"
        hide-empty
      />
      <VEmptyState
        v-else
        icon="mdi-credit-card-search-outline"
        title="Ninguna tarjeta cumple todo eso"
        action-text="Ver todas"
        @click:action="clearFilters"
      />
    </PageSection>

    <PageSection v-if="visible.length" id="tarjeta-por-tarjeta" title="Tarjeta por tarjeta" free>
      <div class="debit-list">
        <DebitCardsFicha
          v-for="card in visible"
          :key="card.id"
          :card="card"
          :icon="icons[card.id]"
        />
      </div>
    </PageSection>

    <!-- The calculator lived here until 27/12/2026 and other sites link to its anchor. -->
    <section id="calculadora" class="cu-callout cu-gap-below pa-4 pa-md-5">
      <h2 class="cu-block-title mb-1">¿Vas a comprar en dólares?</h2>
      <p class="cu-prose mb-3">
        Poné el monto y la tarjeta, y mirá cuánto se va en comisión y cuánto en el cambio.
      </p>
      <VBtn
        :to="localePath(USD_PURCHASE_PATH)"
        color="primary"
        variant="flat"
        append-icon="mdi-arrow-right"
      >
        Abrir la calculadora
      </VBtn>
    </section>

    <PageSection id="como-se-calcula" title="Cómo se calcula el puntaje" free>
      <CollapsibleSection title="Qué pesa cada cosa" icon="mdi-scale-balance">
        <p class="cu-prose">
          Cada tarjeta lleva una nota de 0 a 100 en cada punto de esta lista, y el puntaje es el
          promedio según lo que pesa cada uno. Ningún emisor paga por aparecer ni por subir.
        </p>
        <ul class="cu-list-reset debit-rubric">
          <li v-for="dim in DEBIT_RUBRIC" :key="dim.id">
            <div class="d-flex justify-space-between ga-3 font-weight-bold">
              <span>{{ dim.label }}</span>
              <span class="cu-num">{{ dim.weight }}</span>
            </div>
            <VProgressLinear
              :model-value="dim.weight"
              :max="maxWeight"
              color="primary"
              height="6"
              rounded
              aria-hidden="true"
              class="my-1"
            />
            <p class="text-body-2 text-medium-emphasis cu-prose mb-0">{{ dim.what }}</p>
          </li>
        </ul>
        <p class="cu-prose mt-4 mb-0">
          Si un emisor tiene un incidente abierto, como un ciberataque que lo dejó sin app, su
          tarjeta va última y no pasa de {{ INCIDENT_SCORE_CAP }} puntos aunque sea barata. Cuando el
          servicio vuelve, recupera su puntaje.
        </p>
      </CollapsibleSection>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { DEBIT_REDDIT_ENTITY, DEBIT_RUBRIC, type CardKind } from '~/utils/debitCards'
import {
  DEBIT_FEATURE_OPTIONS,
  DEBIT_INCIDENT_IDS,
  DEBIT_KIND_OPTIONS,
  DEBIT_RANKING as ranking,
  DEBIT_RANKING_PAGE,
  filterDebitCards,
  type DebitFeature,
} from '~/utils/debitRankingPage'
import { INCIDENT_SCORE_CAP } from '~/utils/issuerIncidents'
import { USD_PURCHASE_PATH } from '~/utils/usdPurchasePage'

const localePath = useLocalePath()
const icons = await useIssuerIcons()

const kinds = ref<CardKind[]>([])
const features = ref<DebitFeature[]>([])
const visible = computed(() =>
  filterDebitCards(ranking, { kinds: kinds.value, features: features.value })
)
const tierItems = computed(() =>
  visible.value.map(card => ({
    id: card.id,
    name: card.name,
    score: card.overall,
    href: `#tarjeta-${card.id}`,
    brandId: DEBIT_REDDIT_ENTITY[card.id],
    icon: icons.value[card.id],
  }))
)

function toggled<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter(item => item !== value) : [...list, value]
}
function clearFilters() {
  kinds.value = []
  features.value = []
}

const maxWeight = Math.max(...DEBIT_RUBRIC.map(dim => dim.weight))
</script>

<style scoped>
.debit-filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2);
  margin-bottom: var(--cu-space-4);
}
.debit-list,
.debit-rubric {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
</style>

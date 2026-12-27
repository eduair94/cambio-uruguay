<!--
  One card of the debit ranking. What decides is in sight (the score, what a purchase abroad costs,
  the four facts and who it is for); the reasons and the sources open below.
-->
<template>
  <VCard
    :id="`tarjeta-${card.id}`"
    tag="article"
    variant="flat"
    class="cu-panel debit-ficha pa-4 pa-md-5"
    :aria-labelledby="titleId"
  >
    <header class="debit-ficha__head">
      <span class="debit-ficha__rank">
        <span class="d-sr-only">Puesto</span>
        {{ card.rank }}
      </span>
      <UsefulAppsIcon :name="card.name" :src="icon" :size="48" />
      <div class="debit-ficha__name">
        <h3 :id="titleId" class="cu-block-title mb-0">
          <NuxtLink v-if="pagePath" :to="localePath(pagePath)" class="debit-ficha__link">{{
            card.name
          }}</NuxtLink>
          <template v-else>{{ card.name }}</template>
        </h3>
        <p class="text-body-2 text-medium-emphasis mb-0">{{ KIND_LABELS[card.kind] }}</p>
      </div>
      <div class="debit-ficha__score">
        <span class="debit-ficha__tier" :style="tierStyle" aria-hidden="true">{{ tier }}</span>
        <span class="debit-ficha__points">
          <strong>{{ card.overall }}</strong> <span>de 100</span>
        </span>
      </div>
    </header>

    <IssuerIncidentAlert
      :issuer-id="card.id"
      compact
      :score="card.overall"
      :rubric-score="card.rubricScore"
      class="mt-4"
    />

    <div class="debit-ficha__facts">
      <div class="debit-ficha__cost">
        <p class="debit-ficha__label">De más en una compra de US$ {{ EXAMPLE_USD }}</p>
        <p class="debit-ficha__figure">
          <span v-if="overcost.approximate" aria-hidden="true">≈&nbsp;</span
          >{{ formatUsd(overcost.usd) }}
        </p>
        <VProgressLinear
          :model-value="overcost.usd"
          :max="maxOvercost"
          :color="overcost.usd ? 'warning' : 'success'"
          height="8"
          rounded
          aria-hidden="true"
        />
        <p class="debit-ficha__note">
          {{ card.fundeaEnUsd ? 'Pagando con saldo en dólares' : 'Siempre convierte de pesos' }}
        </p>
      </div>
      <dl class="debit-ficha__grid">
        <div v-for="fact in facts" :key="fact.label" class="debit-ficha__fact">
          <dt class="debit-ficha__label">{{ fact.label }}</dt>
          <dd class="debit-ficha__value">
            <VIcon :icon="fact.icon" :color="fact.color" size="20" aria-hidden="true" />
            <span>{{ fact.value }}</span>
          </dd>
          <dd v-if="fact.count" class="debit-ficha__note">
            <span>{{ formatNumberEs(fact.count) }}</span> <span>opiniones</span>
          </dd>
        </div>
      </dl>
    </div>

    <div class="debit-ficha__for">
      <p class="cu-prose mb-0">
        <strong>Para quién:</strong> <span>{{ card.bestFor }}</span>
      </p>
      <VBtn
        v-if="pagePath"
        :to="localePath(pagePath)"
        variant="tonal"
        color="primary"
        append-icon="mdi-arrow-right"
        :aria-label="`Ver la ficha de ${card.name}`"
      >
        Ver la ficha
      </VBtn>
    </div>

    <CollapsibleSection title="Costos, ventajas y fuentes">
      <p class="cu-prose">{{ card.verdict }}</p>
      <h4 class="text-subtitle-2 mb-1">Qué cobra afuera</h4>
      <p class="text-body-2 cu-prose">{{ card.feeNote }}</p>
      <h4 class="text-subtitle-2 mb-1">Cómo convierte de pesos</h4>
      <p class="text-body-2 cu-prose">{{ card.fxSpreadNote }}</p>
      <h4 class="text-subtitle-2 mb-1">Si el saldo rinde</h4>
      <ProseText class="text-body-2 cu-prose" :text="card.yieldOnBalance.detail" />
      <p v-if="card.yieldOnBalance.productId" class="text-body-2">
        <NuxtLink
          :to="localePath(`/cuenta-remunerada-uruguay#producto-${card.yieldOnBalance.productId}`)"
          class="cu-link cu-target"
          >Cómo funciona ese rendimiento</NuxtLink
        >
      </p>
      <VRow density="compact" class="mb-2">
        <VCol v-for="list in opinions" :key="list.title" cols="12" md="6">
          <h4 class="text-subtitle-2 mb-1">{{ list.title }}</h4>
          <ul class="cu-list-reset text-body-2">
            <li v-for="item in list.items" :key="item" class="d-flex align-start ga-2 mb-1">
              <VIcon :icon="list.icon" :color="list.color" size="18" aria-hidden="true" />
              <span>{{ item }}</span>
            </li>
          </ul>
        </VCol>
      </VRow>
      <p v-if="discountPath" class="text-body-2">
        <NuxtLink :to="localePath(discountPath)" class="cu-link cu-target">
          Ver en el mapa qué comercios le hacen descuento
        </NuxtLink>
      </p>
      <h4 class="text-subtitle-2 mb-1">Fuentes</h4>
      <ul class="cu-list-reset text-body-2">
        <li v-for="source in card.sources" :key="source.url" class="mb-1">
          <a
            :href="source.url"
            target="_blank"
            rel="noopener noreferrer"
            class="cu-link cu-target"
            >{{ source.label }}</a
          >
        </li>
      </ul>
      <RedditEntityBlock
        :entity-id="DEBIT_REDDIT_ENTITY[card.id]"
        note="Comentarios de uruguayos sobre el emisor, sin editar. El saldo de esas opiniones entra en la reputación, junto con la nota de la app en las tiendas."
      />
    </CollapsibleSection>
  </VCard>
</template>

<script setup lang="ts">
import { BANKOS_BANK_BY_DEBIT_CARD, bankosMapPath } from '~/utils/bankos'
import { readableOn } from '~/utils/brandColors'
import {
  DEBIT_CARDS,
  DEBIT_REDDIT_ENTITY,
  KIND_LABELS,
  overcostOf,
  type RankedCard,
} from '~/utils/debitCards'
import { DEBIT_EXAMPLE_USD as EXAMPLE_USD } from '~/utils/debitCardPages'
import { formatNumberEs, formatRating, formatUsd } from '~/utils/entityPages'
import { debitCardPagePath } from '~/utils/entityPageSlugs'
import { issuerReputation, storeRating } from '~/utils/issuerReputation'
import { RANKING_TIER_COLORS, rankingTierForScore } from '~/utils/rankingTiers'

const props = defineProps<{
  card: RankedCard
  /** The logo of the issuer's app; without it, its initials. */
  icon?: string | null
}>()

const localePath = useLocalePath()
const titleId = useId()

const pagePath = computed(() => debitCardPagePath(props.card.id))
const discountPath = computed(() => {
  const bankId = BANKOS_BANK_BY_DEBIT_CARD[props.card.id]
  return bankId ? bankosMapPath(bankId, 'debit') : ''
})

const tier = computed(() => rankingTierForScore(props.card.overall))
const tierStyle = computed(() => {
  const background = RANKING_TIER_COLORS[tier.value]
  return { background, color: readableOn(background) }
})

const overcost = computed(() => overcostOf(props.card, EXAMPLE_USD))
/** The bar is full on the most expensive card of the ranking. */
const maxOvercost = Math.max(...DEBIT_CARDS.map(card => overcostOf(card, EXAMPLE_USD).usd))

interface Fact {
  label: string
  value: string
  icon: string
  color?: string
  count?: number
}

const yesNo = (label: string, yes: boolean, value: string): Fact => ({
  label,
  value: yes ? value : 'No',
  icon: yes ? 'mdi-check-circle-outline' : 'mdi-close-circle-outline',
  color: yes ? 'success' : undefined,
})

/** The balance of the opinions, in words: within five points of zero nobody wins. */
const redditMood = (net: number) =>
  net > 5 ? 'Más a favor' : net < -5 ? 'Más en contra' : 'Dividido'

const facts = computed<Fact[]>(() => {
  const reputation = issuerReputation(props.card.id)
  const stars = reputation ? storeRating(reputation) : null
  const reddit = reputation?.reddit
  return [
    yesNo('Saldo en dólares', props.card.fundeaEnUsd, 'Sí'),
    yesNo('El saldo rinde', props.card.yieldOnBalance.available, 'Sí, en pesos'),
    ...(stars === null
      ? []
      : [
          { label: 'Nota de la app', value: formatRating(stars), icon: 'mdi-star', color: 'amber' },
        ]),
    ...(reddit
      ? [
          {
            label: 'En Reddit',
            value: redditMood(reddit.net),
            icon: 'mdi-forum-outline',
            count: reddit.opinions,
          },
        ]
      : []),
  ]
})

const opinions = computed(() => [
  { title: 'A favor', icon: 'mdi-check', color: 'success', items: props.card.pros },
  { title: 'En contra', icon: 'mdi-close', color: 'error', items: props.card.cons },
])
</script>

<style scoped>
.debit-ficha__head {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--cu-space-3);
}
.debit-ficha__rank {
  min-width: 1.25ch;
  font-size: var(--cu-font-stat);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  text-align: center;
}
.debit-ficha__link {
  color: inherit;
  text-decoration: none;
}
.debit-ficha__score {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
}
.debit-ficha__tier {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border-radius: var(--cu-radius-sm);
  font-size: var(--cu-font-title);
  font-weight: 800;
}
.debit-ficha__points {
  font-size: var(--cu-font-label);
  line-height: 1.2;
  white-space: nowrap;
}
.debit-ficha__points strong {
  display: block;
  font-size: var(--cu-font-title);
  font-variant-numeric: tabular-nums;
}

.debit-ficha__facts {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: var(--cu-space-5);
  margin-block: var(--cu-space-4);
}
.debit-ficha__cost {
  display: grid;
  align-content: start;
  gap: var(--cu-space-2);
}
.debit-ficha__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--cu-space-4);
  margin: 0;
}
.debit-ficha__label,
.debit-ficha__note {
  margin: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
  line-height: 1.4;
}
.debit-ficha__figure {
  margin: 0;
  font-size: var(--cu-font-stat);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.debit-ficha__value {
  display: flex;
  align-items: center;
  gap: var(--cu-space-1);
  margin: 0;
  font-weight: 600;
}
.debit-ficha__for {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--cu-space-4);
  margin-bottom: var(--cu-space-4);
}

@media (max-width: 959px) {
  .debit-ficha__facts {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--cu-space-4);
  }
}
/* The points say the same as the letter beside them, to the reader who needs the exact figure: on a
   phone they go under it and the name keeps the width. */
@media (max-width: 599px) {
  .debit-ficha__for {
    flex-direction: column;
    align-items: stretch;
  }
  .debit-ficha__score {
    flex-direction: column;
    gap: var(--cu-space-1);
  }
  .debit-ficha__points strong {
    display: inline;
    font-size: var(--cu-font-list);
  }
}
</style>

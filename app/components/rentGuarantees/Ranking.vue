<!--
  The tier list of the rental guarantees and, above it, the reader's case: the rent, the pay, the job
  and what they care about. Everything below moves with it: the price (ANDA's fixed fee weighs less on a
  dear rent), the ranking and whether each provider would let them in.

  The first drawing is the server's, for a rent of DEFAULT_RENT and nobody's pay.
-->
<template>
  <div class="guarantee-ranking">
    <SurfaceCard>
      <div class="guarantee-ranking__fields">
        <DecimalField
          v-model="rent"
          thousands
          label="Alquiler por mes"
          placeholder="25.000"
          prefix="$"
          variant="outlined"
          density="comfortable"
          hide-details
        />
        <DecimalField
          v-model="income"
          thousands
          label="Sueldo líquido de los que firman"
          placeholder="80.000"
          prefix="$"
          variant="outlined"
          density="comfortable"
          persistent-placeholder
          hide-details
        />
        <VSelect
          v-model="situation"
          :items="SITUATIONS"
          label="Tu trabajo"
          variant="outlined"
          density="comfortable"
          hide-details
        />
        <DecimalField
          v-if="situation !== 'jubilado'"
          v-model="months"
          label="Meses en ese trabajo"
          placeholder="12"
          variant="outlined"
          density="comfortable"
          persistent-placeholder
          hide-details
        />
      </div>
      <VSwitch
        v-model="inClearing"
        label="Alguno de los que firman está en el clearing"
        color="primary"
        density="comfortable"
        hide-details
      />
      <p :id="priorityId" class="font-weight-medium mt-2 mb-2">¿Qué te importa más?</p>
      <div class="guarantee-ranking__chips" role="group" :aria-labelledby="priorityId">
        <DirectoryQuickChip
          v-for="option in GUARANTEE_PRIORITIES"
          :key="option.id"
          :active="priority === option.id"
          :icon="option.icon"
          @click="priority = option.id"
        >
          {{ option.label }}
        </DirectoryQuickChip>
      </div>
    </SurfaceCard>

    <RankingTierBoard
      :items="tierItems"
      aria-label="Tier list de garantías de alquiler"
      hide-empty
    />

    <div>
      <div class="guarantee-ranking__head">
        <h3 class="cu-block-title mb-0">Una por una, para tu alquiler</h3>
        <div class="guarantee-ranking__chips">
          <DirectoryQuickChip
            :active="onlyInsurers"
            icon="mdi-shield-outline"
            @click="onlyInsurers = !onlyInsurers"
          >
            Sólo aseguradoras
          </DirectoryQuickChip>
          <DirectoryQuickChip
            v-if="rejected || hideRejected"
            :active="hideRejected"
            icon="mdi-eye-off-outline"
            @click="hideRejected = !hideRejected"
          >
            Ocultar las que no me dan
          </DirectoryQuickChip>
        </div>
      </div>

      <ul v-if="shown.length" class="guarantee-ranking__cards cu-list-reset">
        <li v-for="row in shown" :key="row.item.id">
          <SurfaceCard padding="compact" stretch>
            <header class="guarantee-card__head">
              <span class="guarantee-card__mono" :style="monoStyle(row.item.id)" aria-hidden="true">
                {{ monogram(row.item.name) }}
              </span>
              <div class="guarantee-card__name">
                <h4 class="guarantee-card__title">
                  <NuxtLink :to="row.path" translate="no">{{ row.item.name }}</NuxtLink>
                </h4>
                <span class="guarantee-card__meta">{{ GUARANTEE_KIND_LABELS[row.item.kind] }}</span>
              </div>
              <span class="guarantee-card__tier" :style="tierStyle(row.item.tier)">
                <span class="d-sr-only">Tier</span> {{ row.item.tier }}
              </span>
            </header>

            <p class="guarantee-card__price">
              <template v-if="row.cost !== null">
                <strong>
                  <span v-if="row.item.price.basis !== 'oficial'" aria-hidden="true">≈&nbsp;</span
                  >{{ pesos(row.cost) }}
                </strong>
                <span class="guarantee-card__meta">por año</span>
              </template>
              <strong v-else>No publica el precio</strong>
              <span v-if="row.item.price.upfront" class="guarantee-card__meta">{{
                row.item.price.upfront
              }}</span>
            </p>

            <dl class="guarantee-card__facts">
              <div>
                <dt>Sueldo que pide</dt>
                <dd v-if="row.needed !== null">
                  {{ pesos(row.needed) }}
                  <span>{{ row.item.income.base === 'nominal' ? 'nominal' : 'líquido' }}</span>
                </dd>
                <dd v-else>{{ incomeWithoutShare(row.item) }}</dd>
              </div>
              <div>
                <dt>Avisos que la nombran</dt>
                <dd>
                  <PcBar :value="row.item.adShare" :max="50" :label="percent(row.item.adShare)" />
                </dd>
              </div>
            </dl>

            <p
              v-if="row.fit.status !== 'sin-dato'"
              class="guarantee-card__fit"
              :class="`guarantee-card__fit--${row.fit.status}`"
            >
              <VIcon :icon="FIT_ICONS[row.fit.status]" size="20" aria-hidden="true" />
              <span>{{ row.fit.reason }}</span>
            </p>
            <template #footer>
              <VBtn
                :to="row.path"
                variant="tonal"
                color="primary"
                block
                append-icon="mdi-arrow-right"
                :aria-label="`Ver la ficha de ${row.item.name}`"
              >
                Ver la ficha
              </VBtn>
            </template>
          </SurfaceCard>
        </li>
      </ul>
      <EmptyResults
        v-else
        art="casa"
        title="Ninguna te daría la garantía con esos datos"
        clearable
        @clear="clearFilters"
      />
      <p class="text-body-2 text-medium-emphasis mt-4 mb-0">
        Con tu sueldo te decimos cuáles te alcanzan. El signo ≈ es un precio que informan
        corredores: la aseguradora no lo publica. El sueldo nominal lo estimamos a partir del
        líquido. Quien decide siempre es la garantía.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { monogram, monoStyle, readableOn } from '~/utils/brandColors'
import { rentGuaranteePagePath } from '~/utils/entityPageSlugs'
import { RANKING_TIER_COLORS, type RankingTierId } from '~/utils/rankingTiers'
import { percent, pesos } from '~/utils/rentGuaranteeRanking'
import {
  DEFAULT_RENT,
  DEFAULT_WEIGHTS,
  GUARANTEE_KIND_LABELS,
  GUARANTEE_PRIORITIES,
  SITUATIONS,
  guaranteeFit,
  incomeNeeded,
  incomeWithoutShare,
  rankGuarantees,
  yearlyCost,
  type GuaranteeFit,
  type Situation,
} from '~/utils/rentGuarantees'

const localePath = useLocalePath()
const priorityId = useId()
const urValue = await useUrToday()

const rent = ref<number | null>(DEFAULT_RENT)
const income = ref<number | null>(null)
const months = ref<number | null>(null)
const situation = ref<Situation>('privado')
const inClearing = ref(false)
const priority = ref(GUARANTEE_PRIORITIES[0]!.id)
const onlyInsurers = ref(false)
const hideRejected = ref(false)

/** An empty or absurd rent shows the example's figures, never a card without them. */
const activeRent = computed(() => (rent.value && rent.value > 0 ? rent.value : DEFAULT_RENT))
const ranking = computed(() =>
  rankGuarantees(
    activeRent.value,
    GUARANTEE_PRIORITIES.find(option => option.id === priority.value)?.weights ?? DEFAULT_WEIGHTS
  )
)
const rows = computed(() =>
  ranking.value.map(item => ({
    item,
    path: localePath(rentGuaranteePagePath(item.id)!),
    cost: yearlyCost(item, activeRent.value),
    needed: incomeNeeded(item, activeRent.value, situation.value === 'jubilado'),
    fit: guaranteeFit(
      item,
      {
        rent: activeRent.value,
        income: income.value || null,
        situation: situation.value,
        months: months.value,
        inClearing: inClearing.value,
      },
      urValue.value
    ),
  }))
)
const kept = computed(() =>
  rows.value.filter(row => !onlyInsurers.value || row.item.kind === 'aseguradora')
)
const rejected = computed(() => kept.value.filter(row => row.fit.status === 'no').length)
const shown = computed(() =>
  kept.value.filter(row => !hideRejected.value || row.fit.status !== 'no')
)
const tierItems = computed(() =>
  shown.value.map(({ item, path }) => ({
    id: item.id,
    name: item.name,
    score: item.score,
    href: path,
  }))
)

function clearFilters() {
  onlyInsurers.value = false
  hideRejected.value = false
}

const FIT_ICONS: Readonly<Record<GuaranteeFit['status'], string>> = {
  si: 'mdi-check-circle-outline',
  consultar: 'mdi-help-circle-outline',
  no: 'mdi-close-circle-outline',
  'sin-dato': 'mdi-help-circle-outline',
}
function tierStyle(tier: RankingTierId) {
  const background = RANKING_TIER_COLORS[tier]
  return { background, color: readableOn(background) }
}
</script>

<style scoped>
.guarantee-ranking {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-5);
}
.guarantee-ranking__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: var(--cu-space-4);
}
.guarantee-ranking__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2);
}
.guarantee-ranking__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--cu-space-3);
  margin-bottom: var(--cu-space-4);
}
.guarantee-ranking__cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr));
  gap: var(--cu-space-4);
}
.guarantee-card__head {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--cu-space-3);
}
.guarantee-card__mono,
.guarantee-card__tier {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border-radius: var(--cu-radius-sm);
  font-weight: 800;
}
.guarantee-card__mono {
  font-size: var(--cu-font-meta);
}
.guarantee-card__tier {
  font-size: var(--cu-font-title);
}
.guarantee-card__title {
  margin: 0;
  font-size: var(--cu-font-list);
  font-weight: 700;
  line-height: 1.3;
}
.guarantee-card__title a {
  color: inherit;
  text-decoration: none;
}
.guarantee-card__meta,
.guarantee-card__facts dt {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
  line-height: 1.4;
}
.guarantee-card__price {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--cu-space-2);
  margin: var(--cu-space-4) 0 var(--cu-space-3);
}
.guarantee-card__price strong {
  font-size: var(--cu-font-title);
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.guarantee-card__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--cu-space-3);
  margin: 0;
}
.guarantee-card__facts dd {
  margin: 0;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.guarantee-card__fit {
  display: flex;
  align-items: flex-start;
  gap: var(--cu-space-2);
  margin: var(--cu-space-4) 0 0;
  font-size: var(--cu-font-secondary);
  line-height: 1.4;
}
.guarantee-card__fit--si :deep(.v-icon) {
  color: rgb(var(--v-theme-success));
}
.guarantee-card__fit--no :deep(.v-icon) {
  color: rgb(var(--v-theme-error));
}
</style>

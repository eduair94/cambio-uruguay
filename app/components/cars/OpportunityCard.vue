<!--
  Una oportunidad en autos usados: la tarjeta de autos (ListingCard) con la diferencia de precio como
  dato principal y la explicación plegada. En la ficha del propio aviso (`hide-subject-link`) la foto,
  el título, el precio y los botones ya están arriba: ahí queda la comparación, a la vista.
-->
<template>
  <article v-if="hideSubjectLink" class="deal-card">
    <CarsOpportunityWhy :item="item" />
    <CollapsibleSection :title="`Ver los ${item.comparables.length} avisos comparables`">
      <CarsOpportunityComparables :item="item" />
    </CollapsibleSection>
  </article>
  <CarsListingCard v-else :car="item.subject" row>
    <template #lead>
      <p class="deal-lead" data-testid="deal-lead">
        <strong>{{ carPercent(item.gap) }} menos</strong>
        <span>
          {{ formatCarUsd(item.sample.median - item.subject.priceUsd) }} bajo la mediana de
          {{ item.sample.n }} avisos iguales
        </span>
      </p>
    </template>
    <template #details>
      <CollapsibleSection :title="detailsTitle">
        <div class="deal-details">
          <CarsOpportunityWhy :item="item" />
          <p v-if="specs" class="text-body-2 mb-0">{{ specs }}</p>
          <p v-if="fuelEconomy" class="text-body-2 mb-0">
            Consumo <strong>{{ fuelEconomy }}</strong> · {{ fuelEconomySource }}
          </p>
          <div class="d-flex flex-wrap ga-2">
            <VBtn
              color="primary"
              :href="item.subject.permalink"
              target="_blank"
              rel="nofollow noopener"
              append-icon="mdi-open-in-new"
            >
              Ver en {{ item.subject.sourceName }}
            </VBtn>
            <VBtn variant="outlined" :to="localePath('/comprar-auto-con-deuda-uruguay')">
              Revisar deudas
            </VBtn>
          </div>
          <CarsOpportunityComparables :item="item" />
        </div>
      </CollapsibleSection>
    </template>
  </CarsListingCard>
</template>

<script setup lang="ts">
import { carFuelEconomySource, carPercent, formatCarFuelEconomy, formatCarUsd } from '~/utils/cars'
import type { PublicCarOpportunityItem } from '~/utils/carsPublic'

const props = defineProps<{ item: PublicCarOpportunityItem; hideSubjectLink?: boolean }>()
const localePath = useLocalePath()
/** El nivel de la comparación va en el título del plegable: se lee sin abrirlo. */
const detailsTitle = computed(
  () =>
    `Comparación ${props.item.tier === 'strict' ? 'sólida' : 'exploratoria'}: ver los ${props.item.comparables.length} avisos`
)
// km/L o L/100 km, lo que la persona eligió en la vista rápida o en la ficha.
const { unit: economyUnit } = useCarEconomyUnit()
const fuelEconomy = computed(() =>
  formatCarFuelEconomy(props.item.subject.fuelEconomy, economyUnit.value)
)
const fuelEconomySource = computed(() =>
  carFuelEconomySource(props.item.subject.fuelEconomy, economyUnit.value)
)
/** Versión y motor: la tarjeta no los dice y son dos de las cosas que se igualaron. */
const specs = computed(() => {
  const { trim, engine } = props.item.subject
  return [trim && `Versión: ${trim}`, engine && `Motor: ${engine}`].filter(Boolean).join(' · ')
})
</script>

<style scoped>
.deal-card {
  display: grid;
  gap: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  padding: 16px;
  background: rgb(var(--v-theme-surface));
}
.deal-lead {
  display: grid;
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.deal-lead strong {
  font-size: 1.5rem;
  line-height: 1.2;
  color: rgb(var(--v-theme-success));
}
.deal-lead span {
  font-size: 0.8rem;
  line-height: 1.4;
}
.deal-details {
  display: grid;
  gap: 12px;
}
</style>

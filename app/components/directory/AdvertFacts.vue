<template>
  <!--
    Lo que dice el TEXTO del aviso y la ficha del portal no trae: cómo se paga (una grilla por forma de
    pago, con sus cifras) y el resto de lo que promete quien publica. Sale de utils/advertFacts.ts y es
    igual en autos, motos, viviendas, terrenos y alquileres. Sin nada que decir, no dibuja nada.
  -->
  <CarsFigureBlock
    v-if="plans.length || terms.length || sayings.length"
    :title="plans.length ? 'Cómo se paga, según el aviso' : 'Del texto del aviso'"
    :icon="plans.length ? 'mdi-cash-multiple' : 'mdi-text-box-check-outline'"
    :heading-tag="headingTag"
    data-testid="advert-facts"
  >
    <div v-if="plans.length" class="advert-facts__plans">
      <div v-for="plan in plans" :key="plan.id">
        <p class="advert-facts__name">{{ plan.title }}</p>
        <FactsGrid :facts="plan.facts" />
      </div>
    </div>
    <FactsGrid v-if="terms.length" :facts="terms" />
    <div v-if="sayings.length">
      <p v-if="plans.length" class="advert-facts__name">También dice</p>
      <ul class="advert-facts__says cu-list-reset">
        <li v-for="saying in sayings" :key="saying">
          <VIcon size="18" aria-hidden="true">mdi-check</VIcon>
          <span>{{ saying }}</span>
        </li>
      </ul>
    </div>
    <p class="advert-facts__note">
      <template v-if="closed">Lo leímos en el texto del aviso y no lo comprobamos.</template>
      <template v-else>
        Lo leímos en el texto del aviso y no lo comprobamos: confirmalo con quien publica.
      </template>
      <template v-if="estimated">Con «≈», es nuestra cuenta sobre el precio que pide.</template>
    </p>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import { advertPlans, advertSayings, type AdvertClaim, type AdvertFacts } from '~/utils/advertFacts'

const props = withDefaults(
  defineProps<{
    facts: AdvertFacts | null | undefined
    /** Lo que esta página ya muestra en otro lugar. */
    hidden?: readonly AdvertClaim[]
    /** Cifras sueltas del texto: el contrato y el depósito de un alquiler. */
    terms?: ReadonlyArray<{ label: string; value: string }>
    /** El aviso ya no se ofrece: no hay con quién confirmarlo. */
    closed?: boolean
    headingTag?: 'h2' | 'h3'
  }>(),
  { hidden: () => [], terms: () => [], closed: false, headingTag: 'h3' }
)
const plans = computed(() => advertPlans(props.facts))
const sayings = computed(() => advertSayings(props.facts, props.hidden))
const estimated = computed(() => plans.value.some(plan => plan.estimated))
</script>

<style scoped>
/* Una forma de pago al lado de la otra si entran; en el teléfono, una debajo de la otra. */
.advert-facts__plans {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 12px;
  align-items: start;
}
.advert-facts__name {
  margin: 0 0 6px;
  font-weight: 600;
}
.advert-facts__says {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
}
.advert-facts__says li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.advert-facts__says .v-icon {
  color: var(--cu-success-ink);
}
.advert-facts__note {
  margin: 0;
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>

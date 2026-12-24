<!--
  «¿Cuánto pagaría una automotora?» en la ficha de un auto (`car`): el rango estimado, qué tan cerca
  está lo que pide el aviso, la cuenta entera (cada renglón dice si es medido o supuesto) y los daños
  que una IA vio en las fotos, cada uno con la foto que lo muestra. La cuenta la hace el backend
  (classes/autos/dealerOffer.ts); los renglones salen de utils/carDealerOffer.ts.

  En el tasador (`seller`) recibe la oferta que calculó /api/cars/tasar y el precio que escribió la
  persona; no hay fotos, y el lugar de los enlaces lo ocupa lo que se pase en el slot (el pedido).
-->
<template>
  <section class="car-dealer" data-testid="car-dealer-offer">
    <h2 class="cu-block-title mb-2">
      {{ seller ? '¿Cuánto te pagaría una automotora?' : '¿Cuánto pagaría una automotora?' }}
    </h2>
    <p class="text-body-2 text-medium-emphasis mt-0 mb-4">
      Una estimación para comprarlo y revenderlo, no una oferta: nadie publica lo que paga una
      automotora, así que se arma con lo que miden los avisos y tres supuestos que se dicen abajo.
    </p>

    <template v-if="offer">
      <RangeScale
        :min="scale.min"
        :max="scale.max"
        :band="[offer.low, offer.high]"
        :median="offer.mid"
        :value="asking"
        :value-label="`${askingLabel}: ${formatCarUsd(asking)}`"
        :band-text="`pagaría ${formatCarUsd(offer.low)}–${formatCarUsd(offer.high)}`"
        :label="`Una automotora pagaría entre ${formatCarUsd(offer.low)} y ${formatCarUsd(offer.high)}; ${askingLabel.toLowerCase()}: ${formatCarUsd(asking)}`"
        class="mb-4"
      />
      <FactsGrid :facts="facts" class="mb-3" />
      <!-- Un div y no un p: un VChip es un bloque y el navegador cerraría el párrafo antes. -->
      <div class="text-body-1 mb-2">
        <VChip
          v-if="!seller"
          :color="fitColor"
          size="small"
          variant="tonal"
          label
          class="car-dealer__fit"
          >{{ CAR_DEALER_FIT_LABELS[offer.fit] }}</VChip
        >
        {{ carDealerOfferSentence(offer, asking, who) }}
      </div>
      <p v-if="seller" class="text-body-2 text-medium-emphasis mb-2">
        Supone que el auto no tiene daños más allá del uso normal: nadie miró sus fotos. Con un
        golpe o algo para arreglar, una automotora va a ofrecer menos.
      </p>
      <p v-if="car?.currencyInferred" class="text-body-2 text-medium-emphasis mb-2">
        {{ CAR_DEALER_INFERRED_NOTE }}
      </p>
      <p v-if="offer.saysNegotiable" class="text-body-2 mb-4">
        El vendedor escribe que el precio se negocia.
      </p>

      <CollapsibleSection title="La cuenta, renglón por renglón" class="mb-4">
        <VTable density="compact" class="car-dealer__steps cu-mobile-cards cu-stack-md">
          <thead>
            <tr>
              <th scope="col">Concepto</th>
              <th scope="col" class="text-end">Dólares</th>
              <th scope="col">De dónde sale</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="step in steps" :key="step.key" :class="{ 'car-dealer__total': step.total }">
              <td data-label="" class="cu-cell-title">{{ step.label }}</td>
              <td data-label="Dólares" class="text-end cu-num">{{ signed(step) }}</td>
              <td data-label="De dónde sale" class="cu-cell-prose">
                <VChip
                  v-if="step.basis"
                  size="x-small"
                  variant="tonal"
                  label
                  :color="step.basis === 'supuesto' ? 'warning' : 'success'"
                  class="mb-1"
                >
                  {{ BASIS_LABELS[step.basis] }}
                </VChip>
                <div v-if="step.note" class="text-caption">{{ step.note }}</div>
              </td>
            </tr>
          </tbody>
        </VTable>
      </CollapsibleSection>
    </template>
    <p v-else class="text-body-2 mb-4">{{ noOfferReason }}</p>

    <slot />

    <template v-if="car">
      <h3 class="text-subtitle-1 font-weight-bold mt-6 mb-2">Lo que se ve en las fotos</h3>
      <template v-if="inspection && inspection.items.length">
        <ul class="car-dealer__damages cu-list-reset mb-2">
          <li v-for="photo in damagePhotos" :key="photo.picture">
            <a :href="photo.picture" target="_blank" rel="noopener" class="car-dealer__photo">
              <img
                :src="photo.picture"
                :alt="`Foto del aviso donde se ve: ${photo.items.map(damageText).join('; ')}`"
                loading="lazy"
                width="160"
                height="120"
              />
            </a>
            <ul class="cu-list-reset text-body-2">
              <li v-for="(item, index) in photo.items" :key="index">
                {{ damageText(item) }}
                <VChip
                  size="x-small"
                  variant="tonal"
                  label
                  :color="item.severity === 'grave' ? 'warning' : undefined"
                >
                  {{ item.severity }}
                </VChip>
              </li>
            </ul>
          </li>
        </ul>
        <p class="text-caption text-medium-emphasis mb-0">
          Lo marcó una IA mirando {{ photosLabel }} del propio aviso el
          {{ formatCarDate(inspection.readAt) }}. Puede equivocarse (un reflejo, una sombra): mirá
          cada foto y, antes de comprar, revisalo con un mecánico.
        </p>
      </template>
      <p v-else-if="inspection && inspection.damage === 'ninguno'" class="text-body-2 mb-0">
        Una IA miró {{ photosLabel }} del aviso el
        {{ formatCarDate(inspection.readAt) }}
        y no vio daños. Las fotos no muestran todo: la mecánica y lo que no se fotografió se revisan
        en persona.
      </p>
      <p v-else class="text-body-2 mb-0">
        Las fotos de este aviso todavía no se revisaron. Se revisan primero los avisos de
        particulares que piden cerca del mercado.
      </p>

      <p class="text-body-2 mt-4 mb-0">
        ¿Tenés una automotora? En la mesa de contactos están los
        <NuxtLink :to="CAR_DEALER_LEADS_PATH">particulares que piden cerca</NuxtLink>
        de lo que pagarías. ¿Querés vender el tuyo? El
        <NuxtLink :to="CAR_SELL_TO_DEALERS_PATH">tasador</NuxtLink> calcula cuánto te pagaría una
        automotora.
      </p>
    </template>
  </section>
</template>

<script setup lang="ts">
import {
  CAR_DEALER_FIT_LABELS,
  CAR_DEALER_INFERRED_NOTE,
  CAR_DEALER_LEADS_PATH,
  CAR_SELL_TO_DEALERS_PATH,
  carDamageText,
  carDealerFitColor,
  carDealerGapText,
  carDealerNoOfferReason,
  carDealerOfferSentence,
  carDealerOfferSteps,
  type CarDealerOfferBasis,
  type CarDealerOfferStep,
} from '~/utils/carDealerOffer'
import { formatCarDate, formatCarUsd } from '~/utils/cars'
import type {
  PublicCarDealerOffer,
  PublicCarListing,
  PublicCarPhotoInspection,
} from '~/utils/carsPublic'

const props = defineProps<{
  /** La ficha: la oferta, el precio, las fotos y el motivo cuando no hay número salen del aviso. */
  car?: PublicCarListing
  /** El tasador: la oferta que calculó el servidor y el precio que escribió la persona. */
  seller?: { offer: PublicCarDealerOffer | null; askingUsd: number | null; model: string }
}>()

const BASIS_LABELS: Record<CarDealerOfferBasis, string> = {
  medido: 'Medido',
  supuesto: 'Supuesto',
  mixto: 'Medido + supuesto',
}

const offer = computed(() => (props.seller ? props.seller.offer : props.car?.dealerOffer) ?? null)
const inspection = computed(() => props.car?.photoInspection ?? null)
const photosLabel = computed(() => {
  const count = inspection.value?.photos ?? 0
  return count === 1 ? 'una foto' : `${count} fotos`
})
/** Cada foto una sola vez, con todo lo que se ve en ella. */
const damagePhotos = computed(() => {
  const groups = new Map<string, PublicCarPhotoInspection['items']>()
  for (const item of inspection.value?.items ?? [])
    groups.set(item.picture, [...(groups.get(item.picture) ?? []), item])
  return [...groups].map(([picture, items]) => ({ picture, items }))
})
/** Con qué se compara: lo que pide el aviso, lo que escribió la persona o el valor de mercado. */
const asking = computed(() =>
  props.seller
    ? (props.seller.askingUsd ?? offer.value?.value.usd ?? 0)
    : (props.car?.priceUsd ?? 0)
)
const who = computed(() =>
  !props.seller ? 'aviso' : props.seller.askingUsd === null ? 'mercado' : 'vendedor'
)
const askingLabel = computed(() =>
  who.value === 'aviso'
    ? 'Pide el aviso'
    : who.value === 'vendedor'
      ? 'Tu precio'
      : 'Valor de mercado'
)
const steps = computed(() => (offer.value ? carDealerOfferSteps(offer.value) : []))

const facts = computed(() =>
  offer.value
    ? [
        {
          label: 'Pagaría, estimado',
          value: `${formatCarUsd(offer.value.low)}–${formatCarUsd(offer.value.high)}`,
        },
        { label: 'Punto medio', value: formatCarUsd(offer.value.mid) },
        {
          label:
            props.car?.currency === 'UYU' ? `${askingLabel.value}, en dólares` : askingLabel.value,
          value: formatCarUsd(asking.value),
        },
        { label: 'Distancia', value: carDealerGapText(offer.value.gap) },
      ]
    : []
)
/** El eje deja aire a los dos lados: ni la franja ni el precio quedan pegados al borde. */
const scale = computed(() => {
  const low = Math.min(offer.value?.low ?? 0, asking.value)
  const high = Math.max(offer.value?.high ?? 1, asking.value)
  const air = (high - low) * 0.12
  return { min: low - air, max: high + air }
})
const fitColor = computed(() => (offer.value ? carDealerFitColor(offer.value.fit) : undefined))

const noOfferReason = computed(() =>
  props.car
    ? carDealerNoOfferReason(props.car)
    : `No hay avisos suficientes del ${props.seller?.model ?? 'modelo'} de ese año para estimarlo.`
)

const damageText = carDamageText

const signed = (step: CarDealerOfferStep): string => {
  if (step.usd === null) return ''
  if (step.total || step.key === 'value') return formatCarUsd(step.usd)
  return `${step.usd < 0 ? '−' : '+'} ${formatCarUsd(Math.abs(step.usd))}`
}
</script>

<style scoped>
.car-dealer__fit {
  margin-right: 4px;
  vertical-align: middle;
}
.car-dealer__total td {
  font-weight: 700;
}
.car-dealer__damages {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
}
.car-dealer__damages > li {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.car-dealer__photo img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: 4px;
}
</style>

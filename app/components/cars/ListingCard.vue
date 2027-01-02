<template>
  <article
    class="car-card cu-listing-card"
    :class="{ 'car-card--row': row }"
    :data-car-key="car.key"
  >
    <!-- Con `quickView`, tocar la foto abre la vista rápida (comp aprobado el 2026-12-02). -->
    <DirectoryCardPhoto
      :to="cardTo"
      :title="car.title"
      :quick-view="quickView"
      class="car-card__photo cu-listing-card__photo"
      data-testid="car-card-photo"
      @quick-view="emit('quick-view')"
    >
      <DirectoryCardImage
        :src="car.picture"
        :alt="car.title"
        icon="mdi-car-outline"
        :eager="eager"
      />
      <span
        v-if="(car.pictureCount ?? 0) > 1"
        class="car-card__count"
        :aria-label="`${car.pictureCount} fotos`"
      >
        <VIcon icon="mdi-image-multiple-outline" size="14" aria-hidden="true" />{{
          car.pictureCount
        }}
      </span>
    </DirectoryCardPhoto>
    <div class="car-card__body cu-listing-card__body">
      <ClosedMark :closed="car.closed" />
      <!-- `lead`: el dato que manda en esa lista; ocupa el lugar de la etiqueta «N % bajo la mediana». -->
      <slot name="lead" />
      <div
        v-if="isNew || (car.opportunity && !$slots.lead) || car.priceDrop || car.flags.length"
        class="cu-listing-card__badges"
      >
        <span
          v-if="isNew"
          class="car-badge cu-listing-card__tag car-badge--new"
          data-testid="car-new-badge"
        >
          {{ car.official ? '0 km · sitio oficial' : '0 km' }}
        </span>
        <span
          v-if="car.opportunity && !$slots.lead"
          class="car-badge cu-listing-card__tag car-badge--deal"
        >
          {{ carPercent(car.opportunity.gap) }} bajo la mediana
        </span>
        <span
          v-if="car.priceDrop"
          class="car-badge cu-listing-card__tag cu-listing-card__tag--drop"
        >
          Bajó
          {{ formatCarPrice({ price: car.priceDrop.from - car.price, currency: car.currency }) }}
        </span>
        <span
          v-if="car.flags.length"
          class="car-badge cu-listing-card__tag cu-listing-card__tag--flag"
        >
          {{ CAR_FLAG_LABELS[car.flags[0]!] }}
        </span>
      </div>
      <!-- El enlace del título cubre la fila entera: en mobile el blanco de la tarjeta es el
           objetivo más grande que hay. Con `quickView` abre la vista rápida, y la ficha se abre desde
           ahí (9/12/2026); Ctrl, Cmd o el botón del medio siguen yendo a la ficha. -->
      <h3 class="car-card__title cu-listing-card__title">
        <DirectoryQuickLink
          :to="cardTo"
          :quick-view="quickView"
          class="cu-stretched-link"
          data-testid="car-card-title"
          @quick-view="emit('quick-view')"
          >{{ car.title }}</DirectoryQuickLink
        >
      </h3>
      <p class="cu-listing-card__price">
        <span v-if="car.priceFrom" class="car-card__from">Desde </span>{{ formatCarPrice(car) }}
        <span v-if="car.priceConverted" class="text-caption text-medium-emphasis">
          (≈ {{ formatCarUsd(car.priceUsd) }})
        </span>
        <span v-if="car.currencyInferred" class="text-caption text-medium-emphasis">
          (moneda estimada)
        </span>
      </p>
      <p v-if="listedNote" class="car-card__listed" data-testid="car-listed-price">
        {{ listedNote }}
      </p>
      <DirectoryCardFacts :facts="facts" />
      <div v-if="hasSpecs" class="cu-listing-card__specs">
        <!-- Lo que el texto del aviso ofrece para pagarlo (utils/advertFacts.ts). -->
        <p v-if="financing" class="car-card__kml" data-testid="car-financing-line">
          <VIcon size="16" aria-hidden="true">mdi-cash-multiple</VIcon>
          <span class="car-card__kml-note">Financia</span>
          <span class="car-card__kml-value">{{ financing }}</span>
        </p>
        <p
          v-if="fuelEconomy"
          class="car-card__kml"
          :title="fuelEconomySource ?? undefined"
          data-testid="car-fuel-economy"
        >
          <VIcon size="16" aria-hidden="true">mdi-gas-station-outline</VIcon>
          <span class="car-card__kml-label">Consumo</span>
          <span class="car-card__kml-value">{{ fuelEconomy }}</span>
          <span
            v-if="car.fuelEconomy?.basis !== 'advert'"
            class="car-card__kml-note car-card__kml-note--approx"
            >estimado</span
          >
          <CarsEconomyUnitSwitch icon-only />
        </p>
        <!-- Lo que anda con una carga un eléctrico (utils/carElectric.ts), en el lugar del consumo. -->
        <p
          v-if="range"
          class="car-card__kml"
          :title="rangeSource ?? undefined"
          data-testid="car-range"
        >
          <VIcon size="16" aria-hidden="true">mdi-ev-station</VIcon>
          <span class="car-card__kml-label">Autonomía</span>
          <span class="car-card__kml-value">{{ range }}</span>
          <span class="car-card__kml-note">con una carga</span>
        </p>
        <!-- Velocidad de venta estimada (utils/carSaleSpeed.ts): el tramo; la cifra y su base, en la ficha. -->
        <p
          v-if="car.saleSpeed"
          class="car-card__kml"
          :title="carSaleSpeedSentence(car.saleSpeed)"
          data-testid="car-sale-speed"
        >
          <VIcon size="16" aria-hidden="true">mdi-timer-outline</VIcon>
          <span class="car-card__kml-label">Venta</span>
          <span class="car-card__kml-value">{{
            CAR_SALE_SPEED_LABELS[car.saleSpeed.tier].toLowerCase()
          }}</span>
          <span class="car-card__kml-note">estimada</span>
        </p>
        <!-- Repuestos de su modelo y año (utils/carParts.ts); el detalle, en la vista rápida y la ficha. -->
        <p v-if="partsLine" class="car-card__kml" data-testid="car-parts-line">
          <VIcon size="16" aria-hidden="true">mdi-car-wrench</VIcon>
          <span class="car-card__kml-label">Repuestos</span>
          <span
            class="car-card__kml-value"
            :class="{ 'car-card__parts--hard': car.parts?.ease === 'dificil' }"
            >{{ partsLine }}</span
          >
        </p>
        <!-- Lo que opinan de su modelo quienes lo tienen (utils/carReviews.ts). -->
        <p v-if="car.review" class="car-card__kml" data-testid="car-review-line">
          <VIcon size="16" aria-hidden="true">mdi-account-star-outline</VIcon>
          <span class="car-card__kml-label">Puntaje de sus dueños</span>
          <span class="car-card__kml-value">{{ carReviewScoreText(car.review.score) }} de 5</span>
          <span class="car-card__kml-note">según dueños</span>
        </p>
        <!-- Latin NCAP, sólo con un único ensayo que aplica; con versiones el detalle queda en la vista rápida. -->
        <p v-if="safetyLine" class="car-card__safety" data-testid="car-safety-line">
          <span class="car-card__kml-label">{{ safetyCardLabel(safetyLine) }}</span>
          <span class="car-card__safety-row" aria-hidden="true">
            <VIcon size="16">mdi-shield-check-outline</VIcon>
            <template v-if="safetyLine.kind === 'single'">
              <CarsStars decorative :value="safetyLine.stars" :size="13" />
              <b>{{ safetyLine.stars }}/5</b>
              <span class="car-card__safety-source">Latin NCAP {{ safetyLine.year }}</span>
            </template>
            <span v-else class="car-card__safety-source">Latin NCAP {{ safetyLine.year }}</span>
          </span>
          <!-- Protocolos 2010 y 2016: adulto y niño, una estrella por nota para que entre en un renglón. -->
          <span v-if="safetyLine.kind === 'split'" class="car-card__safety-row" aria-hidden="true">
            adulto <b>{{ safetyLine.adult }}</b>
            <VIcon size="13" class="car-card__safety-star">mdi-star</VIcon>
            · niño <b>{{ safetyLine.child }}</b>
            <VIcon size="13" class="car-card__safety-star">mdi-star</VIcon>
          </span>
        </p>
      </div>
      <div class="cu-listing-card__foot">
        <div class="cu-listing-card__where">
          <p v-if="place" class="cu-listing-card__meta">{{ place }}</p>
          <p class="car-card__source cu-listing-card__meta cu-listing-card__source">
            {{ carSourceLabel(car) }}<template v-if="car.hasContact"> · con teléfono</template>
          </p>
        </div>
        <CarsCompareLink v-if="!car.closed" :car-key="car.key" />
      </div>
    </div>
    <CarsMonthlyCost
      v-if="car.ownership"
      :car="car"
      :preference="costs"
      :adjustable="adjustCosts"
      class="car-card__cost"
      @use="emit('use-costs', $event)"
    />
    <div v-if="$slots.details" class="car-card__details">
      <slot name="details" />
    </div>
  </article>
</template>

<script setup lang="ts">
import { advertFinancingShort } from '~/utils/advertFacts'
import { CAR_SALE_SPEED_LABELS, carSaleSpeedSentence } from '~/utils/carSaleSpeed'
import { carRangeSource, formatCarRange } from '~/utils/carElectric'
import { carPartsCardValue } from '~/utils/carParts'
import { carReviewScoreText } from '~/utils/carReviews'
import {
  carFuelEconomySource,
  carListedPriceNote,
  CAR_FLAG_LABELS,
  CAR_FUEL_LABELS,
  CAR_SELLER_LABELS,
  CAR_TRANSMISSION_LABELS,
  carPath,
  carPercent,
  formatCarBody,
  formatCarFuelEconomy,
  formatCarKm,
  formatCarPrice,
  formatCarUsd,
  carSourceLabel,
  carYearText,
  type CarListing,
} from '~/utils/cars'
import { CAR_COST_DEFAULT, type CarCostPreference } from '~/utils/carOwnership'
import { safetyCardLabel, safetyCardLine } from '~/utils/carSafety'

const props = withDefaults(
  defineProps<{
    car: CarListing
    /** La foto abre la vista rápida (`quick-view`) en vez de ir a la ficha. */
    quickView?: boolean
    /** Está en la primera pantalla: su foto no espera a que se baje. */
    eager?: boolean
    /** Kilómetros y cobertura con que se mira el costo de tenerlo. */
    costs?: CarCostPreference
    /** La lista sabe mirarse entera con otro seguro u otros kilómetros (`use-costs`). */
    adjustCosts?: boolean
    /** Fila con foto 4:3 a la izquierda en todos los anchos; sin esto, tarjeta desde 600 px. */
    row?: boolean
  }>(),
  { quickView: false, costs: () => CAR_COST_DEFAULT, adjustCosts: false, row: false }
)
const emit = defineEmits<{ 'quick-view': []; 'use-costs': [preference: CarCostPreference] }>()
const listedNote = computed(() => carListedPriceNote(props.car))
const safetyLine = computed(() => safetyCardLine(props.car.safety))
const partsLine = computed(() => carPartsCardValue(props.car.parts))
// km/L o L/100 km, lo que la persona eligió acá, en la vista rápida o en la ficha.
const { unit: economyUnit } = useCarEconomyUnit()
const fuelEconomy = computed(() => formatCarFuelEconomy(props.car.fuelEconomy, economyUnit.value))
const fuelEconomySource = computed(() =>
  carFuelEconomySource(props.car.fuelEconomy, economyUnit.value)
)
const range = computed(() => formatCarRange(props.car.ev))
const rangeSource = computed(() => carRangeSource(props.car.ev))
const financing = computed(() => advertFinancingShort(props.car.advert))
const hasSpecs = computed(() =>
  Boolean(
    financing.value ||
    fuelEconomy.value ||
    range.value ||
    props.car.saleSpeed ||
    partsLine.value ||
    props.car.review ||
    safetyLine.value
  )
)
const localePath = useLocalePath()
const isNew = computed(() => props.car.condition === 'new')
const cardTo = computed(() => localePath(carPath(props.car.key)))
const facts = computed(() =>
  [
    carYearText(props.car),
    // «0 km» ya está en la etiqueta.
    isNew.value ? null : formatCarKm(props.car.km),
    formatCarBody(props.car.body),
    props.car.transmission && CAR_TRANSMISSION_LABELS[props.car.transmission],
    props.car.fuel && CAR_FUEL_LABELS[props.car.fuel],
  ].filter((fact): fact is string => Boolean(fact))
)
const place = computed(() =>
  [
    props.car.neighborhood,
    props.car.department,
    props.car.sellerType && CAR_SELLER_LABELS[props.car.sellerType],
  ]
    .filter(Boolean)
    .join('\u00A0· ')
)
</script>

<style scoped>
/* En la fila de mobile ocupa las dos columnas: son dos renglones cortos que no entran al lado de la foto. */
.car-card__cost {
  grid-column: 1 / -1;
}
/* Encima del enlace que cubre la ficha: lo que hay adentro se toca. */
.car-card__details {
  position: relative;
  z-index: 1;
  grid-column: 1 / -1;
  min-width: 0;
}
/* Cuántas fotos tiene el aviso: dice que tocar la foto muestra más de una. */
.car-card__count {
  position: absolute;
  left: 4px;
  bottom: 4px;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.62);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.car-badge--deal {
  color: var(--cu-success-ink);
}
.car-badge--new {
  color: var(--cu-primary-ink);
}
.car-card__from {
  font-size: 0.8rem;
  font-weight: 400;
}
.car-card__kml {
  display: flex;
  /* El valor y su nota tienen distinto tamaño: centrados, cada uno apoyaba a otra altura. */
  align-items: baseline;
  gap: 4px;
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  /* Un renglon, siempre: con el icono adentro de un flex, "Consumo ~ 7,3 L/100 km" mas
     "estimado" envolvia y cada ficha quedaba de un alto distinto. */
  white-space: nowrap;
  overflow: hidden;
}
.car-card__kml > .v-icon,
.car-card__kml > .v-btn {
  align-self: center;
}
/*
 * En la fila angosta la palabra "Consumo" se comia el dato: quedaba "Consumo ~ 7..." y el
 * numero, que es lo unico que se compara, no entraba. El icono de surtidor ya dice de que
 * se trata, asi que la palabra sale de la vista pero NO del arbol de accesibilidad.
 */
.car-card__kml-label {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
.car-card__kml-value {
  overflow: hidden;
  text-overflow: ellipsis;
}
/* Ámbar, nunca rojo: el rojo es sólo para borrar algo (DESIGN.md). */
.car-card__parts--hard {
  color: var(--cu-warning-ink);
}
.car-card__kml-note {
  font-size: 0.75rem;
  font-weight: 400;
  opacity: 0.8;
  flex: 0 0 auto;
}
/* La línea de Latin NCAP: como la de consumo; con el protocolo viejo, un segundo renglón. */
.car-card__safety {
  display: grid;
  gap: 2px;
  margin: 0;
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
}
.car-card__safety-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
}
.car-card__safety-source {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
/* El ámbar de las estrellas (components/cars/Stars.vue), hacia la tinta de la superficie. */
.car-card__safety-star {
  color: color-mix(in srgb, #ff8f00 75%, rgb(var(--v-theme-on-surface)));
}
.car-card__listed {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.4;
  /* Es una aclaracion importante (el precio publicado es de contado) pero no puede
     empujar la ficha al doble de alto: dos renglones y corta. */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

@media (min-width: 600px) {
  .car-card__title {
    display: block;
    overflow: visible;
  }
  /*
   * La linea de consumo queda igual de ancha que en mobile y en UN renglon. La palabra
   * "Consumo" sigue oculta a la vista tambien aca: el icono de surtidor ya lo dice, y
   * restituirla partia la linea en dos renglones desalineados ("≈ 7,1" arriba, "Consumo
   * L/100 km" abajo). Sigue estando para el lector de pantalla.
   */
  .car-card__kml {
    flex-wrap: wrap;
    overflow: visible;
  }
  .car-card__kml-value {
    white-space: nowrap;
    overflow: visible;
  }
  .car-card__cost {
    margin: 0 12px 12px;
  }
  .car-card__listed {
    display: block;
    overflow: visible;
  }
}
/* En la lista del teléfono cada dato ocupa media tarjeta: ahí entra la palabra que lo nombra, arriba
   del valor. «rápida estimada», sola con su ícono, no decía qué era lo rápido (27/12/2026). */
@media (min-width: 360px) and (max-width: 599px) {
  .cu-listing-grid .car-card__cost,
  .cu-listing-grid .car-card__details {
    margin: 0 12px 12px;
  }
  .cu-listing-grid .car-card__kml {
    position: relative;
    flex-wrap: wrap;
    align-content: start;
    gap: 0 4px;
    padding-inline-start: 24px;
    line-height: 1.35;
    white-space: normal;
  }
  .cu-listing-grid .car-card__kml > .v-icon {
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: 0;
  }
  /* El «≈» del número ya lo dice, y así el botón de la unidad entra en el mismo renglón. */
  .cu-listing-grid .car-card__kml > .car-card__kml-note--approx {
    display: none;
  }
  .cu-listing-grid .car-card__kml > .car-card__kml-label {
    position: static;
    flex: 0 0 100%;
    width: auto;
    height: auto;
    margin: 0;
    clip-path: none;
    font-size: 0.75rem;
    font-weight: 400;
    white-space: normal;
    color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  }
  /* El último sin pareja va en un renglón a lo ancho: no deja media tarjeta vacía. */
  .cu-listing-grid .car-card__kml:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
  .cu-listing-grid .car-card__kml:last-child:nth-child(odd) > .car-card__kml-label {
    flex-basis: auto;
  }
}

/* `row`: la fila de mobile en todos los anchos, con la misma foto 4:3. Va después de la media de
   600 px para ganarle. El alto es el suyo: abrir el detalle de una no estira a la vecina. */
.car-card--row {
  height: auto;
}
@media (min-width: 600px) {
  .car-card--row {
    display: grid;
    grid-template-columns: 200px minmax(0, 1fr);
    align-items: start;
    gap: 16px;
    padding: 16px;
  }
  .car-card--row .car-card__photo {
    aspect-ratio: 4 / 3;
    border-radius: 8px;
  }
  .car-card--row .car-card__body {
    padding: 0;
  }
  .car-card--row .car-card__cost {
    margin: 0;
  }
}
</style>

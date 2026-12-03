<template>
  <article class="car-card" :class="{ 'car-card--row': row }" :data-car-key="car.key">
    <!--
      Con `quickView`, tocar la foto abre la vista rápida (galería y datos, comp aprobado el
      2026-12-02) y el título sigue llevando a la ficha. El enlace a la ficha queda en el href: un
      clic con Ctrl o el botón del medio, y los buscadores, van a la ficha como siempre.
    -->
    <NuxtLink v-slot="{ href }" :to="localePath(carPath(car.key))" custom>
      <a
        :href="href"
        class="car-card__photo"
        :aria-label="quickView ? `Fotos y datos de ${car.title}` : car.title"
        :aria-haspopup="quickView ? 'dialog' : undefined"
        data-testid="car-card-photo"
        @click="onPhotoClick($event, href)"
      >
        <img
          v-if="car.picture && !failed"
          :src="car.picture"
          :alt="car.title"
          loading="lazy"
          width="360"
          height="240"
          referrerpolicy="no-referrer"
          @error="failed = true"
        />
        <span v-else class="car-card__nophoto"><VIcon icon="mdi-car-outline" size="40" /></span>
        <span
          v-if="(car.pictureCount ?? 0) > 1"
          class="car-card__count"
          :aria-label="`${car.pictureCount} fotos`"
        >
          <VIcon icon="mdi-image-multiple-outline" size="14" aria-hidden="true" />{{
            car.pictureCount
          }}
        </span>
      </a>
    </NuxtLink>
    <div class="car-card__body">
      <!-- `lead`: el dato que manda en esa lista; ocupa el lugar de la etiqueta «N % bajo la mediana». -->
      <slot name="lead" />
      <div
        v-if="(car.opportunity && !$slots.lead) || car.priceDrop || car.flags.length"
        class="car-card__badges"
      >
        <span v-if="car.opportunity && !$slots.lead" class="car-badge car-badge--deal">
          {{ carPercent(car.opportunity.gap) }} bajo la mediana
        </span>
        <span v-if="car.priceDrop" class="car-badge car-badge--drop">
          Bajó
          {{ formatCarPrice({ price: car.priceDrop.from - car.price, currency: car.currency }) }}
        </span>
        <span v-if="car.flags.length" class="car-badge car-badge--flag">
          {{ CAR_FLAG_LABELS[car.flags[0]!] }}
        </span>
      </div>
      <h3 class="car-card__title">
        <NuxtLink :to="localePath(carPath(car.key))">{{ car.title }}</NuxtLink>
      </h3>
      <p class="car-card__price">
        {{ formatCarPrice(car) }}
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
      <p class="car-card__facts">{{ facts }}</p>
      <p
        v-if="fuelEconomy"
        class="car-card__kml"
        :title="fuelEconomySource ?? undefined"
        data-testid="car-fuel-economy"
      >
        <VIcon size="16" aria-hidden="true">mdi-gas-station-outline</VIcon>
        <span class="car-card__kml-label">Consumo</span>
        <span class="car-card__kml-value">{{ fuelEconomy }}</span>
        <span v-if="car.fuelEconomy?.basis !== 'advert'" class="car-card__kml-note">estimado</span>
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
      <p v-if="place" class="car-card__place">{{ place }}</p>
      <p class="car-card__source">
        {{ car.sourceName }}<template v-if="car.hasContact"> · con teléfono</template>
      </p>
      <CarsCompareLink :car-key="car.key" />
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
} from '~/utils/cars'
import { CAR_COST_DEFAULT, type CarCostPreference } from '~/utils/carOwnership'
import type { PublicCarListing } from '~/utils/carsPublic'
import { safetyCardLabel, safetyCardLine } from '~/utils/carSafety'

const props = withDefaults(
  defineProps<{
    car: PublicCarListing
    /** La foto abre la vista rápida (`quick-view`) en vez de ir a la ficha. */
    quickView?: boolean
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
const router = useRouter()

/** Un toque común abre la vista rápida; Ctrl, Shift, Cmd o el botón del medio, la ficha. */
function onPhotoClick(event: MouseEvent, href: string) {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (props.quickView) emit('quick-view')
  else void router.push(href)
}
const listedNote = computed(() => carListedPriceNote(props.car))
const safetyLine = computed(() => safetyCardLine(props.car.safety))
// km/L o L/100 km, lo que la persona eligió en la vista rápida o en la ficha.
const { unit: economyUnit } = useCarEconomyUnit()
const fuelEconomy = computed(() => formatCarFuelEconomy(props.car.fuelEconomy, economyUnit.value))
const fuelEconomySource = computed(() =>
  carFuelEconomySource(props.car.fuelEconomy, economyUnit.value)
)
const localePath = useLocalePath()
const failed = ref(false)
const facts = computed(() =>
  [
    String(props.car.year),
    formatCarKm(props.car.km),
    formatCarBody(props.car.body),
    props.car.transmission && CAR_TRANSMISSION_LABELS[props.car.transmission],
    props.car.fuel && CAR_FUEL_LABELS[props.car.fuel],
  ]
    .filter(Boolean)
    .join(' · ')
)
const place = computed(() =>
  [
    props.car.neighborhood,
    props.car.department,
    props.car.sellerType && CAR_SELLER_LABELS[props.car.sellerType],
  ]
    .filter(Boolean)
    .join(' · ')
)
</script>

<style scoped>
/*
 * Dos formas para la misma ficha. En mobile es una FILA (foto a la izquierda, datos a la
 * derecha): la tarjeta con foto 3:2 a todo el ancho medía 396 px y entraban dos avisos por
 * pantalla, o sea doce pantallas para ver una página de 24. La fila mide ~128 px y entran
 * cinco, que es la densidad con la que la gente ya compara autos en Mercado Libre.
 * De 600 px para arriba vuelve la tarjeta: ahí la grilla tiene varias columnas y la foto
 * grande sí ayuda a elegir. El orden de lectura no cambia entre las dos (qué auto es, cuánto
 * sale, de qué año), así que no hay `order`: es el orden del HTML.
 */
.car-card {
  position: relative;
  display: grid;
  grid-template-columns: 116px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  height: 100%;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  padding: 12px;
}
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
.car-card__photo {
  position: relative;
  /* Encima del enlace que cubre la fila, para que la foto conserve el suyo. */
  z-index: 1;
  display: block;
  aspect-ratio: 4 / 3;
  /* Sin esto una foto vertical (las webs mandan retratos) estira la celda. */
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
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
.car-card__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.car-card__nophoto {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}
.car-card__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 0;
}
.car-card__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 4px;
}
/*
 * No es una píldora a propósito. Con border-radius 999px el radio es la mitad del alto de la caja,
 * y la bandera de financiación ("El precio publicado puede ser una entrega, no el precio del
 * auto") envuelve en tres líneas en la fila angosta de mobile: la curva se comía el texto en las
 * cuatro esquinas. Un radio fijo, menor que el alto de una línea, más aire a los costados,
 * aguanta una línea o tres. carsListingCardBadge.test.ts lo vigila.
 */
.car-badge {
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.3;
  border-radius: 8px;
  padding: 3px 10px;
  border: 1px solid currentColor;
}
.car-badge--deal {
  color: rgb(var(--v-theme-success));
}
.car-badge--drop {
  color: rgb(var(--v-theme-info));
}
.car-badge--flag {
  color: rgb(var(--v-theme-warning));
}
/*
 * En el tema claro los tokens del tema no llegan a 4,5:1 a 12 px sobre blanco: warning (#ff8f00)
 * da 2,28:1 —y es la bandera que avisa de choque o deuda— e info (#00897b) da 4,31:1 (axe en
 * producción, 2026-11-20). Un tono más oscuro del mismo color; el tema oscuro ya contrasta.
 * polishTargets.test.ts mide el contraste.
 */
.v-theme--light .car-badge--flag {
  color: #9a5800;
}
.v-theme--light .car-badge--drop {
  color: #00695c;
}
.car-card__title {
  font-size: 0.875rem;
  font-weight: 400;
  line-height: 1.35;
  margin: 0;
  /* Dos renglones y corta: un título largo de Mercado Libre empujaba el precio fuera de la fila. */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.car-card__title a {
  color: inherit;
  text-decoration: none;
}
.car-card__title a:hover {
  text-decoration: var(--cu-link-hover, underline);
}
/* El enlace del título cubre la fila entera: en mobile el blanco de la tarjeta es el
   objetivo más grande que hay y tocarlo tiene que llevar al aviso. */
.car-card__title a::after {
  content: '';
  position: absolute;
  inset: 0;
}
.car-card__price {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.25;
  margin: 4px 0 0;
}
.car-card__kml {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  /* Un renglon, siempre: con el icono adentro de un flex, "Consumo ~ 7,3 L/100 km" mas
     "estimado" envolvia y cada ficha quedaba de un alto distinto. */
  white-space: nowrap;
  overflow: hidden;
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
  align-items: center;
  gap: 4px;
  white-space: nowrap;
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
.car-card__facts,
.car-card__place,
.car-card__source {
  font-size: 0.8rem;
  margin: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-card__facts,
.car-card__place,
.car-card__source {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (min-width: 600px) {
  .car-card {
    display: flex;
    flex-direction: column;
    /* Sin esto hereda `align-items: start` de la fila: la foto mide su contenido, y una foto
       diferida que todavía no cargó mide 0 px. La tarjeta crecía ~150 px al cargar cada foto y
       una página de 24 avisos pasaba de 2.200 a 3.400 px después de pintada. */
    align-items: stretch;
    padding: 0;
    gap: 0;
  }
  .car-card__photo {
    aspect-ratio: 3 / 2;
    border-radius: 0;
  }
  .car-card__body {
    padding: 12px;
    gap: 4px;
  }
  .car-card__title {
    display: block;
    overflow: visible;
    font-size: 1rem;
    line-height: 1.3;
  }
  .car-card__price {
    margin: 0;
  }
  .car-card__facts,
  .car-card__place,
  .car-card__source {
    font-size: 0.875rem;
    white-space: normal;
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
  /*
   * Las tarjetas de una fila miden todas lo mismo (grilla), asi que la que tiene menos
   * texto dejaba un hueco suelto abajo. Anclando la fuente al pie, ese aire queda ARRIBA
   * de una linea que siempre esta, y la fila lee pareja en vez de rota.
   */
  .car-card__source {
    margin-top: auto;
    padding-top: 4px;
  }
  .car-card__body {
    flex: 1 1 auto;
  }
  .car-card__cost {
    margin: 0 12px 12px;
  }
  .car-card__listed {
    display: block;
    overflow: visible;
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

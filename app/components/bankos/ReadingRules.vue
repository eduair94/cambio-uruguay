<!--
  «Cómo funciona» y las tres reglas para leer una promo, al pie de /descuentos-con-tarjeta-uruguay.

  Hasta el 21/12/2026 era una tarjeta tintada con un párrafo y una lista numerada de tres oraciones
  largas, cada una con sus enlaces en el medio. No es una secuencia (el orden no importa), así que
  no es un StepList: cada regla es un renglón con su ícono, el nombre de la regla en negrita y la
  explicación debajo, con los enlaces al final de la regla que los pide.

  Las cifras de la rebaja de IVA salen de utils/ivaTarjeta.ts, nunca escritas a mano, y la de los
  nueve puntos se esconde sola cuando la lectura del catálogo pasa su fecha de vencimiento.
-->
<template>
  <section class="reading-rules cu-links mt-8">
    <h2 class="text-h6 font-weight-bold mb-1">Cómo funciona</h2>
    <p class="text-body-2 mb-4" style="max-width: 75ch">
      Cada banco negocia sus propios descuentos con los comercios. El mapa muestra únicamente los
      locales con beneficio para tus tarjetas, con el detalle de crédito y débito; si tenés de
      varios bancos, ves la unión de todos.
    </p>
    <h3 class="text-subtitle-1 font-weight-medium mb-2">
      Tres reglas para no marearte con las promos
    </h3>
    <ul class="reading-rules__list cu-list-reset cu-panel">
      <li>
        <v-icon class="reading-rules__icon" aria-hidden="true">mdi-shape-outline</v-icon>
        <div>
          <strong>Elegí por rubro</strong>
          <p>
            El total de marcas de un emisor importa menos que cuántas tiene donde vos gastás:
            supermercado, farmacia o restaurantes.
          </p>
        </div>
      </li>
      <li>
        <v-icon class="reading-rules__icon" aria-hidden="true">mdi-text-search-variant</v-icon>
        <div>
          <strong>Leé el renglón entero</strong>
          <p>
            El texto de cada beneficio dice el día y la gama de tarjeta que pide. El tope mensual no
            viene en el catálogo: confirmalo con el emisor antes de contar con un descuento grande.
          </p>
          <p class="reading-rules__links">
            Para comparar por reintegros y app:
            <NuxtLink :to="localePath('/mejores-bancos-uruguay')">tier list de bancos</NuxtLink>
            y
            <NuxtLink :to="localePath('/tarjetas-de-credito-uruguay')"
              >tarjetas de crédito por puntos y beneficios</NuxtLink
            >
          </p>
        </div>
      </li>
      <li v-if="ivaGeneralPoints && ivaGastronomiaPoints">
        <v-icon class="reading-rules__icon" aria-hidden="true">mdi-percent-outline</v-icon>
        <div>
          <strong>La rebaja de IVA va aparte</strong>
          <p>
            Pagar con débito o dinero electrónico baja {{ ivaGeneralPoints }} puntos de IVA en las
            compras a consumo final<template v-if="ivaNineActive"
              >, y en restaurantes, bares y cafeterías baja {{ ivaGastronomiaPoints }} puntos,
              también con crédito, hasta el {{ ivaNineLastDay }}</template
            >.
          </p>
          <p class="reading-rules__links">
            <NuxtLink :to="localePath('/descuento-de-iva-con-tarjeta-uruguay')"
              >Cuánto es sobre el ticket</NuxtLink
            >
          </p>
        </div>
      </li>
    </ul>
    <p class="text-caption text-medium-emphasis mt-3 mb-0" style="max-width: 75ch">
      Datos de Bankos (bankos.uy) y Tengui (tengui.app). Este sitio no está afiliado a ninguna de
      las dos ni a los bancos mencionados. Si llegaste buscando la app, acá está
      <NuxtLink :to="localePath('/alternativa-a-bankos-uruguay')"
        >en qué se diferencia de este mapa</NuxtLink
      >, incluido lo que la app hace mejor.
    </p>
  </section>
</template>

<script setup lang="ts">
import { hubReadLabel } from '~/utils/bankosHub'
import { IVA_NINE_POINTS_LAST_DAY, IVA_REGIMES } from '~/utils/ivaTarjeta'

const props = defineProps<{
  /** La fecha ISO de la lectura del catálogo (nunca «hoy»: el HTML se cachea en el borde). */
  generatedAt: string | null
}>()

const localePath = useLocalePath()

// La rebaja de IVA se cita de las constantes verificadas de utils/ivaTarjeta.ts, nunca a mano.
const ivaGeneralPoints = IVA_REGIMES.find(r => r.id === 'general')?.points ?? 0
const ivaGastronomiaPoints = IVA_REGIMES.find(r => r.id === 'gastronomia')?.points ?? 0
const ivaNineLastDay = hubReadLabel(IVA_NINE_POINTS_LAST_DAY)
// Los 9 puntos vencen: la frase sale sola cuando la lectura del catálogo pasa la fecha. Se compara
// contra la fecha del payload y no contra «hoy», así servidor y navegador dicen lo mismo.
const ivaNineActive = computed(() => {
  const at = props.generatedAt
  return !at || at.slice(0, 10) <= IVA_NINE_POINTS_LAST_DAY
})
</script>

<style scoped>
.reading-rules__list {
  display: grid;
  max-width: 80ch;
}
.reading-rules__list li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px;
  padding: 16px;
}
.reading-rules__list li + li {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.reading-rules__icon {
  color: var(--cu-primary-ink);
}
.reading-rules__list p {
  margin: 4px 0 0;
  font-size: 0.875rem;
  line-height: 1.55;
}
</style>

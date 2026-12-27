<template>
  <!--
    La misma ficha que autos y motos: la foto manda en el teléfono y en la tarjeta
    (assets/css/listing-cards.css), y el título es el enlace que la cubre entera. Lo que cambia es lo
    que se lee: qué tiene adentro (procesador, placa, RAM, disco) y cuánto suman sus piezas.
  -->
  <article class="cu-listing-card" :data-computer-slug="computer.slug">
    <!-- Sin vista rápida, el título ya es el enlace a la ficha para el teclado: la foto no repite
         la parada. Con ella, la foto abre otra cosa y tiene su lugar. -->
    <DirectoryCardPhoto
      :to="localePath(computerAvisoPath(computer.slug))"
      :title="computer.title"
      :quick-view="quickView"
      :tabindex="quickView ? undefined : -1"
      class="cu-listing-card__photo"
      @quick-view="emit('quick-view')"
    >
      <DirectoryCardImage :src="computer.image" :alt="computer.title" :icon="icon" :eager="eager" />
    </DirectoryCardPhoto>
    <div class="cu-listing-card__body">
      <ClosedMark :closed="computer.closed" />
      <!-- Con oportunidad, el veredicto se calla: la línea de la oportunidad dice lo mismo con números. -->
      <div v-if="(verdict && !deal) || faults" class="cu-listing-card__badges">
        <ComputadorasVerdictBadge v-if="verdict && !deal" :listing="computer" />
        <span
          v-if="faults"
          class="cu-listing-card__tag cu-listing-card__tag--flag"
          data-testid="pc-faults"
          >{{ faults }}</span
        >
      </div>
      <p class="pc-card__kind">
        {{ kindLine }}
      </p>
      <p v-if="identity" class="pc-card__identity" data-testid="pc-identity">{{ identity }}</p>
      <!-- Con `quickView`, tocar la tarjeta (el título la cubre) abre la vista rápida; la ficha se
           abre desde ahí (9/12/2026). Ctrl, Cmd o el botón del medio siguen yendo al enlace. -->
      <h3 class="pc-card__title cu-listing-card__title">
        <DirectoryQuickLink
          :to="localePath(computerAvisoPath(computer.slug))"
          :quick-view="quickView"
          class="cu-stretched-link"
          @quick-view="emit('quick-view')"
          >{{ computer.title }}</DirectoryQuickLink
        >
      </h3>
      <p class="pc-card__price cu-listing-card__price">
        {{ price.main }}
        <span v-if="price.usd" class="pc-card__usd">({{ price.usd }})</span>
      </p>
      <p
        v-if="price.inferred"
        class="pc-card__inferred"
        title="Facebook lo marca en pesos, pero el monto sólo cierra en dólares"
      >
        {{ price.inferred }}
      </p>
      <p v-if="deal" class="pc-card__deal" data-testid="pc-opportunity">
        {{ deal.text }}
        <span class="pc-card__deal-tier">· {{ deal.tier }}</span>
      </p>
      <ul v-if="chips.length" class="pc-card__specs" aria-label="Lo que dice el aviso">
        <li v-for="chip in chips" :key="chip">{{ chip }}</li>
      </ul>
      <!-- Sólo con la lista ordenada por rendimiento: es el número que explica el orden. -->
      <p
        v-if="showPerformance && performance"
        class="pc-card__performance"
        data-testid="pc-performance"
      >
        Rendimiento estimado: <strong>{{ performance }}</strong>
      </p>
      <!-- Igual: sólo cuando se busca un servidor o se mira el gasto de luz. -->
      <p v-if="showServer && serverLine" class="pc-card__performance" data-testid="pc-server">
        <template v-if="server"
          >Servidor: <strong>{{ server }}</strong></template
        >
        <span v-if="powerText" class="pc-card__power">{{ powerText }}</span>
      </p>
      <div v-if="valuationLines.length" class="pc-card__valuation" data-testid="pc-valuation">
        <p
          v-for="line in valuationLines"
          :key="line.text"
          :class="{ 'pc-card__valuation-note': line.note }"
        >
          {{ line.text }}
        </p>
      </div>
      <div class="cu-listing-card__foot">
        <div class="cu-listing-card__where">
          <p v-if="place" class="cu-listing-card__meta">{{ place }}</p>
          <p class="cu-listing-card__meta cu-listing-card__source">
            {{ COMPUTER_SOURCE_LABEL[computer.source] }}
          </p>
        </div>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import {
  COMPUTER_CONDITION_LABEL,
  COMPUTER_KIND_ICON,
  COMPUTER_KIND_LABEL,
  COMPUTER_SOURCE_LABEL,
  computerAvisoPath,
  computerFaultsLine,
  computerIdentityLine,
  computerOpportunityLine,
  computerPerformanceText,
  computerPlace,
  computerPriceLine,
  computerSpecChips,
  computerValuationLines,
  computerVerdictLabel,
} from '~/utils/computadoras'
import { computerPowerText, computerServerText } from '~/utils/computerServer'
import type { ComputerPublicListing } from '~/utils/computadorasPublic'

const props = withDefaults(
  defineProps<{
    computer: ComputerPublicListing
    /** La foto abre la vista rápida de la lista (docs/app/MODO_REPASO.md); sin ella, la ficha. */
    quickView?: boolean
    /** Está en la primera pantalla: su foto no espera a que se baje. */
    eager?: boolean
    /** Muestra el índice de rendimiento (la lista ordenada «de mejor a peor»). */
    showPerformance?: boolean
    /** Muestra el índice de servidor y el gasto de luz (esos órdenes y esos filtros). */
    showServer?: boolean
  }>(),
  { quickView: false, showPerformance: false, showServer: false }
)
const emit = defineEmits<{ 'quick-view': [] }>()
const localePath = useLocalePath()

const icon = computed(() => COMPUTER_KIND_ICON[props.computer.kind] ?? 'mdi-laptop')
const kindLine = computed(() =>
  [
    COMPUTER_KIND_LABEL[props.computer.kind] ?? props.computer.kind,
    props.computer.brand,
    props.computer.condition ? COMPUTER_CONDITION_LABEL[props.computer.condition] : null,
  ]
    .filter(Boolean)
    .join(' · ')
)
const price = computed(() => computerPriceLine(props.computer))
// `?? []`: durante un despliegue la API todavía puede contestar filas sin el campo nuevo.
const chips = computed(() =>
  computerSpecChips({ ...props.computer, storage: props.computer.storage ?? [] })
)
const verdict = computed(() => computerVerdictLabel(props.computer))
const faults = computed(() => computerFaultsLine(props.computer.faults ?? []))
const place = computed(() => computerPlace(props.computer))
// `?? null`: una fila escrita antes del 24/11/2026 no trae ni la línea ni la oportunidad.
const identity = computed(() => computerIdentityLine(props.computer))
const deal = computed(() => computerOpportunityLine(props.computer.opportunity ?? null))

const valuationLines = computed(() => computerValuationLines(props.computer))
const performance = computed(() => computerPerformanceText(props.computer))
const server = computed(() => computerServerText(props.computer))
const powerText = computed(() => computerPowerText(props.computer))
const serverLine = computed(() => server.value || powerText.value)
</script>

<style scoped>
.pc-card__kind {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.pc-card__identity {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
}
.pc-card__deal {
  margin: 2px 0 0;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--cu-success-ink);
}
.pc-card__deal-tier {
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.pc-card__price {
  font-variant-numeric: tabular-nums;
}
.pc-card__usd {
  font-size: 0.8rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  white-space: nowrap;
}
.pc-card__inferred {
  margin: 0;
  font-size: 0.75rem;
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.pc-card__specs {
  list-style: none;
  margin: 2px 0 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.pc-card__specs li {
  font-size: 0.75rem;
  line-height: 1.3;
  padding: 2px 8px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  max-width: 100%;
}
.pc-card__performance {
  margin: 2px 0 0;
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
}
.pc-card__power {
  display: block;
}
.pc-card__valuation {
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px dashed rgba(var(--v-border-color), var(--v-border-opacity));
}
.pc-card__valuation p {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.pc-card__valuation p.pc-card__valuation-note {
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>

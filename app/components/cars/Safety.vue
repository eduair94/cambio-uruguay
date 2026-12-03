<template>
  <CarsFigureBlock
    v-if="safety?.current.length"
    title="Seguridad"
    icon="mdi-shield-check-outline"
    data-testid="car-safety"
  >
    <template #end>
      <VChip size="small" color="primary" variant="tonal">Latin NCAP</VChip>
    </template>

    <!-- Dos ensayos del mismo año: el aviso no dice cuál versión es, así que van los dos. -->
    <ul v-if="safety.current.length > 1" class="car-safety__versions">
      <li v-for="test in safety.current" :key="test.url">
        <span class="car-safety__version">{{ versionLabel(test) }}</span>
        <CarsSafetyRating :test="test" compact />
      </li>
    </ul>
    <template v-else>
      <CarsSafetyRating :test="safety.current[0]!" />
      <p class="car-safety__what">{{ safetyTestSentence(safety.current[0]!) }}</p>
    </template>

    <div v-if="safety.older.length" class="car-safety__older">
      <p v-for="test in safety.older" :key="test.url">
        {{ olderLead(test) }}
        <CarsSafetyRating :test="test" inline />
      </p>
    </div>

    <p class="car-safety__note">
      <template v-if="safety.current.length > 1">Ensayos {{ safety.current[0]!.year }}. </template>
      {{ NCAP_PROTOCOL_NOTE }}
      <a :href="safety.current[0]!.url" target="_blank" rel="noopener" class="car-safety__link">
        {{ plural ? 'Ver los ensayos' : 'Ver el ensayo' }} en Latin NCAP
        <VIcon icon="mdi-open-in-new" size="14" aria-hidden="true" />
      </a>
    </p>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import { NCAP_PROTOCOL_NOTE, safetyTestSentence, safetyVersionLabel } from '~/utils/carSafety'
import type { PublicCarSafety, PublicCarSafetyTest } from '~/utils/carsPublic'

/**
 * El bloque «Seguridad» de la vista rápida y de la ficha de un auto (comp v2 aprobado el
 * 3/12/2026): las estrellas de Latin NCAP del ensayo que le aplica, el ensayo anterior de la misma
 * generación debajo y el enlace al ensayo. Sin un ensayo que aplique sin dudas, no aparece: «sin
 * ensayo» se leería como una mala nota.
 */
const props = defineProps<{ safety: PublicCarSafety | null | undefined }>()

const plural = computed(
  () => (props.safety?.current.length ?? 0) + (props.safety?.older.length ?? 0) > 1
)
const versionLabel = (test: PublicCarSafetyTest) =>
  safetyVersionLabel(test, props.safety?.current ?? [])
const olderLead = (test: PublicCarSafetyTest) => {
  const latest = props.safety?.current[0]
  return latest && test.protocol !== latest.protocol
    ? `En ${test.year}, con el protocolo anterior:`
    : `En ${test.year}:`
}
</script>

<style scoped>
.car-safety__versions {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.car-safety__versions li {
  display: grid;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.car-safety__version {
  font-size: 0.8rem;
  font-weight: 600;
}
.car-safety__what {
  margin: 0;
  font-size: 0.875rem;
}
.car-safety__older {
  display: grid;
  gap: 2px;
  padding-top: 6px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.car-safety__older p {
  margin: 0;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-safety__note {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-safety__link {
  color: rgb(var(--v-theme-link, var(--v-theme-primary)));
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
}
</style>

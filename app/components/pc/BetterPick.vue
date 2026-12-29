<!--
  Una pieza que conviene más que la que se está mirando: por qué está, su aviso, qué gana, cuánto
  cambia el precio y lo que hay que revisar.
-->
<template>
  <article class="cu-surface better-pick" :data-testid="`pc-better-${pick.tag}`">
    <PcOfferSummary :offer="offer">
      <template #lead>
        <p class="better-pick__tag">{{ tag }}</p>
      </template>
      <p class="better-pick__gain">
        <PcGain :gain="pick.gain" />
        <!-- Sin negrita en la cifra: partida en tres, «más» suelto se traducía como «avanzar». -->
        <template v-if="pick.diffUsd < 0">
          y cuesta {{ computerUsd(-pick.diffUsd) }} menos</template
        >
        <template v-else-if="pick.diffUsd > 0">
          y cuesta {{ computerUsd(pick.diffUsd) }} más</template
        >
        <template v-else> por el mismo precio</template>
      </p>
      <PcWatch :items="pick.watch" />
      <template #actions>
        <VBtn
          v-if="target.to || target.href"
          :to="target.to ? localePath(target.to) : undefined"
          :href="target.href ?? undefined"
          :target="target.href ? '_blank' : undefined"
          :rel="target.href ? 'nofollow noopener' : undefined"
          :append-icon="target.href ? 'mdi-open-in-new' : undefined"
          color="primary"
          variant="flat"
          size="small"
          @click="emit('visit')"
        >
          Ver el aviso
        </VBtn>
        <VBtn
          v-if="pick.path"
          :to="localePath(pick.path)"
          color="primary"
          variant="tonal"
          size="small"
        >
          <span
            >Todos los avisos de <span translate="no">{{ pick.name }}</span></span
          >
        </VBtn>
      </template>
    </PcOfferSummary>
  </article>
</template>

<script setup lang="ts">
import { computerUsd } from '~/utils/computadoras'
import type { PcBetterPick, PcPickTag } from '~/utils/pcBetter'
import { pcOfferTarget } from '~/utils/pcOffers'

const props = defineProps<{ pick: PcBetterPick }>()
const emit = defineEmits<{ visit: [] }>()
const localePath = useLocalePath()

const TAGS: Readonly<Record<PcPickTag, string>> = {
  top: 'La mejor por esa plata',
  fits: 'Entra en la misma motherboard',
  cheapest: 'La más barata que le gana',
  new: 'La misma, sin uso',
  same: 'Parecida y más barata',
  used: 'Si aceptás una usada',
  stretch: 'Con un poco más de plata',
}
const tag = computed(() =>
  props.pick.gain.kind === 'new' && !props.pick.gain.exact
    ? 'Del mismo tipo, sin uso'
    : TAGS[props.pick.tag]
)
/** Sin el índice: comprimido, «46 de 100» al lado de «30 % más» parece un error. */
const offer = computed(() => ({ ...props.pick.offer, score: null }))
const target = computed(() => pcOfferTarget(props.pick.offer))
</script>

<style scoped>
.better-pick {
  padding: var(--cu-space-4);
}
.better-pick__tag,
.better-pick__gain {
  margin: 0;
}
.better-pick__tag {
  color: var(--cu-primary-ink);
  font-size: var(--cu-font-meta);
  font-weight: 700;
}
.better-pick__gain {
  color: var(--cu-success-ink);
  font-size: var(--cu-font-list);
  font-weight: 600;
}
.better-pick__gain::first-letter {
  text-transform: uppercase;
}
</style>

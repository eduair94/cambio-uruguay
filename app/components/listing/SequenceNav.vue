<template>
  <!--
    Recorrer desde la ficha la lista de resultados de la que se vino, como en la vista rápida
    (utils/listingSequence.ts, composables/useListingNeighbors.ts). Pensado para quien lee despacio
    y con el dedo grande (dueño, 12/12/2026): los botones dicen en palabras adónde llevan, miden
    48 px, y «Auto 3 de 48» dice dónde se está sin tener que adivinarlo.

    `bar`: arriba, una fila — volver a la búsqueda, la posición y las dos flechas. En el teléfono, las
    dos flechas con la posición en el medio: «Volver a los resultados» va en el renglón de
    `ListingTopbar` (su prop `back`), con el botón de compartir.
    `cards`: al final de la ficha, quien leyó hasta abajo sigue con el anterior o el siguiente sin
    volver a subir; cada tarjeta muestra la foto, el título y el precio de adónde lleva.
  -->
  <nav
    class="listing-seq"
    :class="`listing-seq--${variant}`"
    :aria-label="variant === 'bar' ? 'Resultados de tu búsqueda' : 'Seguir con tu búsqueda'"
    data-testid="listing-sequence"
  >
    <template v-if="variant === 'bar'">
      <VBtn
        :to="neighbors.back"
        variant="text"
        prepend-icon="mdi-arrow-left"
        class="listing-seq__back"
        data-testid="listing-sequence-back"
        >Volver a los resultados</VBtn
      >
      <div class="listing-seq__steps">
        <!-- El sustantivo no entra entre los dos botones de un teléfono; quien escucha lo oye igual. -->
        <p class="listing-seq__where" aria-live="polite">
          <span class="listing-seq__noun">{{ `${capitalNoun} ` }}</span
          ><span>{{ position }}</span>
        </p>
        <VBtn
          :to="neighbors.prev ? to(neighbors.prev.key) : undefined"
          :disabled="!neighbors.prev"
          variant="outlined"
          prepend-icon="mdi-chevron-left"
          class="listing-seq__step"
          :aria-label="
            neighbors.prev ? `${capitalNoun} anterior: ${neighbors.prev.title}` : undefined
          "
          data-testid="listing-sequence-prev"
          @click="emit('step', 'prev')"
          >Anterior</VBtn
        >
        <VBtn
          :to="nextTo"
          :disabled="!nextTo"
          variant="outlined"
          append-icon="mdi-chevron-right"
          class="listing-seq__step"
          :aria-label="nextLabel"
          data-testid="listing-sequence-next"
          @click="neighbors.next && emit('step', 'next')"
          >{{ neighbors.next || !neighbors.more ? 'Siguiente' : 'Ver más' }}</VBtn
        >
      </div>
    </template>

    <template v-else>
      <h2 class="cu-block-title mb-1">Seguí con tu búsqueda</h2>
      <p class="listing-seq__lead">
        Estás en el {{ `${noun} ${position}` }}.
        <NuxtLink :to="neighbors.back" class="cu-link">Volver a los resultados</NuxtLink>
      </p>
      <div class="listing-seq__cards">
        <VCard
          v-if="neighbors.prev"
          :to="to(neighbors.prev.key)"
          variant="outlined"
          class="listing-seq__card listing-seq__card--prev"
          :aria-label="`${capitalNoun} anterior: ${neighbors.prev.title}`"
          @click="emit('step', 'prev')"
        >
          <VIcon icon="mdi-chevron-left" size="32" class="listing-seq__chevron" />
          <img
            v-if="neighbors.prev.picture"
            :src="neighbors.prev.picture"
            alt=""
            class="listing-seq__photo cu-cover"
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
          />
          <span class="listing-seq__text">
            <span class="listing-seq__kicker">{{ capitalNoun }} anterior</span>
            <span class="listing-seq__title">{{ neighbors.prev.title }}</span>
            <span class="listing-seq__meta">{{ cardMeta(neighbors.prev) }}</span>
          </span>
        </VCard>
        <span v-else class="listing-seq__spacer" aria-hidden="true" />
        <VCard
          v-if="neighbors.next"
          :to="to(neighbors.next.key)"
          variant="outlined"
          class="listing-seq__card listing-seq__card--next"
          :aria-label="`Siguiente ${noun}: ${neighbors.next.title}`"
          @click="emit('step', 'next')"
        >
          <img
            v-if="neighbors.next.picture"
            :src="neighbors.next.picture"
            alt=""
            class="listing-seq__photo cu-cover"
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
          />
          <span class="listing-seq__text">
            <span class="listing-seq__kicker">Siguiente {{ noun }}</span>
            <span class="listing-seq__title">{{ neighbors.next.title }}</span>
            <span class="listing-seq__meta">{{ cardMeta(neighbors.next) }}</span>
          </span>
          <VIcon icon="mdi-chevron-right" size="32" class="listing-seq__chevron" />
        </VCard>
        <VCard
          v-else-if="neighbors.more"
          :to="neighbors.back"
          variant="outlined"
          class="listing-seq__card listing-seq__card--next"
        >
          <span class="listing-seq__text">
            <span class="listing-seq__kicker">Hay más resultados</span>
            <span class="listing-seq__title">Volver a la lista para ver más</span>
          </span>
          <VIcon icon="mdi-chevron-right" size="32" class="listing-seq__chevron" />
        </VCard>
      </div>
    </template>
  </nav>
</template>

<script setup lang="ts">
import type { ListingNeighbors, ListingSequenceItem } from '~/utils/listingSequence'

const props = withDefaults(
  defineProps<{
    neighbors: ListingNeighbors
    /** La ruta de la ficha de un aviso. */
    to: (key: string) => string
    /** Qué se recorre, en minúscula: «auto», «moto». */
    noun?: string
    variant?: 'bar' | 'cards'
  }>(),
  { noun: 'aviso', variant: 'bar' }
)

const emit = defineEmits<{ step: [direction: 'prev' | 'next'] }>()

const capitalNoun = computed(() => props.noun.charAt(0).toUpperCase() + props.noun.slice(1))
const position = computed(() => {
  const { position: at, total } = props.neighbors
  const of = total ? ` de ${total.toLocaleString('es-UY')}` : ''
  return `${at.toLocaleString('es-UY')}${of}`
})
/** Sin siguiente cargado pero con más resultados, el botón lleva de vuelta a la lista. */
const nextTo = computed(() => {
  const { next, more, back } = props.neighbors
  if (next) return props.to(next.key)
  return more ? back : undefined
})
const nextLabel = computed(() => {
  const { next, more } = props.neighbors
  if (next) return `Siguiente ${props.noun}: ${next.title}`
  return more ? 'Volver a la lista para ver más resultados' : undefined
})

function cardMeta(item: ListingSequenceItem) {
  return [item.price, item.meta].filter(Boolean).join(' · ')
}
</script>

<style scoped>
.listing-seq--bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  margin-bottom: 8px;
}
.listing-seq__back.v-btn {
  min-height: 48px;
  margin-inline-start: -12px;
  font-size: 1rem;
}
.listing-seq__steps {
  display: flex;
  align-items: center;
  gap: 8px;
}
.listing-seq__where {
  margin-block: 0;
  margin-inline-end: 8px;
  font-size: 1rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.listing-seq__step.v-btn {
  min-height: 48px;
  font-size: 1rem;
}

.listing-seq--cards {
  margin-top: var(--cu-section-gap);
}
.listing-seq__lead {
  margin-bottom: 16px;
  font-size: 1rem;
}
.listing-seq__cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.listing-seq__card.v-card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 112px;
  padding: 12px;
}
.listing-seq__card--next {
  justify-content: flex-end;
  text-align: end;
}
.listing-seq__chevron {
  flex: none;
  color: var(--cu-primary-ink);
}
.listing-seq__photo {
  flex: none;
  width: 112px;
  height: 84px;
  border-radius: var(--cu-radius-sm);
}
.listing-seq__text {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.listing-seq__kicker {
  color: var(--cu-primary-ink);
  font-size: var(--cu-font-secondary);
  font-weight: 600;
}
.listing-seq__title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.35;
}
.listing-seq__meta {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-secondary);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 599.98px) {
  /* En el teléfono, un renglón: anterior, la posición y siguiente. Con «Terreno 1 de 65» y «Volver a
     los resultados» eran tres (136 px) y la foto empezaba a 292 px (medido el 27/12/2026 a 412 px). */
  .listing-seq__back.v-btn {
    display: none;
  }
  .listing-seq__steps {
    flex: 1 1 auto;
    justify-content: space-between;
  }
  .listing-seq__step.v-btn {
    flex: none;
    padding-inline: 12px;
  }
  .listing-seq__where {
    order: 1;
    margin: 0;
    text-align: center;
  }
  .listing-seq__step:last-child {
    order: 2;
  }
  /* A 360 px, con letra normal, «10 de 1.234» entra en un renglón sólo sin las flechas. */
  .listing-seq__steps .listing-seq__step :deep(.v-btn__prepend),
  .listing-seq__steps .listing-seq__step :deep(.v-btn__append) {
    display: none;
  }
  .listing-seq__noun {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
  }
  /* Una tarjeta por fila, la siguiente primero: es lo que se busca al terminar de leer. */
  .listing-seq__cards {
    grid-template-columns: 1fr;
  }
  .listing-seq__card--next {
    order: -1;
    justify-content: flex-start;
    text-align: start;
  }
  .listing-seq__card--next .listing-seq__chevron {
    margin-inline-start: auto;
  }
  .listing-seq__spacer {
    display: none;
  }
  .listing-seq__photo {
    width: 96px;
    height: 72px;
  }
}
</style>

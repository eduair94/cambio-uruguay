<!-- Una pieza del armado: la oferta elegida, o por qué no hace falta, o que falta. -->
<template>
  <article class="cu-surface pc-slot" :data-testid="`pc-slot-${role}`">
    <PcOfferSummary v-if="piece" :offer="piece.offer" :bare="piece.owned || !!brought">
      <template #lead>
        <p class="cu-eyebrow pc-slot__role">{{ PC_ROLE_LABEL[role] }}</p>
      </template>
      <template v-if="piece.owned" #price>Ya la tenés</template>
      <template v-else-if="brought" #price>
        {{ computerUsd(brought.usd) }}
        <span class="text-body-2 text-medium-emphasis">en EE.UU.</span>
      </template>
      <p v-if="brought" class="pc-slot__us">
        {{ brought.condition === 'new' ? 'Nuevo' : 'Usado' }} en {{ PC_US_STORE[brought.store] }}.
        El flete y los impuestos están en el total.
      </p>
      <p v-else-if="cheaper" class="pc-slot__us">
        En EE.UU.: {{ computerUsd(cheaper.usd) }}, {{ pcUsWhere(cheaper) }}, sin envío
      </p>
      <template #actions>
        <VBtn
          v-if="brought"
          :href="brought.url"
          target="_blank"
          rel="nofollow noopener"
          size="small"
          variant="flat"
          color="primary"
          append-icon="mdi-open-in-new"
          @click="emit('visit')"
        >
          Ver en {{ PC_US_STORE[brought.store] }}
        </VBtn>
        <VBtn
          v-else-if="target && !piece.owned"
          :to="target.to ? localePath(target.to) : undefined"
          :href="target.href ?? undefined"
          target="_blank"
          rel="nofollow noopener"
          size="small"
          variant="flat"
          color="primary"
          append-icon="mdi-open-in-new"
          @click="emit('visit')"
        >
          Ver oferta
        </VBtn>
        <VBtn
          size="small"
          variant="tonal"
          :aria-label="`Cambiar: ${PC_ROLE_LABEL[role]}`"
          @click="emit('change')"
        >
          Cambiar
        </VBtn>
        <VBtn
          size="small"
          variant="text"
          :aria-label="`${piece.owned ? 'No la tengo' : 'Ya la tengo'}: ${PC_ROLE_LABEL[role]}`"
          @click="emit(piece.owned ? 'unown' : 'own')"
        >
          {{ piece.owned ? 'No la tengo' : 'Ya la tengo' }}
        </VBtn>
        <VBtn
          v-if="removable"
          size="small"
          variant="text"
          :aria-label="`Sacar: ${PC_ROLE_LABEL[role]}`"
          @click="emit('drop')"
        >
          Sacar
        </VBtn>
      </template>
    </PcOfferSummary>
    <div v-else class="pc-slot__empty">
      <p class="cu-eyebrow pc-slot__role">{{ PC_ROLE_LABEL[role] }}</p>
      <p class="pc-slot__text">
        <VIcon
          v-if="missing"
          icon="mdi-alert-outline"
          size="18"
          color="warning"
          aria-hidden="true"
        />
        {{ missing ? MISSING : (NOT_NEEDED[role] ?? MISSING) }}
      </p>
      <VBtn
        size="small"
        variant="tonal"
        :aria-label="`Elegir: ${PC_ROLE_LABEL[role]}`"
        @click="emit('change')"
      >
        {{ missing ? 'Elegir' : 'Agregar una' }}
      </VBtn>
    </div>
  </article>
</template>

<script setup lang="ts">
import { PC_ROLE_LABEL, type PcRole, type PcSlot } from '~/utils/pcBuilder'
import { computerUsd } from '~/utils/computadoras'
import { PC_US_STORE, pcUsWhere } from '~/utils/pcImport'
import { pcOfferTarget } from '~/utils/pcOffers'

const props = defineProps<{
  role: PcRole
  piece: PcSlot | null
  missing?: boolean
  /** Se puede sacar sin que la PC deje de andar. */
  removable?: boolean
}>()
const emit = defineEmits<{ change: []; own: []; unown: []; drop: []; visit: [] }>()

const localePath = useLocalePath()
const target = computed(() => props.piece && pcOfferTarget(props.piece.offer))
const brought = computed(() => (props.piece?.brought ? props.piece.us : undefined))
/** Se nombra sólo si allá sale bastante menos: con el envío, una diferencia chica no es nada. */
const cheaper = computed(() => {
  const { us, offer, owned } = props.piece ?? {}
  return us && offer && !owned && us.usd < offer.priceUsd * 0.85 ? us : undefined
})
const MISSING = 'Falta elegir esta pieza.'
const NOT_NEEDED: Partial<Record<PcRole, string>> = {
  cooler: 'Viene con el procesador.',
  gpu: 'Usa los gráficos integrados del procesador.',
}
</script>

<style scoped>
.pc-slot {
  padding: var(--cu-space-4);
}
.pc-slot__role,
.pc-slot__text {
  margin: 0;
}
.pc-slot__us {
  margin: 0;
  font-size: var(--cu-font-meta);
  font-weight: 600;
  line-height: 1.35;
}
.pc-slot__empty {
  display: grid;
  gap: var(--cu-space-2);
  justify-items: start;
}
</style>

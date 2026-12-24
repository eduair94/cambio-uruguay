<!-- Una pieza del armado: la oferta elegida, o por qué no hace falta, o que falta. -->
<template>
  <article class="cu-surface pc-slot" :data-testid="`pc-slot-${role}`">
    <PcOfferSummary v-if="piece" :offer="piece.offer" :bare="piece.owned || !!brought">
      <template #lead>
        <p class="cu-eyebrow pc-slot__role">{{ name }}</p>
      </template>
      <template v-if="piece.owned" #price>Ya la tenés</template>
      <template v-else-if="brought" #price>
        {{ computerUsd(brought.usd) }}
        <span class="text-body-2 text-medium-emphasis">en EE.UU.</span>
      </template>
      <p v-if="brought" class="pc-slot__us">
        <span>{{ pcUsWhere(brought) }}</span> ·
        <span>El flete y los impuestos van en el total.</span>
      </p>
      <p v-else-if="cheaper" class="pc-slot__us">
        <span>En EE.UU., sin el envío:</span> {{ computerUsd(cheaper.usd) }} ·
        <span>{{ pcUsWhere(cheaper) }}</span>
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
          Ver oferta en EE.UU.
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
          :aria-label="`${t('pcParts.change')}: ${name}`"
          @click="emit('change')"
        >
          {{ t('pcParts.change') }}
        </VBtn>
        <VBtn
          size="small"
          variant="text"
          :aria-label="`${piece.owned ? 'No la tengo' : 'Ya la tengo'}: ${name}`"
          @click="emit(piece.owned ? 'unown' : 'own')"
        >
          {{ piece.owned ? 'No la tengo' : 'Ya la tengo' }}
        </VBtn>
        <VBtn
          v-if="removable"
          size="small"
          variant="text"
          :aria-label="`Sacar: ${name}`"
          @click="emit('drop')"
        >
          Sacar
        </VBtn>
      </template>
    </PcOfferSummary>
    <div v-else class="pc-slot__empty">
      <p class="cu-eyebrow pc-slot__role">{{ name }}</p>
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
        :aria-label="t('pcParts.choose', { part: name })"
        @click="emit('change')"
      >
        {{ missing ? 'Elegir' : 'Agregar una' }}
      </VBtn>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { PcRole, PcSlot } from '~/utils/pcBuilder'
import { computerUsd } from '~/utils/computadoras'
import { pcUsWhere } from '~/utils/pcImport'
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
const { t } = useI18n()
const name = computed(() => t(`pcParts.${props.role}`))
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

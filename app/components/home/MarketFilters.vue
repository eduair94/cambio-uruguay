<!--
  Los filtros de la portada: dónde se puede cambiar, en qué departamento, en qué casa, contra qué
  moneda, y si se ven los precios congelados. Se aplican al tocarlos; el pie sólo cierra o limpia.

  Hasta que alguien los abre son un bloque `hidden`, sin popup: Vuetify no dibuja sus diálogos en el
  servidor y el texto de los filtros estaba en el HTML de la portada antes de mudarse acá. Al abrirlos
  por primera vez el mismo contenido pasa a un diálogo (una hoja desde abajo en el teléfono).
-->
<template>
  <component :is="shell" v-bind="shellProps" @update:model-value="syncOpen">
    <VCard>
      <DialogHeader
        v-if="opened"
        :title="t('title')"
        :title-id="titleId"
        :close-label="t('close')"
        @close="open = false"
      />
      <VCardText class="home-filters__body">
        <div>
          <p :id="channelId" class="home-filters__label">{{ g('channelFilter.label') }}</p>
          <VBtnToggle
            :model-value="channel"
            mandatory
            color="primary"
            class="cu-btn-grid"
            style="--cu-btn-grid-min: 5.5rem"
            :aria-labelledby="channelId"
            data-testid="home-channel"
            @update:model-value="emit('channel', $event)"
          >
            <VBtn value="all">{{ g('channelFilter.all') }}</VBtn>
            <VBtn value="online" data-testid="home-channel-online">
              {{ g('channelFilter.online') }}
            </VBtn>
            <VBtn value="presencial">{{ g('channelFilter.presencial') }}</VBtn>
          </VBtnToggle>
          <p class="home-filters__hint">{{ g('channelFilter.hint') }}</p>
        </div>
        <VSelect
          :model-value="department"
          :items="departments"
          :label="g('departmentFilter.label')"
          hide-details
          prepend-inner-icon="mdi-map-marker-outline"
          data-testid="home-department"
          @update:model-value="emit('department', $event)"
        />
        <VAutocomplete
          :model-value="house"
          :items="houses"
          :label="g('selectExchangeHouse')"
          hide-details
          class="exchange-house-select"
          prepend-inner-icon="mdi-bank"
          @update:model-value="emit('house', $event)"
        />
        <VAutocomplete
          :model-value="counter"
          :items="counters"
          :label="t('counter')"
          hide-details
          class="counter-select"
          prepend-inner-icon="mdi-swap-horizontal"
          @update:model-value="emit('counter', $event)"
        />
        <!-- A board that has published the same price for days drifts to the end of the
             distribution as the market moves. The badge on its row says so; this hides it for the
             reader who would rather not chase one. Off by default: a quiet board can be a real
             price. -->
        <VSwitch
          v-if="frozenCount > 0 || hideFrozen"
          :model-value="hideFrozen"
          hide-details
          :label="
            frozenCount > 0
              ? `${g('frozenFilter.label')} (${frozenCount})`
              : g('frozenFilter.label')
          "
          data-testid="home-hide-frozen"
          @update:model-value="emit('frozen')"
        />
      </VCardText>
      <VCardActions>
        <VBtn variant="text" color="link" data-testid="home-filters-clear" @click="emit('clear')">
          {{ g('marketFilter.reset') }}
        </VBtn>
        <VSpacer />
        <VBtn color="primary" variant="flat" data-testid="home-filters-apply" @click="open = false">
          {{ t('done') }}
        </VBtn>
      </VCardActions>
    </VCard>
  </component>
</template>

<script setup lang="ts">
import { VAutocomplete, VBottomSheet, VDialog } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import type { ExchangeChannelFilter } from '~/utils/exchangeChannel'

interface Option {
  title: string
  value: string
}

defineProps<{
  channel: ExchangeChannelFilter
  department: string
  departments: Option[]
  house: string
  houses: Option[]
  counter: string
  counters: Option[]
  hideFrozen: boolean
  /** Cuántas pizarras quietas hay en el ranking: sin ninguna, el interruptor no aparece. */
  frozenCount: number
}>()
const emit = defineEmits<{
  channel: [value: ExchangeChannelFilter | null]
  department: [value: string | null]
  house: [value: string | null]
  counter: [value: string | null]
  frozen: []
  clear: []
}>()
const open = defineModel<boolean>('open', { default: false })

const titleId = useId()
const channelId = useId()
const { smAndUp } = useDisplay()
const { t: g } = useI18n({ useScope: 'global' })
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: { title: 'Filtros', close: 'Cerrar filtros', counter: 'Cambiar por', done: 'Ver ranking' },
    en: {
      title: 'Filters',
      close: 'Close filters',
      counter: 'Exchange for',
      done: 'See ranking',
    },
    pt: { title: 'Filtros', close: 'Fechar filtros', counter: 'Trocar por', done: 'Ver ranking' },
  },
})

const opened = ref(false)
watch(open, value => {
  if (value) opened.value = true
})
const shell = computed(() => (!opened.value ? 'div' : smAndUp.value ? VDialog : VBottomSheet))
const shellProps = computed(() =>
  opened.value
    ? {
        modelValue: open.value,
        maxWidth: 520,
        scrollable: true,
        'aria-labelledby': titleId,
        'data-testid': 'home-filters-dialog',
      }
    : { hidden: true }
)
// The dialog re-emits its own model while it mounts (components/cars/FilterPanel.vue).
function syncOpen(value: boolean) {
  if (value !== open.value) open.value = value
}
</script>

<style scoped>
.home-filters__body {
  display: grid;
  gap: 24px;
}

.home-filters__label {
  margin: 0 0 8px;
  font-size: 0.875rem;
  font-weight: 600;
}

.home-filters__hint {
  margin: 8px 0 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.74);
}
</style>

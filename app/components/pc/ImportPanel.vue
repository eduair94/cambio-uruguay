<!--
  Traer piezas de EE.UU.: cuáles de las elegidas salen menos allá, nuevas o usadas, y en cuántas
  compras conviene repartirlas con la franquicia que le queda al lector. Todo lo que toca viaja en la
  dirección; la cuenta la hace `utils/pcImport.ts`.
-->
<template>
  <div class="cu-panel pc-import" data-testid="pc-import">
    <p v-if="!marked.length" class="cu-measure pc-import__text">
      <template v-if="plan">
        <span>{{
          plan.shipments.length > 1
            ? `Conviene traer, en ${plan.shipments.length} compras:`
            : 'Conviene traer en una sola compra:'
        }}</span
        >{{ ' ' }}
        <strong v-for="role in rolesOf(plan)" :key="role" class="pc-import__role">{{
          t(`pcParts.${role}`)
        }}</strong>
        · <span>Ahorrás</span> <strong>{{ computerUsd(plan.savingUsd) }}</strong>
      </template>
      <template v-else>
        Con los precios de hoy no conviene: el flete y los impuestos se comen la diferencia.
      </template>
    </p>
    <VBtn
      v-if="plan && !samePlan"
      variant="flat"
      color="primary"
      class="pc-import__use"
      data-testid="pc-import-plan"
      @click="change('traer', { ...query, traer: rolesOf(plan) })"
    >
      {{ marked.length ? 'Usar la combinación que más ahorra' : 'Traerlas de EE.UU.' }}
    </VBtn>

    <VSwitch
      v-if="hasUsed"
      :model-value="used"
      color="primary"
      density="comfortable"
      hide-details
      label="Contar usados y reacondicionados de eBay y otras tiendas"
      data-testid="pc-import-used"
      @update:model-value="on => change('usadas', pcAllowUsedAbroad(query, !!on))"
    />

    <ul class="cu-list-reset pc-import__items">
      <li v-for="item in items" :key="item.role" class="pc-import__piece">
        <VCheckbox
          :model-value="marked.includes(item.role)"
          color="primary"
          density="comfortable"
          hide-details
          :data-testid="`pc-traer-${item.role}`"
          @update:model-value="on => toggle(item.role, !!on)"
        >
          <template #label>
            <span class="pc-import__item">
              <strong>{{ item.us.label }}</strong>
              <span>
                <span>{{
                  item.localCondition === 'used' ? 'Usada en Uruguay:' : 'Nueva en Uruguay:'
                }}</span>
                {{ computerUsd(item.localUsd) }}
              </span>
            </span>
          </template>
        </VCheckbox>
        <VSelect
          v-if="optionsOf(item.role).length > 1"
          :model-value="pcUsId(item.us)"
          :items="optionsOf(item.role)"
          :item-value="pcUsId"
          :item-title="row => `${computerUsd(row.usd)} · ${pcUsWhere(row)}`"
          label="Dónde comprarla en EE.UU."
          variant="outlined"
          density="comfortable"
          hide-details
          :data-testid="`pc-tienda-${item.role}`"
          @update:model-value="id => pick(item.role, id)"
        >
          <template #selection="{ item: row }">
            <span class="pc-import__option">
              <strong>{{ computerUsd(row.usd) }}</strong> <PcUsWhere :row="row" />
            </span>
          </template>
          <template #item="{ props: attrs, item: row }">
            <VListItem v-bind="attrs" :title="undefined">
              <strong>{{ computerUsd(row.usd) }}</strong> <PcUsWhere :row="row" />
            </VListItem>
          </template>
        </VSelect>
        <p v-else class="pc-import__text">
          <strong>{{ computerUsd(item.us.usd) }}</strong> <PcUsWhere :row="item.us" />
        </p>
      </li>
    </ul>

    <fieldset v-if="items.length" class="pc-import__quota">
      <legend class="cu-block-title">¿Ya usaste la franquicia este año?</legend>
      <VSelect
        :model-value="query.envios"
        :items="SHIPMENTS"
        label="Envíos que ya trajiste"
        variant="outlined"
        density="comfortable"
        hide-details
        data-testid="pc-import-envios"
        @update:model-value="envios => change('cupo', { ...query, envios })"
      />
      <DecimalField
        v-model="spent"
        thousands
        label="Suma de esas facturas"
        prefix="US$"
        variant="outlined"
        density="comfortable"
        hide-details
        data-testid="pc-import-gastado"
        @blur="saveSpent"
        @keydown.enter="saveSpent"
      />
    </fieldset>

    <VAlert v-if="tooBig" type="warning" variant="tonal" density="comfortable">
      Una de esas piezas pasa el tope por envío del régimen de encomiendas, aunque venga sola. Por
      eso contamos todo al precio de acá. <span>Tope:</span>
      <strong>{{ computerUsd(rules.franchiseAnnualUsd) }}</strong>
    </VAlert>
    <template v-else-if="shown">
      <h3 class="cu-block-title">
        {{ marked.length ? 'La cuenta de lo que marcaste' : 'La cuenta de esa combinación' }}
      </h3>
      <FactTable
        :headers="HEADERS"
        :items="bill"
        caption="Cuánto sale lo de EE.UU. puesto en Uruguay"
        data-testid="pc-import-bill"
      />

      <h3 class="cu-block-title">Cómo organizar las compras</h3>
      <PcImportSteps :plan="shown" :rules="rules" :used="query" />
    </template>

    <p class="cu-measure pc-import__note">
      <template v-if="shown">
        <span>El flete es el de</span> <strong data-notranslate>{{ courier }}</strong
        >{{ ' ' }}
        <span>con pesos estimados.</span>
      </template>
      {{ ' ' }}
      <span>Los precios de allá son de esta semana: confirmalos antes de comprar.</span>{{ ' ' }}
      <span>La garantía queda en EE.UU.</span>{{ ' ' }}
      <NuxtLink class="cu-link" :to="localePath('/franquicia-aduana-uruguay')">
        Cómo funciona la franquicia
      </NuxtLink>
    </p>
  </div>
</template>

<script setup lang="ts">
import { VCheckbox, VSwitch } from 'vuetify/components'
import { computerUsd } from '~/utils/computadoras'
import { FRANCHISE_MAX_SHIPMENTS, type RegimeRules } from '~/utils/importRules'
import {
  pcAllowUsedAbroad,
  pcPickAbroad,
  pcUsedAbroad,
  pcUsId,
  type PcBuilderQuery,
  type PcRole,
  type PcSlots,
} from '~/utils/pcBuilder'
import {
  PC_US_SALES_TAX,
  pcImportItems,
  pcImportPlan,
  pcUsWhere,
  type PcImportPlan,
} from '~/utils/pcImport'

const props = defineProps<{
  query: PcBuilderQuery
  slots: PcSlots
  rules: RegimeRules
  /** Cómo se trae lo ya marcado. */
  brought: PcImportPlan | null
  tooBig: boolean
}>()
const emit = defineEmits<{ change: [action: string, query: PcBuilderQuery] }>()
const localePath = useLocalePath()
const { t } = useI18n()

const items = computed(() => pcImportItems(props.slots))
const marked = computed(() =>
  items.value.map(item => item.role).filter(role => props.slots[role]?.brought)
)
const plan = computed(() => pcImportPlan(props.slots, { rules: props.rules, used: props.query }))
const shown = computed(() => (marked.value.length ? props.brought : plan.value))
const rolesOf = (it: PcImportPlan): PcRole[] => {
  const roles = it.items.map(item => item.role)
  return items.value.map(item => item.role).filter(role => roles.includes(role))
}
const samePlan = computed(() => !!plan.value && rolesOf(plan.value).join() === marked.value.join())
const courier = computed(() =>
  [...new Set(shown.value?.shipments.map(shipment => shipment.courier))].join(', ')
)

const used = computed(() => pcUsedAbroad(props.query))
const hasUsed = computed(() =>
  Object.values(props.slots).some(slot => slot.usOptions?.some(row => row.condition === 'used'))
)
const optionsOf = (role: PcRole) =>
  (props.slots[role]?.usOptions ?? []).filter(row => used.value || row.condition === 'new')

// ── Cada control escribe la dirección ──────────────────────────────────────
const change = (action: string, next: PcBuilderQuery) => emit('change', action, next)
const toggle = (role: PcRole, on: boolean) =>
  change('traer', {
    ...props.query,
    traer: items.value
      .map(item => item.role)
      .filter(item => (item === role ? on : props.query.traer.includes(item))),
  })
function pick(role: PcRole, id: string) {
  const row = optionsOf(role).find(option => pcUsId(option) === id)
  if (row) change('tienda', pcPickAbroad(props.query, row))
}
const spent = ref<number | null>(props.query.gastado || null)
watch(
  () => props.query.gastado,
  gastado => (spent.value = gastado || null)
)
function saveSpent() {
  const gastado = Math.min(
    props.rules.franchiseAnnualUsd,
    Math.max(0, Math.round(spent.value ?? 0))
  )
  spent.value = gastado || null
  if (gastado !== props.query.gastado) change('cupo', { ...props.query, gastado })
}

const SHIPMENTS = Array.from({ length: FRANCHISE_MAX_SHIPMENTS + 1 }, (_, count) => count)
const taxAmount = PC_US_SALES_TAX.pct
const HEADERS = [
  { key: 'what', title: 'Concepto' },
  { key: 'usd', title: 'Importe', align: 'end' as const },
]
const bill = computed(() => {
  const it = shown.value
  if (!it) return []
  return [
    { what: 'Las piezas en EE.UU.', usd: computerUsd(it.goodsUsd) },
    { what: `Impuesto de venta de EE.UU. (${taxAmount} %)`, usd: computerUsd(it.salesTaxUsd) },
    { what: 'Impuestos en Uruguay', usd: it.taxUsd ? computerUsd(it.taxUsd) : 'No paga' },
    { what: 'Flete por courier', usd: computerUsd(it.freightUsd) },
    { what: 'Costo total de traerlas', usd: computerUsd(it.totalUsd) },
    { what: 'Las mismas piezas en Uruguay', usd: computerUsd(it.localUsd) },
    {
      what: it.savingUsd >= 0 ? 'Ahorrás' : 'Gastás de más',
      usd: computerUsd(Math.abs(it.savingUsd)),
    },
  ]
})
</script>

<style scoped>
.pc-import {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
  padding: var(--cu-space-4);
}
.pc-import__text,
.pc-import__note {
  margin: 0;
}
.pc-import__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
.pc-import__use {
  justify-self: start;
}
.pc-import__role + .pc-import__role::before {
  content: ' + ';
}
.pc-import__items {
  display: grid;
  gap: var(--cu-space-4);
}
.pc-import__piece,
.pc-import__quota {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: var(--cu-space-2) var(--cu-space-4);
  align-items: center;
}
.pc-import__quota {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.pc-import__quota legend {
  margin-bottom: var(--cu-space-3);
  padding: 0;
}
.pc-import__item {
  display: grid;
}
.pc-import__item,
.pc-import__option {
  overflow-wrap: anywhere;
}
</style>

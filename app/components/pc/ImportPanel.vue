<!--
  Traer piezas de EE.UU.: cuáles de las elegidas salen menos allá, y qué queda después del impuesto
  de venta, el flete y la Aduana. Marcar una la pasa al paquete (`traer` en la dirección); hasta el
  tope sin IVA van juntas en una sola factura.
-->
<template>
  <div class="cu-panel pc-import" data-testid="pc-import">
    <p v-if="!marked.length" class="cu-measure pc-import__lead">
      <template v-if="plan">
        <span>Conviene traer en un mismo paquete:</span>{{ ' ' }}
        <strong v-for="role in rolesOf(plan)" :key="role" class="pc-import__role">{{
          t(`pcParts.${role}`)
        }}</strong>
        · <span>Ahorrás</span> <strong>{{ computerUsd(plan.savingUsd) }}</strong>
      </template>
      <template v-else>
        Con los precios de hoy no conviene: el flete y el impuesto de venta se comen la diferencia.
      </template>
    </p>
    <VBtn
      v-if="plan && !samePlan"
      variant="flat"
      color="primary"
      class="pc-import__use"
      data-testid="pc-import-plan"
      @click="emit('bring', rolesOf(plan))"
    >
      {{ marked.length ? 'Usar la combinación que más ahorra' : 'Traerlas de EE.UU.' }}
    </VBtn>

    <ul class="cu-list-reset pc-import__items">
      <li v-for="item in items" :key="item.role">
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
                {{ computerUsd(item.us.usd) }} <span>{{ pcUsWhere(item.us) }}</span> ·
                <span>Acá</span> {{ computerUsd(item.localUsd) }}
              </span>
            </span>
          </template>
        </VCheckbox>
      </li>
    </ul>

    <VAlert v-if="tooBig" type="warning" variant="tonal" density="comfortable">
      Ese paquete pasa el tope del régimen de encomiendas, así que contamos las piezas al precio de
      acá. Sacá alguna. <span>Tope:</span>
      <strong>{{ computerUsd(rules.franchiseAnnualUsd) }}</strong>
    </VAlert>
    <template v-else-if="shown">
      <h3 class="cu-block-title">
        {{ marked.length ? 'Tu paquete' : 'La cuenta de ese paquete' }}
      </h3>
      <FactTable
        :headers="HEADERS"
        :items="bill"
        caption="Cuánto sale el paquete puesto en Uruguay"
        data-testid="pc-import-bill"
      />
      <VAlert
        v-if="!shown.taxFree"
        type="warning"
        variant="tonal"
        density="comfortable"
        data-testid="pc-import-iva"
      >
        <template v-if="shown.invoiceUsd > rules.usaIvaExemptionUsd">
          La factura, con el impuesto de venta incluido, pasa el tope de compras sin IVA: el IVA se
          paga sobre todo el paquete. <span>Factura:</span>
          <strong>{{ computerUsd(shown.invoiceUsd) }}</strong> · <span>Tope:</span>
          <strong>{{ computerUsd(rules.usaIvaExemptionUsd) }}</strong>
        </template>
        <template v-else>
          La exoneración de IVA exige que el vendedor esté registrado en la Aduana uruguaya.
          Contamos el IVA; si está registrado, no lo pagás.
        </template>
      </VAlert>
    </template>

    <p class="cu-measure pc-import__note">
      Cuenta como uno de los {{ FRANCHISE_MAX_SHIPMENTS }} envíos con franquicia del año y descuenta
      de tus {{ computerUsd(rules.franchiseAnnualUsd) }} anuales.
      <template v-if="shown">
        <span>El flete es el de</span> <strong data-notranslate>{{ shown.courier }}</strong>
        <span>para un peso estimado de</span>
        <strong>{{ shown.weightKg.toLocaleString('es-UY') }} kg.</strong>
      </template>
      <span>La garantía queda en EE.UU.</span>
      <NuxtLink class="cu-link" :to="localePath('/franquicia-aduana-uruguay')">
        Cómo funciona la franquicia
      </NuxtLink>
    </p>
  </div>
</template>

<script setup lang="ts">
import { VCheckbox } from 'vuetify/components'
import { computerUsd } from '~/utils/computadoras'
import { FRANCHISE_MAX_SHIPMENTS, type RegimeRules } from '~/utils/importRules'
import type { PcRole, PcSlots } from '~/utils/pcBuilder'
import {
  PC_US_SALES_TAX,
  pcImportItems,
  pcImportPlan,
  pcUsWhere,
  type PcShipment,
} from '~/utils/pcImport'

const props = defineProps<{
  slots: PcSlots
  rules: RegimeRules
  /** El paquete de lo ya marcado. */
  shipment: PcShipment | null
  tooBig: boolean
}>()
const emit = defineEmits<{ bring: [roles: PcRole[]] }>()
const localePath = useLocalePath()
const { t } = useI18n()

const items = computed(() => pcImportItems(props.slots))
const marked = computed(() =>
  items.value.map(item => item.role).filter(role => props.slots[role]?.brought)
)
const plan = computed(() => pcImportPlan(props.slots, { rules: props.rules }))
const shown = computed(() => (marked.value.length ? props.shipment : plan.value))
const rolesOf = (shipment: PcShipment) => shipment.items.map(item => item.role)
const samePlan = computed(() => !!plan.value && rolesOf(plan.value).join() === marked.value.join())
const toggle = (role: PcRole, on: boolean) =>
  emit(
    'bring',
    items.value
      .map(item => item.role)
      .filter(item => (item === role ? on : marked.value.includes(item)))
  )

const HEADERS = [
  { key: 'what', title: 'Concepto' },
  { key: 'usd', title: 'Importe', align: 'end' as const },
]
const bill = computed(() => {
  const it = shown.value
  if (!it) return []
  return [
    { what: 'Las piezas en EE.UU.', usd: computerUsd(it.goodsUsd) },
    { what: `Impuesto de venta (${PC_US_SALES_TAX.pct} %)`, usd: computerUsd(it.salesTaxUsd) },
    { what: 'Impuestos en Uruguay', usd: it.taxUsd ? computerUsd(it.taxUsd) : 'No paga' },
    { what: 'Flete por courier', usd: computerUsd(it.freightUsd) },
    { what: 'Puesto en Uruguay', usd: computerUsd(it.totalUsd) },
    { what: 'Las mismas piezas acá', usd: computerUsd(it.localUsd) },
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
  gap: var(--cu-space-4);
  padding: var(--cu-space-4);
}
.pc-import__lead,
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
  gap: var(--cu-space-3);
}
.pc-import__item {
  display: grid;
  overflow-wrap: anywhere;
}
</style>

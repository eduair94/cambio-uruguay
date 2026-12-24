<!--
  Cómo organizar las compras de EE.UU. para pagar lo menos posible: qué va en cada una, qué paga y
  qué cuidar para que la Aduana no las sume. Las cifras y las fechas salen de las reglas vigentes.
-->
<template>
  <StepList data-testid="pc-import-steps">
    <StepListItem
      v-for="(shipment, index) in plan.shipments"
      :key="shipment.items.map(item => item.role).join()"
      :n="index + 1"
      :title="plan.shipments.length > 1 ? `Compra ${index + 1}` : 'Todo en una compra'"
      title-tag="h4"
    >
      <ul class="cu-list-reset">
        <li v-for="item in shipment.items" :key="item.role">
          <a class="cu-link" :href="item.us.url" target="_blank" rel="nofollow noopener">{{
            item.us.label
          }}</a>
          · {{ computerUsd(item.us.usd) }} · <PcUsWhere :row="item.us" />
        </li>
      </ul>
      <p class="mt-2 mb-0">
        <span>Factura con el impuesto de venta:</span> {{ computerUsd(shipment.invoiceUsd) }}.
        <strong v-if="shipment.taxFree">No paga impuestos en Uruguay.</strong>
        <template v-else>
          <strong>{{ shipment.franchise ? 'Paga el IVA:' : 'Sin franquicia, paga:' }}</strong>
          {{ computerUsd(shipment.taxUsd) }}.
        </template>
        {{ ' ' }}
        <template v-if="overBy(shipment) > 0">
          <span>Pasa el tope por</span> <strong>{{ computerUsd(overBy(shipment)) }}</strong
          >: <span>con una apenas más barata no pagarías nada.</span>
        </template>
      </p>
    </StepListItem>

    <StepListItem
      v-for="(tip, index) in tips"
      :key="tip"
      :n="plan.shipments.length + index + 1"
      :title="TITLES[tip]"
      title-tag="h4"
    >
      <template v-if="tip === 'apart'">
        Pedile al courier una guía para cada compra. Si las junta en una sola, la Aduana suma las
        facturas.
        <template v-if="apartUsd > 0">
          <span>Separadas ahorrás</span> <strong>{{ computerUsd(apartUsd) }}</strong
          >.
        </template>
      </template>
      <template v-else-if="tip === 'cap'">
        <span>Sin impuestos entran las de hasta</span>{{ ' ' }}
        <strong>{{ computerUsd(rules.usaIvaExemptionUsd) }}</strong
        >. <span>Cuentan el precio, el impuesto de venta y el envío dentro de EE.UU.</span>{{ ' ' }}
        <span>Elegí un vendedor que despache desde EE.UU. y no cobre ese envío.</span>{{ ' ' }}
        <template v-if="registry">
          <span
            >Además, el vendedor tendrá que estar registrado en la Aduana uruguaya desde el</span
          >
          {{ registry }}.
        </template>
      </template>
      <template v-else-if="tip === 'registry'">
        Una factura de ese monto no paga IVA si el vendedor está registrado en la Aduana uruguaya.
        Como no lo sabemos, lo contamos.
      </template>
      <template v-else-if="tip === 'used'">
        Buscá un aviso que diga que está probada y que acepte devoluciones, y pedí fotos de la
        pieza. Cuando llega a Uruguay, devolverla te cuesta otro flete.
      </template>
      <template v-else-if="tip === 'papers'">
        Declará el valor real, a tu nombre y para uso propio. Para lo usado o reacondicionado los
        topes son los mismos.
      </template>
      <template v-else>
        <template v-if="left.shipments">
          <span>Después de esto te quedan</span>{{ ' ' }}
          <strong>{{ left.shipments === 1 ? '1 envío' : `${left.shipments} envíos` }}</strong
          >{{ ' ' }} <span>y</span> <strong>{{ computerUsd(left.usd) }}</strong
          >.
        </template>
        <span v-else>Ya no te quedan envíos con franquicia este año.</span>{{ ' ' }}
        <span>El cupo empieza de nuevo el 1 de enero.</span>{{ ' ' }}
        <span>Cuenta el día en que la Aduana libera el paquete, no el de la compra.</span>{{ ' ' }}
        <span v-if="anyPenalty">
          Si podés esperar, hacé que la compra sin franquicia llegue en enero.
        </span>
      </template>
    </StepListItem>
  </StepList>
</template>

<script setup lang="ts">
import { computerLongDate, computerUsd } from '~/utils/computadoras'
import {
  FRANCHISE_MAX_SHIPMENTS,
  isSellerRegistryEnforced,
  type RegimeRules,
} from '~/utils/importRules'
import type { PcFranchiseUsed, PcImportPlan } from '~/utils/pcImport'

const props = defineProps<{
  plan: PcImportPlan
  rules: RegimeRules
  used: PcFranchiseUsed
}>()

const some = (test: (shipment: PcImportPlan['shipments'][number]) => boolean) =>
  props.plan.shipments.some(test)
/** Una compra que paga el IVA por unos dólares: conviene buscar otra marca del mismo modelo. */
const NEAR_CAP = 0.1
function overBy(shipment: PcImportPlan['shipments'][number]): number {
  const over = shipment.invoiceUsd - props.rules.usaIvaExemptionUsd
  // Con el registro de vendedores en vigencia, la más barata también lo pagaría.
  return registry.value &&
    shipment.franchise &&
    over > 0 &&
    over <= props.rules.usaIvaExemptionUsd * NEAR_CAP
    ? Math.ceil(over)
    : 0
}
const anyFree = computed(() => some(shipment => shipment.taxFree))
const anyPenalty = computed(() => some(shipment => !shipment.franchise))
const anyUsed = computed(() => props.plan.items.some(item => item.us.condition === 'used'))
const needsRegistry = computed(() =>
  some(
    shipment =>
      shipment.franchise &&
      !shipment.taxFree &&
      shipment.invoiceUsd <= props.rules.usaIvaExemptionUsd
  )
)
const registry = computed(() =>
  isSellerRegistryEnforced(new Date(), props.rules)
    ? null
    : computerLongDate(props.rules.sellerRegistryEnforcedFrom)
)
const apartUsd = computed(() =>
  props.plan.togetherUsd ? Math.round(props.plan.togetherUsd - props.plan.totalUsd) : 0
)
type Tip = 'apart' | 'cap' | 'registry' | 'used' | 'papers' | 'left'
const TITLES: Readonly<Record<Tip, string>> = {
  apart: 'Que viajen separadas',
  cap: 'Cuidá el tope de cada factura',
  registry: 'Preguntá si el vendedor está registrado',
  used: 'Lo usado, con devolución',
  papers: 'Mandá la factura y el pago',
  left: 'Lo que te queda de franquicia',
}
const tips = computed((): Tip[] => [
  ...(props.plan.shipments.length > 1 ? (['apart'] as const) : []),
  ...(anyFree.value ? (['cap'] as const) : []),
  ...(needsRegistry.value ? (['registry'] as const) : []),
  ...(anyUsed.value ? (['used'] as const) : []),
  'papers',
  'left',
])
const left = computed(() => ({
  shipments: Math.max(0, FRANCHISE_MAX_SHIPMENTS - props.used.envios - props.plan.franchises),
  usd: Math.max(0, props.rules.franchiseAnnualUsd - props.used.gastado - props.plan.franchiseUsd),
}))
</script>

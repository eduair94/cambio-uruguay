<!-- Lo que hace falta para abrir un rubro, igual en todas las zonas: permisos, local, equipos, y de dónde sale lo que vende. -->
<template>
  <div class="needs">
    <section>
      <h3 class="cu-block-title mb-3">Permisos</h3>
      <RowList stack>
        <RowItem
          v-for="permit in economia.permits"
          :key="permit.what"
          :href="permit.url"
          target="_blank"
          rel="noopener"
          icon="mdi-file-certificate-outline"
        >
          {{ permit.what }}
          <template #subtitle>{{ permit.who }}</template>
        </RowItem>
      </RowList>
    </section>
    <section>
      <h3 class="cu-block-title mb-3">El local y la gente</h3>
      <BulletList>
        <li>{{ economia.format }}.</li>
        <li>{{ economia.premises }}</li>
        <li>
          Tamaño: de {{ formatCount(economia.m2.low) }} a {{ formatCount(economia.m2.high) }} m².
        </li>
        <li>
          Trabajo del dueño: <span>{{ ownerWork }}</span
          >. Empleado en lo mismo ganaría {{ roughPesos(economia.owner.payUyu) }} nominales.
        </li>
        <li v-for="job in jobs" :key="job.role">
          <span>{{ job.role }}</span
          >: {{ roughPesos(job.nominalUyu) }} nominales por mes, el mínimo del laudo.
        </li>
        <li>
          Tarda unos {{ formatCount(economia.rampMonths) }} meses en llegar a vender lo normal.
        </li>
      </BulletList>
    </section>
    <section>
      <CollapsibleSection title="De dónde salen las ventas">
        <FactTable :headers="SALES" :items="sales" caption="Ventas de un mes" />
      </CollapsibleSection>
    </section>
    <section>
      <CollapsibleSection title="Los equipos, uno por uno">
        <FactTable :headers="EQUIPMENT" :items="equipment" caption="Equipos para abrir" />
      </CollapsibleSection>
    </section>
    <section class="needs__wide">
      <CollapsibleSection title="De dónde salen estos números">
        <BulletList>
          <li v-for="source in sources" :key="source.url">
            <a :href="source.url" target="_blank" rel="noopener" class="cu-link">{{
              source.label
            }}</a>
          </li>
        </BulletList>
      </CollapsibleSection>
    </section>
  </div>
</template>

<script setup lang="ts">
import { formatCount } from '~/utils/apiKeys'
import { NEGOCIO_COSTOS_SOURCES } from '~/utils/negocioCostos'
import { roughDollars, roughPesos } from '~/utils/negocioNichos'
import type { RubroEconomia } from '~/utils/negocioRentabilidad'

const props = defineProps<{ economia: RubroEconomia }>()

const jobs = computed(() => props.economia.staff.filter(({ count }) => count.mid > 0))
const ownerWork = computed(() => {
  const { role } = props.economia.owner
  return role.charAt(0).toLowerCase() + role.slice(1)
})
const SALES = [
  { key: 'what', title: 'Qué vende' },
  { key: 'units', title: 'Por mes', align: 'end' as const },
  { key: 'ticket', title: 'Cada uno', align: 'end' as const },
]
const sales = computed(() =>
  props.economia.drivers.map(({ what, units, ticketUyu }) => ({
    what,
    units: formatCount(units),
    ticket: `$\u00A0${formatCount(ticketUyu)}`,
  }))
)
const EQUIPMENT = [
  { key: 'what', title: 'Equipo' },
  { key: 'qty', title: 'Cantidad', align: 'end' as const },
  { key: 'price', title: 'Cada uno', align: 'end' as const },
]
const equipment = computed(() =>
  props.economia.equipment.map(({ what, qty, usd }) => ({
    what,
    qty: formatCount(qty),
    price: roughDollars(usd),
  }))
)
const sources = computed(() => [...props.economia.sources, ...NEGOCIO_COSTOS_SOURCES])
</script>

<style scoped>
.needs {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
@media (min-width: 960px) {
  .needs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .needs__wide {
    grid-column: 1 / -1;
  }
}
</style>

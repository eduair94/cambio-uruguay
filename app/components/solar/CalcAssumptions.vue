<!-- Los supuestos de la calculadora solar: qué son, de dónde salen y un campo para cambiarlos. -->
<template>
  <CollapsibleSection title="Qué suponemos, y cómo cambiarlo" icon="mdi-clipboard-list-outline">
    <p class="text-body-2 cu-measure mb-4">
      Ninguno de estos números lo sabe nadie de antemano. Si tenés uno mejor, ponelo: la cuenta de
      arriba cambia.
    </p>
    <ul class="cu-list-reset assumptions">
      <li v-for="row in ROWS" :key="row.id" class="assumption">
        <div>
          <strong :id="`supuesto-${row.id}`">{{ row.label }}</strong>
          <p class="text-body-2 text-medium-emphasis mt-0 mb-0">
            {{ row.why }}
            <a
              v-if="row.source"
              :href="solarSourceUrl(row.source)"
              target="_blank"
              rel="noopener"
              class="tool-link"
              :aria-label="`Fuente de: ${row.label}`"
              >Fuente</a
            >
          </p>
        </div>
        <DecimalField
          v-model="form.assumptions[row.id]"
          :suffix="row.suffix"
          density="compact"
          hide-details
          :aria-labelledby="`supuesto-${row.id}`"
        />
      </li>
      <li class="assumption">
        <div>
          <strong id="supuesto-dolar">Dólar</strong>
          <p class="text-body-2 text-medium-emphasis mt-0 mb-0">
            Vacío, usamos la mejor venta de hoy entre las casas de cambio:
            {{ formatUYU(usdToday) }}.
          </p>
        </div>
        <DecimalField
          v-model="form.usdUyu"
          prefix="$"
          density="compact"
          clearable
          hide-details
          aria-labelledby="supuesto-dolar"
        />
      </li>
    </ul>
  </CollapsibleSection>
</template>

<script setup lang="ts">
import { formatUYU } from '~/utils/format'
import { solarSourceUrl, type SolarAssumptions } from '~/utils/solarAssumptions'
import type { SolarForm } from '~/utils/solarForm'

const form = defineModel<SolarForm>({ required: true })
defineProps<{ usdToday: number }>()

interface Row {
  id: keyof SolarAssumptions
  label: string
  why: string
  suffix: string
  source?: string
}

const ROWS: readonly Row[] = [
  {
    id: 'irpfPct',
    label: 'IRPF sobre lo que paga UTE',
    why: 'Sin confirmar para 2026. El contrato de UTE prevé retener impuestos y una guía oficial de 2013 habla de 12 % a los hogares.',
    suffix: '%',
    source: 'guia-miem',
  },
  {
    id: 'afterContractPct',
    label: 'Lo que pagaría UTE después del año 10',
    why: 'El decreto obliga a comprar por 10 años. Para lo que sigue suponemos la mitad del precio de hoy.',
    suffix: '%',
    source: 'decreto-173',
  },
  {
    id: 'tariffGrowthPct',
    label: 'Suba de la tarifa por encima de la inflación',
    why: 'Suponemos que la luz sube igual que el resto de los precios.',
    suffix: '% anual',
  },
  {
    id: 'degradationPct',
    label: 'Desgaste de los paneles',
    why: 'La mediana medida en unos 2.000 casos.',
    suffix: '% anual',
    source: 'degradacion',
  },
  {
    id: 'maintenancePct',
    label: 'Mantenimiento',
    why: 'Limpieza, revisión y seguro. Es una suposición nuestra, sobre el precio del sistema.',
    suffix: '% anual',
  },
  {
    id: 'inverterYear',
    label: 'Cuándo se cambia el inversor',
    why: 'Suele durar menos que los paneles. Suposición nuestra.',
    suffix: 'año',
  },
  {
    id: 'inverterPct',
    label: 'Cuánto cuesta cambiarlo',
    why: 'Sobre el precio del sistema. Suposición nuestra.',
    suffix: '%',
  },
]
</script>

<style scoped>
.assumptions {
  display: grid;
  gap: 16px;
}

.assumption {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 9.5rem;
  gap: 16px;
  align-items: start;
}

@media (max-width: 599.98px) {
  .assumption {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
}
</style>

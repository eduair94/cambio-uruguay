<!-- Lo que se pierde o hay que revisar antes de cambiar una pieza por otra (`utils/pcBetter.ts`). -->
<template>
  <BulletList v-if="items.length" class="pc-watch">
    <li v-for="item in items" :key="item.id">
      <template v-if="item.id === 'normal'"
        >Es el precio de este aviso: lo normal es cerca de <b>{{ computerUsd(item.usd) }}</b
        >.</template
      >
      <template v-else-if="item.id === 'vram'"
        >Tiene menos memoria: {{ item.gb }} GB en vez de {{ item.from }} GB.</template
      >
      <template v-else-if="item.id === 'vram-base'"
        >Trae {{ item.gb }} GB de memoria: la <b translate="no">{{ item.name }}</b> se vende con
        <b>{{ item.sizes.join(' / ') }} GB</b>.</template
      >
      <template v-else-if="item.id === 'vram-ask'"
        >Preguntá cuánta memoria trae: se vende de <b>{{ item.sizes.join(' / ') }} GB</b>.</template
      >
      <template v-else-if="item.id === 'psu'"
        ><span v-if="item.cable"
          >Necesita una fuente de alimentación de {{ item.watts }} W o más, con un cable para la
          placa de video.</span
        ><span v-else
          >Necesita una fuente de alimentación de {{ item.watts }} W o más.</span
        ></template
      >
      <template v-else-if="item.id === 'dlss'"
        >No tiene DLSS ni CUDA, que son sólo de las NVIDIA RTX.</template
      >
      <template v-else-if="item.id === 'old'"
        >Es de {{ item.year }}: ya no recibe mejoras para juegos nuevos.</template
      >
      <template v-else-if="item.id === 'socket'">
        Va en una motherboard <b translate="no">{{ item.socket }}</b
        >: no entra en una <b translate="no">{{ item.from }}</b
        >.
        <template v-if="item.ddr5">Además usa memoria DDR5.</template>
      </template>
      <template v-else-if="item.id === 'board'"
        >Necesita otra motherboard, aunque el socket se llame igual.</template
      >
      <template v-else-if="item.id === 'chipset'"
        >No entra en todas las motherboards de ese socket: buscá la tuya en la lista del
        fabricante.</template
      >
      <template v-else-if="item.id === 'bios'"
        >Algunas motherboards necesitan actualizar la BIOS para reconocerlo.</template
      >
      <template v-else-if="item.id === 'graphics'"
        >No da imagen solo: necesita una placa de video.</template
      >
      <template v-else-if="item.id === 'graphics-less'"
        >Sus gráficos integrados rinden bastante menos: para jugar necesita una placa de
        video.</template
      >
      <template v-else-if="item.id === 'cooler'"
        >El aviso no dice que traiga cooler: sumalo a la cuenta.</template
      >
      <template v-else-if="item.id === 'speed'"
        >Puede ser más lento: compará la generación PCIe de los dos.</template
      >
      <template v-else>Va en un conector M.2: fijate que tu motherboard lo tenga.</template>
    </li>
  </BulletList>
</template>

<script setup lang="ts">
import { computerUsd } from '~/utils/computadoras'
import type { PcWatch } from '~/utils/pcBetter'

defineProps<{ items: readonly PcWatch[] }>()
</script>

<style scoped>
.pc-watch {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
</style>

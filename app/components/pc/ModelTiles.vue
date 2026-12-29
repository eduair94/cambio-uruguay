<!-- Los modelos de una pieza, con su foto, cuántos hay a la venta y desde cuánto. -->
<template>
  <PhotoTiles
    v-slot="{ item }"
    :items="tiles"
    :icon="PC_ROLE_ICON[piece.role]"
    :visible="visible"
    :more-label="moreLabel"
    :eager="eager"
    :heading="heading"
    proper
    whole
    data-testid="pc-model-tiles"
  >
    <strong class="photo-tiles__figure">{{ item.adverts }}</strong>
    <span v-if="item.newCount && item.usedCount" class="photo-tiles__meta">
      {{ item.newCount }} {{ pcNewWord(piece, item.newCount) }}
      <span class="photo-tiles__dot">·</span>{{ ' ' }}
      <span class="photo-tiles__line"
        >{{ item.usedCount }} {{ pcUsedWord(piece, item.usedCount) }}</span
      >
    </span>
    <span v-else class="photo-tiles__meta">{{
      pcCapital(item.newCount ? pcNewWord(piece, item.newCount) : pcUsedWord(piece, item.usedCount))
    }}</span>
    <span class="photo-tiles__meta">
      <template v-if="item.from"
        >Desde <b class="text-no-wrap">{{ item.from }}</b></template
      >
      <template v-else>Sin un precio claro</template>
    </span>
    <span v-if="item.score" class="photo-tiles__meta">Rendimiento {{ item.score }} de 100</span>
    <span v-if="item.beaten" class="photo-tiles__meta model-tile__beaten"
      >Hay algo mejor por ese precio</span
    >
  </PhotoTiles>
</template>

<script setup lang="ts">
import { computerUsd } from '~/utils/computadoras'
import { PC_ROLE_ICON } from '~/utils/pcBuilder'
import {
  pcAdverts,
  pcCapital,
  pcModelIn,
  pcModelPath,
  pcNewWord,
  pcUsedWord,
  type PcModelRow,
  type PcPiece,
} from '~/utils/pcModels'

const props = withDefaults(
  defineProps<{
    piece: PcPiece
    models: readonly PcModelRow[]
    /** El filtro de estado: con «Usado» las cifras son sólo de las usadas. */
    estado?: string
    visible?: number
    moreLabel?: string
    eager?: number
    heading?: 'h3' | 'h4'
  }>(),
  { estado: '', visible: undefined, moreLabel: 'Ver los demás', eager: 0, heading: 'h3' }
)
const localePath = useLocalePath()

const tiles = computed(() =>
  props.models.map(row => {
    const state = pcModelIn(row, props.estado)
    const only = (value: 'nuevo' | 'usado') => !props.estado || props.estado.includes(value)
    return {
      key: row.key,
      title: row.name,
      href: localePath(pcModelPath(row.key)!),
      photo: row.photo,
      alt: row.label,
      adverts: pcAdverts(state.count),
      newCount: only('nuevo') ? row.new.count : 0,
      usedCount: only('usado') ? row.used.count : 0,
      from: state.fromUsd === null ? null : computerUsd(state.fromUsd),
      score: row.score,
      beaten: state.beaten,
    }
  })
)
</script>

<style scoped>
.model-tile__beaten {
  color: var(--cu-success-ink);
  font-weight: 600;
}
</style>

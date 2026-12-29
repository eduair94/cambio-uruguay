<!-- Las ocho piezas de una PC con cuántos avisos tienen hoy, cada una con su foto y a sus modelos. -->
<template>
  <ul class="piece-grid cu-list-reset" data-testid="pc-piece-grid" @click="onLinkClick">
    <li v-for="piece in pieces" :key="piece.role">
      <a
        :href="localePath(piece.path)"
        class="cu-surface piece-tile"
        :aria-current="piece.role === current ? 'page' : undefined"
      >
        <span class="piece-tile__photo">
          <DirectoryCardImage :src="piece.photo" alt="" :icon="PC_ROLE_ICON[piece.role]" whole />
        </span>
        <span class="piece-tile__name">{{ PC_ROLE_PLURAL[piece.role] }}</span>
        <span class="piece-tile__count">{{ pcAdverts(piece.count) }}</span>
      </a>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { PC_ROLE_ICON, PC_ROLE_PLURAL, type PcRole } from '~/utils/pcBuilder'
import { pcAdverts, type PcPieceTile } from '~/utils/pcModels'
import { createSpaLinkHandler } from '~/utils/spaLinks'

defineProps<{ pieces: readonly PcPieceTile[]; current?: PcRole }>()
const localePath = useLocalePath()
const onLinkClick = createSpaLinkHandler(path => navigateTo(path))
</script>

<style scoped>
.piece-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--cu-space-3);
}
@media (min-width: 600px) {
  .piece-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.piece-tile {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: var(--cu-space-3);
  align-items: center;
  align-content: center;
  height: 100%;
  padding: var(--cu-space-3);
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s ease-out;
}
.piece-tile:hover,
.piece-tile[aria-current] {
  border-color: rgba(var(--v-theme-primary), 0.6);
  color: var(--cu-primary-ink);
}
.piece-tile__photo {
  grid-row: 1 / 3;
  width: 64px;
  height: 64px;
  overflow: hidden;
  border-radius: var(--cu-radius-sm);
  background: rgba(var(--v-theme-on-surface), 0.06);
  color: var(--cu-primary-ink);
}
.piece-tile__name {
  font-size: var(--cu-font-list);
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.piece-tile__count {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-label);
  line-height: 1.4;
}
@media (max-width: 599.98px) {
  /* El nombre toma el renglón entero: al lado del ícono «Procesadores» no entra. */
  .piece-tile > .piece-tile__name {
    grid-row: 2;
    grid-column: 1 / -1;
  }
  .piece-tile > .piece-tile__count {
    grid-row: 1;
    grid-column: 2;
    text-align: end;
  }
  .piece-tile > .piece-tile__photo {
    grid-row: 1;
    width: 48px;
    height: 48px;
  }
}
</style>

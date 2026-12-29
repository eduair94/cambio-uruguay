<!--
  «¿Corre tu juego?» de la ficha de una computadora: se busca un juego y dice si lo que declara el
  aviso llega a sus requisitos, con el porqué y los requisitos adentro de cada renglón. Se pide desde
  el navegador: los requisitos cambian aparte del aviso.
-->
<template>
  <section data-testid="pc-games">
    <h2 class="cu-block-title mb-1">¿Corre tu juego?</h2>
    <p class="text-body-2 text-medium-emphasis mb-4">
      Comparamos lo que declara el aviso con los requisitos que publica cada juego. Es una
      estimación: no dice a cuántos cuadros por segundo ni mira el espacio en disco.
    </p>
    <VTextField
      v-model="games.search.value"
      label="Buscar un juego"
      placeholder="Ej.: Resident Evil 4"
      prepend-inner-icon="mdi-magnify"
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
      class="game-check__search mb-4"
      data-testid="pc-games-search"
      @click:clear="games.search.value = ''"
    />
    <div aria-live="polite" :aria-busy="games.pending.value">
      <VSkeletonLoader v-if="!games.status.value" type="list-item@4" />
      <p v-else-if="!games.items.value.length" class="text-body-1 mb-0">{{ games.empty.value }}</p>
      <VExpansionPanels v-else data-testid="pc-games-list">
        <VExpansionPanel v-for="game in games.items.value" :key="game.slug" :value="game.slug">
          <VExpansionPanelTitle>
            <span class="game-check__row">
              <span class="game-check__name notranslate" translate="no">{{ game.name }}</span>
              <VChip
                v-if="game.verdict"
                size="small"
                label
                variant="tonal"
                :color="STATE_COLOR[game.verdict.state]"
                :prepend-icon="STATE_ICON[game.verdict.state]"
                :data-state="game.verdict.state"
                >{{ PC_GAME_STATE_LABEL[game.verdict.state] }}</VChip
              >
            </span>
          </VExpansionPanelTitle>
          <VExpansionPanelText>
            <div v-if="game.verdict" class="game-check__reason">
              <span>{{ pcGameReason(game.verdict).text }}</span>
              <VChip
                v-for="part in pcGameReason(game.verdict).parts"
                :key="part"
                size="small"
                variant="outlined"
                label
                >{{ part }}</VChip
              >
            </div>
            <div v-if="game.verdict?.uncompared.length" class="game-check__reason">
              <span>El juego no lo escribe de un modo comparable:</span>
              <VChip
                v-for="part in game.verdict.uncompared"
                :key="part"
                size="small"
                variant="outlined"
                label
                >{{ PC_GAME_PART_LABEL[part] }}</VChip
              >
            </div>
            <FactTable
              caption="Requisitos del juego"
              :headers="HEADERS"
              :items="pcGameRequirementRows(game)"
            />
            <div class="cu-actions mt-4">
              <VBtn
                variant="outlined"
                :to="localePath({ path: COMPUTADORAS_PATH, query: { juego: game.slug } })"
              >
                Ver computadoras que lo corren
              </VBtn>
              <VBtn
                variant="text"
                :href="game.url"
                target="_blank"
                rel="nofollow noopener"
                append-icon="mdi-open-in-new"
              >
                {{ game.source === 'steam' ? 'Requisitos en Steam' : 'Requisitos oficiales' }}
              </VBtn>
            </div>
          </VExpansionPanelText>
        </VExpansionPanel>
      </VExpansionPanels>
    </div>
    <VBtn
      v-if="!closed"
      variant="tonal"
      color="link"
      prepend-icon="mdi-creation"
      class="mt-4"
      :to="askTo"
      data-testid="pc-games-ask"
    >
      Preguntarle a la IA
    </VBtn>
  </section>
</template>

<script setup lang="ts">
import { assistantLink } from '~/utils/assistantPrompt'
import { COMPUTADORAS_PATH, computerAvisoPath } from '~/utils/computadoras'
import {
  PC_GAME_PART_LABEL,
  PC_GAME_STATE_LABEL,
  pcGameReason,
  pcGameRequirementRows,
  type PcGameState,
} from '~/utils/pcGames'

const props = defineProps<{
  slug: string
  /** Un aviso que ya no se ofrece: el asistente sólo mira lo publicado. */
  closed?: boolean
}>()

const STATE_COLOR: Record<PcGameState, string | undefined> = {
  rec: 'success',
  min: 'info',
  no: 'warning',
  unknown: undefined,
}
const STATE_ICON: Record<PcGameState, string> = {
  rec: 'mdi-check-all',
  min: 'mdi-check',
  no: 'mdi-close',
  unknown: 'mdi-help',
}
const HEADERS = [
  { key: 'part', title: 'Pieza' },
  { key: 'min', title: 'Mínimo' },
  { key: 'rec', title: 'Recomendado' },
]

const localePath = useLocalePath()
const games = usePcGames(() => props.slug)
onMounted(games.start)

const askTo = computed(() => {
  const game = games.search.value?.trim() || 'Resident Evil 4'
  const page = `https://cambio-uruguay.com${computerAvisoPath(props.slug)}`
  return localePath(assistantLink(`¿Esta computadora corre ${game}? ${page}`, 'computadoras'))
})
</script>

<style scoped>
.game-check__search {
  max-width: 420px;
}
.game-check__row {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  padding-inline-end: 12px;
}
.game-check__name {
  min-width: 0;
  overflow-wrap: anywhere;
}
.game-check__reason {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
</style>

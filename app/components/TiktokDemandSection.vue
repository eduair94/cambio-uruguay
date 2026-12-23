<template>
  <section>
    <h2 class="cu-block-title mb-2">Lo que se habla en TikTok</h2>
    <p class="text-body-2 text-medium-emphasis mb-3">
      Temas de los videos de las cuentas uruguayas que sigue el sitio, agrupados y comparados contra
      el índice propio. TikTok muestra de qué habla la gente semanas antes que Search Console. Los
      videos los lee la OMEN 15 y los agrupa el job <code>currency-tiktok-demand</code> los
      domingos. <strong>No publica nada</strong>: una cifra de un video se verifica antes de
      escribirla, y en una página se cita poco y con enlace.
    </p>
    <VAlert v-if="!queue" type="info" variant="tonal" density="compact" class="mb-8">
      Todavía no hay cola. {{ hint }}
    </VAlert>
    <template v-else>
      <p class="text-caption mb-2">
        {{ queue.asOf }} · {{ formatNumber(queue.videos, 0) }} videos de los últimos
        {{ queue.windowDays }} días, {{ formatNumber(queue.relevant, 0) }} con un tema del sitio.
        Última lectura de la OMEN 15: {{ collectorDate }}.
        <template v-if="failedChannels.length">
          Sin leer: {{ failedChannels.join(', ') }}.
        </template>
      </p>
      <VTable v-if="queue.items.length" density="compact" class="mb-8 cu-mobile-cards">
        <thead>
          <tr>
            <th>Tema</th>
            <th>Veredicto</th>
            <th class="text-right">Cobertura</th>
            <th class="text-right">Alcance</th>
            <th>Evidencia</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in queue.items" :key="item.query">
            <td data-label="" class="gsc-subject">
              {{ item.query }}
              <div class="text-caption text-medium-emphasis">{{ item.label }}</div>
            </td>
            <td data-label="Veredicto">
              <VChip size="x-small" variant="tonal" :color="VERDICT_COLOR[item.verdict]">
                {{ VERDICT_LABEL[item.verdict] }}
              </VChip>
            </td>
            <td data-label="Cobertura" class="text-right">
              <NuxtLink v-if="item.bestPath" :to="item.bestPath" :title="item.bestPath">
                {{ scPercent(item.coverage, 0) }}
              </NuxtLink>
              <span v-else class="text-medium-emphasis">—</span>
            </td>
            <td data-label="Alcance" class="text-right">
              {{ formatNumber(item.plays, 0) }} rep.
              <div class="text-caption text-medium-emphasis">
                {{ formatNumber(item.saves, 0) }} guardados · {{ item.channels.length }}
                {{ item.channels.length === 1 ? 'cuenta' : 'cuentas' }}
              </div>
            </td>
            <td data-label="Evidencia" class="text-caption">
              <div v-for="video in item.videos.slice(0, 2)" :key="video.url">
                <a :href="video.url" target="_blank" rel="noopener nofollow">@{{ video.handle }}</a>
                · {{ video.publishedAt }} · {{ video.caption }}
              </div>
              <div v-for="claim in item.claims.slice(0, 2)" :key="claim.url + claim.text">
                «{{ claim.text }}» {{ claimStamp(claim.second) }}
              </div>
              <div v-if="item.searches.length" class="text-medium-emphasis">
                TikTok sugiere: {{ item.searches.slice(0, 3).join(' · ') }}
              </div>
            </td>
          </tr>
        </tbody>
      </VTable>
      <VAlert v-else type="warning" variant="tonal" density="compact" class="mb-8">
        La cola guardada no tiene temas: los videos leídos no tocan ninguna temática del sitio o el
        análisis no contestó.
      </VAlert>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatNumber } from '~/utils/format'
import { scPercent } from '~/utils/searchConsole'
import {
  claimStamp,
  VERDICT_COLOR,
  VERDICT_LABEL,
  type TiktokDemandMeta,
  type TiktokDemandQueue,
} from '~/utils/tiktokDemand'

const props = defineProps<{
  queue: TiktokDemandQueue | null
  collector: Pick<TiktokDemandMeta, 'lastRunAt' | 'channels'> | null
  hint?: string
}>()

const collectorDate = computed(() => {
  const at = props.collector?.lastRunAt ?? props.queue?.collectorLastRunAt
  return at ? new Date(at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'nunca'
})

const failedChannels = computed(() =>
  (props.collector?.channels ?? []).filter(c => c.failure).map(c => `@${c.handle}`)
)
</script>

<template>
  <ul v-if="shown.length" class="reddit-quotes cu-list-reset">
    <li v-for="(q, i) in shown" :key="i">
      <a
        :href="q.permalink"
        target="_blank"
        rel="noopener noreferrer nofollow"
        :class="q.polarity < 0 ? 'q-neg' : 'q-pos'"
      >
        <VChip
          size="small"
          variant="tonal"
          :color="q.polarity < 0 ? 'error' : 'success'"
          label
          class="mb-2"
          >{{ q.polarity < 0 ? 'Negativa' : 'Positiva' }}</VChip
        >
        <span class="q-text"
          ><span class="q-mark">“</span>{{ q.text }}<span class="q-mark">”</span></span
        >
        <span class="q-meta">
          r/{{ q.sub }} · {{ formatIsoDay(q.date)
          }}<template v-if="showVotes">
            · {{ q.score }} {{ q.score === 1 ? 'voto' : 'votos' }}</template
          >
        </span>
      </a>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { RedditQuote } from '~/composables/useRedditSentiment'
import { formatIsoDay } from '~/utils/format'

const props = withDefaults(
  defineProps<{
    quotes: readonly RedditQuote[]
    /** How many quotes to show. */
    max?: number
    /** Show the upvote count alongside sub + date. */
    showVotes?: boolean
  }>(),
  { max: 3, showVotes: false }
)

const shown = computed(() => (props.quotes ?? []).slice(0, Math.max(0, props.max)))
</script>

<style scoped>
.reddit-quotes {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.reddit-quotes a {
  display: block;
  font-size: 0.78rem;
  line-height: 1.5;
  text-decoration: none;
  border-radius: 8px;
  padding: 6px 8px;
  background: rgba(var(--v-border-color), 0.08);
  color: rgb(var(--v-theme-on-surface));
  opacity: 0.92;
  /* Reddit text is user-written: URLs and long tokens must never widen the card. */
  overflow-wrap: anywhere;
}
.reddit-quotes a:hover,
.reddit-quotes a:focus-visible {
  background: rgba(var(--v-theme-primary), 0.1);
  opacity: 1;
}
.q-text {
  display: block;
}
.q-mark {
  opacity: 0.45;
}
.q-meta {
  display: block;
  font-size: 0.75rem;
  opacity: 0.7;
  margin-top: 3px;
}
</style>

<!-- What can be checked about the end of a project: the state in the source, its site, its last news. -->
<template>
  <ul class="idea-signals cu-list-reset">
    <li v-for="signal in signals" :key="signal.icon">
      <VIcon :icon="signal.icon" size="22" color="primary" aria-hidden="true" />
      <span>
        {{ signal.text }}
        <a
          v-if="signal.link"
          :href="signal.link.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          >{{ signal.link.label }}</a
        >
      </span>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { ideaSignals, type IdeaPage } from '~/utils/ideaPage'

const props = defineProps<{ idea: IdeaPage }>()
const signals = computed(() => ideaSignals(props.idea))
</script>

<style scoped>
.idea-signals {
  display: grid;
  gap: var(--cu-space-3);
  max-width: var(--cu-measure);
}
.idea-signals li {
  display: flex;
  gap: var(--cu-space-3);
  line-height: 1.55;
}
.idea-signals .v-icon {
  flex: none;
}
.idea-signals span {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>

<!--
  The rows of `RowList`, for the blocks the layout draws on every page: same frame, 48px rows and
  chevron, but plain anchors. A `RowItem` is a VListItem (several component instances per link,
  hydrated on every page); here a row is an `<a>`, and the `<nav>` around it navigates with one
  `createSpaLinkHandler` (utils/spaLinks.ts).

  With `visible`, the links past that number fold inside the SAME frame, under a last row that opens
  them. They are in the server's HTML either way, so a search engine reads them.

    <LinkRows :items="rows" :visible="6" :more-label="t('verMas')" @pick="track" />
-->
<template>
  <div class="link-rows">
    <LinkRowList :items="shown" :stack="stack" @pick="emit('pick', $event)" />
    <CollapsibleSection v-if="folded.length" :title="moreLabel">
      <LinkRowList :items="folded" :stack="stack" @pick="emit('pick', $event)" />
    </CollapsibleSection>
  </div>
</template>

<script setup lang="ts">
import type { LinkRow } from '~/utils/linkRows'

const props = withDefaults(
  defineProps<{
    items: readonly LinkRow[]
    /** How many stay in sight; the rest fold. Without it, all of them. */
    visible?: number
    /** The label of the row that opens the rest. */
    moreLabel?: string
    /** One per line at any width: for a block that is already in columns. */
    stack?: boolean
  }>(),
  { visible: undefined, moreLabel: '', stack: false }
)
const emit = defineEmits<{ pick: [item: LinkRow] }>()

const shown = computed(() => props.items.slice(0, props.visible))
const folded = computed(() => (props.visible === undefined ? [] : props.items.slice(props.visible)))
</script>

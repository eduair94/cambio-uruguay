<!--
  A text stored as one string, drawn in small pieces (`utils/prose.ts`): a line is a paragraph and the
  lines that start with «- » are a list, each with its «Label:» in bold.

    <ProseText :text="faq.answer" class="text-body-2 mb-3" />

  A text of one line is the <p> it always was. With more, the root is a <div>, so the class still puts
  the size, the color and the margin of the whole.
-->
<template>
  <p v-if="pieces.length < 2 && pieces[0]?.type !== 'list'">
    {{ text }}<template v-if="$slots.default">{{ ' ' }}<slot /></template>
  </p>
  <div v-else class="prose-text">
    <template v-for="(piece, index) in pieces" :key="index">
      <p v-if="piece.type === 'text'">{{ piece.text }}</p>
      <BulletList v-else>
        <li v-for="(item, line) in piece.items" :key="line">
          <strong v-if="item.label">{{ item.label }}</strong
          >{{ item.label ? ' ' : '' }}{{ item.text }}
        </li>
      </BulletList>
    </template>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { parseProse } from '~/utils/prose'

const props = defineProps<{ text: string }>()

const pieces = computed(() => parseProse(props.text))
</script>

<style scoped>
/* The pieces of one answer sit closer than two paragraphs of the page. */
.prose-text > :deep(*) {
  margin-block: 0;
}
.prose-text > :deep(* + *) {
  margin-block-start: 0.75rem;
}
</style>

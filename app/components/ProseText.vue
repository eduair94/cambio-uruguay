<!--
  A text stored as one string, drawn in small pieces (`utils/prose.ts`): a line is a paragraph and the
  lines that start with «- » are a list, each with its «Label:» in bold.

    <ProseText :text="faq.answer" class="text-body-2 mb-3" />

  A text of one line is the <p> it always was. With more, the root is a <div>, so the class still puts
  the size, the color and the margin of the whole.

  `label` is a bold start on the first line: <ProseText label="Ojo:" :text="route.caveat" />.

  Without `text` it takes its pieces from the slot, for a paragraph of a template with links or figures:

    <ProseText class="mb-4">
<p>…</p>
<BulletList>
<li>…</li>
</BulletList>
</ProseText>

  `html` is for the older catalogues that write <strong> and <a> inside the string. Only text of this
  repo, never what a visitor or another site wrote.
-->
<template>
  <!-- eslint-disable vue/no-v-html -->
  <p v-if="single && html && !label" v-html="text" />
  <p v-else-if="single">
    <template v-if="label"
      ><strong>{{ label }}</strong
      >{{ ' ' }}</template
    ><span v-if="html" v-html="text" /><template v-else>{{ shown }}</template
    ><template v-if="$slots.default">{{ ' ' }}<slot /></template>
  </p>
  <div v-else class="prose-text">
    <template v-for="(piece, index) in pieces" :key="index">
      <template v-if="piece.type === 'text'">
        <p v-if="html && !(label && index === 0)" v-html="piece.text" />
        <p v-else>
          <template v-if="label && index === 0"
            ><strong>{{ label }}</strong
            >{{ ' ' }}</template
          ><span v-if="html" v-html="piece.text" /><template v-else>{{ piece.text }}</template>
        </p>
      </template>
      <BulletList v-else>
        <li v-for="(item, line) in piece.items" :key="line">
          <template v-if="item.label"
            ><strong>{{ item.label }}</strong
            >{{ ' ' }}</template
          >
          <span v-if="html" v-html="item.text" />
          <template v-else>{{ item.text }}</template>
        </li>
      </BulletList>
    </template>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { glueFigures } from '~/utils/ogCardText'
import { parseProse } from '~/utils/prose'

const props = defineProps<{ text?: string; label?: string; html?: boolean }>()

/** Figures stay whole. Not in `html`, where a gap can sit inside a tag. */
const shown = computed(() => (props.html ? (props.text ?? '') : glueFigures(props.text)))
const pieces = computed(() => parseProse(shown.value))
const single = computed(
  () => props.text !== undefined && pieces.value.length < 2 && pieces.value[0]?.type !== 'list'
)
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

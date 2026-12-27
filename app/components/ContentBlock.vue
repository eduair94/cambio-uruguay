<!--
  One block of a text stored as data (`utils/contentBlocks.ts`), drawn with the site's own piece for
  it: the articles of /actualidad, the guides and the pages of `contenido/paginas`.

    <ContentBlock v-for="(block, i) in section.blocks" :key="i" :block="block" />

  A block this build does not know draws nothing: a text published without a build may be read by a
  worker of the previous one (docs/app/CONTENIDO_SIN_BUILD.md).
-->
<template>
  <template v-if="block.type === 'text'">
    <p v-for="(paragraph, index) in block.text.split(/\n{2,}/)" :key="index">
      <RichText :text="paragraph" />
    </p>
  </template>

  <ul v-else-if="block.type === 'list'">
    <li v-for="(item, index) in block.items" :key="index"><RichText :text="item" /></li>
  </ul>

  <StepList v-else-if="block.type === 'steps'">
    <StepListItem
      v-for="(step, index) in block.steps"
      :key="index"
      :n="index + 1"
      :title="step.title"
      :title-tag="block.headings === false ? 'span' : 'h3'"
    >
      <RichText :text="step.text" />
    </StepListItem>
  </StepList>

  <FactTable
    v-else-if="block.type === 'table'"
    :headers="headers"
    :items="rows"
    :caption="block.caption"
  >
    <template
      v-for="(header, column) in headers"
      :key="header.key"
      #[`item.${header.key}`]="{ value }"
    >
      <span :class="{ 'font-weight-medium': column === 0 }"
        ><RichText :text="String(value)"
      /></span>
    </template>
  </FactTable>

  <KeyNote
    v-else-if="block.type === 'note'"
    :tone="block.tone"
    :icon="block.icon ?? NOTE_ICONS[block.tone]"
    :label="block.label"
    :title="block.title"
  >
    <RichText :text="block.text" />
  </KeyNote>

  <StatRow v-else-if="block.type === 'stats'" :stats="block.stats" />

  <PhotoTiles v-else-if="block.type === 'cards'" :items="cards" />

  <NormCard
    v-else-if="block.type === 'norm'"
    :headline="block.headline"
    :detail="block.detail"
    :quote="block.quote"
    :article="block.article"
    :url="block.url"
  />

  <ActualidadCostCalculator v-else-if="block.type === 'calculator'" :rows="block.rows" />

  <LazyShelterHelpLines v-else-if="block.type === 'component' && block.name === 'shelter-lines'" />
</template>

<script setup lang="ts">
import type { BlockTone, ContentBlock } from '~/utils/contentBlocks'

const props = defineProps<{ block: ContentBlock }>()
const localePath = useLocalePath()

const NOTE_ICONS: Record<BlockTone, string> = {
  primary: 'mdi-lightbulb-on-outline',
  info: 'mdi-information-outline',
  warning: 'mdi-alert-outline',
  success: 'mdi-check-circle-outline',
  error: 'mdi-alert-octagon-outline',
}

const cards = computed(() =>
  props.block.type === 'cards'
    ? props.block.cards.map(({ to, image, ...card }, index) => ({
        ...card,
        key: `${index}-${card.title}`,
        href: to ? localePath(to) : null,
        photo: image,
      }))
    : []
)
const headers = computed(() =>
  props.block.type === 'table'
    ? props.block.headers.map((header, index) => ({ ...header, key: `c${index}` }))
    : []
)
const rows = computed(() =>
  props.block.type === 'table'
    ? props.block.rows.map(row => Object.fromEntries(row.map((cell, index) => [`c${index}`, cell])))
    : []
)
</script>

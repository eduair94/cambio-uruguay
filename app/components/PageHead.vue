<!--
  The head that opens a page: an optional eyebrow chip, the h1, the lead and whatever follows them
  (a feed link, a search form), with the share button in its corner. One component so the gaps are decided once.

    <PageHead eyebrow="GLOSARIO" icon="mdi-book-alphabet" title="Glosario financiero">
      Definiciones claras de los términos del dólar…
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      <template #after>…</template>
    </PageHead>

  Why it exists (owner, /buscar, 2026-12-17): eighteen pages wrote this head by hand, each with its
  own `py-md-10`/`py-md-12`, and on a desktop the h1 kept the 0.67em a browser gives it, which
  does not collapse against an inline chip. Measured in production at 1287 px: 40 px above the
  chip, 48 px from the chip to the title it announces, a 48 px title and 40 px under the form —
  272 px of head for 136 px of content. Here the layout owns the top (DESIGN.md, «The Layout Owns
  The Top Rule»), the chip sits 12 px over its title, the lead 12 px under it, anything after
  16 px below, and the head ends 24 px (32 from 960 px) above the page.
  A centred lead keeps a measure of 68ch; one aligned to the start fills the column.
-->
<template>
  <header
    class="page-head"
    :class="[`page-head--${align}`, { 'page-head--share-title': $slots.share && !eyebrow }]"
  >
    <!-- On the eyebrow's line, or on the title's when there is no eyebrow: the title then leaves it
         room on a phone (the button covered «¿Chevrolet Onix o Hyundai HB20?»). -->
    <div v-if="$slots.share" class="page-head__share"><slot name="share" /></div>
    <VChip v-if="eyebrow" class="page-head__eyebrow" color="primary" size="small" variant="tonal">
      <VIcon v-if="icon" start size="small">{{ icon }}</VIcon>
      {{ eyebrow }}
    </VChip>
    <h1 :id="titleId" class="page-head__title cu-page-title" tabindex="-1">
      <slot name="title">{{ title }}</slot>
    </h1>
    <p v-if="$slots.default" class="page-head__lead cu-lead cu-ink-soft" :class="leadClass">
      <slot />
    </p>
    <div v-if="$slots.after" class="page-head__after">
      <slot name="after" />
    </div>
  </header>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    /** The h1's text; the `title` slot wins when the title needs markup. */
    title?: string
    /** The chip over the title. One per page at most (DESIGN.md, «The One Eyebrow Rule»). */
    eyebrow?: string
    /** An mdi icon for the chip. */
    icon?: string
    /** `center` for index pages, `start` for tools and results that read down the left edge. */
    align?: 'center' | 'start'
    /** Extra classes for the lead (the speakable selector some pages declare, `cu-links`). */
    leadClass?: string | string[]
    /** The h1's id, for a skip link or an aria-labelledby. */
    titleId?: string
  }>(),
  { title: '', eyebrow: '', icon: '', align: 'center', leadClass: '', titleId: undefined }
)
</script>

<style scoped>
.page-head {
  position: relative;
  display: flex;
  flex-direction: column;
  padding-block: 0;
  margin-bottom: var(--cu-block-gap);
}
.page-head--center {
  align-items: center;
  text-align: center;
}
.page-head--start {
  align-items: flex-start;
}

/* Every gap is the next element's top margin, so a head without a chip or a lead keeps the same
   rhythm and nothing inherits the browser's 0.67em or 1em. */
.page-head__title,
.page-head__lead {
  margin: 0;
}
.page-head__title {
  max-width: 28ch;
}
.page-head__title:focus {
  outline: none;
}
.page-head__eyebrow + .page-head__title {
  margin-top: var(--cu-space-3);
}
.page-head__lead {
  margin-top: var(--cu-space-3);
  text-wrap: pretty;
}
/* Centred text keeps its measure: the gap is even on both sides (textWidth.test.ts). */
.page-head--center .page-head__lead {
  max-width: 68ch;
  margin-inline: auto;
}
/* 44px of touch over the 24px chip and its 12px gap: 8px up, it ends where the title starts. */
.page-head__share {
  position: absolute;
  top: -8px;
  inset-inline-end: 0;
}
.page-head__after {
  margin-top: var(--cu-space-4);
}
.page-head--center .page-head__after {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.page-head--start .page-head__after {
  align-self: stretch;
}

@media (max-width: 959px) {
  .page-head--share-title .page-head__title {
    padding-inline-end: 52px;
  }
  .page-head--share-title.page-head--center .page-head__title {
    padding-inline-start: 52px;
  }
}
/* From 600px the button carries its label (113px). In a wide column the title never reaches it; beside
   a photo or the ad rail it did (Suzuki Swift at 1280px, 26/12/2026). */
@media (min-width: 600px) {
  .page-head--share-title.page-head--start .page-head__title {
    max-width: min(28ch, calc(100% - 128px));
    padding-inline-end: 0;
  }
}
@media (min-width: 960px) {
  .page-head {
    padding-top: var(--cu-space-4);
  }
  .page-head__share {
    top: calc(var(--cu-space-4) - 8px);
  }
}
</style>

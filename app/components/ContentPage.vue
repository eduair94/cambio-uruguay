<!--
  An editorial page: everything around the body, from one object.

    <template>
      <ContentPage :page="RENEWAL_PAGE">
        <template #lead>Sacás una audiencia… <strong>{{ price }}</strong>.</template>
        <PageSection id="paso-a-paso" title="El trámite, en cuatro pasos">
          <StepList :steps="RENEWAL_STEPS" />
        </PageSection>
      </ContentPage>
    </template>
    <script setup lang="ts">
    import { RENEWAL_PAGE } from '~/utils/idCardRenewal'
    </script>

  It writes the head (title, description, canonical, social card, JSON-LD), the breadcrumb when the
  page has a parent, the h1 with the share button in its corner, and at the foot the questions,
  «Seguí por acá» and the sources. The page writes its sections. `utils/contentPage.ts` says what goes
  in the object and checks it.

  Any component goes in the body. Three slots replace a part of the frame when the page needs its
  own, and the head tags and the structured data stay written either way:

    #head   the whole head: a hero, a tool with its result. It has to carry the page's only h1.
    #faq    how the questions are drawn (`items`). Their heading, their ad and their JSON-LD stay.
    #foot   everything after the body, to add a block or change the order. The page then places
            `FaqSection`, `PageNextSteps` and `PageSources` itself.

  Inside an element with the class `page-free` (or `<PageSection free>`) the text rules below do not
  apply: a component with a layout of its own arrives untouched.

  Recipe with every step of a new page: docs/app/PAGINAS_DE_CONTENIDO.md.
-->
<template>
  <VContainer class="content-page">
    <VBreadcrumbs v-if="page.parents?.length" :items="crumbs" class="px-0 pb-2" />
    <slot name="head">
      <PageHead align="start" :eyebrow="page.eyebrow" :icon="page.icon" :title="page.h1">
        <slot name="lead">{{ page.lead }}</slot>
        <template #share><ShareButtons corner :url="canonicalUrl" /></template>
        <template v-if="$slots.after" #after><slot name="after" /></template>
      </PageHead>
    </slot>

    <slot />

    <slot name="foot">
      <FaqSection
        v-if="questions.length"
        :items="questions"
        heading="Preguntas frecuentes"
        class="cu-gap-below"
      >
        <slot name="faq" :items="questions"><FaqPanels :items="questions" /></slot>
      </FaqSection>
      <PageNextSteps v-if="page.related?.length" :links="page.related" class="cu-gap-below" />
      <PageSources
        :sources="page.sources"
        :verified-at="page.verifiedAt"
        :note="page.sourcesNote"
      />
    </slot>
  </VContainer>
</template>

<script setup lang="ts">
import type { ContentPageMeta } from '~/utils/contentPage'
import type { FaqItem } from '~/utils/faqAnswers'
import { pageTrail } from '~/utils/pageSeo'

const props = defineProps<{
  page: ContentPageMeta
  /** The page's questions with today's figures, when an answer depends on data. */
  faqs?: readonly FaqItem[]
  /** The `robots` meta of this view, when the address picks one (a filter, a zone) that is not indexed. */
  robots?: string
}>()
const questions = computed(() => [...(props.faqs ?? props.page.faqs ?? [])])

const localePath = useLocalePath()
const { canonicalUrl } = usePageSeo(() =>
  props.robots ? { ...props.page, robots: props.robots } : props.page
)

/** The same trail the JSON-LD declares: the reader and the search engine see one. */
const crumbs = computed(() => {
  const trail = pageTrail(props.page)
  return trail.map((crumb, index) => ({
    title: index === 0 ? 'Inicio' : crumb.label,
    ...(index < trail.length - 1 ? { to: localePath(crumb.path) } : { disabled: true }),
  }))
})
</script>

<style scoped>
/* The page's text with a line that breathes, whatever tag it is in: a page writes plain <p> and <ul>
   and adds no class. It fills the column, like the tables and cards (tests/unit/textWidth.test.ts).
   Zero-weight selectors: any component's own rule wins, and `.page-free` opts out of them. */
:where(.content-page)
  :deep(:where(p, :is(ul, ol):not([class]) > li, .cu-bullets > li):where(:not(.page-free *))) {
  line-height: 1.7;
}
/* The indent the reset took away. */
@layer vuetify-overrides.cu-reset {
  :where(.content-page) :deep(:where(:is(ul, ol):not([class])):where(:not(.page-free *))) {
    padding-left: 1.1rem;
  }
}
</style>

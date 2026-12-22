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
  page has a parent, the h1, and at the foot the questions, «Seguí por acá» and the sources. The page
  writes its sections. `utils/contentPage.ts` says what goes in the object and checks it.

  Recipe with every step of a new page: docs/app/PAGINAS_DE_CONTENIDO.md.
-->
<template>
  <VContainer class="content-page">
    <VBreadcrumbs v-if="page.parents?.length" :items="crumbs" class="px-0 pb-2" />
    <PageHead align="start" :eyebrow="page.eyebrow" :icon="page.icon" :title="page.h1">
      <slot name="lead">{{ page.lead }}</slot>
      <template v-if="share" #share>
        <ShareButtons corner :url="canonicalUrl" />
      </template>
      <template v-if="$slots.after" #after><slot name="after" /></template>
    </PageHead>

    <slot />

    <FaqSection
      v-if="page.faqs?.length"
      :items="faqs"
      heading="Preguntas frecuentes"
      class="mb-10"
    />
    <PageNextSteps v-if="page.related?.length" :links="page.related" class="mb-10" />
    <PageSources :sources="page.sources" :verified-at="page.verifiedAt" :note="page.sourcesNote" />
  </VContainer>
</template>

<script setup lang="ts">
import type { ContentPageMeta } from '~/utils/contentPage'
import { pageTrail } from '~/utils/pageSeo'

const props = withDefaults(
  defineProps<{
    page: ContentPageMeta
    /** The share button in the head's corner. */
    share?: boolean
  }>(),
  { share: false }
)

const localePath = useLocalePath()
const { canonicalUrl } = usePageSeo(() => props.page)

const faqs = computed(() => [...(props.page.faqs ?? [])])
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
/* The page's text at the reading measure and with a line that breathes, whatever tag it is in: a
   page writes plain <p> and <ul> and adds no class. Tables, cards and grids keep the whole width.
   Zero-weight selectors: any component's own rule wins. */
:where(.content-page) :deep(:where(p, :is(ul, ol):not([class]) > li)) {
  line-height: 1.7;
}
:where(.content-page) :deep(:where(p, blockquote, :is(ul, ol):not([class]))) {
  max-width: var(--cu-measure);
}
/* The indent the reset took away. */
@layer vuetify-overrides.cu-reset {
  :where(.content-page) :deep(:where(:is(ul, ol):not([class]))) {
    padding-left: 1.1rem;
  }
}
</style>

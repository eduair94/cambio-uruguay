<template>
  <VContainer class="zafral-page py-8 py-md-12">
    <header class="mb-10">
      <VChip color="primary" variant="flat" size="small" class="mb-4">TRABAJO</VChip>
      <h1 class="text-h4 text-md-h3 font-weight-bold mb-4">
        Trabajo zafral o de temporada: qué te corresponde
      </h1>
      <p class="lead mb-6">
        Entrás a un balneario para el verano, a un comercio por las fiestas o a una zafra: el
        contrato tiene fecha de fin, y eso cambia
        <strong>una sola</strong> de las cinco partidas que se liquidan al terminar. Las otras
        cuatro se cobran como en cualquier trabajo, en la proporción que corresponda.
      </p>

      <VCard class="idea-card pa-5 pa-md-6" variant="flat">
        <div class="text-overline mb-2">Lo que cambia, y lo que no</div>
        <p class="mb-0">{{ ZAFRAL_CORE_IDEA }}</p>
      </VCard>
    </header>

    <RelatedInline class="mb-10" />

    <!-- Las cinco partidas -->
    <section id="partidas" class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">Las cinco partidas, una por una</h2>
      <p class="text-medium-emphasis mb-5 section-intro">
        En el orden en que las cobra alguien que termina una temporada: primero las tres que se
        liquidan con el último sueldo, después la que no existe y al final la del BPS.
      </p>

      <VRow>
        <VCol v-for="partida in ZAFRAL_PARTIDAS" :key="partida.id" cols="12">
          <VCard :id="partida.id" variant="flat" class="partida-card pa-5 pa-md-6">
            <div class="d-flex align-start ga-4 mb-3 flex-wrap">
              <VIcon :color="colorDe(partida.corresponde)" size="28">
                {{ iconoDe(partida.corresponde) }}
              </VIcon>
              <div class="flex-grow-1" style="min-width: 220px">
                <h3 class="text-h6 font-weight-bold mb-1">{{ partida.partida }}</h3>
                <p class="corta mb-0">{{ partida.corta }}</p>
              </div>
            </div>

            <p class="regla mb-0">{{ partida.regla }}</p>

            <div v-if="partida.pagina" class="mt-4">
              <VBtn :to="localePath(partida.pagina)" variant="tonal" size="small">
                {{ etiquetaDe(partida.pagina) }}
              </VBtn>
            </div>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Qué mirar antes de que termine -->
    <section id="chequeos" class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">Qué mirar antes de que termine la temporada</h2>
      <p class="text-medium-emphasis mb-5 section-intro">
        Cuatro cosas que se resuelven mientras la relación laboral está viva y se vuelven difíciles
        después.
      </p>

      <VRow>
        <VCol v-for="chequeo in ZAFRAL_CHEQUEOS" :key="chequeo.id" cols="12" md="6">
          <VCard variant="flat" class="chequeo-card pa-5 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ chequeo.titulo }}</h3>
            <p class="mb-0">{{ chequeo.detalle }}</p>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Lo que se liquida -->
    <section id="liquidacion" class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">Lo que se liquida el último día</h2>
      <VCard variant="flat" class="liquida-card pa-5 pa-md-6">
        <ul class="tight-list mb-4">
          <li v-for="nombre in ZAFRAL_SE_LIQUIDA" :key="nombre">{{ nombre }}</li>
        </ul>
        <p class="mb-0">
          Las tres se calculan sobre lo que cobraste y los días que trabajaste, así que no hay un
          importe que esta página pueda publicar: las calculadoras del sitio lo resuelven con los
          datos de tu recibo.
        </p>
        <div class="d-flex flex-wrap ga-2 mt-4">
          <VBtn
            :to="localePath('/herramientas/calculadora-aguinaldo')"
            variant="tonal"
            size="small"
          >
            Calculadora de aguinaldo
          </VBtn>
          <VBtn
            :to="localePath('/herramientas/calculadora-sueldo-liquido')"
            variant="tonal"
            size="small"
          >
            Calculadora de sueldo líquido
          </VBtn>
        </div>
      </VCard>
    </section>

    <!-- Preguntas -->
    <section id="preguntas" class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-4">Preguntas frecuentes</h2>
      <VExpansionPanels variant="accordion">
        <VExpansionPanel v-for="faq in ZAFRAL_FAQ" :key="faq.question">
          <VExpansionPanelTitle>
            <span class="font-weight-bold">{{ faq.question }}</span>
          </VExpansionPanelTitle>
          <VExpansionPanelText>
            <p class="mb-0">{{ faq.answer }}</p>
          </VExpansionPanelText>
        </VExpansionPanel>
      </VExpansionPanels>
    </section>

    <!-- Seguir por acá -->
    <section class="mb-12">
      <h2 class="text-h6 font-weight-bold mb-3">Seguir por acá</h2>
      <div class="d-flex flex-wrap ga-2">
        <VBtn :to="localePath('/cuanto-me-tienen-que-pagar-uruguay')" variant="tonal" size="small">
          Cuánto me tienen que pagar
        </VBtn>
        <VBtn :to="localePath('/denunciar-trabajo-en-negro-uruguay')" variant="tonal" size="small">
          Si no te declaran
        </VBtn>
        <VBtn :to="localePath('/a-quien-le-reclamo-uruguay')" variant="tonal" size="small">
          A quién le reclamo
        </VBtn>
        <VBtn
          :to="localePath('/temas/sueldo-trabajo-e-impuestos-uruguay')"
          variant="tonal"
          size="small"
        >
          Sueldo, trabajo e impuestos
        </VBtn>
      </div>
    </section>

    <!-- Fuentes -->
    <section>
      <h2 class="text-h6 font-weight-bold mb-3">Fuentes</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Contrastado el {{ verifiedAt }} con el MTSS, el BPS y los textos vigentes de IMPO.
        {{ ZAFRAL_DISCLAIMER }}
      </p>
      <ul class="sources-list">
        <li v-for="fuente in ZAFRAL_SOURCES" :key="fuente.url">
          <a :href="fuente.url" target="_blank" rel="noopener noreferrer">{{ fuente.label }}</a>
        </li>
      </ul>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import {
  ZAFRAL_CHEQUEOS,
  ZAFRAL_CORE_IDEA,
  ZAFRAL_DISCLAIMER,
  ZAFRAL_FAQ,
  ZAFRAL_PARTIDAS,
  ZAFRAL_SE_LIQUIDA,
  ZAFRAL_SOURCES,
  ZAFRAL_VERIFIED_AT,
  type ZafralPartida,
} from '~/utils/trabajoZafral'

const localePath = useLocalePath()

const verifiedAt = new Date(ZAFRAL_VERIFIED_AT).toLocaleDateString('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const ETIQUETAS: Record<string, string> = {
  '/cuando-se-cobra-el-aguinaldo-uruguay': 'Cuándo se cobra el aguinaldo',
  '/salario-vacacional-uruguay': 'Licencia y salario vacacional',
  '/indemnizacion-por-despido-uruguay': 'Indemnización por despido',
  '/seguro-de-paro-uruguay': 'Seguro de paro',
}
const etiquetaDe = (ruta: string) => ETIQUETAS[ruta] ?? 'Ver la página'

const colorDe = (corresponde: ZafralPartida['corresponde']) =>
  corresponde === 'si' ? 'success' : corresponde === 'no' ? 'error' : 'warning'

const iconoDe = (corresponde: ZafralPartida['corresponde']) =>
  corresponde === 'si'
    ? 'mdi-check-circle-outline'
    : corresponde === 'no'
      ? 'mdi-close-circle-outline'
      : 'mdi-help-circle-outline'

const canonicalUrl = 'https://cambio-uruguay.com/trabajo-zafral-uruguay'
const title = 'Trabajo zafral: qué te corresponde'
const description =
  'El zafral cobra aguinaldo, licencia y vacacional proporcionales, pero el MTSS no le da indemnización por despido, y el seguro de paro pide 150 jornales.'

defineOgImageComponent('Cambio', {
  title: 'Trabajo zafral o de temporada',
  subtitle: 'Aguinaldo, licencia y paro: qué se cobra y qué no',
  tag: 'TRABAJO',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  meta: [
    {
      name: 'keywords',
      content:
        'trabajo zafral uruguay, contrato zafral, trabajo de temporada uruguay, zafral aguinaldo, zafral licencia, zafral indemnizacion por despido, seguro de paro zafral, trabajo por temporada balneario, zafra uruguay derechos',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Sueldo, trabajo e impuestos',
                item: 'https://cambio-uruguay.com/temas/sueldo-trabajo-e-impuestos-uruguay',
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: 'Trabajo zafral o de temporada',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: ZAFRAL_FAQ.map(faq => ({
              '@type': 'Question',
              name: faq.question,
              acceptedAnswer: { '@type': 'Answer', text: faq.answer },
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.zafral-page {
  max-width: 1180px;
}
.lead {
  font-size: 1.075rem;
  line-height: 1.65;
  max-width: 72ch;
  color: rgba(255, 255, 255, 0.82);
}
.v-theme--light .lead {
  color: rgba(0, 0, 0, 0.76);
}

.section-intro {
  max-width: 72ch;
}

.idea-card,
.partida-card,
.chequeo-card,
.liquida-card {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 12px;
}
.v-theme--light .idea-card,
.v-theme--light .partida-card,
.v-theme--light .chequeo-card,
.v-theme--light .liquida-card {
  background: rgba(0, 0, 0, 0.02);
  border-color: rgba(0, 0, 0, 0.1);
}
.idea-card {
  border-color: rgba(var(--v-theme-primary), 0.5);
}

.corta {
  font-weight: 600;
  margin-top: 0;
}
.regla {
  line-height: 1.6;
  max-width: 78ch;
  margin-top: 0;
}

.tight-list {
  padding-left: 1.1rem;
  line-height: 1.55;
  margin-top: 0;
}
.tight-list li {
  margin-bottom: 0.4rem;
}

.sources-list {
  padding-left: 1.1rem;
  font-size: 0.9rem;
  line-height: 1.8;
  margin-top: 0;
}
</style>

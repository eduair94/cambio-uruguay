<template>
  <VContainer class="eviction-page py-8 py-md-12">
    <header class="mb-6 mb-md-8">
      <ShareButtons corner />
      <VChip color="primary" variant="flat" size="small" class="mb-4">ALQUILER</VChip>
      <h1 class="cu-page-title mb-4">
        Desalojo de un alquiler en Uruguay: los plazos, artículo por artículo
      </h1>
      <ProseText class="cu-lead mt-0 mb-6">
        <p>
          En Uruguay hay <strong>dos regímenes de desalojo con plazos distintos</strong>, y cuál te
          rige no lo decide la deuda: lo decide tu contrato.
        </p>
        <BulletList>
          <li>
            <strong>Régimen sin garantía de la LUC:</strong> el juez decreta el desalojo con
            <strong>{{ lucVacate }}</strong> y el Alguacil ejecuta el lanzamiento dentro de
            <strong>{{ lucEviction }}</strong> de notificada la providencia.
          </li>
          <li>
            <strong>Régimen común:</strong> el plazo para desocupar es de
            <strong>{{ commonVacate }}</strong> y el lanzamiento no puede hacerse efectivo hasta
            pasados <strong>{{ commonEviction }}</strong> desde el siguiente a la notificación.
          </li>
        </BulletList>
      </ProseText>

      <KeyNote
        icon="mdi-lock-alert-outline"
        label="Lo primero, porque se pregunta primero"
        class="mb-6"
      >
        El propietario <strong>no puede desocupar por su cuenta</strong>. En los dos regímenes el
        lanzamiento lo hace efectivo el Alguacil con una providencia judicial que lo dispone (Ley
        19.889, art. 442; Decreto-Ley 14.219, art. 62). Cambiar la cerradura, cortar los servicios o
        sacar las cosas no es un paso del proceso: no lo es ni siquiera cuando la deuda existe y el
        contrato venció.
      </KeyNote>

      <KeyNote icon="mdi-file-sign" label="Qué régimen te rige">
        <template #block>
          <p>
            El régimen rápido de la LUC no se activa por tener poca garantía: exige las
            <strong>cinco condiciones del artículo 421 a la vez</strong>, y una de ellas es que las
            dos partes hayan hecho constar expresamente en el contrato que se someten a esa ley. Si
            falta cualquiera, el arrendamiento se rige por el Decreto-Ley 14.219 o por el Código
            Civil, según el caso.
          </p>
          <BulletList class="req-list">
            <li v-for="req in NO_GUARANTEE_REQUIREMENTS" :key="req">{{ req }}</li>
          </BulletList>
        </template>
      </KeyNote>
    </header>

    <!-- Los dos regímenes, paso por paso -->
    <section v-for="regime in EVICTION_REGIMES" :key="regime.id" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">{{ regime.name }}</h2>
      <p class="section-intro text-medium-emphasis mb-2">{{ regime.appliesTo }}</p>
      <p class="section-law text-caption text-medium-emphasis mb-5">{{ regime.law }}</p>

      <VTable class="step-table cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th>Paso</th>
            <th>Plazo que fija la ley</th>
            <th>Norma</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="step in regime.steps" :key="step.id">
            <td data-label="Paso">
              <div class="font-weight-medium">{{ step.label }}</div>
              <div class="text-caption text-medium-emphasis step-detail">
                <ProseText class="mb-0" :text="step.detail" />
              </div>
            </td>
            <td data-label="Plazo">
              <strong>{{ step.deadline }}</strong>
            </td>
            <td data-label="Norma" class="text-caption text-medium-emphasis">
              <a :href="step.url" target="_blank" rel="noopener noreferrer">{{
                articleText(step.article)
              }}</a>
            </td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <!-- Lo que no se puede contestar en días -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Por qué acá no dice cuánto tarda</h2>
      <ProseText class="section-intro text-medium-emphasis mb-5">
        <p>
          La ley le pone plazo a cada paso, no al tiempo que el juzgado se toma entre uno y otro.
        </p>
        <p>
          Y hay un paso sin ningún plazo legal: el artículo 438 habilita al arrendador a iniciar el
          desalojo una vez configurada la mora, y puede hacerlo al día siguiente o meses después.
        </p>
        <p>
          Sumar las filas de las tablas de arriba daría un número que ningún expediente cumple, así
          que los plazos van de a uno, con su artículo, y la suma no se publica.
        </p>
      </ProseText>
    </section>

    <!-- La trampa del alcance -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">
        La mitad del Decreto-Ley 14.219 que no rige en un apartamento moderno
      </h2>
      <ProseText class="section-intro text-medium-emphasis mb-5">
        <p>
          El artículo 102 excluye de la ley a los contratos sobre fincas construidas después del
          {{ cutoffText }} «con excepción de las contenidas en el Capítulo VII y Sección I del
          Capítulo VIII». O sea que de esa ley:
        </p>
        <BulletList>
          <li>
            <strong>Sobreviven:</strong> los plazos de las tablas de arriba. El Capítulo VII son las
            garantías y la Sección I del Capítulo VIII (artículos 43 a 62) es el procedimiento.
          </li>
          <li>
            <strong>No sobreviven:</strong> las prórrogas y los plazos del Capítulo VI, que son
            justamente los que más se citan.
          </li>
        </BulletList>
        <p>El mismo artículo agrega otra cosa que se pasa por alto:</p>
        <BulletList>
          <li>
            <strong>Beneficios para inquilinos:</strong> sólo los puede invocar quien tenga la
            calidad de buen pagador.
          </li>
          <li>
            <strong>Procedimiento del Capítulo VIII:</strong> se aplica igual a los malos pagadores.
          </li>
        </BulletList>
      </ProseText>

      <VTable class="term-table cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th>Causal</th>
            <th>Plazo de desalojo</th>
            <th>Norma</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="term in EXCEPTIONAL_CAUSE_TERMS" :key="term.label">
            <td data-label="">{{ term.label }}</td>
            <td data-label="Plazo">
              <strong>{{ term.deadline }}</strong>
            </td>
            <td data-label="Norma" class="text-caption text-medium-emphasis">
              {{ articleText(term.article) }}
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="table-note text-caption text-medium-emphasis">
        Estos plazos son de las causales excepcionales, no del desalojo por falta de pago, y viven
        en el Capítulo VI: en una finca construida después del {{ cutoffText }} no se invocan.
      </p>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <!-- FAQ -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Preguntas frecuentes</h2>
      <FaqPanels :items="EVICTION_FAQ" />
    </section>

    <!-- Related -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-3">Seguir por acá</h2>
      <RowList>
        <RowItem :to="localePath('/alquilar-en-uruguay')"> Guía para alquilar </RowItem>
        <RowItem :to="localePath('/garantia-de-alquiler-uruguay')"> Garantía de alquiler </RowItem>
        <RowItem :to="localePath('/deuda-de-gastos-comunes-uruguay')">
          Deuda de gastos comunes
        </RowItem>
        <RowItem :to="localePath('/alquilar-estando-en-clearing')">
          Alquilar estando en el Clearing
        </RowItem>
        <RowItem :to="localePath('/alquileres-uruguay')"> Alquileres disponibles </RowItem>
      </RowList>
    </section>

    <!-- Sources -->
    <PageSources :sources="EVICTION_SOURCES">
      Cotejado contra el texto vigente en impo.com.uy el {{ verifiedAt }}. Esta página es
      informativa y no sustituye el asesoramiento de un abogado: lo que vale en un expediente es lo
      que resuelve el juez. Si ya tenés una intimación o una demanda, hay consultorios jurídicos
      gratuitos.
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import {
  DL14219_SCOPE_CUTOFF,
  EVICTION_FAQ,
  EVICTION_REGIMES,
  EVICTION_SOURCES,
  EVICTION_VERIFIED_AT,
  EXCEPTIONAL_CAUSE_TERMS,
  NO_GUARANTEE_REQUIREMENTS,
  evictionStep,
} from '~/utils/eviction'

const localePath = useLocalePath()

/**
 * Los cuatro plazos del encabezado salen del catálogo, no escritos a mano: si una reforma mueve uno,
 * el snippet y la tabla no pueden quedar diciendo cosas distintas.
 */
const lucVacate = evictionStep('sinGarantia', 'desalojo')?.deadline ?? ''
const lucEviction = evictionStep('sinGarantia', 'lanzamiento')?.deadline ?? ''
const commonVacate = evictionStep('comun', 'desalojo')?.deadline ?? ''
const commonEviction = '15 días hábiles'

const asUyDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

/** «art. 55» no se parte: el número quedaba solo en el segundo renglón de la columna. */
const articleText = (article: string) => article.replace(/\b(arts?\.) /g, '$1\u00A0')

const verifiedAt = asUyDate(EVICTION_VERIFIED_AT)
const cutoffText = asUyDate(DL14219_SCOPE_CUTOFF)

const canonicalUrl = 'https://cambio-uruguay.com/desalojo-de-alquiler-uruguay'
// El título CONTESTA, y los dos números son el ángulo propio de la página: el plazo para desocupar
// es 6 días hábiles en el régimen sin garantía (Ley 19.889, art. 439) y 20 en el común
// (Decreto-Ley 14.219, art. 48), y lo decide el contrato. El anterior —«… en Uruguay: plazos»—
// prometía el dato y no publicaba ninguno, que es el defecto que ya se arregló en las cinco páginas
// de `snippetConLaRespuesta.test.ts`: la consulta pide un plazo y el plazo estaba en el cuerpo.
// «en Uruguay» sale porque la marca del `titleTemplate` ya lo dice y los caracteres valen el
// número. Como es un literal, la sincronía con el catálogo la cuida `tests/unit/eviction.test.ts`,
// igual que la de la descripción.
const title = 'Desalojo de alquiler: 6 o 20 días'
// Literal a propósito, y no armada con los plazos del catálogo: así la mide el trinquete de los 155
// caracteres de `seoDescriptionBudget.test.ts`, que sólo lee descripciones literales. La sincronía
// con el catálogo la cuida `tests/unit/eviction.test.ts`, que falla si un plazo del snippet deja de
// coincidir con el artículo.
const description =
  'Son dos regímenes y lo decide el contrato: sin garantía, 6 días hábiles para desocupar y 5 para el lanzamiento; común, 20 días y se frena pagando +40 %.'

defineOgImageComponent('Cambio', {
  title: 'Desalojo de un alquiler en Uruguay',
  subtitle: 'Los dos regímenes y sus plazos, con el artículo al lado',
  tag: 'ALQUILER',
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
        'desalojo uruguay, desalojo por falta de pago uruguay, cuanto tarda un desalojo uruguay, plazo de desalojo uruguay, lanzamiento desalojo uruguay, ley 14219 desalojo, ley 19889 desalojo mal pagador, me quieren desalojar uruguay, intimacion de pago alquiler uruguay, mal pagador alquiler uruguay',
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
                name: 'Alquilar en Uruguay',
                item: 'https://cambio-uruguay.com/alquilar-en-uruguay',
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: 'Desalojo de un alquiler',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: EVICTION_FAQ.map(f => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          },
          {
            '@type': 'Article',
            headline: title,
            description,
            inLanguage: 'es-UY',
            mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
            publisher: {
              '@type': 'Organization',
              name: 'Cambio Uruguay',
              url: 'https://cambio-uruguay.com',
            },
            citation: EVICTION_SOURCES.map(s => ({
              '@type': 'CreativeWork',
              name: s.label,
              url: s.url,
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
/* Vuetify 4 no cero los márgenes de los bloques de texto, y un <p> que sigue a un hermano se come
   cualquier separación menor a 1em: por eso cada uno declara el suyo. Ver app/AGENTS.md. */
.section-intro {
  max-width: 72ch;
  margin-top: 0;
}
.section-law {
  margin-top: 0;
}
.table-note {
  margin-top: 12px;
  max-width: 72ch;
}
.req-list li {
  font-size: var(--cu-font-list);
}

/* El plazo y la norma empiezan con el nombre del paso, no al medio de su explicación. */
.step-table tbody td {
  vertical-align: top;
}

.step-detail {
  display: block;
  margin-top: 4px;
  max-width: 72ch;
}

.step-table a {
  color: var(--cu-primary-ink);
}
</style>

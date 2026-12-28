<template>
  <VContainer class="support-page py-8 py-md-12">
    <header class="mb-6 mb-md-8">
      <ShareButtons corner />
      <VChip color="primary" variant="flat" size="small" class="mb-4">FAMILIA Y DINERO</VChip>
      <h1 class="cu-page-title mb-4">Pensión alimenticia en Uruguay: cuánto es y cómo se fija</h1>
      <ProseText class="cu-lead mt-0 mb-6">
        <p>No hay porcentaje.</p>
        <p>
          El artículo 46 del Código de la Niñez y la Adolescencia manda que la prestación sea
          <strong
            >proporcional a las posibilidades del obligado y a las necesidades del
            beneficiario</strong
          >, y eso lo resuelve el juez expediente por expediente.
        </p>
        <p>
          La ley uruguaya escribe un solo monto, y es un piso para un caso puntual:
          <strong>{{ UNIVERSAL_FLOOR_BPC }} BPC ({{ money(floorUyu) }}) por núcleo familiar</strong>
          cuando el tribunal no tiene información sobre los ingresos del obligado.
        </p>
      </ProseText>

      <KeyNote icon="mdi-scale-balance" label="Lo que casi todo el mundo viene a buscar">
        «El 30 % del sueldo», «un tercio», «20 % por hijo»: ninguna de esas cifras está en ninguna
        norma uruguaya. Buscarlas y no encontrarlas <em>es</em> el dato, porque la cuota no sale de
        una tabla sino de contrastar dos cosas —lo que el obligado puede y lo que el beneficiario
        necesita— que cambian en cada caso. Lo que sí tiene un tope es la retención: hasta la mitad
        de los ingresos por mes.
      </KeyNote>
    </header>

    <RelatedInline class="cu-gap-below" />

    <!-- El piso del art. 46 -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">El único monto que la ley escribe</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Es reciente y casi nadie lo cita: lo agregó la Ley 20.212 de noviembre de 2023 al final del
        artículo 46. Cuando el tribunal no cuenta con información sobre los ingresos del obligado
        alimentario, no puede quedarse sin fijar nada: debe fijar de todas formas una prestación
        alimenticia universal mínima.
      </p>

      <VCard variant="flat" class="cu-surface pa-5 pa-md-6">
        <div class="floor-figure">
          <span class="floor-value">{{ money(floorUyu) }}</span>
          <span class="floor-unit">= {{ UNIVERSAL_FLOOR_BPC }} BPC por núcleo familiar</span>
        </div>
        <p class="floor-note text-body-2 text-medium-emphasis">
          Con la BPC vigente de {{ money(bpc) }}. El valor de la BPC se fija por decreto una vez al
          año, así que el piso se actualiza solo: podés verlo en
          <NuxtLink :to="localePath('/indicadores/bpc')">la ficha de la BPC</NuxtLink>.
        </p>
        <VAlert type="warning" variant="tonal" density="comfortable" class="floor-alert mb-0">
          No lo leas al revés. No es «lo que corresponde por hijo» ni un tope: es el piso de lo que
          un juez puede fijar a ciegas. Con ingresos conocidos rige la proporcionalidad del inciso
          3.º, y la cuota puede ser —y normalmente es— muy superior.
        </VAlert>
      </VCard>
    </section>

    <!-- Cómo se pide -->
    <section id="como-se-pide" class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Cómo se pide, paso a paso</h2>
      <StepList :steps="CLAIM_STEPS" title-tag="h3" />
      <p class="defender text-body-2 mb-0">
        Defensoría Pública de Familia de Montevideo: {{ FAMILY_DEFENDER.address }}, teléfono
        {{ FAMILY_DEFENDER.phone }},
        <a :href="`mailto:${FAMILY_DEFENDER.email}`">{{ FAMILY_DEFENDER.email }}</a
        >. En el interior hay otras:
        <a :href="FAMILY_DEFENDER.url" target="_blank" rel="noopener noreferrer">
          ver la lista del Poder Judicial</a
        >.
      </p>
    </section>

    <!-- El registro del BPS -->
    <section id="bps" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Qué hace el BPS con la pensión alimenticia</h2>
      <p class="section-intro text-medium-emphasis mb-4">
        No la fija: eso lo hace el juez. Lleva el registro de quienes tienen que pagarla (RENOA) y
        hace que la empresa la retenga del sueldo.
      </p>
      <ul class="cu-list">
        <li>
          <strong>Para cobrarla no hacés ningún trámite en el BPS.</strong> El juzgado le manda la
          orden y el BPS avisa a la empresa.
        </li>
        <li>
          <strong>Si cambia de trabajo, la retención lo sigue.</strong> El BPS avisa a la empresa
          nueva cuando lo da de alta.
        </li>
        <li>
          <strong>Si cobra del BPS, también se retiene.</strong> Alcanza a jubilaciones y subsidios
          por desempleo o enfermedad.
        </li>
        <li>
          <strong>Si trabaja en negro, el BPS no tiene a quién avisar.</strong> Hay que decirlo en
          el juzgado, que puede tomar otras medidas.
        </li>
      </ul>
      <p class="bps-note text-body-2 mb-0">
        Con tu
        <NuxtLink :to="localePath('/guias/usuario-personal-bps-uruguay')"
          >Usuario personal BPS</NuxtLink
        >
        ves si la orden ya está cargada y a qué juzgado corresponde.
      </p>
    </section>

    <!-- Qué cubre -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Qué es «alimentos» para la ley</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        La palabra engaña: suena a comida y el artículo 46 enumera siete conceptos. Sirve para
        discutir una cuota, porque una prestación que sólo cubre el supermercado no está cubriendo
        lo que la norma llama alimentos.
      </p>

      <VRow dense>
        <VCol v-for="item in SUPPORT_COVERS" :key="item.key" cols="12" sm="6" md="4">
          <VCard variant="flat" class="cu-surface pa-4 h-100">
            <p class="item-label font-weight-medium mb-2">{{ item.label }}</p>
            <p class="item-detail text-body-2 text-medium-emphasis mb-0">{{ item.detail }}</p>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Quién la debe -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Quién la debe, y en qué orden</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        El artículo 51 arma una escalera. Sólo se baja un escalón cuando el anterior es imposible o
        insuficiente: los abuelos no deben nada mientras el padre o la madre puedan. Si hay varios
        obligados del mismo grado, la obligación se divide en proporción a la capacidad económica de
        cada uno.
      </p>

      <ul class="order-list">
        <li v-for="o in OBLIGOR_ORDER" :key="o.rank" class="order-item">
          <span class="order-badge" :class="{ 'is-primary': o.rank === 0 }">
            {{ o.rank === 0 ? '1.º' : `${o.rank + 1}.º` }}
          </span>
          <div class="order-label">
            <span class="font-weight-medium">{{ o.label }}</span>
            <span class="text-medium-emphasis"> — {{ o.detail }}</span>
          </div>
        </li>
      </ul>

      <VCard variant="flat" class="cu-surface pa-5 mt-6">
        <div class="text-overline mb-2">Hasta cuándo se debe</div>
        <p class="age-text mb-0">
          Son acreedores los niños y adolescentes, y también los
          <strong>mayores de dieciocho y menores de veintiún años</strong> que no dispongan de
          medios de vida propios y suficientes para su congrua y decente sustentación. Está en el
          artículo 50, que tomó su redacción actual de la Ley 19.788 de 2019.
        </p>
      </VCard>
    </section>

    <!-- Cambios y cese -->
    <section id="cambios" class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Cuándo cambia y cuándo termina</h2>
      <VTable class="cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th>Caso</th>
            <th>Qué pasa</th>
            <th>Norma</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in SUPPORT_CHANGES" :key="c.key">
            <td data-label="">
              <span class="font-weight-medium">{{ c.label }}</span>
            </td>
            <td data-label="Qué pasa" class="text-body-2 cu-cell-prose">{{ c.detail }}</td>
            <td data-label="Norma" class="text-caption text-medium-emphasis">{{ c.article }}</td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <!-- Caracteres -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Cinco reglas que sorprenden</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Las cuatro primeras salen de los artículos 52 y 53, y la última del 47. La cuarta es la que
        más se olvida: los caracteres del artículo 52 valen hacia adelante, y para las cuotas ya
        vencidas el artículo 53 dice exactamente lo contrario.
      </p>

      <VTable class="trait-table cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th>Regla</th>
            <th>Qué significa</th>
            <th>Norma</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="t in SUPPORT_TRAITS" :key="t.key">
            <td data-label="">
              <span class="font-weight-medium">{{ t.label }}</span>
            </td>
            <td data-label="Qué significa" class="text-body-2">{{ t.detail }}</td>
            <td data-label="Norma" class="text-caption text-medium-emphasis text-no-wrap">
              {{ t.article }}
            </td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <!-- Si no pagan -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Qué pasa si no la paga</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Las medidas son independientes y pueden correr a la vez. Todas las ordena el juez: ninguna
        se activa sola.
      </p>

      <VRow dense>
        <VCol v-for="lever in NON_PAYMENT_LEVERS" :key="lever.key" cols="12" sm="6" md="4">
          <VCard variant="flat" class="cu-surface pa-5 h-100 d-flex flex-column">
            <div class="text-overline mb-2">{{ lever.norm }}</div>
            <p class="lever-label font-weight-medium mb-2">{{ lever.label }}</p>
            <p
              class="lever-detail text-body-2 text-medium-emphasis"
              :class="lever.to ? 'mb-4' : 'mb-0'"
            >
              {{ lever.detail }}
            </p>
            <VBtn
              v-if="lever.to"
              :to="localePath(lever.to)"
              variant="tonal"
              size="small"
              class="mt-auto align-self-start"
            >
              Ver los topes del embargo
            </VBtn>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Registro -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">El registro de deudores alimentarios morosos</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Es la palanca menos conocida y la más concreta en plata: la morosidad alimentaria se
        convierte en una inhabilitación bancaria. Vive en la Sección Interdicciones del Registro
        Nacional de Actos Personales, la crea la Ley 17.957 y la consecuencia la manda la Ley
        18.244.
      </p>

      <VTable class="registry-table cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th>Paso</th>
            <th>Qué dice</th>
            <th>Norma</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in REGISTRY_RULES" :key="r.key">
            <td data-label="">
              <span class="font-weight-medium">{{ r.label }}</span>
            </td>
            <td data-label="Qué dice" class="text-body-2">{{ r.detail }}</td>
            <td data-label="Norma" class="text-caption text-medium-emphasis">{{ r.article }}</td>
          </tr>
        </tbody>
      </VTable>

      <KeyNote icon="mdi-alert-outline" label="No lo confundas con el Clearing" class="mt-6">
        El Clearing de Informes es una base de datos <strong>privada</strong>, regida por la Ley
        18.331: informa antecedentes y ninguna ley obliga a nadie a negarte nada por estar ahí. El
        registro de deudores alimentarios morosos es <strong>público y sí inhabilita</strong>:
        recibida la comunicación, las instituciones de intermediación financiera no pueden otorgar
        ni renovar créditos, abrir cuentas ni emitir o renovar tarjetas.
        <NuxtLink :to="localePath('/salir-del-clearing')">
          La diferencia con el Clearing, en detalle</NuxtLink
        >.
      </KeyNote>
    </section>

    <!-- Lo que no publicamos -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Lo que esta página no publica, y por qué</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Tres datos que se buscan mucho y que acá no vas a encontrar. En una negociación real un
        número inventado funciona como ancla, así que es preferible el hueco.
      </p>

      <ul class="withheld-list">
        <li v-for="w in CHILD_SUPPORT_NOT_PUBLISHED" :key="w.key" class="withheld-item">
          <p class="withheld-claim font-weight-medium mb-1">{{ w.claim }}</p>
          <p class="withheld-why text-body-2 text-medium-emphasis mb-0">{{ w.why }}</p>
        </li>
      </ul>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <!-- FAQ -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Preguntas frecuentes</h2>
      <FaqPanels :items="CHILD_SUPPORT_FAQ" />
    </section>

    <!-- Related -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-3">Seguir por acá</h2>
      <RowList>
        <RowItem :to="localePath('/embargo-de-sueldo-uruguay')"> Embargo de sueldo </RowItem>
        <RowItem :to="localePath('/salir-del-clearing')"> Salir del Clearing </RowItem>
        <RowItem :to="localePath('/herramientas/calculadora-sueldo-liquido')">
          Calculadora de sueldo líquido
        </RowItem>
        <RowItem :to="localePath('/indicadores/bpc')"> Cuánto vale la BPC </RowItem>
        <RowItem :to="localePath('/a-quien-le-reclamo-uruguay')"> A quién le reclamo </RowItem>
      </RowList>
    </section>

    <!-- Sources -->
    <PageSources :sources="CHILD_SUPPORT_SOURCES">
      Contrastado contra el texto vigente en IMPO y las páginas del BPS y del Poder Judicial el
      {{ verifiedAt }}. Esta página es informativa y no sustituye el asesoramiento de un abogado: lo
      que vale en un expediente es lo que resuelve el juez.
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import { URUGUAY } from '~/utils/calculators'
import {
  CHILD_SUPPORT_FAQ,
  CHILD_SUPPORT_NOT_PUBLISHED,
  CHILD_SUPPORT_SOURCES,
  CHILD_SUPPORT_VERIFIED_AT,
  CLAIM_STEPS,
  FAMILY_DEFENDER,
  NON_PAYMENT_LEVERS,
  OBLIGOR_ORDER,
  REGISTRY_RULES,
  REGISTRY_OVERDUE_INSTALMENTS,
  REGISTRY_YEARS,
  SUPPORT_CHANGES,
  SUPPORT_COVERS,
  SUPPORT_TRAITS,
  UNIVERSAL_FLOOR_BPC,
  universalFloorUyu,
} from '~/utils/childSupport'

const localePath = useLocalePath()

const bpc = URUGUAY.bpc
const floorUyu = universalFloorUyu()

const moneyFmt = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 })
const money = (n: number) => `$\u00A0${moneyFmt.format(Math.round(n))}`

const verifiedAt = new Date(`${CHILD_SUPPORT_VERIFIED_AT}T00:00:00Z`).toLocaleDateString('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const canonicalUrl = 'https://cambio-uruguay.com/pension-alimenticia-uruguay'
const title = 'Pensión alimenticia en Uruguay: cuánto es'
const description = `Sin porcentaje legal: la fija el juez por proporcionalidad (CNA art. 46). Piso a ciegas ${UNIVERSAL_FLOOR_BPC} BPC (${money(floorUyu)}) por núcleo; pasadas ${REGISTRY_OVERDUE_INSTALMENTS} cuotas, ${REGISTRY_YEARS} años sin crédito.`

defineOgImageComponent('Cambio', {
  title: 'Pensión alimenticia en Uruguay',
  subtitle: 'Sin porcentaje legal: el piso, cómo se pide y qué pasa si no se paga',
  tag: 'FAMILIA Y DINERO',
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
        'pension alimenticia uruguay, cuanto es la pension alimenticia, que porcentaje del sueldo es la pension alimenticia, pension alimenticia hasta que edad uruguay, articulo 46 codigo de la ninez, deudor alimentario moroso uruguay, registro de deudores alimentarios, ley 17957, ley 18244, no me pasa la pension alimenticia',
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
                name: 'Pensión alimenticia en Uruguay',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: CHILD_SUPPORT_FAQ.map(f => ({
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
            citation: CHILD_SUPPORT_SOURCES.map(s => ({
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
  margin-top: 0;
}
.item-label,
.item-detail,
.lever-label,
.age-text,
.withheld-claim {
  margin-top: 0;
}
.lever-detail,
.floor-note,
.withheld-why {
  margin-top: 8px;
}
.defender,
.bps-note {
  margin-top: 16px;
  overflow-wrap: anywhere;
}

.floor-figure {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
}
.floor-value {
  font-size: var(--cu-font-content);
  font-weight: 700;
  line-height: 1.1;
}
.floor-unit {
  font-size: 0.95rem;
  opacity: 0.72;
}
.floor-alert {
  margin-top: 16px;
}

.trait-table :deep(th),
.registry-table :deep(th) {
  white-space: nowrap;
}

.order-list {
  list-style: none;
  padding-left: 0;
  margin-top: 0;
}
.order-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.1);
}
.order-item:last-child {
  border-bottom: none;
}
.order-badge {
  flex: 0 0 auto;
  min-width: 34px;
  height: 26px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: var(--cu-font-meta);
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.order-badge.is-primary {
  background: rgba(var(--v-theme-primary), 0.16);
}
.order-label {
  line-height: 1.5;
}

.withheld-list {
  list-style: none;
  padding-left: 0;
  margin-top: 0;
}
.withheld-item {
  padding: 12px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.1);
}
.withheld-item:last-child {
  border-bottom: none;
}
</style>

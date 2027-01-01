<template>
  <ContentPage :page="PROPERTY_ESTIMATE_PAGE" :robots="asked ? 'noindex, follow' : undefined">
    <PropertyEstimateForm />

    <PageSection v-if="!asked" id="ejemplos" title="Mirá un ejemplo">
      <PhotoTiles :items="examples" icon="mdi-home-outline" />
    </PageSection>

    <PageSection id="como-se-calcula" title="Cómo se calcula">
      <p>
        Para la temporada comparamos avisos del mismo tipo de vivienda y grupo de dormitorios. El
        rango abarca la mitad central de los precios de cada período.
      </p>
      <p>Para el alquiler de todo el año y la venta usamos estos pasos.</p>
      <BulletList>
        <li>
          Buscamos los avisos que <strong>siguen publicados</strong> en tu zona, del mismo tipo y
          con los mismos dormitorios, o uno más o uno menos.
        </li>
        <li>
          Llevamos cada precio a <strong>tu superficie, baños y garaje</strong>, con lo que esas
          diferencias pesan en el mercado.
        </li>
        <li>
          Los más parecidos cuentan más. Si en el barrio no alcanzan, miramos la ciudad y después el
          departamento, y lo decimos.
        </li>
        <li>
          El rango sale de probar el cálculo con avisos de precio conocido: ocho de cada diez
          quedaron adentro.
        </li>
      </BulletList>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { isPropertyEstimateAsked, propertyEstimateQueryOf } from '~/utils/propertyEstimate'
import { PROPERTY_ESTIMATE_EXAMPLES, PROPERTY_ESTIMATE_PAGE } from '~/utils/propertyEstimatePage'

const route = useRoute()
const localePath = useLocalePath()
const asked = computed(() => isPropertyEstimateAsked(propertyEstimateQueryOf(route.query)))
const examples = computed(() =>
  PROPERTY_ESTIMATE_EXAMPLES.map(({ query, ...tile }) => ({
    ...tile,
    href: localePath({ path: PROPERTY_ESTIMATE_PAGE.path, query }),
  }))
)
</script>

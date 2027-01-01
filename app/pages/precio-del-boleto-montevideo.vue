<template>
  <VContainer class="boleto py-6">
    <PageCrumbs
      class="px-0 pb-2"
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Precio del boleto en Montevideo', disabled: true },
      ]"
    />

    <h1 class="cu-page-title mb-3">Precio del boleto en Montevideo: cuánto sale cada viaje</h1>

    <p class="lead mb-5">
      El boleto de <strong>1 hora</strong> cuesta <strong>{{ pesos(unaHoraTarjeta) }}</strong> con
      tarjeta STM y <strong>{{ pesos(unaHoraEfectivo) }}</strong> en efectivo; el de
      <strong>2 horas</strong>, {{ pesos(dosHorasTarjeta) }} y {{ pesos(dosHorasEfectivo) }}. Son
      las tarifas del transporte colectivo urbano que publica la Intendencia de Montevideo, vigentes
      desde el <strong>{{ vigente.desdeTexto }}</strong
      >.
      <template v-if="proxima">
        El <strong>{{ proxima.desdeTexto }}</strong> suben: el de 1 hora pasa a
        <strong>{{ pesos(precioBoleto(proxima.conTarjeta, 'una-hora')) }}</strong> con tarjeta y
        <strong>{{ pesos(precioBoleto(proxima.enEfectivo, 'una-hora')) }}</strong> en efectivo.
      </template>
    </p>

    <KeyNote
      icon="mdi-card-account-details-outline"
      label="Tres condiciones que vienen con la tarjeta"
      class="mb-8"
    >
      <template #block>
        <p>
          La tarjeta STM de usuario corriente es <strong>gratuita la primera vez</strong>. Al
          usuario o usuaria frecuente se le devuelve
          <strong>{{ pesos(DEVOLUCION_FRECUENTE) }} por cada boleto</strong>, a mes vencido. Y el
          mínimo de recarga de la tarjeta común es <strong>{{ pesos(RECARGA_MINIMA) }}</strong
          >. Las tres cosas están publicadas al lado de la tabla de tarifas, no en una letra chica
          aparte.
        </p>
        <p>
          <strong>Dónde recargarla, desde el teléfono.</strong> La app oficial del STM es «Cómo ir»,
          de la propia Intendencia; la más descargada se llama «STM Montevideo» y no es de la IM —la
          hace un desarrollador independiente con los datos abiertos del sistema— y es la que ubica
          los puntos de recarga. Las dos están, con el desarrollador que declara cada tienda, en
          <NuxtLink :to="localePath('/apps-utiles-uruguay')">apps útiles de Uruguay</NuxtLink>.
        </p>
      </template>
    </KeyNote>

    <!-- El ajuste: lo que cambia entre las dos últimas tarifas publicadas -->
    <section id="aumento" class="cu-gap-below">
      <h2 class="cu-block-title mb-2">
        Cuánto {{ proxima ? 'sube' : 'subió' }} el boleto el {{ tablaNueva.desdeTexto }}
      </h2>
      <p class="text-medium-emphasis mb-3">
        La Intendencia publicó el ajuste el 30 de diciembre de 2026. Empieza a la hora cero del
        viernes 1.º de enero. En cada celda, primero el precio de 2026 y después el de 2027.
      </p>

      <VTable density="comfortable" class="cu-mobile-cards data-table mb-3">
        <thead>
          <tr>
            <th>Boleto</th>
            <th class="text-right">Con tarjeta</th>
            <th class="text-right">En efectivo</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="fila in cambios" :key="fila.id">
            <td data-label="">{{ fila.label }}</td>
            <td data-label="Con tarjeta" class="text-right">
              {{ pesos(fila.tarjeta.antes) }} → <strong>{{ pesos(fila.tarjeta.despues) }}</strong>
            </td>
            <td data-label="En efectivo" class="text-right">
              <template v-if="fila.efectivo">
                {{ pesos(fila.efectivo.antes) }} →
                <strong>{{ pesos(fila.efectivo.despues) }}</strong>
              </template>
              <template v-else>Sólo con tarjeta</template>
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="table-note text-medium-emphasis mb-0">
        Las dos devoluciones siguen igual: {{ pesos(DEVOLUCION_FRECUENTE) }} por boleto al usuario
        frecuente y {{ pesos(DEVOLUCION_TUS) }} por boleto con la tarjeta TUS del MIDES. Si tenés
        las dos, son {{ pesos(DEVOLUCION_FRECUENTE + DEVOLUCION_TUS) }} por boleto. Fuente:
        <a :href="BOLETO_AJUSTE_2027_URL" target="_blank" rel="noopener">aviso oficial</a>.
      </p>
    </section>

    <!-- Con tarjeta -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-2">Tarifas con tarjeta STM</h2>
      <p class="text-medium-emphasis mb-3">
        Vigentes desde el {{ vigente.desdeTexto }}, con dinero electrónico o pospago. El orden es el
        de la tabla oficial, para que se pueda cotejar renglón a renglón.
      </p>

      <VTable density="comfortable" class="cu-mobile-cards data-table mb-3">
        <thead>
          <tr>
            <th>Boleto</th>
            <th class="text-right">Precio</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="tarifa in vigente.conTarjeta" :key="tarifa.id">
            <td data-label="">
              {{ tarifa.label }}
              <span v-if="tarifa.nota" class="d-block text-caption text-medium-emphasis">{{
                tarifa.nota
              }}</span>
            </td>
            <td data-label="Precio" class="text-right font-weight-bold">
              {{ pesos(tarifa.precio) }}
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="table-note text-medium-emphasis mb-0">
        El estudiante, el jubilado y el prepago nominado se cobran sólo con la tarjeta que
        corresponde: la tabla de efectivo no publica precio para
        {{ listar(soloTarjeta.map(t => t.label.charAt(0).toLowerCase() + t.label.slice(1))) }}.
      </p>
    </section>

    <!-- En efectivo -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-2">Tarifas en efectivo</h2>
      <p class="text-medium-emphasis mb-3">Vigentes desde el {{ vigente.desdeTexto }}.</p>
      <VTable density="comfortable" class="cu-mobile-cards data-table mb-3">
        <thead>
          <tr>
            <th>Boleto</th>
            <th class="text-right">Precio</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="tarifa in vigente.enEfectivo" :key="tarifa.id">
            <td data-label="">
              {{ tarifa.label }}
              <span v-if="tarifa.nota" class="d-block text-caption text-medium-emphasis">{{
                tarifa.nota
              }}</span>
            </td>
            <td data-label="Precio" class="text-right font-weight-bold">
              {{ pesos(tarifa.precio) }}
            </td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <!-- El sobreprecio -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-2">Cuánto más sale pagar en efectivo</h2>
      <p class="text-medium-emphasis mb-3">
        Es la única cuenta propia de esta página, y está hecha restando los dos precios publicados
        de cada renglón. En los boletos urbanos el efectivo sale entre
        <strong>{{ porcentaje(sobreprecioMinimoUrbano) }}</strong> y
        <strong>{{ porcentaje(sobreprecioMaximo) }}</strong> más caro por viaje.
      </p>

      <VTable density="comfortable" class="cu-mobile-cards data-table mb-3">
        <thead>
          <tr>
            <th>Boleto</th>
            <th class="text-right">Con tarjeta</th>
            <th class="text-right">En efectivo</th>
            <th class="text-right">Diferencia</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="fila in sobreprecios" :key="fila.id">
            <td data-label="">{{ fila.label }}</td>
            <td data-label="Con tarjeta" class="text-right">{{ pesos(fila.conTarjeta) }}</td>
            <td data-label="En efectivo" class="text-right">{{ pesos(fila.enEfectivo) }}</td>
            <td data-label="Diferencia" class="text-right font-weight-bold">
              <template v-if="fila.diferencia === 0">Igual</template>
              <template v-else
                >+{{ pesos(fila.diferencia) }}
                <span class="text-caption text-medium-emphasis"
                  >({{ porcentaje(fila.ratio) }})</span
                ></template
              >
            </td>
          </tr>
        </tbody>
      </VTable>

      <p class="mb-3">
        La <strong>combinación metropolitana</strong> es el único boleto de la tabla que cuesta lo
        mismo de las dos formas: {{ pesos(metropolitana.conTarjeta) }} con tarjeta y
        {{ pesos(metropolitana.enEfectivo) }} en efectivo.
      </p>

      <KeyNote icon="mdi-calendar-month-outline" label="Un mes de ir y volver al trabajo">
        Con el supuesto declarado de <strong>{{ VIAJES_POR_DIA }} viajes por día</strong> y
        <strong>{{ DIAS_POR_MES }} días por mes</strong>, el boleto de 1 hora son
        <strong>{{ pesos(mesTarjeta) }}</strong> con tarjeta y
        <strong>{{ pesos(mesEfectivo) }}</strong> en efectivo:
        {{ pesos(mesEfectivo - mesTarjeta) }} de diferencia por mes. Es el mismo supuesto que usa el
        sitio en
        <NuxtLink :to="localePath('/vivir-con-el-salario-minimo-uruguay')"
          >vivir con el salario mínimo</NuxtLink
        >, y no incluye trasbordos ni salidas del fin de semana.
      </KeyNote>
    </section>

    <!-- Suburbano -->
    <section id="suburbano" class="cu-gap-below">
      <h2 class="cu-block-title mb-2">Boleto suburbano: cuánto sale según la distancia</h2>
      <p class="text-medium-emphasis mb-3">
        El ómnibus que sale de Montevideo hacia Canelones o San José no usa la tabla de la
        Intendencia: el precio lo fija el Ministerio de Transporte por kilómetros. Desde el
        <strong>{{ suburbanoDesde }}</strong> el viaje más corto que cruza el límite sale
        <strong>{{ pesos(SUBURBANO_ANILLOS[0]!.precio) }}</strong
        >, y un viaje que empieza y termina en Montevideo arriba de un suburbano,
        <strong>{{ pesos(SUBURBANO_PROTECCION) }}</strong
        >.
      </p>

      <h3 class="text-subtitle-1 font-weight-bold mb-2">Si subís o bajás en Montevideo</h3>
      <VTable density="comfortable" class="cu-mobile-cards data-table mb-5">
        <thead>
          <tr>
            <th>Recorrido</th>
            <th class="text-right">Precio</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(tramo, i) in SUBURBANO_ANILLOS" :key="tramo.hastaKm">
            <td data-label="">Hasta {{ tramo.hastaKm }} km (anillo {{ i + 1 }})</td>
            <td data-label="Precio" class="text-right font-weight-bold">
              {{ pesos(tramo.precio) }}
            </td>
          </tr>
        </tbody>
      </VTable>

      <h3 class="text-subtitle-1 font-weight-bold mb-2">Si todo el viaje es fuera de Montevideo</h3>
      <VTable density="comfortable" class="cu-mobile-cards data-table mb-3">
        <thead>
          <tr>
            <th>Recorrido</th>
            <th class="text-right">Precio</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="tramo in SUBURBANO_FUERA_DE_MONTEVIDEO" :key="tramo.hastaKm">
            <td data-label="">Hasta {{ tramo.hastaKm }} km</td>
            <td data-label="Precio" class="text-right font-weight-bold">
              {{ pesos(tramo.precio) }}
            </td>
          </tr>
        </tbody>
      </VTable>

      <p class="mb-3">
        Para jubilados y pensionistas comprendidos en el Decreto 371/018 el viaje mínimo es de
        <strong>{{ pesos(SUBURBANO_JUBILADOS_MINIMO) }}</strong
        >. Algunas líneas tienen además viajes zonales más baratos dentro de una misma localidad: la
        lista completa está en la resolución.
      </p>
      <p class="mb-3">
        <strong>Desde el {{ recargoDesde }}, pagar en efectivo cuesta más.</strong> La misma
        resolución fija un recargo del {{ SUBURBANO_RECARGO_EFECTIVO_PCT }} % sobre estos precios
        para el boleto en efectivo; con medios electrónicos se sigue pagando el precio común.
      </p>
      <p class="sources-note text-medium-emphasis mb-0">
        Fuente:
        <a :href="SUBURBANO_SOURCE_URL" target="_blank" rel="noopener noreferrer">{{
          SUBURBANO_SOURCE_LABEL
        }}</a
        >. Leída el {{ suburbanoLeida }}.
      </p>
    </section>

    <!-- TUS -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-2">Boleto TUS: la devolución del MIDES</h2>
      <p class="text-medium-emphasis mb-3">
        Para quienes tienen la
        <NuxtLink :to="localePath('/guias/tarjeta-uruguay-social-mides')"
          >Tarjeta Uruguay Social</NuxtLink
        >
        del Ministerio de Desarrollo Social, la Intendencia devuelve parte del boleto a mes vencido,
        y cuánto depende del tipo de viaje. Los tres valores son los publicados<template
          v-if="tusAlDia"
          >.</template
        ><template v-else> para 2026.</template>
      </p>
      <p v-if="!tusAlDia" class="mb-3">
        <strong>En 2027 la devolución sigue en {{ pesos(DEVOLUCION_TUS) }} por boleto.</strong> El
        de 1 hora con tarjeta queda entonces en {{ pesos(unaHoraTarjeta - DEVOLUCION_TUS) }}. Al
        {{ verifiedAt }}, la Intendencia no había publicado la tabla de 2027 para los demás viajes.
        Abajo está la de 2026, como referencia.
      </p>

      <VTable density="comfortable" class="cu-mobile-cards data-table mb-3">
        <thead>
          <tr>
            <th>Tarifa</th>
            <th class="text-right">Valor a bordo</th>
            <th class="text-right">Valor TUS</th>
            <th class="text-right">Devolución</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="fila in TARIFAS_TUS" :key="fila.id">
            <td data-label="">{{ fila.label }}</td>
            <td data-label="Valor a bordo" class="text-right">{{ pesos(fila.valorABordo) }}</td>
            <td data-label="Valor TUS" class="text-right">{{ pesos(fila.valorTus) }}</td>
            <td data-label="Devolución" class="text-right font-weight-bold">
              {{ pesos(fila.devolucion) }}
            </td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <!-- Costo de las tarjetas -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-2">Qué cuesta la tarjeta, y qué cuesta reponerla</h2>
      <p class="text-medium-emphasis mb-3">
        La Intendencia publica este precio <em>en viajes comunes</em>, no en pesos: así no queda
        viejo cuando cambia la tarifa. Sube con cada reposición, que es la parte que suele
        sorprender.
      </p>

      <div class="cards-grid mb-3">
        <VCard variant="flat" class="data-table pa-4">
          <div class="text-overline mb-2">Tarjeta STM (usuario corriente)</div>
          <BulletList class="mb-0">
            <li v-for="fila in COSTO_TARJETAS.corriente" :key="fila.vez">
              <strong>{{ fila.vez }}:</strong> {{ fila.costo.toLowerCase() }}
            </li>
          </BulletList>
        </VCard>
        <VCard variant="flat" class="data-table pa-4">
          <div class="text-overline mb-2">
            {{ COSTO_TARJETAS.especialesAplicaA }}
          </div>
          <BulletList class="mb-0">
            <li v-for="fila in COSTO_TARJETAS.especiales" :key="fila.vez">
              <strong>{{ fila.vez }}:</strong> {{ fila.costo.toLowerCase() }}
            </li>
          </BulletList>
        </VCard>
      </div>
    </section>

    <!-- Lo que no está -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-4">Lo que acá no vas a encontrar</h2>
      <VCard variant="flat" class="gap-card pa-4 pa-md-5">
        <div class="d-flex align-start">
          <VIcon icon="mdi-alert-circle-outline" color="warning" class="mr-3 mt-1" />
          <div>
            <p class="mb-2">
              <strong>Tarifas del interior.</strong> El STM es el sistema de Montevideo y ésta es la
              tabla de su Intendencia. Las urbanas de cada departamento las fija su propia
              intendencia y las de larga distancia el MTOP: son otras fuentes.
            </p>
            <p class="mb-2">
              <strong>Una tarifa que la Intendencia no publicó.</strong> La última publicada es la
              que empieza el {{ tablaNueva.desdeTexto }}. Calcular la siguiente por inflación daría
              una tabla verosímil y sería una cifra nuestra con cara de dato oficial.
            </p>
            <p class="mb-0">
              <strong>Qué líneas son «diferencial», resuelto.</strong> La propia página oficial
              enumera dos conjuntos distintos: con tarjeta dice «{{
                DIFERENCIAL_DISCREPANCIA.conTarjeta
              }}» y en efectivo «{{ DIFERENCIAL_DISCREPANCIA.enEfectivo }}», o sea
              {{ listar(DIFERENCIAL_DISCREPANCIA.soloEnEfectivo) }} de más. Reproducimos los dos
              textos como están publicados; antes de subirte a una de ésas, preguntá en el ómnibus.
            </p>
          </div>
        </div>
      </VCard>
    </section>

    <!-- Relacionadas -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-2">Seguir por acá</h2>
      <BulletList class="mb-0">
        <li>
          <NuxtLink :to="localePath('/conviene-auto-moto-o-omnibus-uruguay')"
            >¿Conviene auto, moto u ómnibus?</NuxtLink
          >
          — el mismo boleto puesto al lado de lo que cuesta un auto por mes, según el trayecto.
        </li>
        <li>
          <NuxtLink :to="localePath('/precio-de-la-nafta-uruguay')"
            >Precio de la nafta en Uruguay</NuxtLink
          >
          — el otro costo de moverse, con el histórico de ANCAP.
        </li>
        <li>
          <NuxtLink :to="localePath('/peajes-uruguay')">Peajes de Uruguay</NuxtLink> — los tres
          precios que tiene el mismo paso según cómo se pague.
        </li>
      </BulletList>
    </section>

    <!-- Fuentes -->
    <PageSources :sources="BOLETO_SOURCES">
      <template #after>
        Leídas el {{ verifiedAt }}. Ese día la página de tarifas todavía mostraba los precios de
        2026. Los de 2027 salen del aviso del ajuste, publicado el 30 de diciembre de 2026.
      </template>
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import {
  BOLETO_AJUSTE_2027_URL,
  BOLETO_SOURCES,
  BOLETO_TABLAS,
  BOLETO_VERIFIED_AT,
  COSTO_TARJETAS,
  DEVOLUCION_FRECUENTE,
  DEVOLUCION_TUS,
  DIAS_POR_MES,
  DIFERENCIAL_DISCREPANCIA,
  RECARGA_MINIMA,
  SUBURBANO_ANILLOS,
  SUBURBANO_FUERA_DE_MONTEVIDEO,
  SUBURBANO_JUBILADOS_MINIMO,
  SUBURBANO_PROTECCION,
  SUBURBANO_RECARGO_DESDE,
  SUBURBANO_RECARGO_EFECTIVO_PCT,
  SUBURBANO_SOURCE_LABEL,
  SUBURBANO_SOURCE_URL,
  SUBURBANO_VERIFIED_AT,
  SUBURBANO_VIGENTE_DESDE,
  TARIFAS_TUS,
  VIAJES_POR_DIA,
  boletoEn,
  cambiosBoleto,
  costoMensual,
  precioBoleto,
  sobrepreciosEfectivo,
  soloConTarjeta,
  type TablaBoleto,
} from '~/utils/boletoMontevideo'

const localePath = useLocalePath()

// La tarifa cambia sola el día en que empieza. El instante lo fija el servidor y viaja al navegador:
// si cada uno mirara su reloj, a la medianoche del 1.º de enero dibujarían precios distintos.
const ahora = useState('boleto-ahora', () => new Date().toISOString())
const { vigente, proxima } = boletoEn(new Date(ahora.value))
const [tablaVieja, tablaNueva] = BOLETO_TABLAS.slice(-2) as [TablaBoleto, TablaBoleto]
const cambios = cambiosBoleto(tablaVieja, tablaNueva)

/** Los centésimos sólo se imprimen cuando el precio los tiene: $52, pero $28,50. */
const pesos = (n: number): string =>
  n.toLocaleString('es-UY', {
    style: 'currency',
    currency: 'UYU',
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })

const porcentaje = (n: number): string =>
  `${(n * 100).toLocaleString('es-UY', { maximumFractionDigits: 0 })} %`

const listar = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`

const fecha = (iso: string): string =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

const verifiedAt = fecha(BOLETO_VERIFIED_AT)
const suburbanoDesde = fecha(SUBURBANO_VIGENTE_DESDE)
const suburbanoLeida = fecha(SUBURBANO_VERIFIED_AT)
const recargoDesde = fecha(SUBURBANO_RECARGO_DESDE)

const unaHoraTarjeta = precioBoleto(vigente.conTarjeta, 'una-hora')
const unaHoraEfectivo = precioBoleto(vigente.enEfectivo, 'una-hora')
const dosHorasTarjeta = precioBoleto(vigente.conTarjeta, 'dos-horas')
const dosHorasEfectivo = precioBoleto(vigente.enEfectivo, 'dos-horas')

/** La tabla TUS lleva escrito el precio a bordo: si no es el vigente, es la de la tarifa anterior. */
const tusAlDia = TARIFAS_TUS.find(t => t.id === 'una-hora')!.valorABordo === unaHoraTarjeta

const mesTarjeta = costoMensual(unaHoraTarjeta)
const mesEfectivo = costoMensual(unaHoraEfectivo)

const sobreprecios = sobrepreciosEfectivo(vigente)
const soloTarjeta = soloConTarjeta(vigente)

/**
 * La banda que se afirma en el texto. El mínimo se toma entre los boletos con sobreprecio real:
 * la combinación metropolitana cuesta igual de las dos formas, así que incluirla haría decir
 * «entre 0 % y 26 %», que describe otra cosa.
 */
const conSobreprecio = sobreprecios.filter(s => s.diferencia > 0)

/**
 * La combinación metropolitana, leída del catálogo y no escrita en el template: el párrafo afirma
 * que cuesta lo mismo de las dos formas, así que si la tarifa cambiara de un lado la frase pasaría
 * a mentir con un número puesto a mano.
 */
const metropolitana = sobreprecios.find(s => s.id === 'combinacion-metropolitana')!
const sobreprecioMaximo = Math.max(...conSobreprecio.map(s => s.ratio))
const sobreprecioMinimoUrbano = Math.min(...conSobreprecio.map(s => s.ratio))

const canonicalUrl = 'https://cambio-uruguay.com/precio-del-boleto-montevideo'
// Mismo texto de siempre con la cifra vigente: `$52`, sin el espacio que pone `pesos()`.
const corto = (n: number): string => pesos(n).replace(/\s/g, '')
const title = `Precio del boleto en Montevideo: ${corto(unaHoraTarjeta)}`
const description = `El boleto de 1 hora sale ${corto(unaHoraTarjeta)} con tarjeta STM y ${corto(unaHoraEfectivo)} en efectivo; el de 2 horas, ${corto(dosHorasTarjeta)} y ${corto(dosHorasEfectivo)}. Tarifas de la Intendencia vigentes desde enero de ${vigente.desde.slice(0, 4)}.`

defineOgImageComponent('Cambio', {
  title: 'Precio del boleto en Montevideo',
  subtitle: 'Tarifas con tarjeta STM, en efectivo, jubilado, estudiante y TUS',
  tag: 'TRANSPORTE',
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
        'precio del boleto montevideo, cuanto sale el boleto en montevideo, boleto 2 horas montevideo, tarifas stm, boleto jubilado montevideo, boleto estudiante montevideo, boleto zonal, boleto centrico, boleto tus mides, tarjeta stm precio, recarga minima stm, combinacion metropolitana',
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
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Precio del boleto en Montevideo',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'Article',
            headline: title,
            description,
            inLanguage: 'es-UY',
            dateModified: BOLETO_VERIFIED_AT,
            mainEntityOfPage: canonicalUrl,
            publisher: {
              '@type': 'Organization',
              name: 'Cambio Uruguay',
              url: 'https://cambio-uruguay.com',
            },
            citation: [
              ...BOLETO_SOURCES,
              { label: SUBURBANO_SOURCE_LABEL, url: SUBURBANO_SOURCE_URL },
            ].map(s => ({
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
   cualquier separación menor a 1em: por eso cada bloque declara el suyo. Ver app/AGENTS.md. */
.lead {
  font-size: 1.075rem;
  line-height: 1.6;
  margin-top: 0;
}
.table-note,
.sources-note {
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.gap-card {
  border: 1px solid rgba(var(--v-theme-warning), 0.35);
  border-radius: 12px;
}
.data-table {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}
.cards-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: 1fr;
}
@media (min-width: 720px) {
  .cards-grid {
    grid-template-columns: 1fr 1fr;
  }
}
</style>

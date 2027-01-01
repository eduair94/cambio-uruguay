<template>
  <VContainer class="feriados-anio py-8 py-md-12">
    <header class="mb-6 mb-md-8">
      <ShareButtons corner />
      <VChip color="primary" variant="flat" size="small" class="mb-4">FERIADOS</VChip>
      <h1 class="cu-page-title mb-4">
        Feriados 2027 en Uruguay: calendario con las 15 fechas y los 6 fines de semana largos
      </h1>
      <ProseText class="lead mb-6">
        <p>
          En 2027 hay <strong>{{ resumen.dias }} días de feriado</strong> y dejan
          <strong>{{ resumen.finesDeSemanaLargos }} fines de semana largos</strong>, dos de ellos de
          cuatro días: <strong>Carnaval</strong> (lunes 8 y martes 9 de febrero) y
          <strong>Semana de Turismo</strong> (jueves 25 y viernes 26 de marzo).
        </p>
        <p>
          El artículo 1 de la <strong>Ley 16.805</strong> corre al lunes <strong>dos</strong> de los
          tres feriados móviles: el 18 de mayo pasa al lunes 17 y el 12 de octubre al lunes 11. El
          19 de abril ya cae lunes solo.
        </p>
        <p>
          En el otro platillo,
          <strong>{{ resumen.enFinDeSemana }} feriados caen sábado o domingo</strong> y no se corren
          a ningún lado.
        </p>
      </ProseText>

      <div class="mb-6"><OwnVideoLink page="/feriados-2027-uruguay" /></div>

      <KeyNote icon="mdi-scale-balance" label="De dónde sale este calendario">
        No de una publicación oficial del año: el Estado no publica un calendario anual de feriados,
        publica las <strong>normas</strong>. Las trece fechas de abajo son las que una norma vigente
        nombra como feriado —las diez del artículo 2 de la Ley 16.805 y las tres de la Ley 6.997 que
        ese artículo no exceptúa—, con la regla de corrimiento del artículo 1 aplicada a 2027. Las
        dos que la ley nombra por su posición y no por su fecha, Carnaval y Semana de Turismo, salen
        de la Pascua, que en 2027 cae el <strong>domingo 28 de marzo</strong>.
      </KeyNote>
    </header>

    <!-- El almanaque: los doce meses en grilla, para ver e imprimir (utils/feriadosAnuales.ts,
         `almanaqueDe`). Va primero porque es lo que pide quien busca "calendario 2027". -->
    <section class="almanaque cu-gap-below" aria-labelledby="almanaque-titulo">
      <div class="almanaque-cabeza mb-2">
        <h2 id="almanaque-titulo" class="cu-section-title mb-0">Calendario 2027 con feriados</h2>
        <VBtn
          class="no-print"
          variant="tonal"
          size="small"
          prepend-icon="mdi-printer-outline"
          @click="imprimirAlmanaque"
        >
          Imprimir calendario
        </VBtn>
      </div>
      <p class="section-intro text-medium-emphasis mb-4 no-print">
        Los doce meses, con cada feriado en el día en que se observa. El botón imprime sólo el
        calendario, en una hoja A4.
      </p>
      <ul class="almanaque-leyenda" aria-label="Referencias del calendario">
        <li><span class="dia-marca dia-marca--pago" aria-hidden="true">1</span> Feriado pago</li>
        <li>
          <span class="dia-marca dia-marca--laborable" aria-hidden="true">1</span> Feriado no pago
        </li>
        <li>
          <span class="dia-marca dia-marca--tramo" aria-hidden="true">1</span> Fin de semana largo
        </li>
      </ul>
      <div class="almanaque-grilla">
        <div v-for="m in almanaque" :key="m.mes" class="almanaque-mes">
          <table class="mes-tabla">
            <caption class="mes-nombre">
              {{
                nombreDelMes(m.mes)
              }}
            </caption>
            <thead>
              <tr>
                <th v-for="d in DIAS_DE_LA_SEMANA" :key="d.largo" scope="col" :abbr="d.largo">
                  {{ d.corto }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(semana, i) in m.semanas" :key="i">
                <td v-for="(dia, j) in semana" :key="j" :class="claseDelDia(dia)">
                  <template v-if="dia">
                    <span class="dia-marca">{{ dia.dia }}</span>
                    <span v-if="dia.feriados.length" class="d-sr-only">
                      , {{ dia.feriados.map(f => f.nombre).join(', ') }}</span
                    >
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
          <ul v-if="m.feriados.length" class="mes-feriados">
            <li v-for="f in m.feriados" :key="f.key">
              <strong>{{ numeroDelDia(f.observado) }}</strong> {{ f.nombre }}
            </li>
          </ul>
        </div>
      </div>
      <p class="almanaque-pie print-only">
        Feriados de Uruguay en 2027 según las leyes 16.805, 6.997 y 12.590. Fuente:
        cambio-uruguay.com/feriados-2027-uruguay
      </p>
    </section>

    <!-- Se esconde solo cuando vence: después del 9/1 no le sirve a nadie. -->
    <section v-if="finDeAnioVigente" id="fin-de-anio" class="cu-gap-below no-print">
      <h2 class="cu-section-title mb-2">
        Ómnibus y servicios el 31 de diciembre y el 1.º de enero
      </h2>
      <p class="section-intro text-medium-emphasis mb-4">
        En Montevideo no hay ómnibus urbanos el viernes 1.º de enero. El jueves 31, las últimas
        salidas son entre las 18 y las 19.
      </p>
      <FactTable
        :headers="FIN_DE_ANIO_HEADERS"
        :items="FIN_DE_ANIO"
        caption="Servicios de Montevideo en Año Nuevo"
      />
      <BulletList class="mt-4" :items="FIN_DE_ANIO_NOTAS" />
      <p class="text-caption text-medium-emphasis mt-4 mb-0">
        Fuente:
        <a
          href="https://montevideo.gub.uy/noticias/servicios-especiales-de-la-im-por-las-fiestas-tradicionales"
          target="_blank"
          rel="noopener noreferrer"
          >Intendencia de Montevideo</a
        >, leída el 28 de diciembre de 2026.
      </p>
    </section>

    <!-- Fines de semana largos -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Los {{ tramos.length }} fines de semana largos</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Tramos de tres días o más sin un día hábil en medio, contando sábado y domingo como no
        hábiles —el supuesto es la semana de lunes a viernes, no una regla legal: ninguna norma
        obliga a un comercio a cerrar en feriado—.
      </p>

      <VRow dense>
        <VCol v-for="tramo in tramos" :key="tramo.desde" cols="12" sm="6" md="4">
          <VCard variant="flat" class="tramo-card pa-4 h-100">
            <div class="d-flex align-center justify-space-between mb-2">
              <VChip :color="tramo.dias >= 4 ? 'success' : 'primary'" size="small" variant="tonal">
                {{ tramo.dias }} días
              </VChip>
              <span class="text-caption text-medium-emphasis">{{ mesDe(tramo.desde) }}</span>
            </div>
            <div class="font-weight-medium mb-1">{{ rango(tramo.desde, tramo.hasta) }}</div>
            <p class="text-body-2 text-medium-emphasis mb-0">{{ motivo(tramo) }}</p>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- El calendario -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">El calendario, día por día</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        La columna que importa para planificar es <strong>«se observa»</strong>: es el día en que el
        feriado efectivamente cae en 2027, ya corrido si correspondía.
      </p>

      <VTable class="feriados-table cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th scope="col">Feriado</th>
            <th scope="col">Se observa</th>
            <th scope="col">¿Pago?</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="fila in calendario" :key="fila.key">
            <td data-label="">
              <span class="font-weight-medium">{{ fila.nombre }}</span>
              <span v-if="fila.declarada" class="d-block text-caption text-medium-emphasis mt-1">
                La ley lo declara el {{ formatoLargo(fila.declarada) }}; {{ explicacion(fila) }}
              </span>
              <span
                v-else-if="fila.origen === 'pascua'"
                class="d-block text-caption text-medium-emphasis mt-1"
              >
                La ley nombra el día, no la fecha: sale de la Pascua del 28 de marzo.
              </span>
            </td>
            <td data-label="Se observa">
              <div class="d-flex flex-wrap align-center gr-1 gc-2">
                <span class="text-no-wrap">{{ formatoLargo(fila.observado) }}</span>
                <VChip
                  v-if="esFinDeSemana(fila.observado)"
                  color="warning"
                  size="x-small"
                  variant="tonal"
                >
                  Cae fin de semana
                </VChip>
              </div>
            </td>
            <td data-label="¿Pago?">
              <VChip :color="fila.pago ? 'success' : 'default'" size="small" variant="tonal">
                {{ fila.pago ? 'Pago' : 'Laborable' }}
              </VChip>
            </td>
          </tr>
        </tbody>
      </VTable>

      <VCard variant="flat" class="pay-card pa-5 pa-md-6 mt-6">
        <div class="text-overline mb-2">Los {{ resumen.pagos }} que son pagos</div>
        <p class="callout-text mb-0">
          En el 1.º de enero, el 1.º de mayo, el 18 de julio, el 25 de agosto y el 25 de diciembre
          el artículo 18 de la <strong>Ley 12.590</strong> establece que el trabajador percibe
          remuneración como si trabajara, y que <strong>si trabaja recibe paga doble</strong>. Los
          otros diez son laborables: se trabaja normalmente y se cobra como un día común. En 2027
          tres de los cinco pagos —1.º de mayo, 18 de julio y 25 de diciembre— caen sábado o
          domingo.
        </p>
      </VCard>
    </section>

    <!-- Lo que 2027 se come -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">
        Los {{ resumen.enFinDeSemana }} feriados que 2027 se come
      </h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Ninguno de estos se corre, y no es un olvido de la ley: el artículo 2 de la Ley 16.805 dice
        que estas fechas «se continuarán observando en el día de la semana que ocurriere, cualquiera
        que este fuera». Un feriado en domingo se pierde.
      </p>
      <BulletList>
        <li v-for="fila in enFinDeSemana" :key="fila.key">
          <strong>{{ fila.nombre }}</strong> — {{ formatoLargo(fila.observado) }}
          <span v-if="fila.pago" class="text-medium-emphasis">(y es feriado pago)</span>
        </li>
      </BulletList>
      <p class="text-body-2 text-medium-emphasis mt-4 mb-0">
        El contraste con los móviles es el punto de toda la regla: el 18 de mayo cae martes y el 12
        de octubre también, y los dos pasan al lunes anterior justamente para no perderse en medio
        de la semana. Cuál se corre y cuál no lo decide la norma que lo declara, no el calendario:
        <NuxtLink :to="localePath('/feriados-que-se-corren-uruguay')" class="cu-link">
          qué feriados se corren al lunes y por qué</NuxtLink
        >.
      </p>
    </section>

    <!-- Para cambiar plata -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Si el feriado te agarra necesitando cambiar plata</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Esta página no te puede decir si abre tu casa de cambio: ninguna norma las obliga a cerrar
        en feriado ni a abrir, así que cada casa lo decide y el horario de un feriado no siempre es
        el que figura publicado. Lo que sí sirve de antemano es saber <em>qué lunes</em> va a ser
        feriado, que es la tabla de arriba.
      </p>
      <RowList>
        <RowItem :to="localePath('/casas-de-cambio-abiertas-fin-de-semana')">
          Casas abiertas fin de semana
        </RowItem>
        <RowItem :to="localePath('/sucursal')"> Horarios por sucursal </RowItem>
        <RowItem :to="localePath('/guias/trabajar-el-24-y-31-de-diciembre-uruguay')">
          El 24 y el 31 de diciembre
        </RowItem>
        <RowItem :to="localePath('/licencias-especiales-uruguay')"> Licencias especiales </RowItem>
        <RowItem :to="localePath('/salario-vacacional-uruguay')"> Salario vacacional </RowItem>
      </RowList>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <!-- FAQ -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Preguntas frecuentes</h2>
      <FaqPanels :items="FAQ" />
    </section>

    <!-- Fuentes -->
    <PageSources :sources="FERIADOS_SOURCES">
      Las normas se contrastaron contra su texto en IMPO y contra el MTSS el {{ verifiedAt }}. Acá
      no figura el calendario de 1919 completo: la Ley 6.997 declaró dieciocho fechas y varias
      dejaron de observarse hace décadas, así que sólo entran las que una norma posterior y vigente
      vuelve a nombrar. La fecha de Carnaval y de Semana de Turismo no la publica ninguna de esas
      normas: sale de la Pascua, y la Pascua de 2027 es el 28 de marzo.
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import { FERIADOS_SOURCES, FERIADOS_VERIFIED_AT } from '~/utils/feriados'
import {
  almanaqueDe,
  calendarioDe,
  diaDeLaSemana,
  finesDeSemanaLargosDe,
  resumenDe,
  type DiaDelAlmanaque,
  type FeriadoDelAnio,
  type TramoLibre,
} from '~/utils/feriadosAnuales'
import { montevideoToday } from '~/utils/newsletterIssue'

const ANIO = 2027

const localePath = useLocalePath()

// Todo se resuelve una vez, en tiempo de módulo: el calendario de un año es una constante, no un
// dato vivo, así que no hay nada que recalcular por pedido ni nada que pueda discrepar entre el
// servidor y el cliente.
const calendario = calendarioDe(ANIO)
const tramos = finesDeSemanaLargosDe(ANIO)
const resumen = resumenDe(ANIO)
const almanaque = almanaqueDe(ANIO)

// Aviso de la Intendencia de Montevideo del 23/12/2026. El último dato que vence es el del 9/1.
const FIN_DE_ANIO_HASTA = '2027-01-09'
const hoy = useState('feriados-2027-hoy', () => montevideoToday())
const finDeAnioVigente = computed(() => hoy.value < FIN_DE_ANIO_HASTA)
const FIN_DE_ANIO_HEADERS = [
  { key: 'servicio', title: 'Servicio' },
  { key: 'vispera', title: '31 de diciembre', prose: true },
  { key: 'feriado', title: '1.º de enero', prose: true },
]
const FIN_DE_ANIO = [
  {
    servicio: 'Ómnibus urbanos',
    vispera: 'Últimas salidas entre las 18 y las 19',
    feriado: 'No hay: es el Día del Transportista',
  },
  {
    servicio: 'Locales de la tarjeta STM',
    vispera:
      'Tres Cruces de 9 a 15, Nuevocentro de 10 a 15, Colón y Río Branco de 9 a 17, anexo de la IM de 10 a 13, Belloni de 9 a 14',
    feriado: 'Cerrados',
  },
  { servicio: 'Estacionamiento tarifado', vispera: 'Funciona normal', feriado: 'No funciona' },
  { servicio: 'Policlínicas municipales', vispera: 'De 10:15 a 12:45', feriado: 'Cerradas' },
  { servicio: 'Mercado Agrícola', vispera: 'De 9 a 18', feriado: 'Cerrado' },
]
const FIN_DE_ANIO_NOTAS = [
  '**Interdepartamentales:** la intendencia no los informa. Consultá a la empresa antes de ir a la terminal.',
  '**SUCIVE:** no opera desde el 31 de diciembre a las 14:00 hasta el jueves 7 de enero; sólo queda la consulta de deuda. Registro de Vehículos atiende el 31 con agenda, de 10:15 a 12:45, y cierra del 1 al 6.',
  '**Multas de tránsito:** no se pueden ingresar descargos en Montevideo desde el 31 de diciembre hasta el 9 de enero.',
  '**Basura:** no la saques desde el mediodía del 31 hasta la primera hora del sábado 2.',
  '**Bancos y supermercados:** están en [el 24 y el 31 de diciembre](/guias/trabajar-el-24-y-31-de-diciembre-uruguay).',
]

// Lunes primero, como se imprimen los almanaques acá; `abbr` le da a un lector de pantalla el
// nombre entero del día en vez de "Mi".
const DIAS_DE_LA_SEMANA = [
  { corto: 'Lu', largo: 'lunes' },
  { corto: 'Ma', largo: 'martes' },
  { corto: 'Mi', largo: 'miércoles' },
  { corto: 'Ju', largo: 'jueves' },
  { corto: 'Vi', largo: 'viernes' },
  { corto: 'Sá', largo: 'sábado' },
  { corto: 'Do', largo: 'domingo' },
] as const

const NOMBRE_DEL_MES = new Intl.DateTimeFormat('es-UY', { month: 'long', timeZone: 'UTC' })
const nombreDelMes = (mes: number) => {
  const nombre = NOMBRE_DEL_MES.format(new Date(Date.UTC(ANIO, mes, 1)))
  return nombre.charAt(0).toUpperCase() + nombre.slice(1)
}
const numeroDelDia = (iso: string) => Number(iso.slice(8, 10))

/**
 * La marca de cada día va por FORMA y no sólo por color, para que se lea impresa en blanco y negro:
 * feriado pago = círculo lleno, feriado no pago = anillo, fin de semana largo = franja con raya.
 */
function claseDelDia(dia: DiaDelAlmanaque | null): Record<string, boolean> {
  if (!dia) return { 'dia-vacio': true }
  const pago = dia.feriados.some(f => f.pago)
  return {
    'dia-finde': dia.finDeSemana,
    'dia-pago': pago,
    'dia-laborable': dia.feriados.length > 0 && !pago,
    'dia-tramo': dia.enFinDeSemanaLargo,
  }
}

/**
 * Imprime SÓLO el calendario: la clase en <html> activa las reglas de impresión de abajo (que
 * esconden todo lo que no contiene al almanaque) y se saca al terminar. Un Ctrl+P sin el botón
 * sigue imprimiendo la página entera, como antes.
 */
function imprimirAlmanaque() {
  const root = document.documentElement
  root.classList.add('imprimir-almanaque')
  window.addEventListener('afterprint', () => root.classList.remove('imprimir-almanaque'), {
    once: true,
  })
  window.print()
}

// El porqué de la fila, derivado del corrimiento y no escrito a mano: los dos feriados que 2027
// corre caen martes, pero el motivo tiene tres formas y un literal sería falso el año en que una de
// las otras dos aparezca.
function explicacion(fila: FeriadoDelAnio): string {
  switch (fila.corrimiento) {
    case 'lunes-anterior':
      return 'cae martes o miércoles, así que pasa al lunes inmediato anterior.'
    case 'lunes-siguiente':
      return 'cae jueves o viernes, así que pasa al lunes inmediato siguiente.'
    default:
      return 'se observa en su propia fecha.'
  }
}

const esFinDeSemana = (iso: string) => {
  const d = diaDeLaSemana(iso)
  return d === 0 || d === 6
}
const enFinDeSemana = calendario.filter(f => esFinDeSemana(f.observado))

const LARGO = new Intl.DateTimeFormat('es-UY', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const CORTO = new Intl.DateTimeFormat('es-UY', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
const MES = new Intl.DateTimeFormat('es-UY', { month: 'long', timeZone: 'UTC' })

const formatoLargo = (iso: string) => LARGO.format(new Date(`${iso}T00:00:00Z`))
const mesDe = (iso: string) => MES.format(new Date(`${iso}T00:00:00Z`))
const rango = (desde: string, hasta: string) =>
  `${CORTO.format(new Date(`${desde}T00:00:00Z`))} → ${CORTO.format(new Date(`${hasta}T00:00:00Z`))}`
const motivo = (tramo: TramoLibre) => `Lo arma ${tramo.feriados.join(' y ')}.`

const FAQ = [
  {
    question: '¿Hay ómnibus el 1.º de enero de 2027?',
    answer:
      'En Montevideo no hay servicio urbano: es el Día del Transportista. El 31 de diciembre las últimas salidas son entre las 18 y las 19. Lo informó la Intendencia de Montevideo.',
  },
  {
    question: '¿Cuántos feriados hay en Uruguay en 2027?',
    answer:
      'Quince días. Son las diez entradas del artículo 2 de la Ley 16.805 —dos de ellas, Carnaval y Semana de Turismo, de dos días cada una— más los tres feriados de la Ley 6.997 que ese artículo no exceptúa: el 19 de abril, el 18 de mayo y el 12 de octubre. Cinco de los quince son feriados pagos.',
  },
  {
    question: '¿Cuándo es Carnaval en 2027?',
    answer:
      'El lunes 8 y el martes 9 de febrero. La ley no fija una fecha: nombra el lunes y el martes de Carnaval, que son los dos días anteriores al miércoles de Ceniza. En 2027 la Pascua cae el 28 de marzo, así que el miércoles de Ceniza es el 10 de febrero.',
  },
  {
    question: '¿Cuándo es la Semana de Turismo de 2027?',
    answer:
      'Los feriados son el jueves 25 y el viernes 26 de marzo, que son el Jueves y el Viernes Santo de la Pascua del 28 de marzo de 2027. La semana entera no es feriado: la ley declara feriado esos dos días.',
  },
  {
    question: '¿Qué feriados se corren al lunes en 2027?',
    answer:
      'Dos de los tres móviles. El 18 de mayo cae martes y pasa al lunes 17; el 12 de octubre también cae martes y pasa al lunes 11. El 19 de abril ya cae lunes, así que se observa en su propia fecha. La regla es el artículo 1 de la Ley 16.805: martes y miércoles pasan al lunes anterior, jueves y viernes al lunes siguiente.',
  },
  {
    question: '¿Cuántos fines de semana largos tiene 2027?',
    answer:
      'Seis tramos de tres días o más: el Año Nuevo (cae viernes), Carnaval y Semana de Turismo con cuatro días cada uno, el 19 de abril, el 17 de mayo y el 11 de octubre. Supone semana de lunes a viernes; ninguna norma obliga a cerrar en feriado.',
  },
  {
    question: '¿Qué pasa con los feriados que caen sábado o domingo?',
    answer:
      'Se pierden. En 2027 son cuatro: el 1.º de mayo y el 19 de junio caen sábado, el 18 de julio domingo y el 25 de diciembre sábado. El artículo 2 de la Ley 16.805 dice que esas fechas se observan «en el día de la semana en que ocurrieren, cualquiera fuere el mismo», así que no se corren a ningún lado.',
  },
] as const

const verifiedAt = new Date(`${FERIADOS_VERIFIED_AT}T00:00:00Z`).toLocaleDateString('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const canonicalUrl = 'https://cambio-uruguay.com/feriados-2027-uruguay'
const title = 'Feriados 2027: 6 fines de semana largos'
const description =
  'Los 15 días de feriado de 2027 en Uruguay: Carnaval el 8 y 9 de febrero, Turismo el 25 y 26 de marzo, 6 fines de semana largos y 4 que se pierden.'

defineOgImageComponent('Cambio', {
  title: 'Feriados 2027 en Uruguay',
  subtitle: '15 días de feriado y 6 fines de semana largos',
  tag: 'FERIADOS',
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
        'feriados 2027, feriados 2027 uruguay, calendario de feriados 2027, fines de semana largos 2027, carnaval 2027 uruguay, semana de turismo 2027, 19 de abril 2027, 18 de mayo 2027, 12 de octubre 2027, feriados pagos 2027',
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
                name: 'Feriados que se corren al lunes en Uruguay',
                item: 'https://cambio-uruguay.com/feriados-que-se-corren-uruguay',
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: 'Feriados 2027 en Uruguay',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: FAQ.map(f => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          },
          {
            '@type': 'Article',
            headline:
              'Feriados 2027 en Uruguay: calendario con las 15 fechas y los 6 fines de semana largos',
            description,
            inLanguage: 'es-UY',
            mainEntityOfPage: canonicalUrl,
            publisher: { '@type': 'Organization', name: 'Cambio Uruguay' },
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.lead {
  font-size: var(--cu-font-lead);
  line-height: 1.75;
  margin-top: 0;
}

.pay-card,
.tramo-card {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
}

.callout-text,
.section-intro {
  line-height: 1.7;
  margin-top: 0;
}

.feriados-table {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
}

/* El almanaque ------------------------------------------------------------------------------ */
.almanaque-cabeza {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.almanaque-leyenda {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
  list-style: none;
  margin: 0 0 1.25rem;
  padding: 0;
  font-size: 0.875rem;
}

.almanaque-leyenda li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.almanaque-grilla {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 15.5rem), 1fr));
  gap: 1.75rem 2rem;
}

.mes-tabla {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-variant-numeric: tabular-nums;
}

.mes-nombre {
  text-align: left;
  font-weight: 700;
  font-size: 1rem;
  padding-bottom: 0.4rem;
}

.mes-tabla th {
  font-size: var(--cu-font-label);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  padding: 0 0 0.25rem;
  text-align: center;
}

.mes-tabla td {
  text-align: center;
  padding: 2px 0;
  font-size: var(--cu-font-list);
}

.dia-marca {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.85rem;
  height: 1.85rem;
  border-radius: 50%;
  border: 2px solid transparent;
  line-height: 1;
}

.dia-finde .dia-marca {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* El fin de semana largo es una franja corrida de lado a lado, con una raya abajo que sobrevive a
   una impresora que no imprime fondos. */
.dia-tramo {
  background: rgba(var(--v-theme-primary), 0.1);
  box-shadow: inset 0 -2px 0 rgba(var(--v-theme-primary), 0.55);
}

.dia-laborable .dia-marca {
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-surface));
  font-weight: 700;
}

.dia-pago .dia-marca {
  background: rgb(var(--v-theme-success));
  border-color: rgb(var(--v-theme-success));
  color: rgb(var(--v-theme-on-success));
  font-weight: 700;
}

/* La leyenda usa las mismas marcas, sueltas. */
.dia-marca--laborable {
  border-color: rgb(var(--v-theme-primary));
  font-weight: 700;
}

.dia-marca--pago {
  background: rgb(var(--v-theme-success));
  border-color: rgb(var(--v-theme-success));
  color: rgb(var(--v-theme-on-success));
  font-weight: 700;
}

.dia-marca--tramo {
  border-radius: 4px;
  background: rgba(var(--v-theme-primary), 0.1);
  box-shadow: inset 0 -2px 0 rgba(var(--v-theme-primary), 0.55);
}

.mes-feriados {
  list-style: none;
  margin: 0.5rem 0 0;
  padding: 0;
  font-size: 0.8rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* El número en su columna: un nombre largo que baja de línea sigue debajo del nombre. */
.mes-feriados li {
  display: grid;
  grid-template-columns: 1.5rem minmax(0, 1fr);
}

.mes-feriados strong {
  color: rgb(var(--v-theme-on-surface));
}

.print-only {
  display: none;
}

.almanaque-pie {
  font-size: 0.75rem;
  margin: 1rem 0 0;
}
</style>

<!-- Impresión del almanaque. Sin `scoped`: tiene que alcanzar a <html> y a los contenedores del
     layout. Sólo actúa con la clase que pone el botón, así que un Ctrl+P normal no cambia. Esconde
     todo elemento que no sea el almanaque, no esté adentro de él ni lo contenga (`:has`), en vez del
     truco de `visibility`, que deja el resto ocupando lugar y saca hojas en blanco. -->
<style>
@media print {
  html.imprimir-almanaque body *:not(:has(.almanaque)):not(.almanaque):not(.almanaque *) {
    display: none !important;
  }

  html.imprimir-almanaque body *:has(.almanaque) {
    margin: 0 !important;
    padding: 0 !important;
    min-height: 0 !important;
    max-width: none !important;
    box-shadow: none !important;
  }

  html.imprimir-almanaque .almanaque {
    margin: 0 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  html.imprimir-almanaque .almanaque .no-print,
  html.imprimir-almanaque .almanaque ins.adsbygoogle,
  html.imprimir-almanaque .almanaque .google-auto-placed {
    display: none !important;
  }

  html.imprimir-almanaque .almanaque .print-only {
    display: block !important;
  }

  html.imprimir-almanaque .almanaque-grilla {
    grid-template-columns: repeat(3, 1fr) !important;
    gap: 5mm 8mm !important;
  }

  html.imprimir-almanaque .almanaque-mes {
    break-inside: avoid;
  }

  html.imprimir-almanaque .mes-tabla td {
    padding: 0 !important;
    font-size: 8.5pt !important;
  }

  html.imprimir-almanaque .dia-marca {
    width: 5.6mm !important;
    height: 5.6mm !important;
    border-width: 1.5px !important;
  }

  html.imprimir-almanaque .mes-feriados {
    font-size: 7pt !important;
    margin-top: 1mm !important;
  }

  @page {
    size: A4 portrait;
    margin: 10mm;
  }
}
</style>

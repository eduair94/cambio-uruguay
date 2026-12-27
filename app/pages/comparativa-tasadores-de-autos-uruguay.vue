<!--
  Los mismos autos y motos pasados por dos tasadores gratuitos —el del sitio y Usado Justo— y de
  dónde sale cada diferencia. Todo el contenido es una foto fechada que vive en
  utils/valuationComparison.ts: la página no pide nada a ningún servidor.
-->
<template>
  <VContainer class="py-6 py-md-10 comparison">
    <PageCrumbs
      :items="[
        { title: 'Autos usados', to: localePath(CARS_PATH) },
        { title: '¿Cuánto vale mi auto?', to: localePath(CAR_VALUATION_PATH) },
        { title: 'Comparativa de tasadores' },
      ]"
      class="px-0 mb-2"
    />

    <header class="mb-6">
      <h1 class="cu-page-title mb-2">
        Dos tasadores de autos usados, los mismos ejemplos: en qué coinciden y en qué no
      </h1>
      <p class="text-body-1 mb-3">
        En Uruguay hay dos herramientas gratuitas que contestan lo mismo —cuánto vale un auto usado
        y si lo que te piden está caro— a partir de los avisos publicados: la
        <NuxtLink :to="localePath(CAR_VALUATION_PATH)">nuestra</NuxtLink> y
        <a :href="VALUATION_REFERENCE.url" v-bind="NEW_TAB">{{ VALUATION_REFERENCE.name }}</a
        >. El {{ capturedOn }} les pasamos los mismos {{ summary.cars }} autos, con los mismos
        kilómetros, y {{ VALUATION_COMPARISON_MOTOS.length }} motos. Acá está cada número, de dónde
        sale cada diferencia y qué cambiamos en la nuestra después de mirar.
      </p>
      <div class="comparison__summary" data-testid="comparison-summary">
        <div class="comparison__fact">
          <p class="text-h5 font-weight-bold mb-1">{{ signless(summary.medianGap, 1) }}</p>
          <p class="text-body-2 mb-0">
            es la diferencia mediana entre los dos precios. En {{ summary.within5 }} de
            {{ summary.cars }} autos, menos de 5&nbsp;%.
          </p>
        </div>
        <div class="comparison__fact">
          <p class="text-h5 font-weight-bold mb-1">{{ signless(summary.patenteGap, 0) }}</p>
          <p class="text-body-2 mb-0">
            más da nuestra patente que la suya. El SUCIVE cobra sobre el valor entero, no sin IVA.
          </p>
        </div>
        <div class="comparison__fact">
          <p class="text-h5 font-weight-bold mb-1">
            {{ signless(VALUATION_BACKTEST.cohort.coverage, 0) }} →
            {{ signless(VALUATION_BACKTEST.ladder.coverage, 0) }}
          </p>
          <p class="text-body-2 mb-0">
            de los casos contesta ahora nuestro tasador: la otra herramienta contestaba más, y lo
            arreglamos.
          </p>
        </div>
      </div>
      <VAlert type="info" variant="outlined" density="comfortable" class="mt-4">
        Las dos trabajan con precios <strong>pedidos</strong>, no con ventas cerradas. Esto es una
        foto del {{ capturedOn }}: los avisos cambian todas las semanas y hoy cualquiera de las dos
        puede dar otro número. Lo que no cambia de un día para otro es el método.
      </VAlert>
    </header>

    <section id="autos" class="mt-8">
      <h2 class="cu-section-title mb-2">Los mismos doce autos</h2>
      <p class="text-body-1 mb-3">
        Para cada auto tomamos el rango que {{ VALUATION_REFERENCE.name }} publicaba en su página de
        ese modelo y año, con los kilómetros que esa página da como típicos, y le pedimos a nuestro
        tasador el mismo auto con esos mismos kilómetros. Elegimos los modelos antes de mirar los
        resultados. Van ordenados del que menos se diferencia al que más.
      </p>
      <DataTableTools
        :tools="false"
        :headers="carHeaders"
        :items="carRows"
        class="comparison__data"
        data-testid="comparison-cars"
      >
        <template #item.km="{ item }">{{ grouped(item.km) }}</template>
        <template #item.referenceCentre="{ item }">
          <a :href="item.reference.url" v-bind="NEW_TAB">{{ item.referenceRange }}</a>
          <span class="comparison__sub">{{ item.reference.adverts }} avisos</span>
        </template>
        <template #item.oursMid="{ item }">
          <NuxtLink :to="item.oursTo">{{ item.oursRange }}</NuxtLink>
          <span class="comparison__sub">
            centro {{ usd(item.ours.mid) }} · {{ item.ours.adverts }} avisos del año
          </span>
        </template>
        <template #item.gap="{ item }">{{ signed(item.gap, 1) }}</template>
      </DataTableTools>
      <p class="text-body-2 text-medium-emphasis mt-2 mb-0">
        «Diferencia» es nuestro centro contra el centro de su rango (su página publica el rango, no
        el número del medio). Los avisos no son lo mismo en cada columna: los suyos son los del
        modelo de un año antes a uno después, o tres; los nuestros, los del mismo año sin deuda ni
        choque declarados. Cada rango abre la página de donde sale.
      </p>
      <ProseText class="text-body-1 mt-4 mb-0"
        ><p>En {{ summary.within2 }} de {{ summary.cars }} la diferencia es menor a 2&nbsp;%.</p>
        <p>
          La mayor es la {{ summary.widest.name }} ({{ signed(summary.widest.gap, 0) }}), y no es
          casualidad: con 238.000 km «típicos» y versiones 4x2 y 4x4 mezcladas, los dos rangos son
          enormes. El suyo va de US$&nbsp;30.900 a 45.600 y el nuestro de 30.762 a 48.229.
        </p>
        <p>
          Cuando dos tasadores coinciden, el precio está bien establecido; cuando no, lo que hay es
          poca muestra o autos distintos con el mismo nombre, y ningún número reemplaza abrir los
          avisos.
        </p></ProseText
      >
    </section>

    <section id="metodo" class="cu-gap-above">
      <h2 class="cu-section-title mb-2">Por qué no dan exactamente lo mismo</h2>
      <p class="text-body-1 mb-3">
        Lo que sigue del método de {{ VALUATION_REFERENCE.name }} es lo que publica en su
        <a :href="VALUATION_REFERENCE.methodUrl" v-bind="NEW_TAB">página de fuentes y metodología</a
        >: «{{ VALUATION_REFERENCE.methodQuote }}»
      </p>
      <div class="comparison__diffs">
        <article v-for="item in VALUATION_DIFFERENCES" :key="item.id" class="comparison__diff">
          <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ item.topic }}</h3>
          <dl class="comparison__pair">
            <div>
              <dt>Cambio Uruguay</dt>
              <dd>{{ item.ours }}</dd>
            </div>
            <div>
              <dt>{{ VALUATION_REFERENCE.name }}</dt>
              <dd>{{ item.reference }}</dd>
            </div>
          </dl>
          <ProseText class="text-body-2 mb-0" label="Qué cambia:" :text="item.effect" />
        </article>
      </div>
    </section>

    <section id="prueba" class="cu-gap-above">
      <h2 class="cu-section-title mb-2">La prueba: los dos métodos sobre los mismos avisos</h2>
      <p class="text-body-1 mb-3">
        Doce ejemplos muestran, no prueban. Para saber qué método se acerca más tomamos los
        {{ grouped(VALUATION_BACKTEST.adverts) }} avisos limpios de nuestro directorio y tasamos
        cada uno con todos los demás, como si no estuviera publicado, y miramos a cuánto quedó el
        cálculo de lo que ese aviso pide.
      </p>
      <VAlert type="warning" variant="outlined" density="comfortable" class="mb-4">
        El método de {{ VALUATION_REFERENCE.name }} que medimos acá es una
        <strong>reimplementación nuestra</strong> de lo que describe su página, corrida sobre
        nuestros avisos. No es su código ni su muestra: su herramienta real puede dar distinto.
      </VAlert>
      <VTable
        class="cu-mobile-cards cu-roomy"
        density="comfortable"
        data-testid="comparison-backtest"
      >
        <thead>
          <tr>
            <th scope="col">Método</th>
            <th scope="col" class="text-end">Avisos que alcanza</th>
            <th scope="col" class="text-end">Error mediano</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in backtestRows" :key="row.label">
            <td data-label="">{{ row.label }}</td>
            <td data-label="Avisos que alcanza" class="text-end">{{ row.coverage }}</td>
            <td data-label="Error mediano" class="text-end">{{ row.error }}</td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-2 text-medium-emphasis mt-2 mb-3">
        El error de las dos primeras filas está medido sobre los mismos
        {{ grouped(VALUATION_BACKTEST.common) }} avisos, los que alcanzan los dos métodos. En los
        que el nuestro no alcanzaba, la recta queda a
        {{ signless(VALUATION_BACKTEST.regression.errorWhereCohortAbstains, 1) }} y el escalón nuevo
        a {{ signless(VALUATION_BACKTEST.ladder.errorWhereCohortAbstained, 1) }}.
      </p>
      <BulletList class="text-body-1 mb-0">
        <li>
          <strong>En precisión, casi empate.</strong> Donde los dos contestan, nuestro cálculo queda
          a {{ signless(VALUATION_BACKTEST.cohort.error, 1) }} y la recta a
          {{ signless(VALUATION_BACKTEST.regression.error, 1) }}. Eligiendo la versión, el nuestro
          baja a {{ signless(VALUATION_BACKTEST.cohort.errorWithVersion, 1) }}.
        </li>
        <li>
          <strong>En alcance, ganaba el suyo por lejos.</strong> Juntar años le da respuesta para
          {{ signless(VALUATION_BACKTEST.regression.coverage, 0) }} de los avisos; pedir cinco del
          mismo año nos dejaba en {{ signless(VALUATION_BACKTEST.cohort.coverage, 0) }}. Uno de cada
          tres autos se quedaba sin número.
        </li>
        <li>
          <ProseText class="mb-0"
            ><p>
              <strong>No era por falta de avisos.</strong> Revisamos la lectura antes de tocar la
              cuenta: de Mercado Libre entran
              {{ grouped(VALUATION_BACKTEST.unanswered.mercadoLibre.read) }} de los
              {{ grouped(VALUATION_BACKTEST.unanswered.mercadoLibre.reported) }} que informa.
            </p>
            <p>
              Lo que faltaba era sumar: un modelo con doce avisos repartidos en ocho años no junta
              cinco en ninguno. Sumando los de los años vecinos, nuestro tasador llega al mismo
              {{ signless(VALUATION_BACKTEST.ladder.coverage, 0) }}.
            </p>
            <p>
              Lo que sigue sin respuesta son, sobre todo,
              {{ grouped(VALUATION_BACKTEST.unanswered.tinyModels.models) }} modelos con menos de
              cinco avisos en total: ahí ningún método tiene con qué.
            </p></ProseText
          >
        </li>
        <li>
          <strong>La recta se rompe con pocos datos.</strong> En
          {{ VALUATION_BACKTEST.regression.broken }} de
          {{ grouped(VALUATION_BACKTEST.regression.reached) }} casos dio un precio imposible, cero o
          negativo. La misma cuenta sobre el logaritmo del precio no se rompió nunca y queda a
          {{ signless(VALUATION_BACKTEST.regression.errorLog, 1) }}.
        </li>
        <li>
          <strong>Los kilómetros importan más lejos de lo típico.</strong> En los
          {{ grouped(VALUATION_BACKTEST.farKm.adverts) }} avisos a más de 50.000 km del kilometraje
          normal de su año, la mediana sin corregir se equivoca
          {{ signless(VALUATION_BACKTEST.farKm.errorWithoutKm, 0) }}; corregida,
          {{ signless(VALUATION_BACKTEST.farKm.errorWithKm, 0) }}.
        </li>
      </BulletList>
    </section>

    <section id="veredicto" class="cu-gap-above">
      <h2 class="cu-section-title mb-2">«Caro» no significa lo mismo en las dos</h2>
      <p class="text-body-1 mb-3">
        {{ VALUATION_REFERENCE.name }} llama justo a todo lo que cae en la mitad central de los
        avisos y un poco más: «{{ VALUATION_REFERENCE.verdictQuote }}» Nosotros comparamos contra el
        precio esperable para ese año y esos kilómetros: hasta 5 % es «en precio», hasta 15 % «por
        encima» o «por debajo», y más que eso, «muy».
      </p>
      <VTable class="cu-mobile-cards cu-roomy" density="comfortable">
        <thead>
          <tr>
            <th scope="col">De cada 100 avisos reales…</th>
            <th scope="col" class="text-end">Cambio Uruguay</th>
            <th scope="col" class="text-end">Regla de {{ VALUATION_REFERENCE.name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in verdictRows" :key="row.label">
            <td data-label="">{{ row.label }}</td>
            <td data-label="Cambio Uruguay" class="text-end">{{ row.ours }}</td>
            <td :data-label="`Regla de ${VALUATION_REFERENCE.name}`" class="text-end">
              {{ row.reference }}
              <span v-if="row.note" class="text-caption text-medium-emphasis">{{ row.note }}</span>
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-1 mt-3 mb-0">
        Un Onix 2019 con 90.000 km a US$&nbsp;11.800 es «justo» para ellos (su rango llega a 12.200)
        y «por encima del mercado» para nosotros (8 % sobre los US$&nbsp;10.953 esperables). Los dos
        dicen la verdad: el precio está dentro de lo que se pide, y también está en la mitad cara.
        Si querés saber si hay margen para negociar, sirve más la regla exigente; si querés saber si
        te están cobrando un disparate, la otra.
      </p>
    </section>

    <section id="patente" class="cu-gap-above">
      <h2 class="cu-section-title mb-2">La patente: acá sí hay una diferencia de fondo</h2>
      <p class="text-body-1 mb-3">
        Las dos estiman la patente con el valor del auto en los avisos, porque el aforo oficial de
        cada vehículo sólo se ve con la matrícula y el padrón. Pero aplican la tasa sobre cosas
        distintas. {{ VALUATION_REFERENCE.name }}: «{{ VALUATION_REFERENCE.patenteQuote }}».
        Nosotros: {{ percent(PATENTE_2026.usedRate, 1) }} del valor entero para un usado a nafta o
        gasoil, y sin IVA sólo para los 0 km y los eléctricos, que es lo que dice el
        <a :href="PATENTE_2026.figure.sourceUrl" v-bind="NEW_TAB">Texto Ordenado del SUCIVE 2026</a>
        (artículos 2.1 y 7).
      </p>

      <h3 class="text-subtitle-1 font-weight-bold mb-2">Qué cobra de verdad el SUCIVE</h3>
      <p class="text-body-1 mb-3">
        Hay un caso público que lo deja a la vista, porque es el mismo auto visto dos veces: un
        {{ VALUATION_PATENTE_PROOF.car }}. Su dueño copió lo que mostraba la consulta del SUCIVE en
        el <a :href="VALUATION_PATENTE_PROOF.sourceUrl" v-bind="NEW_TAB">{{ proofSource }}</a
        >.
      </p>
      <VTable
        class="cu-mobile-cards cu-roomy"
        density="comfortable"
        data-testid="comparison-patente-proof"
      >
        <thead>
          <tr>
            <th scope="col">Año</th>
            <th scope="col" class="text-end">Valor imponible</th>
            <th scope="col" class="text-end">Patente sin bonificar</th>
            <th scope="col">La cuenta que cierra</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td data-label="">{{ VALUATION_PATENTE_PROOF.asNew.exercise }}, como 0 km</td>
            <td data-label="Valor imponible" class="text-end">
              {{ uyu(VALUATION_PATENTE_PROOF.asNew.taxableUyu) }}
            </td>
            <td data-label="Patente sin bonificar" class="text-end">
              {{ uyu(VALUATION_PATENTE_PROOF.asNew.patenteUyu) }}
            </td>
            <td data-label="La cuenta que cierra" class="cu-cell-prose">
              5 % del valor <strong>sin IVA</strong> (dividido 1,22)
            </td>
          </tr>
          <tr>
            <td data-label="">{{ VALUATION_PATENTE_PROOF.asUsed.exercise }}, ya usado</td>
            <td data-label="Valor imponible" class="text-end">
              {{ uyu(VALUATION_PATENTE_PROOF.asUsed.taxableUyu) }}
            </td>
            <td data-label="Patente sin bonificar" class="text-end">
              {{ uyu(VALUATION_PATENTE_PROOF.asUsed.patenteUyu) }}
            </td>
            <td data-label="La cuenta que cierra" class="cu-cell-prose">
              4,5 % del valor <strong>entero</strong>
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-1 mt-3 mb-3">
        Si al usado se le sacara el IVA, en 2026 habría pagado
        {{ uyu(proofWithoutVat) }} y no {{ uyu(VALUATION_PATENTE_PROOF.asUsed.patenteUyu) }}. Ese
        valor imponible son {{ usd(VALUATION_PATENTE_PROOF.taxableUsd) }} al dólar fijo del texto
        ordenado ({{ uyuDecimals(PATENTE_2026.usdUyu) }}).
      </p>

      <h3 class="text-subtitle-1 font-weight-bold mb-2">Y aun así las dos quedan cortas</h3>
      <p class="text-body-1 mb-3">
        Ese mismo caso muestra el otro problema, que es de las dos herramientas. El SUCIVE valuó el
        Celerio en {{ usd(VALUATION_PATENTE_PROOF.taxableUsd) }}; hoy por un Celerio 2024 se piden
        {{ usd(VALUATION_PATENTE_PROOF.ours.medianUsd) }} de mediana ({{
          VALUATION_PATENTE_PROOF.ours.adverts
        }}
        avisos). El aforo sale de una tabla de valores de setiembre del año anterior, y los precios
        de los usados bajaron desde entonces.
      </p>
      <VTable class="cu-mobile-cards cu-roomy" density="comfortable">
        <thead>
          <tr>
            <th scope="col">Patente 2026 del Celerio</th>
            <th scope="col" class="text-end">Del año</th>
            <th scope="col" class="text-end">Contra lo que cobró el SUCIVE</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td data-label="">Lo que cobró el SUCIVE</td>
            <td data-label="Del año" class="text-end">
              {{ uyu(VALUATION_PATENTE_PROOF.asUsed.patenteUyu) }}
            </td>
            <td data-label="Contra lo que cobró el SUCIVE" class="text-end">—</td>
          </tr>
          <tr>
            <td data-label="">Nuestra calculadora, con la mediana de los avisos</td>
            <td data-label="Del año" class="text-end">
              {{ uyu(VALUATION_PATENTE_PROOF.ours.patenteUyu) }}
            </td>
            <td data-label="Contra lo que cobró el SUCIVE" class="text-end">
              {{ signed(proofOursGap, 0) }}
            </td>
          </tr>
          <tr>
            <td data-label="">
              <a v-bind="PROOF_REFERENCE_LINK">{{ proofReferenceLabel }}</a>
            </td>
            <td data-label="Del año" class="text-end">
              {{ uyu(VALUATION_PATENTE_PROOF.reference.patenteUyu) }}
            </td>
            <td data-label="Contra lo que cobró el SUCIVE" class="text-end">
              {{ signed(proofReferenceGap, 0) }}
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-2 text-medium-emphasis mt-2 mb-3">
        Su página muestra {{ uyu(VALUATION_PATENTE_PROOF.reference.upfrontUyu) }} pagando el año en
        enero; el importe del año es ese número sin el 20 % de bonificación. En
        <a :href="VALUATION_PATENTE_CASES_URL" v-bind="NEW_TAB">otro hilo de enero de 2026</a>
        hay dos casos más:
        <template v-for="(item, index) in VALUATION_PATENTE_CASES" :key="item.car">
          {{ item.car }} ({{ item.stated }}; valor imponible {{ usd(item.taxableUsd)
          }}<template v-if="item.askingUsd"
            >, contra {{ usd(item.askingUsd) }} de {{ item.askingNote }}</template
          ><template v-else>; {{ item.askingNote }}</template
          >){{ index < VALUATION_PATENTE_CASES.length - 1 ? '; ' : '.' }}
        </template>
      </p>
      <p class="text-body-1 mb-3">
        Qué hacer con esto: si el auto es tuyo, el número exacto está en la
        <a :href="PATENTE_CONSULTA_URL" v-bind="NEW_TAB">consulta del SUCIVE</a>, con matrícula y
        padrón. Si lo estás por comprar, tomá cualquiera de las dos estimaciones como un piso y
        pedile al vendedor el último recibo.
      </p>

      <h3 class="text-subtitle-1 font-weight-bold mb-2">Los doce autos, pagando el año en enero</h3>
      <DataTableTools
        :tools="false"
        :headers="patenteHeaders"
        :items="carRows"
        class="comparison__data"
        data-testid="comparison-patente"
      >
        <template #item.referencePatente="{ item }">
          {{ uyu(item.referencePatente) }}
        </template>
        <template #item.patenteUpfront="{ item }">{{ uyu(item.patenteUpfront) }}</template>
        <template #item.patenteGap="{ item }">{{ signed(item.patenteGap, 0) }}</template>
      </DataTableTools>
      <p class="text-body-2 text-medium-emphasis mt-2 mb-0">
        La diferencia no es siempre el 22 % del IVA porque cada una parte de su propio valor del
        auto y de su propio dólar: ellos usan el del día ({{
          uyuDecimals(VALUATION_REFERENCE.usdUyu)
        }}
        ese día) y el texto ordenado fija {{ uyuDecimals(PATENTE_2026.usdUyu) }} para todo el año.
        El detalle de la cuenta, con las bandas de los autos viejos y el mínimo, está en la
        <NuxtLink :to="localePath(PATENTE_CALCULATOR_PATH)">calculadora de patente</NuxtLink>.
      </p>
    </section>

    <section id="costos" class="cu-gap-above">
      <h2 class="cu-section-title mb-2">Cuánto cuesta tenerlo, renglón por renglón</h2>
      <p class="text-body-1 mb-3">
        El total mensual de las dos páginas no es comparable sin abrirlo: el suyo incluye un seguro
        voluntario y la pérdida de valor; el nuestro separa lo que sale del bolsillo de lo que se
        pierde al vender. Chevrolet Onix 2019, 1.000 km por mes, en pesos por mes:
      </p>
      <VTable class="cu-mobile-cards cu-roomy" density="comfortable" data-testid="comparison-costs">
        <thead>
          <tr>
            <th scope="col">Renglón</th>
            <th scope="col" class="text-end">{{ VALUATION_REFERENCE.name }}</th>
            <th scope="col" class="text-end">Cambio Uruguay</th>
            <th scope="col">Por qué</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="line in VALUATION_COST_LINES" :key="line.label">
            <td data-label="">{{ line.label }}</td>
            <td :data-label="VALUATION_REFERENCE.name" class="text-end">
              {{ uyu(line.referenceUyu) }}
            </td>
            <td data-label="Cambio Uruguay" class="text-end">{{ uyu(line.oursUyu) }}</td>
            <td data-label="Por qué" class="cu-cell-prose comparison__why">{{ line.note }}</td>
          </tr>
          <tr class="font-weight-bold">
            <td data-label="">Total por mes</td>
            <td :data-label="VALUATION_REFERENCE.name" class="text-end">
              {{ uyu(VALUATION_COST_TOTALS.referenceUyu) }}
            </td>
            <td data-label="Cambio Uruguay" class="text-end">
              {{ uyu(VALUATION_COST_TOTALS.oursUyu) }}
            </td>
            <td data-label="Por qué" class="cu-cell-prose comparison__why font-weight-regular">
              De los nuestros, {{ uyu(VALUATION_COST_TOTALS.oursCashUyu) }} salen del bolsillo.
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-1 mt-3 mb-0">
        El combustible da igual al peso: las dos usan el mismo consumo de referencia y el precio de
        ANCAP. Todo lo demás son supuestos, y en las dos se pueden cambiar por los tuyos.
      </p>
    </section>

    <section id="motos" class="cu-gap-above">
      <h2 class="cu-section-title mb-2">Motos: las dos trabajan con muy pocos avisos</h2>
      <p class="text-body-1 mb-3">
        De motos hay unas 1.200 publicadas, repartidas en cientos de modelos. En la página de cada
        modelo, {{ VALUATION_REFERENCE.name }} publica la mediana de cada año con los avisos que
        tiene, que suelen ser tres o cuatro. Nuestro
        <NuxtLink :to="localePath(MOTO_VALUATION_PATH)">tasador de motos</NuxtLink> junta los años
        del modelo, los lleva al pedido y, si ni así llega a cinco, usa las motos de la misma marca
        y cilindrada.
      </p>
      <DataTableTools
        :tools="false"
        :headers="motoHeaders"
        :items="motoRows"
        class="comparison__data"
        data-testid="comparison-motos"
      >
        <template #item.km="{ item }">{{ grouped(item.km) }}</template>
        <template #item.referenceMedian="{ item }">
          <a :href="item.reference.url" v-bind="NEW_TAB">{{ usd(item.reference.median) }}</a>
          <span class="comparison__sub">{{ item.reference.adverts }} avisos del año</span>
        </template>
        <template #item.oursMid="{ item }">
          <NuxtLink :to="item.oursTo">{{ usd(item.ours.mid) }}</NuxtLink>
          <span class="comparison__sub">
            {{ item.ours.adverts }} avisos,
            {{ item.ours.step === 'modelo' ? 'del modelo' : 'de la marca y cilindrada' }}
          </span>
        </template>
        <template #item.gap="{ item }">{{ signed(item.gap, 0) }}</template>
      </DataTableTools>
      <p class="text-body-1 mt-3 mb-3">
        En cinco de las ocho la diferencia ronda el 5 % o menos, y en dos más el 10 %: para tres o
        cuatro avisos por año, eso es coincidir. La que no cierra es la {{ fz.name }} {{ fz.year }},
        y ahí el error era nuestro: dábamos {{ usd(fz.ours.midBefore ?? fz.ours.mid) }} cuando los
        dos avisos de 2014 que teníamos pedían US$&nbsp;1.750 y 2.100. Los otros seis del grupo eran
        FZ de 2018 a 2026, otra generación, y pesaban lo mismo. Después de corregirlo da
        {{ usd(fz.ours.mid) }}.
      </p>
      <p class="text-body-2 text-medium-emphasis mb-0">
        En la patente de las motos de menos de 500 cc no hay con qué comparar: no existe una fórmula
        nacional. Ellos la aproximan con 3 % del valor sin IVA y lo avisan; nosotros dejamos el
        renglón sin número.
      </p>
    </section>

    <section id="mejor" class="cu-gap-above">
      <h2 class="cu-section-title mb-3">Qué hace mejor cada una</h2>
      <VRow>
        <VCol cols="12" md="6">
          <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ VALUATION_REFERENCE.name }}</h3>
          <BulletList class="text-body-1 mb-0">
            <li v-for="item in VALUATION_REFERENCE_STRENGTHS" :key="item">{{ item }}</li>
          </BulletList>
        </VCol>
        <VCol cols="12" md="6">
          <h3 class="text-subtitle-1 font-weight-bold mb-2">Cambio Uruguay</h3>
          <BulletList class="text-body-1 mb-0">
            <li v-for="item in VALUATION_OURS_STRENGTHS" :key="item">{{ item }}</li>
          </BulletList>
        </VCol>
      </VRow>
    </section>

    <section id="cambios" class="cu-gap-above">
      <h2 class="cu-section-title mb-2">Qué cambiamos en la nuestra después de comparar</h2>
      <p class="text-body-1 mb-3">
        Comparar sirvió sobre todo para encontrar lo que hacíamos peor. Tres cosas ya están
        cambiadas, cada una con su medición:
      </p>
      <div class="comparison__diffs">
        <article
          v-for="item in VALUATION_IMPROVEMENTS"
          :key="item.id"
          class="comparison__diff"
          data-testid="comparison-improvement"
        >
          <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ item.title }}</h3>
          <p class="text-body-2 mb-1"><strong>Antes:</strong> {{ item.before }}</p>
          <p class="text-body-2 mb-1"><strong>Ahora:</strong> {{ item.after }}</p>
          <p class="text-body-2 mb-0"><strong>Medido:</strong> {{ item.measured }}</p>
        </article>
      </div>
      <h3 class="text-subtitle-1 font-weight-bold mt-5 mb-2">Lo que nos queda pendiente</h3>
      <BulletList class="text-body-1 mb-0">
        <li v-for="item in VALUATION_PENDING" :key="item">{{ item }}</li>
      </BulletList>
    </section>

    <section id="como" class="cu-gap-above">
      <h2 class="cu-section-title mb-2">Cómo se hizo esta comparación</h2>
      <BulletList class="text-body-1 mb-0">
        <li>
          Los números de {{ VALUATION_REFERENCE.name }} se leyeron el {{ capturedOn }} de sus
          páginas públicas por modelo y año, las mismas que ve cualquiera y que están en su mapa del
          sitio. Cada uno enlaza a la página de donde salió. No le pedimos nada a su API, que su
          <code>robots.txt</code> excluye.
        </li>
        <li>
          Los nuestros son los que devolvía el tasador ese mismo día para el mismo auto y los mismos
          kilómetros. Cada uno enlaza a la consulta, para repetirla.
        </li>
        <li>
          La prueba sobre {{ grouped(VALUATION_BACKTEST.adverts) }} avisos usa los del directorio
          que no declaran deuda ni choque, con kilómetros creíbles y de 2000 en adelante. De los
          {{ grouped(VALUATION_BACKTEST.setAside.of) }} avisos del catálogo,
          {{ grouped(VALUATION_BACKTEST.setAside.adverts) }} quedan afuera de todo cálculo por
          declarar un problema o por tener la moneda deducida.
        </li>
        <li>
          Los valores imponibles del SUCIVE son los que sus dueños publicaron; los tomamos porque la
          cuenta cierra al peso con la fórmula del texto ordenado.
        </li>
        <li>
          ¿Algo está mal? Escribinos por el buzón al pie de la página y lo corregimos con su fecha.
        </li>
      </BulletList>
    </section>

    <FaqSection
      :items="[...VALUATION_COMPARISON_FAQ]"
      heading="Preguntas frecuentes"
      :expanded="true"
    />

    <section class="cu-gap-above">
      <h2 class="cu-block-title mb-2">Probalas vos</h2>
      <BulletList class="text-body-1 mb-0">
        <li v-for="tool in VALUATION_COMPARISON_TOOLS" :key="tool.to">
          <NuxtLink :to="localePath(tool.to)">{{ tool.label }}</NuxtLink>
        </li>
        <li>
          <a :href="VALUATION_REFERENCE.url" v-bind="NEW_TAB">{{ VALUATION_REFERENCE.name }}</a>
        </li>
      </BulletList>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import { PATENTE_2026 } from '~/utils/carAdvisorFigures'
import { CARS_PATH } from '~/utils/cars'
import { CAR_VALUATION_PATH } from '~/utils/carsValuation'
import { MOTO_VALUATION_PATH } from '~/utils/motoValuation'
import { PATENTE_CALCULATOR_PATH } from '~/utils/patenteCalculator'
import { PATENTE_CONSULTA_URL } from '~/utils/trafficFines'
import {
  VALUATION_BACKTEST,
  VALUATION_COMPARISON_CARS,
  VALUATION_COMPARISON_DATE,
  VALUATION_COMPARISON_FAQ,
  VALUATION_COMPARISON_MOTOS,
  VALUATION_COMPARISON_PATH,
  VALUATION_COMPARISON_TOOLS,
  VALUATION_COST_LINES,
  VALUATION_COST_TOTALS,
  VALUATION_DIFFERENCES,
  VALUATION_IMPROVEMENTS,
  VALUATION_OURS_STRENGTHS,
  VALUATION_PATENTE_CASES,
  VALUATION_PATENTE_CASES_URL,
  VALUATION_PATENTE_PROOF,
  VALUATION_PENDING,
  VALUATION_REFERENCE,
  VALUATION_REFERENCE_STRENGTHS,
  valuationCarQuery,
  valuationCentreGap,
  valuationComparisonSummary,
  valuationMotoGap,
  valuationMotoQuery,
  valuationOursPatenteUpfront,
} from '~/utils/valuationComparison'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const localePath = useLocalePath()
// En el teléfono ninguna tabla se desliza de costado: las de registros (autos, patente, motos)
// son VDataTable y apilan cada fila con su rótulo; las chicas llevan `cu-mobile-cards`.

/** Los enlaces a la otra herramienta y a las fuentes abren en otra pestaña. */
const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' }

const grouped = (value: number): string => Math.round(value).toLocaleString('es-UY')
const usd = (value: number): string => `US$\u00A0${grouped(value)}`
const uyu = (value: number): string => `$\u00A0${grouped(value)}`
const uyuDecimals = (value: number): string =>
  `$\u00A0${value.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`
const percent = (value: number, digits: number): string =>
  `${(value * 100).toFixed(digits).replace('.', ',')}\u00A0%`
const signless = (value: number, digits: number): string => percent(Math.abs(value), digits)
/** Con signo y con el menos tipográfico: «+1,4 %», «−3,9 %». */
const signed = (value: number, digits: number): string => {
  const text = percent(Math.abs(value), digits)
  if (Number(Math.abs(value * 100).toFixed(digits)) === 0) return text
  return `${value > 0 ? '+' : '−'}${text}`
}
const per100 = (share: number): string => String(Math.round(share * 100))

const capturedOn = new Date(`${VALUATION_COMPARISON_DATE}T12:00:00Z`).toLocaleDateString('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Montevideo',
})

const summary = valuationComparisonSummary()

const END = 'end' as const
const carHeaders = [
  { title: 'Auto', key: 'label', cellProps: { class: 'cu-cell-title' } },
  { title: 'Kilómetros', key: 'km', align: END },
  { title: VALUATION_REFERENCE.name, key: 'referenceCentre', align: END },
  { title: 'Cambio Uruguay', key: 'oursMid', align: END },
  { title: 'Diferencia', key: 'gap', align: END },
]
const patenteHeaders = [
  { title: 'Auto', key: 'label', cellProps: { class: 'cu-cell-title' } },
  { title: VALUATION_REFERENCE.name, key: 'referencePatente', align: END },
  { title: 'Cambio Uruguay', key: 'patenteUpfront', align: END },
  { title: 'Diferencia', key: 'patenteGap', align: END },
]
const motoHeaders = [
  { title: 'Moto', key: 'label', cellProps: { class: 'cu-cell-title' } },
  { title: 'Kilómetros', key: 'km', align: END },
  { title: VALUATION_REFERENCE.name, key: 'referenceMedian', align: END },
  { title: 'Cambio Uruguay', key: 'oursMid', align: END },
  { title: 'Diferencia', key: 'gap', align: END },
]

// Cada columna ordenable lleva su número en la fila: la tabla ordena por el valor, no por el texto.
const carRows = VALUATION_COMPARISON_CARS.map(row => ({
  ...row,
  id: `${row.slug}-${row.year}`,
  label: `${row.name} ${row.year}`,
  referenceCentre: (row.reference.low + row.reference.high) / 2,
  oursMid: row.ours.mid,
  referencePatente: row.reference.patenteUpfrontUyu,
  referenceRange: `${usd(row.reference.low)} a ${grouped(row.reference.high)}`,
  oursRange: `${usd(row.ours.low)} a ${grouped(row.ours.high)}`,
  oursTo: localePath({ path: CAR_VALUATION_PATH, query: valuationCarQuery(row) }),
  gap: valuationCentreGap(row),
  patenteUpfront: valuationOursPatenteUpfront(row),
  patenteGap: valuationOursPatenteUpfront(row) / row.reference.patenteUpfrontUyu - 1,
}))

const motoRows = VALUATION_COMPARISON_MOTOS.map(row => ({
  ...row,
  id: `${row.brand}-${row.model}-${row.year}`,
  label: `${row.name} ${row.year}`,
  referenceMedian: row.reference.median,
  oursMid: row.ours.mid,
  oursTo: localePath({ path: MOTO_VALUATION_PATH, query: valuationMotoQuery(row) }),
  gap: valuationMotoGap(row),
}))
/** La fila que nos hizo cambiar el cálculo de motos. */
const fz = VALUATION_COMPARISON_MOTOS.find(row => row.ours.midBefore !== null)!

const ladderErrors = VALUATION_BACKTEST.ladder.steps
  .map(step => signless(step.error, 0))
  .join(' · ')

const backtestRows = [
  {
    label: 'Mismo modelo y año, corregido por km (el nuestro)',
    coverage: signless(VALUATION_BACKTEST.cohort.coverage, 0),
    error: signless(VALUATION_BACKTEST.cohort.error, 1),
  },
  {
    label: 'Recta por modelo con los años vecinos (el que describe su página)',
    coverage: signless(VALUATION_BACKTEST.regression.coverage, 0),
    error: signless(VALUATION_BACKTEST.regression.error, 1),
  },
  {
    label: 'El nuestro, con el escalón de años vecinos que agregamos',
    coverage: signless(VALUATION_BACKTEST.ladder.coverage, 0),
    error: ladderErrors,
  },
]

// Sin celdas combinadas: una fila que ocupa dos renglones no se puede apilar en el teléfono.
const verdictRows = [
  {
    label: 'quedan «en precio» o «justo»',
    ours: per100(VALUATION_BACKTEST.verdicts.ours.fair),
    reference: per100(VALUATION_BACKTEST.verdicts.reference.fair),
    note: '',
  },
  {
    label: 'quedan un escalón afuera',
    ours: per100(VALUATION_BACKTEST.verdicts.ours.mild),
    reference: per100(VALUATION_BACKTEST.verdicts.reference.outside),
    note: '«caro» u «oportunidad», sin grados',
  },
  {
    label: 'quedan «muy» por encima o por debajo',
    ours: per100(VALUATION_BACKTEST.verdicts.ours.far),
    reference: '—',
    note: 'su regla no tiene este escalón',
  },
]

const proofSource = VALUATION_PATENTE_PROOF.sourceLabel
// Enlace y texto armados acá: en la plantilla, prettier y `vue/max-attributes-per-line` no se
// ponen de acuerdo con un <a> de dos atributos y texto largo.
const PROOF_REFERENCE_LINK = { href: VALUATION_PATENTE_PROOF.reference.url, ...NEW_TAB }
const proofReferenceLabel = `La página del Celerio 2024 de ${VALUATION_REFERENCE.name}`
/** Lo que habría pagado el usado si se le sacara el IVA al valor. */
const proofWithoutVat =
  (VALUATION_PATENTE_PROOF.asUsed.taxableUyu / (1 + PATENTE_2026.ivaRate)) * PATENTE_2026.usedRate
const proofOursGap =
  VALUATION_PATENTE_PROOF.ours.patenteUyu / VALUATION_PATENTE_PROOF.asUsed.patenteUyu - 1
const proofReferenceGap =
  VALUATION_PATENTE_PROOF.reference.patenteUyu / VALUATION_PATENTE_PROOF.asUsed.patenteUyu - 1

const canonical = `https://cambio-uruguay.com${VALUATION_COMPARISON_PATH}`
const title = 'Tasadores de autos: Cambio Uruguay y Usado Justo'
const description =
  'Pasamos 12 autos y 8 motos por dos tasadores gratuitos de Uruguay: dónde coinciden, por qué la patente da distinto y qué cambiamos en el nuestro.'

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  ogType: 'article',
  twitterCard: 'summary_large_image',
  robots: ROBOTS_INDEXABLE,
})

useHead({
  link: [{ rel: 'canonical', href: canonical }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Article',
            headline: title,
            description,
            url: canonical,
            datePublished: VALUATION_COMPARISON_DATE,
            dateModified: VALUATION_COMPARISON_DATE,
            inLanguage: 'es-UY',
            author: { '@type': 'Organization', name: 'Cambio Uruguay' },
            publisher: { '@type': 'Organization', name: 'Cambio Uruguay' },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Autos usados',
                item: `https://cambio-uruguay.com${CARS_PATH}`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: '¿Cuánto vale mi auto?',
                item: `https://cambio-uruguay.com${CAR_VALUATION_PATH}`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: 'Comparativa de tasadores',
                item: canonical,
              },
            ],
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
.comparison__summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.comparison__fact {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 16px;
}
/* Ninguna tabla de la página se desliza de costado: en el teléfono cada fila se apila. Por eso acá
   no hay `overflow-x`, `white-space: nowrap` ni anchos mínimos en las celdas. */
.comparison :deep(td),
.comparison :deep(th) {
  font-variant-numeric: tabular-nums;
}
.comparison__sub {
  display: block;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.comparison__why {
  font-size: 0.875rem;
}
.comparison__diffs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.comparison__diff {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 16px;
}
.comparison__pair {
  display: grid;
  gap: 8px;
  margin: 0 0 12px;
}
.comparison__pair dt {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.comparison__pair dd {
  margin: 0;
  font-size: 0.875rem;
}
@media (max-width: 959px) {
  .comparison__diffs {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 599px) {
  .comparison__summary {
    grid-template-columns: 1fr;
  }
}
</style>

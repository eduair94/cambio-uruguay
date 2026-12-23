<template>
  <ContentPage :page="SHELTER_PAGE">
    <template #after><ShelterHelpLines class="mt-6" /></template>

    <PageSection
      id="esta-noche"
      title="Si es para esta noche"
      intro="Esto es para Montevideo. En el interior, el pedido se hace al 911 y te orienta el MIDES del departamento."
    >
      <StepList>
        <StepListItem :n="1" title="Llamá o escribí antes de las 18" title-tag="h3">
          Contá tu edad, dónde estás y que hoy no tenés dónde dormir. Preguntá qué Puerta de Entrada
          te conviene.
        </StepListItem>
        <StepListItem :n="2" title="Andá a una Puerta de Entrada" title-tag="h3">
          Abren desde las 18. Hay para hombres, para mujeres y mixtas. La
          <a v-bind="SHELTER_LINKS.entrances">lista con direcciones del MIDES</a>
          es de mayo de 2025: confirmá la dirección por teléfono.
        </StepListItem>
        <StepListItem :n="3" title="Si ahí no hay lugar, te mandan a otro" title-tag="h3">
          Te asignan un centro y te dan boletos. De lunes a sábado, desde las 19, también pasa un
          <a v-bind="SHELTER_LINKS.bus">ómnibus gratis</a>
          que lleva a los centros nocturnos.
        </StepListItem>
        <StepListItem :n="4" title="Mientras esperás, comé y bañate" title-tag="h3">
          Los
          <a v-bind="SHELTER_LINKS.earlyCentres">centros Puertas Abiertas</a>
          reciben de 18 a 22. Para el día, la Intendencia tiene
          <a v-bind="SHELTER_LINKS.dayCentres">centros con ducha, ropa y comida</a>.
        </StepListItem>
      </StepList>
      <KeyNote icon="mdi-phone-off-outline" label="Un número que ya no va" tone="warning">
        En internet todavía aparece el 0800 8798. El MIDES lo cambió en abril de 2026: ahora es el
        0800 365 0.
      </KeyNote>
    </PageSection>

    <PageSection
      id="quedan-dias"
      title="Si te quedan días o semanas"
      intro="Es el mejor momento para moverte. Lo que sigue demora, y se puede empezar hoy."
    >
      <StepList>
        <StepListItem :n="1" title="Andá a la oficina del MIDES de tu zona" title-tag="h3">
          Decí la fecha en que te quedás sin lugar. Hay
          <a v-bind="SHELTER_LINKS.offices">una en cada departamento</a>. En la misma entrevista
          pedí la <a v-bind="SHELTER_LINKS.socialCard">Tarjeta Uruguay Social</a>: se puede sin
          tener hijos, y si no te da el puntaje, preguntá por los cupos para situaciones críticas.
        </StepListItem>
        <StepListItem :n="2" title="Afiliate gratis a ASSE" title-tag="h3">
          Sin ingresos,
          <a v-bind="SHELTER_LINKS.health">la afiliación</a>
          no cuesta nada y tampoco pagás órdenes. Con eso tenés médico y el carné de salud que piden
          en muchos trabajos.
        </StepListItem>
        <StepListItem :n="3" title="Poné la cédula al día" title-tag="h3">
          Si está vencida o la perdiste, en el MIDES te pueden dar
          <a v-bind="SHELTER_LINKS.idCard">la renovación sin costo</a>. Sin cédula no te pueden
          contratar en regla.
        </StepListItem>
        <StepListItem :n="4" title="Avisale a alguien, con una fecha" title-tag="h3">
          «¿Me aguantás en el sillón hasta el 15?» es más fácil de contestar que «estoy mal». Un
          pedido con principio y fin recibe más síes.
        </StepListItem>
      </StepList>
    </PageSection>

    <PageSection id="comida" title="Dónde comer">
      <ul>
        <li>
          <strong>Hoy, en Montevideo:</strong> la Intendencia publica
          <a v-bind="SHELTER_LINKS.soupKitchens">la lista de ollas y merenderos</a>
          con dirección, días y horarios.
        </li>
        <li>
          <strong>Para todos los días:</strong> el almuerzo o la vianda del INDA se
          <a v-bind="SHELTER_LINKS.canteens">pide en línea</a>
          o en el 0800 7263. Hay una evaluación, así que no es para hoy mismo.
        </li>
        <li>
          <strong>Si ya dormís en un refugio:</strong> al comedor del INDA entrás directo. Pedíselo
          al equipo del centro.
        </li>
      </ul>
    </PageSection>

    <PageSection
      id="pension"
      title="Si vivís en una pensión y debés"
      intro="La ley dice cuántos días de atraso tienen que pasar para que puedan terminar tu hospedaje, si la pensión está registrada."
    >
      <FactTable
        :headers="LODGING_HEADERS"
        :items="[...LODGING_ARREARS]"
        caption="Días de atraso que permiten terminar el hospedaje"
      />
      <p>
        No se pueden quedar con tus cosas por la deuda. Y si la pensión no está registrada, la ley
        te trata como inquilino: para sacarte hace falta un juicio. Es la
        <a v-bind="SHELTER_LINKS.lodgingLaw">Ley 18.283</a>.
      </p>
    </PageSection>

    <PageSection id="refugios" title="Qué esperar de un refugio">
      <p>
        Lo que cuenta la gente que pasó por uno es desparejo. En contra: al principio el lugar se
        pide cada día, en los que son sólo de noche hay que salir a la mañana, y hubo robos y
        peleas. A favor: cama, cena, desayuno, y en algunos un equipo que ayuda con la salud y con
        la búsqueda de trabajo. Llevá poco y lo importante encima: cédula, celular y cargador.
      </p>
    </PageSection>

    <PageSection id="no-das-mas" title="Si no das más">
      <p>
        Quedarse sin trabajo y sin casa al mismo tiempo puede hacerte pensar en no seguir. Eso se
        habla, y hay gente que atiende para eso a cualquier hora. No tenés que saber qué decir: con
        «estoy mal» alcanza.
      </p>
      <ul>
        <li>
          <strong>Línea Vida:</strong> <a href="tel:08000767">0800 0767</a>, o *0767 desde el
          celular.
        </li>
        <li><strong>Apoyo emocional:</strong> <a href="tel:08001920">0800 1920</a>.</li>
        <li>
          <strong>Si estás en peligro ahora:</strong> andá a la emergencia más cercana, de cualquier
          hospital, o llamá al <a href="tel:105">105</a>. En la calle, al <a href="tel:911">911</a>.
        </li>
        <li>
          <strong>Si te vas de casa por violencia:</strong> <a href="tel:08004141">0800 4141</a>, o
          *4141 desde el celular.
        </li>
      </ul>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { LODGING_ARREARS, SHELTER_LINKS, SHELTER_PAGE } from '~/utils/shelterHelp'

const LODGING_HEADERS = [
  { key: 'pays', title: 'Cómo pagás' },
  { key: 'days', title: 'Atraso', align: 'end' as const },
]
</script>

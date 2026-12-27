<template>
  <ContentPage :page="STUDY_GRANTS_PAGE">
    <template #lead>
      Si vas a una carrera de la Udelar, la UTEC o la UTU, la beca del Fondo de Solidaridad paga
      <strong>2 BPC por mes</strong> ({{ GRANT_2026 }} en 2026) y se pide
      <strong>hasta el 28 de febrero de 2027</strong>. Para el liceo público y el bachillerato de
      UTU está Butiá, hasta el 15 de marzo.
    </template>
    <template #after>
      <KeyNote icon="mdi-calendar-alert" label="Si entrás a la Udelar en 2027">
        La inscripción del Fondo cierra el 28 de febrero, antes de que termine la de Bienestar
        Universitario. Pedí la del Fondo ahora. Si después te dan las dos, te quedás con una.
      </KeyNote>
    </template>

    <PageSection
      id="fechas"
      title="Cuál te toca y cuándo se pide"
      intro="Buscá tu situación. Las fechas son las que publicó cada institución para las becas 2027."
    >
      <FactTable :headers="WINDOW_HEADERS" :items="WINDOW_ROWS" />
      <template #note>
        Si ya cursás en la Udelar y nunca tuviste beca de Bienestar, ese llamado cerró en octubre.
        La del Fondo sigue abierta.
      </template>
    </PageSection>

    <PageSection id="fondo-de-solidaridad" title="Beca del Fondo de Solidaridad">
      <p>
        Son hasta {{ FUND_PAYMENTS.first }} pagos el primer año, de mayo a diciembre, y hasta
        {{ FUND_PAYMENTS.renewal }} cuando la renovás, de marzo a diciembre. Con el valor de 2026,
        eso suma {{ FUND_FIRST_YEAR_2026 }} y {{ FUND_RENEWAL_YEAR_2026 }} al año. Para 2027 el
        Fondo estima {{ GRANT_2027_ESTIMATE }} por mes:
        <NuxtLink :to="localePath('/indicadores/bpc')">la BPC</NuxtLink> del año nuevo todavía no se
        fijó.
      </p>
      <FactTable :headers="AGE_HEADERS" :items="FUND_AGE_ROWS" />
      <template #note>
        La edad se cuenta al 31 de marzo del año de la beca. Si renovás, la cobrás hasta el día en
        que cumplís el límite.
      </template>
    </PageSection>

    <PageSection
      id="tope-de-ingresos"
      title="Cuánto puede ganar tu familia"
      intro="El Fondo suma los ingresos líquidos del hogar, los divide entre las personas y compara el resultado con un tope."
    >
      <FactTable :headers="LIMIT_HEADERS" :items="FUND_LIMIT_ROWS" />
      <StudyGrantsIncomeCheck />
      <BulletList>
        <li>
          Se toma el sueldo nominal, con aguinaldo y salario vacacional, menos BPS, FONASA e IRPF.
        </li>
        <li>
          Las pensiones por discapacidad no cuentan, salvo que sean el único ingreso de la familia.
        </li>
        <li>
          Con dos inmuebles o más, no se otorga si su
          <NuxtLink :to="localePath('/valor-catastral-uruguay')">valor catastral</NuxtLink> suma más
          de 90 BPC. Los campos tienen reglas propias.
        </li>
        <li>Un auto que no es de trabajo puede ser motivo de rechazo: miran el valor y el año.</li>
        <li>
          Si en tu casa hay un egresado que debe
          <NuxtLink :to="localePath('/fondo-de-solidaridad-uruguay')"
            >el aporte al Fondo de Solidaridad</NuxtLink
          >, la beca no se otorga.
        </li>
      </BulletList>
      <template #note>
        Los pesos son con la BPC de 2026; el tope de 2027 se calcula con la de ese año. La cuenta es
        una guía: resuelve un trabajador social del Fondo.
      </template>
    </PageSection>

    <PageSection id="como-se-pide" title="Cómo se pide la del Fondo">
      <StepList :steps="FUND_STEPS" />
      <template #note>
        La historia laboral se baja con el
        <NuxtLink :to="localePath('/guias/usuario-personal-bps-uruguay')"
          >usuario personal del BPS</NuxtLink
        >. Si entrás a una carrera en 2027 y vivís en el interior, te ayudan con el formulario en
        las oficinas del MIDES y del INJU.
      </template>
    </PageSection>

    <PageSection
      id="bienestar-universitario"
      title="Becas de Bienestar Universitario"
      intro="Son ocho, sólo para estudiantes de la Udelar, y podés pedir en el mismo formulario todas las que se ajusten a tu caso."
    >
      <FactTable :headers="WELFARE_HEADERS" :items="WELFARE_ROWS" />
      <template #note>
        El formulario se manda una sola vez y no se corrige después, y hay una entrevista con
        trabajo social. Con 28 años o más también podés presentarte: te piden fundamentar tu
        proyecto de estudio. Qué cuesta vivir afuera está en
        <NuxtLink :to="localePath('/pensiones-estudiantiles-uruguay')"
          >pensiones y hogares estudiantiles</NuxtLink
        >.
      </template>
    </PageSection>

    <PageSection id="butia" title="Beca Butiá, para liceo y UTU">
      <p>
        Es la beca de ciclo básico y bachillerato en la educación pública. En 2026 pagó $ 13.000 por
        año en ciclo básico y entre $ 17.000 y $ 25.000 en bachillerato; el monto de 2027 no estaba
        publicado cuando escribimos esto. Se pide en becas.edu.uy.
      </p>
      <p>
        Si la cobraste en 2026, no te la cortaron en ningún momento y seguís cumpliendo los
        requisitos, no tenés que anotarte de nuevo: la postulación es automática.
      </p>
      <p>
        Si todavía va a la escuela, no es esta beca: es el
        <NuxtLink :to="localePath('/bono-escolar-uruguay')">bono escolar</NuxtLink>, que se paga sin
        anotarse.
      </p>
      <SourceDiscrepancyAlert :discrepancy="BUTIA_AGE_DISCREPANCY" />
    </PageSection>

    <PageSection id="se-pueden-juntar" title="Cuáles no se pueden cobrar juntas">
      <BulletList>
        <li>
          <strong>El Fondo y otra beca en dinero: no.</strong> El Fondo nombra a Bienestar
          Universitario, UTE, Antel, ANDA, OSE y ANCAP. Si ya tramitaste otra, tenés que elegir una.
        </li>
        <li>
          <strong>El Fondo y las ayudas que no son económicas: sí.</strong> El Fondo pone como
          ejemplos el transporte y el comedor.
        </li>
        <li>
          <strong>El apoyo económico de Bienestar y otra beca de más de ½ BPC: no.</strong> La regla
          también corre del lado de la Udelar.
        </li>
        <li>
          <strong>Butiá y la asignación familiar: sí.</strong> El MEC aclara que no se pierde
          <NuxtLink :to="localePath('/asignacion-familiar-uruguay')">la asignación</NuxtLink>.
        </li>
      </BulletList>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  BUTIA_AGE_DISCREPANCY,
  FUND_AGE_ROWS,
  FUND_FIRST_YEAR_2026,
  FUND_LIMIT_ROWS,
  FUND_PAYMENTS,
  FUND_RENEWAL_YEAR_2026,
  FUND_STEPS,
  GRANT_2026,
  GRANT_2027_ESTIMATE,
  STUDY_GRANTS_PAGE,
  WELFARE_ROWS,
  WINDOW_ROWS,
} from '~/utils/studyGrants'

const localePath = useLocalePath()

const WINDOW_HEADERS = [
  { key: 'who', title: 'Tu situación', prose: true },
  { key: 'grant', title: 'Beca', prose: true },
  { key: 'opens', title: 'Abre' },
  { key: 'closes', title: 'Cierra' },
]
const LIMIT_HEADERS = [
  { key: 'kind', title: 'Beca' },
  { key: 'limit', title: 'Tope por persona' },
  { key: 'exception', title: 'Máximo por excepción' },
]
const AGE_HEADERS = [
  { key: 'situation', title: 'Situación' },
  { key: 'age', title: 'Hasta' },
]
const WELFARE_HEADERS = [
  { key: 'grant', title: 'Beca' },
  { key: 'amount', title: 'Cuánto' },
  { key: 'detail', title: 'Para qué', prose: true },
]
</script>

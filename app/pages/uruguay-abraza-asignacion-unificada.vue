<template>
  <ContentPage :page="UNIFIED_ALLOWANCE_PAGE">
    <template #lead>
      Desde febrero de 2027 el BPS paga una sola asignación por cada embarazo y por cada niño nacido
      desde el 1.º de enero de 2025: <strong>{{ AMOUNT_MAX }}</strong
      >, <strong>{{ AMOUNT_MIDDLE }}</strong> o <strong>{{ AMOUNT_MIN }}</strong> por mes, según la
      situación del hogar. Si ya cobrás Plan de Equidad, Tarjeta Uruguay Social o Bono Crianza por
      ese hijo, <strong>pasás sin hacer ningún trámite</strong>.
    </template>
    <template #after>
      <KeyNote icon="mdi-calendar-alert" label="Si tenés que anotarte, no lo dejes para después">
        La ley paga desde la fecha en que presentás la solicitud, no desde que nació tu hijo. Cada
        mes que esperás después de enero es un mes que no se cobra.
      </KeyNote>
    </template>

    <PageSection
      id="que-tengo-que-hacer"
      title="Qué tenés que hacer según tu caso"
      intro="Buscá tu situación. Si tenés hijos de edades distintas, puede tocarte más de una fila."
    >
      <FactTable :headers="SITUATION_HEADERS" :items="SITUATION_ROWS" />
      <template #note>
        La declaración jurada se completa en
        <a :href="DECLARATION_URL" target="_blank" rel="noopener">declaracion.mides.gub.uy</a>. Con
        ella el BPS y el MIDES evalúan tu hogar. Por consultas, 0800 1997, opción 6.
      </template>
    </PageSection>

    <PageSection id="cuanto-paga" title="Cuánto paga por mes">
      <p>
        El monto es por cada chico y no baja por tener más de uno. En un embarazo se cuenta cada
        bebé. La ley ordena los hogares en diez grupos según su vulnerabilidad y paga a los cinco
        primeros.
      </p>
      <FactTable :headers="AMOUNT_HEADERS" :items="AMOUNT_ROWS" />
      <template #note>
        Son los montos del
        <a :href="LAW_ARTICLE_URL(226)" target="_blank" rel="noopener">artículo 226 de la ley</a>, a
        valores de enero de 2026. Se ajustan por inflación y el valor de 2027 no estaba publicado
        cuando escribimos esto. En qué grupo queda tu hogar lo decide el MIDES con tus ingresos, tu
        vivienda y quiénes viven con vos: ninguna calculadora puede decírtelo antes.
      </template>
    </PageSection>

    <PageSection
      id="cuanto-cambia"
      title="Cuánto cambia contra lo que se cobra hoy"
      intro="Son ejemplos de la Oficina de Planeamiento y Presupuesto, por hogar y por mes, en pesos de enero de 2026."
    >
      <FactTable :headers="HOME_HEADERS" :items="HOME_ROWS" />
      <template #note>
        Son casos tipo: lo que cobrás hoy no define en qué grupo vas a quedar. La asignación común y
        la del Plan de Equidad están explicadas en
        <NuxtLink :to="localePath('/asignacion-familiar-uruguay')"
          >cuánto es la asignación familiar</NuxtLink
        >.
      </template>
    </PageSection>

    <PageSection id="como-se-cobra" title="Cómo se cobra, y qué pasa el 30 de junio">
      <ul>
        <li>
          <strong>Desde febrero, todos los meses.</strong> También la asignación común, que hasta
          ahora se depositaba cada dos.
        </li>
        <li>
          <strong>Si cobrás en banco o en una tarjeta prepaga,</strong> seguís igual y no hacés
          nada.
        </li>
        <li>
          <strong>Si cobrás en efectivo o por la Tarjeta Uruguay Social,</strong> tenés hasta el 30
          de junio de 2027 para elegir un banco, una tarjeta de dinero electrónico o la tarjeta
          Uruguay Abraza.
        </li>
        <li>
          <strong>Si no elegís,</strong> te pagan por el medio electrónico que ya tengas registrado
          para la asignación. Si no tenés ninguno, el pago queda suspendido hasta que elijas.
        </li>
      </ul>
      <template #note>
        El día y el lugar se consultan como siempre: están en
        <NuxtLink :to="localePath('/fecha-de-cobro-bps-uruguay')">fecha de cobro del BPS</NuxtLink>.
      </template>
    </PageSection>

    <PageSection
      id="tarjeta-uruguay-social"
      title="Si hoy cobrás con la Tarjeta Uruguay Social (TUS) del MIDES"
    >
      <p>
        Por un hijo que pasa a la asignación unificada, la TUS y el Bono Crianza dejan de pagarse
        aparte: quedan adentro del monto nuevo. Por los nacidos hasta 2024 siguen, y hasta el 30 de
        junio de 2027 podés seguir cobrando en la misma tarjeta.
      </p>
      <FactTable :headers="CARD_HEADERS" :items="CARD_AMOUNT_ROWS" />
      <p>
        A eso se suman $ 470 por cada menor de 0 a 3 años y $ 470 por embarazo. El Bono Crianza es
        de {{ PARENTING_BONUS_2026.single }} por beneficiario con TUS simple y de
        {{ PARENTING_BONUS_2026.double }} con TUS doble. El depósito depende del último número de tu
        cédula, sin contar el que va después del guion:
      </p>
      <FactTable :headers="CARD_DAY_HEADERS" :items="CARD_DAY_ROWS" />
      <template #note>
        Montos de enero de 2026. El acceso para consultar el saldo está en
        <a :href="SOCIAL_CARD_URL" target="_blank" rel="noopener">la página de la TUS del MIDES</a>,
        y el teléfono del ministerio es el 0800 7263.
      </template>
    </PageSection>

    <PageSection id="condiciones" title="Qué te piden para seguir cobrando">
      <ul>
        <li>Los controles de salud del niño al día.</li>
        <li>
          Que esté inscripto y vaya al centro de estudio, cuando tenga edad para eso. Si pasa a un
          liceo público, el certificado lo llevás vos; los privados se lo mandan al BPS.
        </li>
        <li>
          Que los datos del hogar sean ciertos. Si se comprueba una falsedad, el BPS suspende el
          pago y puede reclamar lo cobrado.
        </li>
      </ul>
      <NormCard
        headline="Si falta la salud o el estudio, no se pierde todo"
        detail="Primero hay instancias para volver a vincular al niño con el centro de salud o de estudio. Si no alcanza, se suspende una parte hasta que se regularice."
        :quote="`se suspenderá el pago del ${SUSPENDED_SHARE_PERCENT}% (cuarenta por ciento) de la prestación, hasta tanto se produzca la referida vinculación o revinculación`"
        article="Ley 20.531, artículo 230"
        :url="LAW_ARTICLE_URL(230)"
      />
    </PageSection>

    <PageSection id="estafas" title="Cuidado con los mensajes">
      <p>
        El BPS avisa que no hay que dar datos ni claves por teléfono, correo o mensaje, y que
        desconfíes de las cadenas con montos o fechas que no estén en su página. Las formas más
        comunes de engaño están en
        <NuxtLink :to="localePath('/estafas-uruguay')">estafas en Uruguay</NuxtLink>.
      </p>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  AMOUNT_MAX,
  AMOUNT_MIDDLE,
  AMOUNT_MIN,
  AMOUNT_ROWS,
  CARD_AMOUNT_ROWS,
  CARD_DAY_ROWS,
  DECLARATION_URL,
  HOME_ROWS,
  LAW_ARTICLE_URL,
  PARENTING_BONUS_2026,
  SITUATION_ROWS,
  SOCIAL_CARD_URL,
  SUSPENDED_SHARE_PERCENT,
  UNIFIED_ALLOWANCE_PAGE,
} from '~/utils/unifiedAllowance'

const localePath = useLocalePath()

const SITUATION_HEADERS = [
  { key: 'situation', title: 'Tu caso', prose: true },
  { key: 'todo', title: 'Qué hacés', prose: true },
  { key: 'when', title: 'Cuándo', prose: true },
]
const AMOUNT_HEADERS = [
  { key: 'who', title: 'Por quién', prose: true },
  { key: 'most', title: 'Más vulnerables (grupos 1 y 2)' },
  { key: 'middle', title: 'Intermedios (3 y 4)' },
  { key: 'least', title: 'Grupo 5' },
]
const HOME_HEADERS = [
  { key: 'home', title: 'Hogar', prose: true },
  { key: 'today', title: 'Qué cobra hoy', prose: true },
  { key: 'now', title: 'Hoy' },
  { key: 'next', title: 'Con la unificada' },
]
const CARD_HEADERS = [
  { key: 'home', title: 'Menores en el hogar' },
  { key: 'single', title: 'TUS simple' },
  { key: 'double', title: 'TUS doble' },
]
const CARD_DAY_HEADERS = [
  { key: 'digits', title: 'Tu cédula termina en' },
  { key: 'day', title: 'Depósito' },
]
</script>

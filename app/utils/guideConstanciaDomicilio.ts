// 2026-12-22: constancia-de-domicilio-uruguay. Datos fechados en `utils/constanciaDomicilio.ts`.
import type { Guide } from './guides'
import {
  CONSTANCIA_DIGITAL_DIAS,
  CONSTANCIA_DIGITAL_EDAD,
  CONSTANCIA_POLICIAL_HORARIO,
  CONSTANCIA_POLICIAL_HORAS,
  CONSTANCIA_SOURCES,
  CONSTANCIA_VERIFIED_AT,
  DGI_FACTURA_DIAS,
  FALSEDAD_MESES,
  VIAS_CONSTANCIA,
} from './constanciaDomicilio'

export const constanciaDomicilioGuide: Guide = {
  slug: 'constancia-de-domicilio-uruguay',
  title: 'Constancia de domicilio: se saca gratis',
  description: `Se saca gratis: por internet con tu usuario gub.uy, y vale ${CONSTANCIA_DIGITAL_DIAS} días, o en la seccional policial de tu zona, con la cédula.`,
  tag: 'TRÁMITES',
  updatedAt: CONSTANCIA_VERIFIED_AT,
  sections: [
    {
      heading: 'La respuesta corta: es gratis, por internet o en la seccional',
      body: 'Podés sacarla sin pagar de dos formas: con la declaración digital de Agesic, que se hace entera por internet, o en la seccional policial que corresponde a tu casa.',
      blocks: [
        {
          type: 'text',
          text: 'Es una declaración jurada: vos decís dónde vivís y el documento lo deja asentado.',
        },
        {
          type: 'list',
          items: [
            '**Mismos efectos:** la digital y la policial valen lo mismo desde el Decreto 172/024.',
            '**Certificado de escribano:** es la tercera vía y se paga. Tiene sentido si quien te pide la constancia exige ése.',
          ],
        },
      ],
      table: {
        headers: ['Vía', 'Costo', 'Cuánto demora', 'Cuánto vale'],
        rows: VIAS_CONSTANCIA.map(v => [v.via, v.costo, v.demora, v.vigencia]),
      },
    },
    {
      heading: 'Por internet: la declaración digital de domicilio',
      body: `La pueden hacer los mayores de ${CONSTANCIA_DIGITAL_EDAD} años que viven en Uruguay. El usuario gub.uy básico no alcanza para entrar.`,
      blocks: [
        {
          type: 'steps',
          headings: false,
          steps: [
            {
              title: 'Entrá',
              text: 'Con usuario gub.uy de nivel intermedio, cédula con chip, Identidad Digital de Abitab o TuID de Antel.',
            },
            {
              title: 'Completá tu dirección',
              text: 'El sistema comprueba que exista en la base oficial de direcciones.',
            },
            {
              title: 'Recibí la constancia',
              text: 'El sistema la emite con la firma digital de Agesic.',
            },
          ],
        },
        {
          type: 'text',
          text: 'El nivel intermedio de gub.uy se consigue por videollamada, con la firma digital de la cédula o yendo a un Punto de Atención a la Ciudadanía.',
        },
        {
          type: 'note',
          tone: 'info',
          title: 'La ficha puede no abrir',
          text: 'El 22 de diciembre de 2026, cuando abrimos la ficha de este trámite en gub.uy, respondía «Acceso denegado». Si te pasa lo mismo, probá más tarde o sacala en la seccional.',
        },
      ],
    },
    {
      heading: 'En la seccional policial, paso a paso',
      body: 'Andá a la seccional que corresponde a tu domicilio con tu documento de identidad vigente y en buen estado. Es el único requisito publicado.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Cómo se llama:** el Ministerio del Interior le dice constancia de domicilio o certificado de vecindad.',
            `**Dónde y cuándo:** en la seccional que corresponde a tu domicilio, ${CONSTANCIA_POLICIAL_HORARIO}. Todas las seccionales del país hacen el trámite.`,
            '**Si no sabés cuál te toca:** te lo dicen en la Jefatura de Policía de tu departamento.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Empezar por internet no evita ir',
          text: `Podés iniciar el trámite en el sitio del Ministerio, pero dentro de las ${CONSTANCIA_POLICIAL_HORAS} horas tenés que ir a la seccional a firmar y retirar la constancia.`,
        },
      ],
    },
    {
      heading: 'Cuánto tiempo vale',
      body: `La digital vale ${CONSTANCIA_DIGITAL_DIAS} días desde que se emite. Para la policial, la ficha del Ministerio del Interior no publica un plazo: lo fija quien te la pide.`,
      blocks: [
        {
          type: 'text',
          text: 'En la digital, lo que caduca es el papel, no lo que declaraste. La declaración que hay detrás no vence: sigue vigente hasta que declares otro domicilio.',
        },
        {
          type: 'note',
          tone: 'info',
          title: 'Antes de sacar la policial',
          text: 'Preguntale el plazo a quien te la pide y no la saques con mucha anticipación.',
        },
      ],
    },
    {
      heading: 'Si las facturas no están a tu nombre',
      body: 'La constancia existe para eso: se basa en lo que declarás, no en quién paga la luz. Pero no todos la aceptan en lugar de la factura.',
      blocks: [
        {
          type: 'text',
          text: 'Es el caso típico de quien alquila, vive con la familia o recién se muda: le piden una factura de UTE, OSE o Antel y ninguna está a su nombre.',
        },
        {
          type: 'list',
          items: [
            `**DGI, domicilio fiscal en la inscripción al Impuesto al Patrimonio:** pide factura de UTE, OSE o Antel de no más de ${DGI_FACTURA_DIAS} días. En su lugar acepta la constancia digital de Agesic.`,
            '**BROU, para hacerse cliente:** la ficha pide la constancia y además una factura o recibo a tu nombre donde figure el domicilio. Si no tenés ninguna, preguntá en la sucursal qué aceptan antes de ir.',
          ],
        },
      ],
      links: [
        {
          label: 'Qué piden para abrir una cuenta bancaria',
          to: '/guias/abrir-una-cuenta-bancaria-uruguay',
        },
        { label: 'Tu primer alquiler', to: '/primer-alquiler-uruguay' },
      ],
    },
    {
      heading: 'Cuándo no te la tendrían que pedir',
      body: 'En trámites ante Presidencia y los ministerios alcanza con firmar una declaración jurada de domicilio en el formulario del organismo, delante del funcionario, salvo que una ley exija otra prueba.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Administración Central:** la regla de Presidencia y ministerios está en el Decreto 286/990, que ya en 1990 llamaba «ritualismo» a mandar a la gente a la comisaría.',
            '**Entes autónomos y servicios descentralizados,** como UTE o el BROU: ese decreto sólo los exhorta a hacer lo mismo.',
            '**Bancos privados, inmobiliarias y empresas:** ponen sus propias condiciones.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Si no figura en la ficha',
          text: 'Desde el Decreto 353/023 ninguna entidad pública puede pedirte un requisito que no esté en la ficha de su trámite en gub.uy. Cada ficha tiene un enlace para denunciarlo.',
        },
      ],
    },
    {
      heading: 'Qué pasa si declarás un domicilio falso',
      body: `Es una declaración jurada, y el Decreto 172/024 la pone bajo el artículo 239 del Código Penal, que castiga la declaración falsa con entre ${FALSEDAD_MESES.min} y ${FALSEDAD_MESES.max} meses de prisión. Prestar la dirección de un pariente para empadronar un auto o anotarse en otro departamento entra en ese riesgo. Si te mudaste, hacé una declaración nueva: reemplaza a la anterior.`,
      links: [
        {
          label: 'Qué pide cada intendencia para transferir un auto',
          to: '/cuanto-sale-transferir-un-auto-uruguay',
        },
      ],
    },
  ],
  steps: [
    {
      name: 'Preguntá qué constancia aceptan',
      text: 'Si sirve la digital, si piden además una factura y con cuántos días de emitida como máximo.',
    },
    {
      name: 'Probá primero por internet',
      text: 'Con usuario gub.uy de nivel intermedio, cédula con chip, Identidad Digital de Abitab o TuID de Antel.',
    },
    {
      name: 'Si no podés, andá a la seccional de tu zona',
      text: `Con el documento de identidad vigente, ${CONSTANCIA_POLICIAL_HORARIO}. Se retira dentro de las ${CONSTANCIA_POLICIAL_HORAS} horas y no tiene costo.`,
    },
  ],
  faqs: [
    {
      q: '¿Cuánto sale la constancia de domicilio?',
      a: 'Nada: no tienen costo ni la digital de Agesic ni la de la seccional policial. El certificado de un escribano sí se paga.',
    },
    {
      q: '¿Se puede sacar online?',
      a: `Sí, con la declaración digital de domicilio, si sos mayor de ${CONSTANCIA_DIGITAL_EDAD} años y tenés usuario gub.uy de nivel intermedio u otra identificación digital. El trámite policial también se empieza por internet, pero se termina en la seccional.`,
    },
    {
      q: '¿Cuánto dura la constancia de domicilio?',
      a: `La digital, ${CONSTANCIA_DIGITAL_DIAS} días (Decreto 172/024, art. 6). Para la policial la ficha oficial no fija un plazo: depende de quien la pide.`,
    },
    {
      q: '¿Es lo mismo que el certificado de vecindad?',
      a: 'Sí: el Ministerio del Interior usa los dos nombres para el mismo trámite.',
    },
    {
      q: '¿Es lo mismo que constituir domicilio digital o electrónico?',
      a: 'No. El domicilio electrónico es una casilla donde un organismo te manda notificaciones. La constancia prueba en qué dirección vivís.',
    },
  ],
  related: [
    { label: 'Abrir una cuenta bancaria', to: '/guias/abrir-una-cuenta-bancaria-uruguay' },
    { label: 'Renovar la cédula', to: '/renovar-cedula-de-identidad-uruguay' },
    { label: 'Tu primer alquiler', to: '/primer-alquiler-uruguay' },
  ],
  sources: CONSTANCIA_SOURCES.map(s => ({ ...s })),
}

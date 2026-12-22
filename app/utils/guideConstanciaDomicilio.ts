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
      body: `La constancia de domicilio es una declaración jurada: vos decís dónde vivís y el documento lo deja asentado. Hay dos formas de sacarla sin pagar. Una es la declaración digital de Agesic, que se hace entera por internet. La otra es la de siempre, en la seccional policial que corresponde a tu casa. Desde el Decreto 172/024 las dos tienen los mismos efectos. La tercera vía, el certificado de un escribano, se paga, y tiene sentido si quien te lo pide exige ése.`,
      table: {
        headers: ['Vía', 'Costo', 'Cuánto demora', 'Cuánto vale'],
        rows: VIAS_CONSTANCIA.map(v => [v.via, v.costo, v.demora, v.vigencia]),
      },
    },
    {
      heading: 'Por internet: la declaración digital de domicilio',
      body: `La pueden hacer los mayores de ${CONSTANCIA_DIGITAL_EDAD} años que viven en Uruguay. Completás tu dirección, el sistema comprueba que exista en la base oficial de direcciones y te emite la constancia con la firma digital de Agesic. Para entrar no alcanza el usuario gub.uy básico: tiene que ser de nivel intermedio, o podés usar la cédula con chip, la Identidad Digital de Abitab o TuID de Antel. El nivel intermedio se consigue por videollamada, con la firma digital de la cédula o yendo a un Punto de Atención a la Ciudadanía. Un aviso: el 22 de diciembre de 2026, cuando abrimos la ficha de este trámite en gub.uy, respondía «Acceso denegado». Si te pasa lo mismo, probá más tarde o sacala en la seccional.`,
    },
    {
      heading: 'En la seccional policial, paso a paso',
      body: `Es el trámite que el Ministerio del Interior llama constancia de domicilio o certificado de vecindad. Se hace en todas las seccionales del país, ${CONSTANCIA_POLICIAL_HORARIO}, y tiene que ser la que corresponde a tu domicilio; si no sabés cuál es, te lo dicen en la Jefatura de Policía de tu departamento. El único requisito publicado es el documento de identidad vigente y en buen estado. Podés empezarlo en el sitio del Ministerio, pero eso no te ahorra el viaje: dentro de las ${CONSTANCIA_POLICIAL_HORAS} horas tenés que ir a la seccional a firmar y retirarla.`,
    },
    {
      heading: 'Cuánto tiempo vale',
      body: `La constancia digital vale ${CONSTANCIA_DIGITAL_DIAS} días desde que se emite. La declaración que hay detrás no vence: sigue vigente hasta que declares otro domicilio, así que pasados los ${CONSTANCIA_DIGITAL_DIAS} días lo que caduca es el papel, no lo que declaraste. Para la constancia policial, la ficha del Ministerio del Interior no publica un plazo: lo fija quien te la pide, así que preguntá antes de sacarla y no la saques con mucha anticipación.`,
    },
    {
      heading: 'Si las facturas no están a tu nombre',
      body: `Es el caso típico de quien alquila, vive con la familia o recién se muda: le piden una factura de UTE, OSE o Antel y ninguna está a su nombre. La constancia existe para eso, porque se basa en lo que declarás y no en quién paga la luz. La DGI, por ejemplo, pide para el domicilio fiscal en la inscripción al Impuesto al Patrimonio una factura de UTE, OSE o Antel de no más de ${DGI_FACTURA_DIAS} días, y acepta en su lugar la constancia digital de Agesic. No todos hacen lo mismo: la ficha del BROU para hacerse cliente pide la constancia y además una factura o recibo a tu nombre donde figure el domicilio. Si no tenés ninguna, preguntá en la sucursal qué aceptan antes de ir.`,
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
      body: 'En los trámites ante la Administración Central, o sea Presidencia y los ministerios, alcanza con firmar una declaración jurada de tu domicilio en el formulario del propio organismo, delante del funcionario, salvo que una ley exija otra prueba. Lo dice el Decreto 286/990, que ya en 1990 llamaba «ritualismo» a mandar a la gente a la comisaría. A los entes autónomos y servicios descentralizados, como UTE o el BROU, ese decreto sólo los exhorta a hacer lo mismo. Además, desde el Decreto 353/023 ninguna entidad pública puede pedirte un requisito que no figure en la ficha de su trámite en gub.uy; cada ficha tiene un enlace para denunciarlo. Los bancos privados, las inmobiliarias y las empresas ponen sus propias condiciones.',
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

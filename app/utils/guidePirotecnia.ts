// 2026-12-24: pirotecnia-prohibida-uruguay. Datos fechados en `utils/pirotecnia.ts`.
import type { Guide } from './guides'
import { NOISE_NIGHT_LINE } from './noiseComplaint'
import {
  FRANJA_COSTERA_KM,
  HEXAGONO_VERDE_DB,
  MULTA_FRANJA_UR,
  PIROTECNIA_DEPARTAMENTOS,
  PIROTECNIA_SOURCES,
  PIROTECNIA_TOPE_ANTERIOR_DB,
  PIROTECNIA_TOPE_DB,
  PIROTECNIA_VERIFIED_AT,
} from './pirotecnia'

export const pirotecniaGuide: Guide = {
  slug: 'pirotecnia-prohibida-uruguay',
  title: 'Pirotecnia en Uruguay: qué está prohibido',
  description: `No toda: se prohíbe vender la de más de ${PIROTECNIA_TOPE_DB} decibeles y, en la costa arbolada, tirar cañitas voladoras y globos de los deseos.`,
  tag: 'CONVIVENCIA',
  updatedAt: PIROTECNIA_VERIFIED_AT,
  sections: [
    {
      heading: 'La respuesta corta: no toda la pirotecnia está prohibida',
      body: `Hay tres reglas que se suman. En todo el país está prohibido importar, fabricar, vender o almacenar pirotecnia de más de ${PIROTECNIA_TOPE_DB} decibeles para uso comercial o domiciliario. En la franja costera arbolada, desde el decreto firmado el 16 de diciembre de 2026, tampoco se pueden usar, distribuir ni vender cañitas voladoras, globos de los deseos y similares, hagan ruido o no. Y cada departamento puede tener su propia norma: en Rocha y en Colonia está prohibido usar pirotecnia sonora, y en Montevideo y San José sólo se vende libremente la de menos ruido.`,
      table: {
        headers: ['Qué', 'Dónde', 'Qué está prohibido'],
        rows: [
          [
            `Pirotecnia de más de ${PIROTECNIA_TOPE_DB} dB`,
            'Todo el país',
            'Importarla, fabricarla, venderla y almacenarla',
          ],
          [
            'Cañitas voladoras, globos de los deseos y similares',
            `Zonas arboladas a menos de ${FRANJA_COSTERA_KM} km de la costa`,
            'Usarlos, distribuirlos y venderlos',
          ],
          [
            'Pirotecnia sonora en general',
            'Según el departamento',
            'La venta, el uso o las dos cosas',
          ],
        ],
      },
    },
    {
      heading: 'Cañitas voladoras y globos: qué cambió en la costa',
      body: `Un decreto de 1990 ya prohibía distribuir y vender cañitas voladoras en la costa, pero no decía nada de tirarlas. El Decreto 322/026 reescribió ese artículo: agrega el uso, nombra los globos de los deseos y los globos aerostáticos, y permite que los requise la autoridad competente y no sólo la Policía. La zona no es toda la costa. Son los bosques y las zonas urbanizadas densamente arboladas que están a menos de ${FRANJA_COSTERA_KM} km del Río de la Plata o del océano, donde la vegetación es continua y puede propagar un incendio. No encontramos un mapa oficial que la dibuje, así que la referencia práctica es ésa: un balneario entre pinos entra; una cuadra sin árboles, no. La multa por infringir ese artículo va de ${MULTA_FRANJA_UR.min} a ${MULTA_FRANJA_UR.max} UR. Un detalle de fecha: el 24 de diciembre de 2026 la base de IMPO todavía mostraba el texto anterior, y el nuevo se lee en el PDF firmado que publicó Presidencia.`,
      links: [
        {
          label: 'Cuánto vale la UR hoy',
          to: '/indicadores/unidad-reajustable',
        },
      ],
    },
    {
      heading: `El tope de ruido: ${PIROTECNIA_TOPE_DB} decibeles en todo el país`,
      body: `La Ley 20.246 fijó el límite en ${PIROTECNIA_TOPE_ANTERIOR_DB} decibeles y lo bajó a ${PIROTECNIA_TOPE_DB} a los dos años, o sea desde el 29 de diciembre de 2025. Ese mismo día terminó el plazo para vender o usar el stock viejo que lo superaba. La ley alcanza a quien importa, fabrica, vende o guarda; el artículo de la prohibición no menciona al que enciende un artefacto en su casa. Quedan afuera los fuegos esencialmente lumínicos para aeropuertos, para proteger cultivos y para espectáculos con técnicos habilitados y autorización previa. Las multas dependen de una reglamentación que, según la prensa de diciembre de 2026, todavía no se dictó.`,
    },
    {
      heading: 'Cómo saber si lo que comprás está permitido',
      body: `La ley obliga a que cada artefacto lleve al frente un hexágono de color según el ruido que hace: verde, amarillo o rojo. El verde llega hasta ${HEXAGONO_VERDE_DB} decibeles. Con el amarillo mirá además el número: la clasificación del Ejército de 2021 lo llevaba hasta ${PIROTECNIA_TOPE_ANTERIOR_DB}, y hoy el tope es ${PIROTECNIA_TOPE_DB}. Un producto sin etiqueta no cumple la ley. El puesto o el comercio tiene que estar autorizado por Bomberos y registrado en el Servicio de Material y Armamento del Ejército, y en Montevideo los puestos de la calle necesitan además el permiso de la Intendencia, que en esta temporada va del 20 de diciembre de 2026 al 6 de enero de 2027.`,
    },
    {
      heading: 'Qué dice cada departamento',
      body: 'Estos son los seis departamentos cuya norma pudimos leer en una fuente oficial. En Maldonado, la Intendencia informó el 21 de diciembre de 2026 que rige la ley nacional. Si el tuyo no está en la tabla, no significa que no tenga norma: preguntá en la Intendencia antes de comprar. En Canelones, además, cada municipio puede prohibir la venta de pirotecnia sonora en sus espacios públicos.',
      table: {
        headers: ['Departamento', 'Venta', 'Uso', 'Multa'],
        rows: PIROTECNIA_DEPARTAMENTOS.map(d => [d.nombre, d.venta, d.uso, d.multa]),
      },
    },
    {
      heading: 'Dónde avisar o denunciar',
      body: `Si hay fuego, humo o alguien tirando cañitas o globos cerca de árboles, llamá al 911 mientras pasa y decí la dirección y qué se está usando. El decreto nuevo no crea una línea propia para denunciar. Por una venta sin permiso o de productos no autorizados, los que controlan son Bomberos, el Servicio de Material y Armamento y la Intendencia de tu departamento. En Montevideo, la central de Convivencia recibe denuncias por ruido las 24 horas en el ${NOISE_NIGHT_LINE}. Sacá una foto del puesto o de la etiqueta y anotá la dirección y la hora: ayuda a que la denuncia se pueda comprobar.`,
      links: [
        {
          label: 'Denunciar ruidos molestos, por departamento',
          to: '/denunciar-ruidos-molestos-uruguay',
        },
      ],
    },
  ],
  steps: [
    {
      name: 'Fijate si estás en la franja costera arbolada',
      text: `Si hay bosque o arbolado continuo y estás a menos de ${FRANJA_COSTERA_KM} km de la costa, nada de cañitas voladoras ni globos de los deseos.`,
    },
    {
      name: 'Mirá la norma de tu departamento',
      text: 'En Rocha y en Colonia la pirotecnia sonora no se puede usar. En Montevideo y San José se vende libremente sólo la de hexágono verde.',
    },
    {
      name: 'Comprá con etiqueta y en un puesto autorizado',
      text: `Hexágono de color al frente y no más de ${PIROTECNIA_TOPE_DB} decibeles.`,
    },
    {
      name: 'Encendela lejos de árboles, casas y autos',
      text: 'La enciende un adulto que no haya tomado alcohol, en un lugar abierto, con un palo largo y un balde de agua cerca.',
    },
    {
      name: 'Si no prendió, no la vuelvas a encender',
      text: 'Esperá al menos cinco minutos y sumergila en agua antes de tirarla.',
    },
  ],
  faqs: [
    {
      q: '¿Está prohibida la pirotecnia en Uruguay?',
      a: `No toda. Está prohibido vender la de más de ${PIROTECNIA_TOPE_DB} decibeles en todo el país, usar cañitas voladoras y globos de los deseos en la franja costera arbolada, y usar pirotecnia sonora en departamentos como Rocha y Colonia.`,
    },
    {
      q: '¿Se pueden tirar cañitas voladoras en la playa?',
      a: `Depende del entorno. Si hay bosque o arbolado continuo que pueda propagar un incendio, está prohibido por el Decreto 322/026. En Rocha y en Colonia, además, no se puede usar pirotecnia sonora en ningún lado.`,
    },
    {
      q: '¿Los globos de los deseos están permitidos?',
      a: 'En la franja costera arbolada no: el decreto de diciembre de 2026 los nombra. En Montevideo está prohibido venderlos en todo el departamento desde 2022, porque llevan una llama que nadie controla.',
    },
    {
      q: '¿Qué multa hay por tirar cañitas voladoras?',
      a: `En la franja costera arbolada, de ${MULTA_FRANJA_UR.min} a ${MULTA_FRANJA_UR.max} UR, además de la requisa (Decreto 584/990, art. 11). Los departamentos con norma propia fijan la suya: en Rocha va de 5 a 200 UR y en Colonia de 20 a 300 UR.`,
    },
    {
      q: '¿Desde qué edad se puede comprar pirotecnia?',
      a: 'En Montevideo está prohibido venderla a menores de 16 años, y en Canelones a menores de 18. La ley nacional no fija una edad.',
    },
    {
      q: '¿Qué hago si alguien se quema?',
      a: 'Lavá la zona con agua fría, cubrila con un paño limpio y consultá enseguida al médico o a la emergencia móvil. No pongas cremas ni remedios caseros. Si la lesión es en un ojo, no lo toques.',
    },
  ],
  related: [
    { label: 'Denunciar ruidos molestos', to: '/denunciar-ruidos-molestos-uruguay' },
    { label: 'A quién le reclamo', to: '/a-quien-le-reclamo-uruguay' },
    {
      label: 'El 24 y el 31 de diciembre: qué abre y cómo se paga',
      to: '/guias/trabajar-el-24-y-31-de-diciembre-uruguay',
    },
  ],
  sources: PIROTECNIA_SOURCES.map(s => ({ ...s })),
}

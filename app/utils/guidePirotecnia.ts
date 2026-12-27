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
      body: 'No toda está prohibida: depende del ruido, del lugar y del tipo de producto. Hay tres reglas que se suman.',
      blocks: [
        {
          type: 'list',
          items: [
            `**Todo el país:** prohibido importar, fabricar, vender o almacenar la de más de ${PIROTECNIA_TOPE_DB} decibeles para uso comercial o domiciliario.`,
            '**Franja costera arbolada:** prohibido usar, distribuir o vender cañitas voladoras, globos de los deseos y similares, con o sin ruido, desde el decreto firmado el 16 de diciembre de 2026.',
            '**Cada departamento:** puede tener su norma. Rocha y Colonia prohíben usar la sonora; en Montevideo y San José sólo se vende libremente la de menos ruido.',
          ],
        },
      ],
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
      body: 'Ahora también está prohibido tirar cañitas voladoras y globos de los deseos en la franja costera arbolada, no sólo venderlos o distribuirlos. No abarca toda la costa.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Antes:** un decreto de 1990 ya prohibía distribuir y vender cañitas voladoras en la costa, pero no decía nada de tirarlas.',
            '**Ahora:** el Decreto 322/026 reescribió ese artículo. Agrega el uso y nombra los globos de los deseos y los globos aerostáticos.',
            '**Requisa:** la puede hacer la autoridad competente, no sólo la Policía.',
            `**Multa por infringir ese artículo:** de ${MULTA_FRANJA_UR.min} a ${MULTA_FRANJA_UR.max} UR.`,
          ],
        },
        {
          type: 'text',
          text: `La zona son los bosques y las zonas urbanizadas densamente arboladas a menos de ${FRANJA_COSTERA_KM} km del Río de la Plata o del océano, donde la vegetación es continua y puede propagar un incendio.`,
        },
        {
          type: 'note',
          tone: 'info',
          title: 'No encontramos un mapa oficial',
          text: 'La referencia práctica es ésa: un balneario entre pinos entra; una cuadra sin árboles, no. Además, el 24 de diciembre de 2026 la base de IMPO todavía mostraba el texto anterior. El nuevo se lee en el PDF firmado que publicó Presidencia.',
        },
      ],
      links: [
        {
          label: 'Cuánto vale la UR hoy',
          to: '/indicadores/unidad-reajustable',
        },
      ],
    },
    {
      heading: `El tope de ruido: ${PIROTECNIA_TOPE_DB} decibeles en todo el país`,
      body: `El tope es de ${PIROTECNIA_TOPE_DB} decibeles desde el 29 de diciembre de 2025. Alcanza a quien importa, fabrica, vende o guarda; el artículo de la prohibición no menciona al que enciende un artefacto en su casa.`,
      blocks: [
        {
          type: 'text',
          text: `La Ley 20.246 fijó el límite en ${PIROTECNIA_TOPE_ANTERIOR_DB} decibeles y lo bajó a los dos años. El día de la baja terminó también el plazo para vender o usar el stock viejo que superaba el tope nuevo.`,
        },
        { type: 'text', text: 'Quedan afuera los fuegos esencialmente lumínicos para:' },
        {
          type: 'list',
          items: [
            'Aeropuertos.',
            'Protección de cultivos.',
            'Espectáculos con técnicos habilitados y autorización previa.',
          ],
        },
        {
          type: 'note',
          tone: 'info',
          title: 'Multas sin reglamentar',
          text: 'Las multas dependen de una reglamentación que, según la prensa de diciembre de 2026, todavía no se dictó.',
        },
      ],
    },
    {
      heading: 'Cómo saber si lo que comprás está permitido',
      body: 'Mirá el hexágono de color que cada artefacto tiene que llevar al frente, según el ruido que hace. Un producto sin etiqueta no cumple la ley. Fijate también que el puesto esté autorizado.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Colores del hexágono:** verde, amarillo o rojo.',
            `**Verde:** llega hasta ${HEXAGONO_VERDE_DB} decibeles.`,
            `**Amarillo:** mirá además el número. La clasificación del Ejército de 2021 lo llevaba hasta ${PIROTECNIA_TOPE_ANTERIOR_DB}, y hoy el tope es ${PIROTECNIA_TOPE_DB}.`,
          ],
        },
        { type: 'text', text: 'El puesto o comercio necesita:' },
        {
          type: 'list',
          items: [
            '**Bomberos:** autorización.',
            '**Ejército:** registro en el Servicio de Material y Armamento.',
            '**Puestos de la calle en Montevideo:** además, permiso de la Intendencia. En esta temporada va del 20 de diciembre de 2026 al 6 de enero de 2027.',
          ],
        },
      ],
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
      body: 'Si hay fuego, humo o alguien tirando cañitas o globos cerca de árboles, llamá al 911 mientras pasa. Decí la dirección y qué se está usando.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Venta sin permiso o de productos no autorizados:** controlan Bomberos, el Servicio de Material y Armamento y la Intendencia de tu departamento.',
            `**Ruido en Montevideo:** la central de Convivencia recibe denuncias las 24 horas en el ${NOISE_NIGHT_LINE}.`,
            '**Línea propia:** el decreto nuevo no crea una para denunciar.',
          ],
        },
        {
          type: 'text',
          text: 'Sacá una foto del puesto o de la etiqueta y anotá la dirección y la hora: ayuda a que la denuncia se pueda comprobar.',
        },
      ],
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

// Pirotecnia: topes de ruido, franja costera y reglas por departamento. Leído en las normas el 2026-12-24.
// Lo compone `utils/guidePirotecnia.ts`.

export const PIROTECNIA_VERIFIED_AT = '2026-12-24'

/** Tope nacional de ruido, en decibeles (Ley 20.246, art. 1): 105 desde el 29/12/2025, antes 110. */
export const PIROTECNIA_TOPE_DB = 105
export const PIROTECNIA_TOPE_ANTERIOR_DB = 110

/** Hasta dónde llega el hexágono verde, en decibeles (Orden 0778/PROD/21, citada por Montevideo). */
export const HEXAGONO_VERDE_DB = 80

/** Ancho de la franja costera, en kilómetros (Decreto 584/990, art. 1). */
export const FRANJA_COSTERA_KM = 20

/** Multa por usar o vender artefactos de lanzamiento aéreo en la franja, en UR (Decreto 584/990, art. 11, lit. I). */
export const MULTA_FRANJA_UR = Object.freeze({ min: 10, max: 20 })

export interface PirotecniaDepartamento {
  id: string
  nombre: string
  venta: string
  uso: string
  multa: string
}

/** Sólo los departamentos cuya norma pudimos leer en una fuente oficial. */
export const PIROTECNIA_DEPARTAMENTOS: readonly PirotecniaDepartamento[] = Object.freeze([
  {
    id: 'montevideo',
    nombre: 'Montevideo',
    venta: `Venta libre sólo con hexágono verde, hasta ${HEXAGONO_VERDE_DB} dB. Prohibido vender globos de los deseos, y cualquier pirotecnia a menores de 16 años`,
    uso: 'El decreto departamental regula la venta, no el encendido en casa',
    multa: '2 a 54 UR',
  },
  {
    id: 'canelones',
    nombre: 'Canelones',
    venta: 'Sólo productos habilitados por el Ejército. Prohibida a menores de 18 años',
    uso: 'Prohibido encender fuegos aéreos en zonas densamente arboladas o con riesgo de incendio',
    multa: 'Hasta 70 UR al puesto sin registro o en infracción',
  },
  {
    id: 'san-jose',
    nombre: 'San José',
    venta: `Venta libre sólo con hexágono verde, hasta ${HEXAGONO_VERDE_DB} dB`,
    uso: 'Los espectáculos se avisan a Bomberos y a la Intendencia con 5 días',
    multa: '5 a 100 UR',
  },
  {
    id: 'colonia',
    nombre: 'Colonia',
    venta: 'Prohibida la pirotecnia sonora',
    uso: 'Prohibida la pirotecnia sonora',
    multa: '20 a 300 UR',
  },
  {
    id: 'rocha',
    nombre: 'Rocha',
    venta: 'Prohibida la pirotecnia sonora en los espacios públicos',
    uso: 'Prohibida la pirotecnia sonora, también en casa',
    multa: '5 a 200 UR',
  },
  {
    id: 'rio-negro',
    nombre: 'Río Negro',
    venta: 'Prohibida la pirotecnia sonora en los espacios públicos',
    uso: 'Prohibida la pirotecnia sonora en el espacio público y en los espectáculos',
    multa: 'Requisa, y suspensión de la habilitación al comercio',
  },
])

export const PIROTECNIA_SOURCES = Object.freeze([
  {
    label:
      'Decreto 322/026 (16/12/2026): prohíbe el uso, la distribución y la venta de cañitas voladoras, globos de los deseos y similares en la franja costera arbolada',
    publisher: 'Presidencia',
    url: 'https://medios.presidencia.gub.uy/legal/2026/decretos/12/min_257.pdf',
  },
  {
    label: 'Decreto 584/990: qué abarca la franja costera (art. 1) y las multas (art. 11)',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/584-1990',
  },
  {
    label:
      'Ley 20.246 (29/12/2023): pirotecnia de estruendo, topes de ruido, etiqueta y quién controla',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20246-2023',
  },
  {
    label: 'Reclamo por la falta de reglamentación de la Ley 20.246 (diciembre de 2026)',
    publisher: 'la diaria',
    url: 'https://ladiaria.com.uy/politica/articulo/2026/12/la-coordinadora-pirotecnia-cero-uy-reclamo-que-se-reglamente-la-ley-que-regula-el-uso-de-fuegos-artificiales/',
  },
  {
    label: 'Decreto 37.945 de la Junta Departamental: venta de pirotecnia en Montevideo',
    publisher: 'Intendencia de Montevideo',
    url: 'https://www.montevideo.gub.uy/sites/default/files/decreto37945jdm.pdf',
  },
  {
    label: 'Permisos de puestos de venta, del 20/12/2026 al 6/1/2027',
    publisher: 'Intendencia de Montevideo',
    url: 'https://montevideo.gub.uy/noticias/permisos-de-instalacion-de-puestos-para-venta-de-pirotecnia',
  },
  {
    label: 'Digesto, arts. 3319 a 3341: materiales pirotécnicos en Canelones',
    publisher: 'Junta Departamental de Canelones',
    url: 'https://www.juntadecanelones.gub.uy/documentos/todeca/VOLUMENVII/VOLUMEN_7_Cultura,%20Espect%C3%A1culos%20P%C3%BAblicos%20y%20Comunicaciones_TITULO_4_Materiales%20pirot%C3%A9cnicos.pdf',
  },
  {
    label: 'Resolución de 2026 que reglamenta la venta en Canelones y el papel de los municipios',
    publisher: 'Hoy Canelones',
    url: 'https://hoycanelones.com.uy/?p=72830',
  },
  {
    label: 'Vigencia del decreto que regula la pirotecnia en San José',
    publisher: 'Intendencia de San José',
    url: 'https://sanjose.gub.uy/2023-12-8decreto-pirotecnia/',
  },
  {
    label: 'Prohibición de uso y comercialización de pirotecnia sonora en Colonia',
    publisher: 'Junta Departamental de Colonia',
    url: 'https://www.juntacolonia.gub.uy/prohibicion-de-uso-y-comercializacion-de-pirotecnia-sonora/',
  },
  {
    label: 'Decreto 3/2020: pirotecnia sonora en Rocha',
    publisher: 'Junta Departamental de Rocha',
    url: 'https://www.juntarocha.gub.uy/jun26/pdf/decretos/2020/Decreto-N---3-2020.pdf',
  },
  {
    label: 'Vigencia del Decreto 303/020 en Río Negro',
    publisher: 'Intendencia de Río Negro',
    url: 'https://www.rionegro.gub.uy/la-intendencia-de-rio-negro-recuerda-la-vigencia-del-decreto-que-regula-la-utilizacion-de-pirotecnia-sonora-en-rio-negro/',
  },
  {
    label:
      'Conferencia del 21/12/2026: rige la ley nacional en Maldonado, consejos de Bomberos y aviso al 911',
    publisher: 'Intendencia de Maldonado',
    url: 'https://www.maldonado.gub.uy/noticias/administracion-abella-refuerza-campana-promover-uso-responsable-pirotecnia',
  },
  {
    label: 'Qué autorización necesita cada comercio y puesto que vende pirotecnia',
    publisher: 'Dirección Nacional de Bomberos',
    url: 'https://www.gub.uy/ministerio-interior/comunicacion/noticias/normativa-vigente-regula-venta-productos-pirotecnicos-uruguay',
  },
  {
    label: 'Cómo encender fuegos artificiales sin accidentes y qué hacer ante una quemadura',
    publisher: 'Presidencia',
    url: 'https://www.gub.uy/presidencia/comunicacion/noticias/autoridades-advierten-sobre-riesgos-manejo-pirotecnia-enfasis-ninos',
  },
])

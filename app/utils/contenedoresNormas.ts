// Lo que dicen las intendencias que tienen una norma propia sobre construir con contenedores, para
// /casas-contenedor-uruguay. Cada renglón se leyó en el texto oficial el 26/12/2026; una regla que
// cambia se corrige acá con su fecha. No se listan los departamentos sin norma específica encontrada:
// que no la hayamos encontrado no quiere decir que no la haya.
export const CONTENEDOR_NORMAS_REVIEWED = '2026-12-26'

export interface ContenedorNorma {
  department: string
  rule: string
  source: { label: string; url: string }
}

export const CONTENEDOR_NORMAS: readonly ContenedorNorma[] = Object.freeze([
  {
    department: 'Salto',
    rule: 'La vivienda mínima es de 26 m² interiores, un contenedor de 12 metros: uno solo de 20 pies no alcanza. Pide aislación y sobretecho, no deja instalar en el Centro, frente a plazas y avenidas ni en Termas del Daymán, y la multa por usarlo como vivienda sin permiso es de 50 UR por contenedor.',
    source: {
      label: 'Decreto 7.440/2022',
      url: 'https://juntadesalto.gub.uy/2022/09/decreto-no-7-440-2022/',
    },
  },
  {
    department: 'Maldonado',
    rule: 'No se autorizan en los balnearios, incluida Punta del Este, ni en los cascos históricos de Maldonado, San Carlos, Aiguá, Garzón, Pueblo Edén y Pan de Azúcar, salvo que la intendencia acepte el proyecto en una consulta previa. En el resto del departamento la consulta previa también es obligatoria.',
    source: {
      label: 'Digesto, decreto 4007/2018 y resolución 2441/2018',
      url: 'https://digesto.maldonado.gub.uy/armado-volumen/16',
    },
  },
  {
    department: 'Rocha',
    rule: 'No se admiten en la zona balnearia, salvo en algunos barrios de La Paloma y La Coronilla o si la intendencia aprueba el proyecto en una consulta previa. En el resto del departamento se puede, con permiso de construcción. Los dormitorios tienen que medir al menos 2,40 m de alto.',
    source: {
      label: 'Ordenanza General de Edificación',
      url: 'https://sig.rocha.gub.uy/sig/datapub/ordenanza/Ordenanza_General2023.pdf',
    },
  },
  {
    department: 'Lavalleja',
    rule: 'Se habilitan en forma excepcional: antes del permiso, un profesional presenta un anteproyecto que demuestre que cumple como una construcción tradicional y que en ese lugar está admitido.',
    source: {
      label: 'Decreto 3.673/2021',
      url: 'https://www.gub.uy/intendencia-lavalleja/institucional/normativa/decreto-departamental-n-3673-fecha-16082021',
    },
  },
])

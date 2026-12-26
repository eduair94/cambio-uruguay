// Los servicios que se buscan en el sitio de un residencial. Sin importar nada: el test del app compara estas
// claves con las suyas y en su CI no están los paquetes de la raíz.

/** Lo que se busca en el texto, sin tildes ni mayúsculas. El nombre visible vive en app/utils/residenciales.ts. */
export const SITE_SERVICES: ReadonlyArray<readonly [string, RegExp]> = [
  ["medico", /\bmedicos?\b(?! tratante)|\bmedica general|\bgeriatra|\b(atencion|supervision|asistencia) medica\b|\bcontrol(es)? medic/],
  ["enfermeria", /\benfermer[ioa]/],
  ["cuidado-24-horas", /(cuida[dn]|atencion|asisten|enfermer|personal|acompan|supervis|equipo)(?!.{0,60}(limpieza|seguridad|vigilancia|camara)).{0,60}\b24 ?(hs|hrs|h|horas)\b/],
  ["nutricion", /\bnutricion|\bmenus? (supervisad|balancead|equilibrad|adaptad)/],
  ["fisioterapia", /\bfisioterap|\brehabilitacion (fisica|motriz|profesional|de la marcha)\b|\bkinesi/],
  ["psicologia", /\bpsicolog|\bpsiquiatr/],
  ["recreacion", /\brecreaci|\brecreativ|\btaller(es)?\b|\bmusicoterapia|\bterapia ocupacional/],
  ["centro-de-dia", /\bcentro (de dia|diurno)\b|\bestadia diurna\b|\bguarderia (de|para)\b/],
  ["estadia-temporal", /\bestadias? (temporal|transitori|cort|breve)|\brespiro\b|\bpost ?operatori|\bposquirurgic|\bpost ?quirurgic/],
  ["demencia", /\balzheimer|\bdemencia|\bdeterioro cognitivo/],
  ["habitacion-individual", /\bhabitacion(es)? (individual|privada|single)|\b(individual|privada)(es)? (o|u|y|,) ?(compartida|doble|triple)/],
  ["bano-privado", /\bbanos? (privado|en suite)|\ben suite\b/],
  ["jardin", /\bjardin(es)?\b(?! (botanico|de infantes|de setiembre))|\bamplio parque|\bparque (propio|de|arbolado)|\bespacios? verdes?/],
  ["visitas-libres", /\bvisitas? (libre|sin horario|abiert)|\bhorario (libre|abierto) de visita|\bregimen (libre|abierto) de visita/],
  ["emergencia-movil", /\b(cobertura|servicio|convenio|area protegida)\b.{0,30}\bemergencia (medica )?movil\b/],
  ["camaras", /\bcamaras?\b(?! frigor)/],
  ["podologia-peluqueria", /\bpodolog|\bpeluquer/],
  ["accesible", /\bascensor|\baccesibilidad|\bsin barreras|\brampas?\b/],
];

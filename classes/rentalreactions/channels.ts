// Los canales de redes que COMENTAN alquileres (no los que los publican: esos son fuentes del
// directorio, en classes/rentals/sources/). Un canal así muestra avisos reales en sus videos y la
// gente los mira: si el aviso está en /alquileres-uruguay, la ficha puede decir "este aviso salió en
// este video" y el hub puede mandar al canal. Ver docs/app/RENTAL_REACTIONS.md.
//
// Agregar un canal son unas líneas acá. `captionMatch` elige SÓLO los videos del segmento de
// alquileres: un canal de reacciones comenta de todo y un video sobre otra cosa no se baja ni se mira.

export interface ReactionChannel {
  /** Estable: va en la base y en la URL de nada. */
  id: string;
  /** Como se presenta el canal. */
  name: string;
  /** Usuario de TikTok sin "@": de acá se leen los videos (inserción del creador, HTTP plano). */
  tiktok: string;
  /** Usuario de Instagram sin "@", si el canal tiene uno verificado; sólo se enlaza, no se lee. */
  instagram: string | null;
  /** Qué videos del canal son del segmento: se prueba contra la leyenda entera. */
  captionMatch: RegExp;
  /** Dónde buscar un aviso cuando el video no nombra un lugar (si lo nombra, manda el lugar: match.ts). */
  department: string;
  /** Una línea, para la tarjeta del hub. Escrita a mano: no es texto del canal. */
  blurb: string;
}

export const REACTION_CHANNELS: readonly ReactionChannel[] = [
  {
    id: "camilanesas",
    name: "Camilanesas",
    tiktok: "bigchoripanesa",
    // Verificado 2026-12-01: el perfil de TikTok enlaza a instagram.com/holacamilan… y el de X
    // (@camilanesas) a instagram.com/holacamilanesas.
    instagram: "holacamilanesas",
    captionMatch: /\balquiler(?:es)?\b/i,
    department: "Montevideo",
    blurb: "Reacciona cada semana a alquileres reales de Montevideo: los que dan miedo y, desde noviembre de 2026, los que valen la pena.",
  },
  {
    id: "nickhunds",
    name: "n!ck",
    tiktok: "nickhunds",
    // Encontrado 2026-12-01 en la propia cosecha de TikTok de alquileres (#alquiler #humor): una
    // sección fija que comenta capturas de avisos reales de InfoCasas y Marketplace, de Montevideo y
    // de Canelones. Sin Instagram verificado: su perfil sólo enlaza a YouTube.
    instagram: null,
    // «ALQUILERES DE MIERDA», «alquileres del horror», «cómo van a alquilar eso?» y #alquiler.
    captionMatch: /\balquil(?:er|eres|ar)\b/i,
    department: "Montevideo",
    blurb: "Sección de humor «Vivir es un lujo pero no para vos»: comenta avisos reales de alquiler de Montevideo y Canelones.",
  },
];

const HANDLE = /^[\w.-]{1,80}$/;

/** El registro tiene que poder leerse sin sorpresas: ids únicos, usuarios con forma de usuario. */
export function channelProblems(channels: readonly ReactionChannel[] = REACTION_CHANNELS): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  for (const channel of channels) {
    if (!/^[a-z0-9-]{2,40}$/.test(channel.id)) out.push(`${channel.id}: id inválido`);
    if (ids.has(channel.id)) out.push(`${channel.id}: id repetido`);
    ids.add(channel.id);
    if (!HANDLE.test(channel.tiktok)) out.push(`${channel.id}: usuario de TikTok inválido`);
    if (channel.instagram !== null && !HANDLE.test(channel.instagram)) out.push(`${channel.id}: usuario de Instagram inválido`);
    if (!channel.name.trim() || !channel.blurb.trim()) out.push(`${channel.id}: falta nombre o descripción`);
  }
  return out;
}

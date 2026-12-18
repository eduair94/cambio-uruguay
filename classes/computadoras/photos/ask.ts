// Quién lee las fotos de un aviso: Claude mientras alguna de sus claves pueda contestar, y Gemini
// cuando ninguna puede.
//
// El respaldo no estaba en el diseño y lo agregó el primer día en producción (18/12/2026): las tres
// claves de Claude del sitio estaban agotadas por el mes (dos en su tope mensual, la tercera sin
// crédito), el job arrancó con 946 avisos en cola y no leyó ninguno. Sin respaldo, la lectura se
// apaga cada vez que el tope se agota a mitad de mes, y un aviso de Facebook no espera dos semanas.
//
// Por qué acá se puede y en `currency-photo-facts` no: allá la vara de cada atributo se midió con
// un modelo, y otro modelo es otra medición. Acá el modelo sólo TRANSCRIBE; qué es una pieza y qué
// número vale lo decide `evidence.ts`, igual para los dos.
//
// Dos reglas:
//  - Gemini es respaldo, no segunda opinión. Si Claude contestó mal ESTE aviso (respuesta ilegible,
//    corte) y sigue en pie, el aviso se anota como falla y espera su turno: no se le pasa a Gemini.
//  - Gemini tiene tope por corrida. Su cupo diario lo comparten el índice del buscador, el bot de
//    Reddit y los demás jobs del sitio, y cuando Claude se agota TODOS caen a Gemini a la vez.
import type { PreparedPhoto } from "../../vision/photos";
import type { ModelAnswer } from "../../vision/run";

export type PhotoAsk = (photos: PreparedPhoto[]) => Promise<ModelAnswer | null>;

export interface PhotoAskerDeps {
  /** ¿Hay una clave de Claude que pueda contestar AHORA? Cambia durante la corrida. */
  claudeAvailable: () => boolean;
  askClaude: PhotoAsk;
  /** ¿Hay clave de Gemini? Se pregunta una sola vez. */
  geminiConfigured: () => boolean;
  askGemini: PhotoAsk;
  /** Lecturas de Gemini permitidas en esta corrida; 0 lo apaga. */
  geminiMax: number;
}

export interface PhotoAsker {
  ask: PhotoAsk;
  /** ¿Alguien puede contestar el aviso siguiente? Si no, la corrida corta sin culpar al aviso. */
  available: () => boolean;
  /** Cuántas lecturas se le pidieron a Gemini en esta corrida. */
  geminiUsed: () => number;
}

export function createPhotoAsker(deps: PhotoAskerDeps): PhotoAsker {
  let used = 0;
  let configured: boolean | null = null;
  const geminiLeft = (): boolean => {
    if (deps.geminiMax <= 0 || used >= deps.geminiMax) return false;
    configured ??= deps.geminiConfigured();
    return configured;
  };
  return {
    ask: async (photos) => {
      if (deps.claudeAvailable()) {
        const answer = await deps.askClaude(photos);
        if (answer || deps.claudeAvailable()) return answer;
      }
      if (!geminiLeft()) return null;
      used++;
      return deps.askGemini(photos);
    },
    available: () => deps.claudeAvailable() || geminiLeft(),
    geminiUsed: () => used,
  };
}

// Preguntarle algo a un servicio por cada ficha, de a varias a la vez.
const LANES = 6;
/** Tantas seguidas sin respuesta hacen dudar: ¿direcciones raras o el servicio caído? */
const DOUBT = 25;

/**
 * `done` recibe cada respuesta, también las `null`. Un servicio caído también contesta `null`: antes de
 * anotar una racha así se le pregunta a `works` por algo que se sabe que contesta, y si tampoco anda no se
 * anota nada de esa racha y se deja de preguntar. Devuelve si el servicio anduvo.
 */
export async function askEach<Item, Answer>(
  items: readonly Item[], ask: (item: Item) => Promise<Answer | null>, done: (item: Item, answer: Answer | null) => void | Promise<void>, works: () => Promise<boolean>
): Promise<boolean> {
  const queue = [...items];
  let unsure: Item[] = [];
  let down = false;
  const settle = async (known: boolean): Promise<void> => {
    const missed = unsure;
    unsure = [];
    if (!known && !(await works())) down = true;
    else for (const item of missed) await done(item, null);
  };
  const lane = async (): Promise<void> => {
    while (queue.length && !down) {
      const item = queue.shift()!;
      const answer = await ask(item);
      if (answer === null) {
        unsure.push(item);
        if (unsure.length >= DOUBT) await settle(false);
        continue;
      }
      await settle(true);
      await done(item, answer);
    }
  };
  await Promise.all(Array.from({ length: LANES }, lane));
  if (unsure.length && !down) await settle(false);
  return !down;
}

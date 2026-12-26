// Preguntarle algo a un servicio por cada ficha, de a varias a la vez.
const LANES = 6;
/** Pedidos seguidos sin respuesta con los que se deja de insistir en esta corrida. */
const OUTAGE = 8;

/**
 * `ask` devuelve null si el servicio contestó que no hay nada, y tira un error si no contestó: lo primero se
 * anota con `done`, lo segundo no, y se vuelve a preguntar en la próxima corrida. Devuelve si el servicio anduvo.
 */
export async function askEach<Item, Answer>(
  items: readonly Item[], ask: (item: Item) => Promise<Answer | null>, done: (item: Item, answer: Answer | null) => void | Promise<void>
): Promise<boolean> {
  const queue = [...items];
  let inARow = 0;
  let failed = 0;
  let answered = 0;
  const lane = async (): Promise<void> => {
    while (queue.length && inARow < OUTAGE) {
      const item = queue.shift()!;
      let answer: Answer | null;
      try {
        answer = await ask(item);
      } catch (error) {
        inARow++;
        failed++;
        console.warn(`[residenciales] un pedido quedó sin respuesta: ${error instanceof Error ? error.message : error}`);
        continue;
      }
      inARow = 0;
      answered++;
      await done(item, answer);
    }
  };
  await Promise.all(Array.from({ length: LANES }, lane));
  return inARow < OUTAGE && (answered > 0 || !failed);
}

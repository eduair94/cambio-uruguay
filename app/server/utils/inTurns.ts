/**
 * Recorre una colección entera soltando el hilo cada `size` filas, para que el proceso atienda otros
 * pedidos entre un turno y el siguiente. Un `for await` sobre un cursor de Mongo NO lo hace solo: las
 * filas de un lote ya están en memoria y se entregan sin volver al bucle de eventos. Y el lote no es
 * chico aunque se pida: Mongoose pasa el `batchSize` de `.cursor()` sólo al primero, y los demás
 * llegan de a 16 MB.
 *
 * Medido el 29/12/2026 con el catálogo real (35.658 viviendas): el rearmado del ranking por hogar
 * tenía el hilo tomado hasta 2 s seguidos. En ese rato vencía el tope de 2,5 s con el que las páginas
 * leen el backend, con la respuesta ya recibida y sin leer, y `/casa/<casa>` contestaba 503
 * (CAMBIO-URUGUAY-BACKEND-3N).
 */
export async function* inTurns<T>(
  rows: Iterable<T> | AsyncIterable<T>,
  size = 25
): AsyncGenerator<T, void, undefined> {
  let read = 0
  for await (const row of rows) {
    yield row
    if (++read % size === 0) await new Promise<void>(resolve => setImmediate(resolve))
  }
}

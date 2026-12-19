// El día (YYYY-MM-DD) contra el que se decide si un video propio sigue vigente (`until` en
// utils/ownVideos.ts). Sale de `useState` para que el servidor y el navegador usen el MISMO día:
// con un `new Date()` en cada lado, un render de las 23:59 hidratado a las 00:00 dibujaría el
// gancho en el HTML y lo sacaría al hidratar.
export function useOwnVideoToday() {
  return useState('own-video-today', () => new Date().toISOString().slice(0, 10))
}

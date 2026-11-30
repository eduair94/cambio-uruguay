# Comparativa de tasadores: diseño

Fecha: 2026-11-30. Pedido: comparar con ejemplos los resultados de nuestro tasador y los de Usado
Justo, crear una página que explique las diferencias y ver qué tiene para mejorar cada uno.
Aprobado sin ronda de revisión (orden permanente del dueño).

## Qué se quiere

1. Los mismos autos y motos pasados por las dos herramientas, con cada número a la vista.
2. Una página pública que explique de dónde sale cada diferencia.
3. Una lista honesta de lo que cada una hace mejor, y arreglar lo nuestro que se pueda medir.

## Qué no

- No es una página contra la otra herramienta: sin adjetivos, con su sección de puntos fuertes
  antes que la nuestra, y con derecho a réplica.
- No es un comparador vivo: no hay job, ni lectura de su API (su `robots.txt` la excluye).
- No se afirma nada de su código: lo medido es una reimplementación de lo que su página describe.

## Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **A. Foto fechada con ejemplos de sus páginas públicas** (elegido) | Respeta su `robots.txt`; cada número es verificable por un enlace; no envejece mal porque dice su fecha | Los km de cada ejemplo los fija su página |
| B. Comparador vivo que consulta las dos | Siempre al día | Exige pegarle a su `/api/`; una diferencia de hoy contra un número guardado de ayer no compara nada |
| C. Sólo un documento interno | Cero riesgo de leerse como ataque | No contesta la pregunta del lector («¿por qué me da distinto?») ni deja destino para enlazar desde los tasadores |

## Decisiones

- **Ejemplos**: doce autos de modelos muy publicados, de 2010 a 2021, elegidos antes de mirar los
  resultados, más las ocho motos de su portada que nuestro catálogo también tiene.
- **Verdad para la patente**: valores imponibles del SUCIVE publicados por sus dueños, aceptados
  sólo si la cuenta cierra al peso con la fórmula del Texto Ordenado.
- **Verdad para el precio**: no hay (nadie tiene ventas cerradas). Se mide cada MÉTODO tasando cada
  aviso con todos los demás, sobre los mismos avisos.
- **Mejoras que entran en esta misma entrega** (las tres con medición): escalón de años vecinos,
  veredicto que mira los km, pesos por cercanía de año en motos. Más dos chicas: el aviso de que la
  patente estimada es un piso y el respaldo de combustibles al día.
- **Mejoras que no entran**: seguro voluntario estimado (sin fuente), página por modelo y año,
  publicar los años flacos en el snapshot, usar un catálogo no oficial de aforos (procedencia sin
  verificar y datos con dueño).

## Lo que queda al constructor

Nada abierto. Documentación de uso: `docs/app/TASADOR_COMPARATIVA.md` y `docs/app/TASADOR.md`.
